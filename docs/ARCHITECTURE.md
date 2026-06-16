# MxS Biometric Attendance Device

## 1. Mobile Architecture Document

MxsBiometric is a dedicated Android attendance terminal for mounted office tablets. The app is offline-first and device-authoritative for biometric matching. The Spring Boot backend remains responsible for employee records, biometric template custody, attendance reporting, device management, and long-term storage. Face and fingerprint matching never leave the Android tablet.

Layers:

1. Presentation: React Navigation screens for registration, device login, attendance, enrollment, sync health, and settings.
2. Application state: Redux Toolkit and Redux Persist for non-secret device state, sync status, and current workflow state.
3. Local data: SQLite repositories for employees, biometric templates, attendance queue, sync metadata, and device configuration.
4. Secure storage: React Native MMKV encrypted storage for device token, API key, and device id.
5. API: Axios clients with device auth interceptors, retry handling, and normalized errors.
6. Native bridge: Android Kotlin modules for fingerprint SDKs, face SDKs, kiosk/device-owner APIs, boot receiver, and WorkManager scheduling.

The app has two modes:

1. Device Mode: default production mode, locked into attendance capture.
2. Enrollment Mode: HR/Admin mode protected by an admin PIN.

## 2. Folder Structure

```text
MxsBiometric/
  docs/
    ARCHITECTURE.md
  src/
    app/
      AppRoot.tsx
    components/
      TerminalButton.tsx
      TerminalLayout.tsx
      StatusPill.tsx
    database/
      migrations.ts
      sqlite.ts
      terminalRepository.ts
    features/
      attendance/
      device/
      enrollment/
      settings/
      sync/
    navigation/
      RootNavigator.tsx
      types.ts
    native/
      FaceRecognition.ts
      Fingerprint.ts
      Kiosk.ts
      DeviceAdmin.ts
    services/
      apiClient.ts
      attendanceApi.ts
      biometricApi.ts
      deviceApi.ts
      syncApi.ts
      photoStorageService.ts
      secureDeviceStorage.ts
    store/
      attendanceSlice.ts
      deviceSlice.ts
      syncSlice.ts
      store.ts
    types/
      domain.ts
      native.ts
    utils/
      errors.ts
      ids.ts
      time.ts
  android/app/src/main/java/com/mxsbiometric/
    nativebridge/
    kiosk/
    sync/
```

## 3. SQLite Schema

```sql
CREATE TABLE employees (
  employeeId INTEGER PRIMARY KEY NOT NULL,
  employeeCode TEXT NOT NULL,
  name TEXT NOT NULL,
  department TEXT,
  designation TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  lastUpdated TEXT NOT NULL
);

CREATE TABLE face_templates (
  employeeId INTEGER PRIMARY KEY NOT NULL,
  templateData TEXT NOT NULL,
  templateVersion TEXT NOT NULL,
  lastUpdated TEXT NOT NULL
);

CREATE TABLE fingerprint_templates (
  employeeId INTEGER NOT NULL,
  fingerType TEXT NOT NULL,
  templateData TEXT NOT NULL,
  templateVersion TEXT NOT NULL,
  lastUpdated TEXT NOT NULL,
  PRIMARY KEY (employeeId, fingerType)
);

CREATE TABLE attendance_queue (
  localId TEXT PRIMARY KEY NOT NULL,
  employeeId INTEGER NOT NULL,
  deviceId INTEGER NOT NULL,
  attendanceType TEXT NOT NULL,
  verificationType TEXT NOT NULL,
  attendanceTime TEXT NOT NULL,
  photoPath TEXT NOT NULL,
  photoUrl TEXT,
  syncStatus TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  lastError TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE sync_metadata (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT
);

CREATE TABLE device_configuration (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT,
  updatedAt TEXT NOT NULL
);
```

## 4. Sync Architecture

Employee/template sync runs every 5 minutes while the app process is active and is also triggered on app foreground and network recovery. Android WorkManager provides durable background/boot retry scheduling; Android periodic work has a 15-minute platform minimum, so the 5-minute cadence is enforced in the foreground runtime.

1. Read `lastEmployeeSync` and `lastTemplateSync`.
2. Call `GET /api/device/sync` with `deviceId` and the most recent sync timestamp.
3. Upsert new and updated employees/templates in SQLite.
4. Remove deleted employees/templates.
5. Commit the new sync timestamps after local writes succeed.

Attendance queue sync is separate:

1. Select oldest `PENDING` or retryable `FAILED` attendance rows.
2. Upload the local photo file to backend storage.
3. Submit check-in or check-out with returned `photoUrl`.
4. Mark row `SYNCED`.
5. On failure, increment attempts, record error, and retry with exponential backoff.

## 5. Device Registration Flow

1. Splash initializes SQLite and encrypted storage.
2. If device credentials are missing, show Device Registration.
3. Collect Device Code and API Key.
4. Call `POST /api/devices/register`.
5. Store `deviceId`, `deviceToken`, and `apiKey` in encrypted MMKV.
6. Store non-secret configuration in SQLite.
7. Schedule WorkManager sync and enter Device Mode.

## 6. Enrollment Flow

1. Admin enters PIN from Device Mode.
2. Enrollment Dashboard lists active local employees.
3. Face enrollment captures multiple images, generates an embedding/template locally, stores SQLite template, and uploads to `POST /api/biometric/face`.
4. Fingerprint enrollment captures scanner samples, generates a vendor SDK template locally, stores SQLite template, and uploads to `POST /api/biometric/fingerprint`.
5. If offline, local templates remain available and upload retries when sync resumes.

