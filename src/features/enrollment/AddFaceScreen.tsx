import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { terminalRepository } from '../../database/terminalRepository';
import { FaceRecognition } from '../../native/FaceRecognition';
import type { RootStackParamList } from '../../navigation/types';
import { luxandFaceApi } from '../../services/luxandFaceApi';
import type { Employee, EmployeeFace, FaceTemplate } from '../../types/domain';
import { faceScanLogger } from '../../utils/faceScanLogger';
import { nowIso } from '../../utils/time';
import { TimeoutError } from '../../utils/withTimeout';
import { SafeAreaView } from 'react-native-safe-area-context';
type Props = NativeStackScreenProps<RootStackParamList, 'AddFace'>;

const COLLECTION_NAME = 'employees';

const getLuxandPersonId = (body: any): string | null => {
  const value = body?.id ?? body?.uuid ?? body?.person?.id ?? body?.person_id;
  return value === undefined || value === null ? null : String(value);
};

const isLuxandSuccess = (status: number, body: any) => {
  const bodyStatus = String(body?.status ?? '').toLowerCase();
  return status >= 200 && status < 300 && bodyStatus !== 'failure' && bodyStatus !== 'error';
};

const saveLatestDebugPayload = async (payload: unknown) => {
  await terminalRepository.setMetadata(
    'latest_luxand_debug_json',
    JSON.stringify({
      updatedAt: nowIso(),
      ...((payload as Record<string, unknown>) ?? {}),
    }),
  );
};