## 7. Attendance Flow

1. Attendance Idle screen keeps camera and fingerprint scanner initialized.
2. Face module detects a face, generates embedding, and matches against local templates.
3. Fingerprint module captures print and matches against local templates.
4. On match, app validates that the employee is active.
5. App captures an attendance photo and stores the compressed file locally.
6. App inserts an attendance queue row.
7. App attempts immediate sync and shows success/failure state.

## 8. Native Module Design

React Native uses typed facades only. Vendor SDK calls remain in Kotlin modules:

1. `FingerprintModule`: `initialize`, `enrollFingerprint`, `verifyFingerprint`, `deleteTemplate`, `syncTemplates`.
2. `FaceRecognitionModule`: `initialize`, `captureFace`, `generateEmbedding`, `verifyFace`, `deleteTemplate`, `syncTemplates`.
3. `KioskModule`: lock task, immersive mode, app pinning.
4. `DeviceAdminModule`: device-owner checks, lock-task packages, admin receiver status.
5. `BootReceiverModule`: reboot auto-start and WorkManager scheduling.

## 9. State Management Design

Redux Persist stores non-secret state:

1. Device authentication status and device id.
2. Device mode and configuration.
3. Sync health and last sync timestamps.
4. Current attendance result.

Secrets are never persisted in Redux. Device token/API key stay in encrypted MMKV.

## 10. API Layer Design

Axios services:

1. `apiClient`
2. `authInterceptor`
3. `refreshTokenInterceptor`
4. `errorHandler`
5. `retryHandler`

Endpoints:

1. `POST /api/devices/register`
2. `GET /api/device/sync`
3. `POST /api/biometric/face`
4. `POST /api/biometric/fingerprint`
5. `POST /api/attendance/checkin`
6. `POST /api/attendance/checkout`
7. `POST /api/storage/attendance-photo`

## 11. Kiosk Mode Design

Production tablets should be provisioned as Android Device Owner:

```bash
adb shell dpm set-device-owner com.mxsbiometric/.kiosk.TerminalDeviceAdminReceiver
```

Kiosk behavior:

1. Auto-start after reboot.
2. Lock task mode for the attendance app.
3. Hide status/navigation bars.
4. Disable accidental exit.
5. Admin PIN required for enrollment/settings.

## 12. Offline Strategy

After registration, the app operates offline. Employees and templates are local. Attendance records are inserted into SQLite. Photos are stored on the filesystem, not as SQLite blobs and not as Base64. Background sync uploads photos first, then attendance records.

## 13. Project Setup Commands

```bash
npm install
npm run android
npm run start
cd android && ./gradlew assembleRelease
```

## 14. React Native Folder Structure

The `src/features` folders own screens and workflows. `src/services` owns backend and storage integrations. `src/native` owns TypeScript native module interfaces. `src/database` owns SQLite.

## 15. SQLite Services

SQLite services expose repository methods for employees, face templates, fingerprint templates, attendance queue rows, sync metadata, and device configuration. All sync writes are transactional where the underlying SQLite driver supports it.

## 16. API Services

API services return typed DTOs and throw normalized terminal errors. Attendance photo upload uses multipart file upload and stores only returned URLs in attendance payloads.

## 17. Redux Store

Reducers:

1. `device`
2. `sync`
3. `attendance`

Redux Persist persists these reducers with sensitive fields excluded.

## 18. Navigation Setup

The root navigator chooses:

1. Splash while bootstrapping.
2. Registration if the device is not registered.
3. Device Mode stack for attendance.
4. Enrollment stack after Admin PIN validation.

## 19. Screen Implementations

Screens:

1. Splash Screen
2. Device Registration Screen
3. Device Login Screen
4. Attendance Idle Screen
5. Attendance Success Screen
6. Attendance Failed Screen
7. Admin Login Screen
8. Enrollment Dashboard
9. Employee Enrollment Screen
10. Sync Status Screen
11. Device Settings Screen

## 20. Native Module Interfaces

TypeScript interfaces live in `src/types/native.ts`. Implementations call `NativeModules` and validate missing SDK modules at runtime with clear errors.

## 21. Background Sync Service

Android WorkManager calls `TerminalSyncWorker`, which schedules JS-visible sync and native sync hooks. JS sync also runs on app launch and foreground/network recovery.

## 22. Error Handling Strategy

Handled categories:

1. Offline State: keep queue and templates local.
2. Sync Failure: retry with backoff.
3. Template Corruption: quarantine template and request re-enrollment.
4. Fingerprint Scanner Disconnect: reinitialize module and show admin diagnostic.
5. Camera Failure: reinitialize camera and allow fingerprint fallback.
6. Authentication Failure: clear credentials and return to registration.
7. Storage Failure: stop attendance capture and show device settings diagnostics.

## 23. Testing Strategy

1. Unit tests for reducers, repository mapping, error normalization, and sync orchestration.
2. Integration tests against temporary SQLite.
3. API tests with mocked Axios.
4. Android instrumentation tests for native bridge stubs and WorkManager scheduling.
5. Physical-device tests for kiosk/device-owner mode, boot auto-start, scanner disconnect, offline attendance, and delayed sync.