export const AddFaceScreen = ({ route, navigation }: Props) => {
  const employeeId = route.params?.employeeId;
  const cameraRef = React.useRef<Camera>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const [showCamera, setShowCamera] = React.useState(false);

  const [employeesList, setEmployeesList] = React.useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = React.useState<Employee | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [photoPath, setPhotoPath] = React.useState<string | null>(null);

  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [isCapturing, setIsCapturing] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);

  const captureRunning = React.useRef(false);
  const hasAutoCaptured = React.useRef(false);


  const addLog = React.useCallback(
    (message: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
      if (level === 'success') {
        faceScanLogger.success(message);
      } else if (level === 'warn') {
        faceScanLogger.warn(message);
      } else if (level === 'error') {
        faceScanLogger.error(message, new Error(message));
      } else {
        faceScanLogger.info(message);
      }
    },
    [],
  );

  React.useEffect(() => {
    let mounted = true;

    const loadEmployees = async () => {
      try {
        addLog('Loading active employees from SQLite.');
        const list = await terminalRepository.listActiveEmployees();
        if (!mounted) {
          return;
        }
        setEmployeesList(list);
        addLog(`Loaded ${list.length} active employees.`, 'success');

        if (employeeId) {
          const employee = list.find(item => item.employeeId === employeeId) ?? null;
          setSelectedEmployee(employee);
          if (!employee) {
            setErrorMessage('Selected employee was not found in SQLite.');
            addLog(`Employee not found for route employeeId=${employeeId}.`, 'error');
          }
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to load employees.';
        setErrorMessage(message);
        addLog(`SQLite employee query failed: ${message}`, 'error');
      }
    };

    loadEmployees();

    return () => {
      mounted = false;
      captureRunning.current = false;
    };
  }, [addLog, employeeId]);

  const filteredEmployees = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return employeesList;
    }
    return employeesList.filter(
      employee =>
        employee.name.toLowerCase().includes(query) ||
        employee.employeeCode.toLowerCase().includes(query),
    );
  }, [employeesList, searchQuery]);

  const persistLuxandRegistration = React.useCallback(
    async (employee: Employee, path: string, responsePayload: unknown) => {
      const responseJson = JSON.stringify(responsePayload);
      const responseBody = (responsePayload as any)?.body ?? responsePayload;
      const personId = getLuxandPersonId(responseBody);
      const timestamp = nowIso();

      console.log('SQLite Save Started');
      addLog('SQLite Save Started');

      const rowId = await terminalRepository.insertLuxandFaceRegistration({
        personName: employee.name,
        luxandPersonId: personId,
        collectionName: COLLECTION_NAME,
        apiResponseJson: responseJson,
        createdAt: timestamp,
      });

      const employeeFace: EmployeeFace = {
        employeeId: employee.employeeId,
        employeeName: employee.name,
        employeeCode: employee.employeeCode ?? null,
        faceEmbedding: responseJson,
        faceImagePath: path,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await terminalRepository.upsertEmployeeFaces([employeeFace]);

      const template: FaceTemplate = {
        employeeId: employee.employeeId,
        templateData: personId ?? responseJson,
        templateVersion: 'luxand-v2',
        lastUpdated: timestamp,
      };
      await terminalRepository.upsertFaceTemplates([template]);

      const dbResponse = {
        rowId,
        employeeId: employee.employeeId,
        employeeName: employee.name,
        personId,
        collectionName: COLLECTION_NAME,
        imagePath: path,
        createdAt: timestamp,
      };

      await saveLatestDebugPayload({
        state: 'SQLITE_SAVE_SUCCESS',
        luxandResponse: responsePayload,
        sqliteSaveResponse: dbResponse,
        storedSqliteData: null,
      });

      console.log(`[SQLITE_INSERT]\nrowId=${rowId}\npersonId=${personId ?? 'N/A'}`);
      console.log('SQLite Save Success:', JSON.stringify(dbResponse, null, 2));
      addLog(`SQLite insert completed. rowId=${rowId}, personId=${personId ?? 'N/A'}`, 'success');

      const savedRow = await terminalRepository.getLuxandFaceRegistration(rowId);

      await saveLatestDebugPayload({
        state: 'STORED_SQLITE_DATA_FETCHED',
        luxandResponse: responsePayload,
        sqliteSaveResponse: dbResponse,
        storedSqliteData: savedRow,
      });
      console.log('Stored SQLite Data:', JSON.stringify(savedRow, null, 2));
      addLog(`SQLite audit row verified: ${JSON.stringify(savedRow)}`, 'success');
    },
    [addLog],
  );

  const registerWithLuxand = React.useCallback(
    async (employee: Employee, path: string) => {
      setIsUploading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      console.log('Luxand API Request Started');
      console.log('Sending Image To Luxand');
      console.log(`[LUXAND_REQUEST]\nname=${employee.name}\ncollection=${COLLECTION_NAME}\nimagePath=${path}`);
      addLog(`[LUXAND_REQUEST] name=${employee.name}, collection=${COLLECTION_NAME}, imagePath=${path}`);

      try {
        const result = await luxandFaceApi.registerPerson({
          name: employee.name,
          photoPath: path,
          collectionName: COLLECTION_NAME,
        });
        const responsePayload = {
          httpStatus: result.status,
          statusText: result.statusText,
          body: result.body,
        };


        await saveLatestDebugPayload({
          state: result.ok ? 'LUXAND_RESPONSE_SUCCESS' : 'LUXAND_RESPONSE_FAILURE',
          luxandResponse: responsePayload,
          sqliteSaveResponse: null,
          storedSqliteData: null,
        });
        console.log('[LUXAND_RESPONSE]');
        console.log(JSON.stringify(responsePayload, null, 2));
        console.log(
          'Luxand Full API Response:',
          JSON.stringify(responsePayload, null, 2),
        );
        addLog(`[LUXAND_RESPONSE] ${JSON.stringify(responsePayload)}`, result.ok ? 'success' : 'error');

        if (!isLuxandSuccess(result.status, result.body)) {
          const message =
            (result.body as any)?.message ??
            `Luxand API failed with status ${result.status}.`;
          setErrorMessage(String(message));
          await saveLatestDebugPayload({
            state: 'LUXAND_API_FAILURE',
            error: String(message),
            luxandResponse: responsePayload,
            sqliteSaveResponse: null,
            storedSqliteData: null,
          });
          addLog(`Luxand API failure: ${message}`, 'error');
          return;
        }

        try {
          await persistLuxandRegistration(employee, path, responsePayload);
        } catch (dbError) {
          const message =
            dbError instanceof Error
              ? dbError.message
              : 'Unable to save Luxand response in SQLite.';
          setErrorMessage(`SQLite insertion failure: ${message}`);
          await saveLatestDebugPayload({
            state: 'SQLITE_INSERT_FAILURE',
            error: message,
            luxandResponse: responsePayload,
            sqliteSaveResponse: null,
            storedSqliteData: null,
          });
          addLog(`SQLite insertion failure: ${message}`, 'error');
          return;
        }

        setSuccessMessage('Face Captured Successfully');
        addLog('Face captured successfully.', 'success');
      } catch (error) {
        const message =
          error instanceof TimeoutError
            ? 'Network timeout while calling Luxand API.'
            : error instanceof Error
              ? error.message
              : 'Luxand API request failed.';
        setErrorMessage(message);
        await saveLatestDebugPayload({
          state: 'LUXAND_REQUEST_FAILURE',
          error: message,
          luxandResponse: null,
          sqliteSaveResponse: null,
          storedSqliteData: null,
        });
        addLog(`Luxand API request failed: ${message}`, 'error');
      } finally {
        setIsUploading(false);
      }
    },
    [addLog, persistLuxandRegistration],
  );

  const startCapture = React.useCallback(async () => {
    if (!selectedEmployee) {
      setErrorMessage('Select an employee before capturing a face.');
      addLog('Capture blocked because no employee is selected.', 'warn');
      return;
    }
    if (isUploading) {
      addLog('Capture request ignored because an upload is in progress.', 'warn');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setPhotoPath(null);
    addLog('Opening front camera overlay for face capture.');

    try {
      if (!hasPermission) {
        addLog('Requesting camera permission...');
        const granted = await requestPermission();
        if (!granted) {
          setErrorMessage('Camera permission denied.');
          addLog('Camera permission denied.', 'error');
          return;
        }
      }
      setShowCamera(true);
      // Orientation locker is bypassed to avoid crashes due to missing native libraries
      // Orientation.lockToPortrait();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to launch camera';
      setErrorMessage(message);
      addLog(`Failed to launch camera: ${message}`, 'error');
    }
  }, [addLog, isUploading, selectedEmployee, hasPermission, requestPermission]);

  React.useEffect(() => {
    if (!selectedEmployee || hasAutoCaptured.current) {
      return;
    }
    hasAutoCaptured.current = true;
    startCapture();
  }, [selectedEmployee, startCapture]);

  const handleSelectEmployee = (employee: Employee) => {
    hasAutoCaptured.current = false;
    setSelectedEmployee(employee);
    setSearchQuery('');
    setPhotoPath(null);
    setSuccessMessage(null);
    setErrorMessage(null);
    addLog(`Selected employee: ${employee.name} (${employee.employeeId}).`);
  };

  if (showCamera) {
    if (!hasPermission) {
      return (
        <SafeAreaView style={styles.center}>
          <Text style={styles.permissionText}>
            Camera permission is required
          </Text>
          <TouchableOpacity
            style={styles.permissionButton}
            onPress={requestPermission}>
            <Text style={styles.buttonText}>Grant Permission</Text>
          </TouchableOpacity>
        </SafeAreaView>
      );
    }

    if (!device) {
      return (
        <SafeAreaView style={styles.center}>
          <ActivityIndicator size="large" color="#45CAFF" />
          <Text style={{ marginTop: 10, color: '#fff' }}>Loading Camera...</Text>
        </SafeAreaView>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={true}
          photo={true}
        />

        <View style={styles.cameraOverlay}>
          <Text style={styles.cameraTitle}>Face Registration</Text>

          <TouchableOpacity
            style={styles.captureButton}
            onPress={async () => {
              try {
                if (!cameraRef.current) {
                  return;
                }
                addLog('Capturing photo...');
                const photo = await cameraRef.current.takePhoto({
                  flash: 'off',
                });
                console.log('Captured Photo:', photo);
                setPhotoPath(photo.path);
                setShowCamera(false);
                addLog(`Captured image path: ${photo.path}`, 'success');

                if (selectedEmployee) {
                  await registerWithLuxand(selectedEmployee, photo.path);
                }
              } catch (err: any) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                console.log(err);
                addLog(`Photo capture failed: ${errorMsg}`, 'error');
                Alert.alert('Error', 'Photo capture failed');
              }
            }}>
            <Text style={styles.captureText}>Capture Face</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => {
              setShowCamera(false);
              addLog('Camera capture cancelled.', 'warn');
            }}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const busy = isUploading;

  return (
    <TerminalLayout
      title="Add Face"
      subtitle="Front camera capture is registered with Luxand Cloud."
    >
      <ScrollView
        style={styles.mainContainer}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Employee details</Text>
          {selectedEmployee ? (
            <View style={styles.selectedEmployeeBox}>
              <View style={styles.employeeDetails}>
                <Text style={styles.employeeNameText}>{selectedEmployee.name}</Text>
                <Text style={styles.employeeSubText}>
                  ID: {selectedEmployee.employeeId} | Code: {selectedEmployee.employeeCode || 'N/A'}
                </Text>
                <Text style={styles.employeeDeptText}>
                  {selectedEmployee.department || 'General'} | {selectedEmployee.designation || 'N/A'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.changeBtn}
                disabled={busy}
                onPress={() => {
                  hasAutoCaptured.current = false;
                  setSelectedEmployee(null);
                }}
              >
                <Text style={styles.changeBtnText}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.pickerBox}>
              <TextInput
                style={styles.searchInput}
                placeholder="Search employee name or code..."
                placeholderTextColor="rgba(255, 255, 255, 0.35)"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
              />
              <ScrollView style={styles.pickerList} nestedScrollEnabled={true}>
                {filteredEmployees.slice(0, 12).map(employee => (
                  <TouchableOpacity
                    key={employee.employeeId}
                    style={styles.pickerItem}
                    onPress={() => handleSelectEmployee(employee)}
                  >
                    <Text style={styles.pickerItemName}>{employee.name}</Text>
                    <Text style={styles.pickerItemSub}>
                      Code: {employee.employeeCode} | Dept: {employee.department || 'General'}
                    </Text>
                  </TouchableOpacity>
                ))}
                {filteredEmployees.length === 0 ? (
                  <Text style={styles.emptyText}>No active employees found.</Text>
                ) : null}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Camera Card</Text>
          {photoPath ? (
            <View style={styles.photoContainer}>
              <Image
                source={{ uri: photoPath.startsWith('file://') ? photoPath : `file://${photoPath}` }}
                style={styles.capturedImage}
                resizeMode="cover"
              />
              <Text style={styles.photoPathText} numberOfLines={1} ellipsizeMode="middle">
                {photoPath}
              </Text>
            </View>
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.placeholderText}>
                {selectedEmployee
                  ? 'Ready to capture. Tapping button will launch front camera.'
                  : 'Please select an employee profile above to begin.'}
              </Text>
            </View>
          )}

          {busy ? (
            <View style={styles.uploadingBox}>
              <ActivityIndicator size="large" color="#45CAFF" />
              <Text style={styles.uploadingText}>
                {isCapturing ? 'Capturing face image...' : 'Registering with Luxand API...'}
              </Text>
            </View>
          ) : (
            <TerminalButton
              label={photoPath ? 'Re-Capture Face' : 'Capture Face Profile'}
              onPress={startCapture}
              disabled={!selectedEmployee}
            />
          )}
        </View>

        {successMessage ? (
          <View style={styles.successBox}>
            <Text style={styles.successTitle}>✓ {successMessage}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>⚠️ {errorMessage}</Text>
          </View>
        ) : null}
      </ScrollView>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
    gap: 16,
  },
  sectionCard: {
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 8,
  },
  selectedEmployeeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 14,
  },
  employeeDetails: {
    flex: 1,
    gap: 4,
  },
  employeeNameText: {
    color: '#45CAFF',
    fontSize: 18,
    fontWeight: '800',
  },
  employeeSubText: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  employeeDeptText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  changeBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  changeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pickerBox: {
    gap: 12,
  },
  searchInput: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    color: '#FFFFFF',
    fontSize: 14,
  },
  pickerList: {
    maxHeight: 220,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  pickerItemName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  pickerItemSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  photoContainer: {
    alignItems: 'center',
    gap: 12,
    shadowColor: 'rgb(69, 202, 255)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  capturedImage: {
    width: 200,
    height: 200,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#45CAFF',
  },
  photoPathText: {
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'center',
    width: '100%',
  },
  photoPlaceholder: {
    minHeight: 120,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  placeholderText: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    opacity: 0.8,
  },
  uploadingBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#45CAFF',
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  uploadingText: {
    color: '#45CAFF',
    fontSize: 14,
    fontWeight: '800',
  },
  successBox: {
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    borderColor: '#34D399',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  successTitle: {
    color: '#34D399',
    fontSize: 15,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  errorTitle: {
    color: '#FCA5A5',
    fontSize: 14,
    fontWeight: '800',
  },

  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#05020F',
  },
  permissionText: {
    fontSize: 16,
    marginBottom: 20,
    color: '#fff',
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: '#FF1B6B',
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 12,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  cameraTitle: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  captureButton: {
    alignSelf: 'center',
    backgroundColor: '#FF1B6B',
    paddingHorizontal: 35,
    paddingVertical: 15,
    borderRadius: 30,
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  captureText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  cancelButton: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  cancelText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});

