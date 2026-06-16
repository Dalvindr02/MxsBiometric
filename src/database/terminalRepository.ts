import type {
  AttendanceQueueItem,
  Employee,
  EmployeeFace,
  FaceProfile,
  FaceTemplate,
  FingerprintTemplate,
  LuxandFaceRegistration,
  SyncStatus,
} from '../types/domain';
import { executeSql, queryAll } from './sqlite';

const boolToInt = (value: boolean) => (value ? 1 : 0);
const intToBool = (value: number) => value === 1;

const mapEmployeesFacesRow = (row: any): EmployeeFace => ({
  id: row.id,
  employeeId: row.employee_id,
  employeeName: row.employee_name,
  employeeCode: row.employee_code ?? null,
  faceEmbedding: row.face_embedding,
  faceImagePath: row.face_image_path ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const terminalRepository = {
  async upsertEmployees(employees: Employee[]) {
    for (const employee of employees) {
      await executeSql(
        `INSERT OR REPLACE INTO employees
        (employeeId, employeeCode, name, department, designation, active, lastUpdated)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          employee.employeeId,
          employee.employeeCode,
          employee.name,
          employee.department ?? null,
          employee.designation ?? null,
          boolToInt(employee.active),
          employee.lastUpdated,
        ],
      );
    }
  },

  async deleteEmployees(employeeIds: number[]) {
    for (const employeeId of employeeIds) {
      await executeSql('DELETE FROM employees WHERE employeeId = ?', [
        employeeId,
      ]);
    }
  },

  async listActiveEmployees(): Promise<Employee[]> {
    const rows = await queryAll<any>(
      'SELECT * FROM employees WHERE active = 1 ORDER BY name ASC',
    );
    return rows.map(row => ({ ...row, active: intToBool(row.active) }));
  },

  async getEmployee(employeeId: number): Promise<Employee | null> {
    const rows = await queryAll<any>(
      'SELECT * FROM employees WHERE employeeId = ?',
      [employeeId],
    );
    const row = rows[0];
    return row ? { ...row, active: intToBool(row.active) } : null;
  },

  async upsertFaceTemplates(templates: FaceTemplate[]) {
    for (const template of templates) {
      await executeSql(
        `INSERT OR REPLACE INTO face_templates
        (employeeId, templateData, templateVersion, lastUpdated)
        VALUES (?, ?, ?, ?)`,
        [
          template.employeeId,
          template.templateData,
          template.templateVersion,
          template.lastUpdated,
        ],
      );
    }
  },

  async deleteFaceTemplates(employeeIds: number[]) {
    for (const employeeId of employeeIds) {
      await executeSql('DELETE FROM face_templates WHERE employeeId = ?', [
        employeeId,
      ]);
    }
  },

  async listFaceTemplates(): Promise<FaceTemplate[]> {
    return queryAll<FaceTemplate>(
      'SELECT * FROM face_templates WHERE templateVersion = ?',
      ['luxand-v2']
    );
  },


  async listEmployeeFaces(): Promise<EmployeeFace[]> {
    const employeeFaceRows = await queryAll<any>(
      'SELECT * FROM employees_faces ORDER BY employee_name ASC',
    );
    if (employeeFaceRows.length > 0) {
      return employeeFaceRows.map(mapEmployeesFacesRow);
    }

    const rows = await queryAll<EmployeeFace>('SELECT * FROM employee_faces');
    if (rows.length > 0) {
      return rows.map(row => ({
        ...row,
        employeeCode: row.employeeCode ?? null,
      }));
    }

    const legacyProfiles = await queryAll<FaceProfile>(
      'SELECT * FROM face_profiles',
    );
    return legacyProfiles.map(profile => ({
      id: profile.id,
      employeeId: profile.employeeId,
      employeeName: profile.employeeName,
      employeeCode: profile.employeeCode ?? null,
      faceEmbedding: profile.embedding,
      faceImagePath: null,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    }));
  },

  async getEmployeeFace(employeeId: number): Promise<EmployeeFace | null> {
    const employeeFaceRows = await queryAll<any>(
      'SELECT * FROM employees_faces WHERE employee_id = ?',
      [employeeId],
    );
    if (employeeFaceRows.length > 0) {
      return mapEmployeesFacesRow(employeeFaceRows[0]);
    }

    const rows = await queryAll<any>(
      'SELECT * FROM employee_faces WHERE employeeId = ?',
      [employeeId],
    );
    if (rows.length > 0) {
      return { ...rows[0], employeeCode: rows[0].employeeCode ?? null };
    }

    const legacyRows = await queryAll<any>(
      'SELECT * FROM face_profiles WHERE employeeId = ?',
      [employeeId],
    );
    const legacy = legacyRows[0];
    return legacy
      ? {
        id: legacy.id,
        employeeId: legacy.employeeId,
        employeeName: legacy.employeeName,
        employeeCode: legacy.employeeCode ?? null,
        faceEmbedding: legacy.embedding,
        faceImagePath: null,
        createdAt: legacy.createdAt,
        updatedAt: legacy.updatedAt,
      }
      : null;
  },

  async upsertEmployeeFaces(faces: EmployeeFace[]) {
    for (const face of faces) {
      await executeSql(
        `INSERT OR REPLACE INTO employees_faces
        (employee_id, employee_name, employee_code, face_embedding, face_image_path, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          face.employeeId,
          face.employeeName,
          face.employeeCode ?? null,
          face.faceEmbedding,
          face.faceImagePath ?? null,
          face.createdAt,
          face.updatedAt,
        ],
      );
      await executeSql(
        `INSERT OR REPLACE INTO employee_faces
        (employeeId, employeeName, employeeCode, faceEmbedding, faceImagePath, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          face.employeeId,
          face.employeeName,
          face.employeeCode ?? null,
          face.faceEmbedding,
          face.faceImagePath ?? null,
          face.createdAt,
          face.updatedAt,
        ],
      );
    }
  },

  async deleteEmployeeFaces(employeeIds: number[]) {
    for (const employeeId of employeeIds) {
      await executeSql('DELETE FROM employees_faces WHERE employee_id = ?', [
        employeeId,
      ]);
      await executeSql('DELETE FROM employee_faces WHERE employeeId = ?', [
        employeeId,
      ]);
      await executeSql('DELETE FROM face_profiles WHERE employeeId = ?', [
        employeeId,
      ]);
      await executeSql('DELETE FROM face_templates WHERE employeeId = ?', [
        employeeId,
      ]);
    }
  },

  async insertLuxandFaceRegistration(
    registration: Omit<LuxandFaceRegistration, 'id'>,
  ): Promise<number> {
    const result = await executeSql(
      `INSERT INTO luxand_face_registrations
      (person_name, luxand_person_id, collection_name, api_response_json, created_at)
      VALUES (?, ?, ?, ?, ?)`,
      [
        registration.personName,
        registration.luxandPersonId ?? null,
        registration.collectionName,
        registration.apiResponseJson,
        registration.createdAt,
      ],
    );
    return result.insertId;
  },

  async getLuxandFaceRegistration(
    id: number,
  ): Promise<LuxandFaceRegistration | null> {
    const rows = await queryAll<any>(
      'SELECT * FROM luxand_face_registrations WHERE id = ?',
      [id],
    );
    const row = rows[0];
    return row
      ? {
        id: row.id,
        personName: row.person_name,
        luxandPersonId: row.luxand_person_id ?? null,
        collectionName: row.collection_name,
        apiResponseJson: row.api_response_json,
        createdAt: row.created_at,
      }
      : null;
  },

  async getLatestLuxandFaceRegistration(): Promise<LuxandFaceRegistration | null> {
    const rows = await queryAll<any>(
      `SELECT * FROM luxand_face_registrations
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
    );
    const row = rows[0];
    return row
      ? {
        id: row.id,
        personName: row.person_name,
        luxandPersonId: row.luxand_person_id ?? null,
        collectionName: row.collection_name,
        apiResponseJson: row.api_response_json,
        createdAt: row.created_at,
      }
      : null;
  },

  async listFaceProfiles(): Promise<FaceProfile[]> {
    const faces = await this.listEmployeeFaces();
    return faces.map(face => ({
      id: face.id,
      employeeId: face.employeeId,
      employeeName: face.employeeName,
      employeeCode: face.employeeCode ?? null,
      embedding: face.faceEmbedding,
      createdAt: face.createdAt,
      updatedAt: face.updatedAt,
    }));
  },

  async getFaceProfile(employeeId: number): Promise<FaceProfile | null> {
    const face = await this.getEmployeeFace(employeeId);
    return face
      ? {
        id: face.id,
        employeeId: face.employeeId,
        employeeName: face.employeeName,
        employeeCode: face.employeeCode ?? null,
        embedding: face.faceEmbedding,
        createdAt: face.createdAt,
        updatedAt: face.updatedAt,
      }
      : null;
  },

  async upsertFaceProfiles(profiles: FaceProfile[]) {
    for (const profile of profiles) {
      await executeSql(
        `INSERT OR REPLACE INTO face_profiles
        (employeeId, employeeName, employeeCode, embedding, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
          profile.employeeId,
          profile.employeeName,
          profile.employeeCode ?? null,
          profile.embedding,
          profile.createdAt,
          profile.updatedAt,
        ],
      );
    }
  },

  async deleteFaceProfiles(employeeIds: number[]) {
    for (const employeeId of employeeIds) {
      await executeSql('DELETE FROM face_profiles WHERE employeeId = ?', [
        employeeId,
      ]);
    }
  },

  async upsertFingerprintTemplates(templates: FingerprintTemplate[]) {
    for (const template of templates) {
      await executeSql(
        `INSERT OR REPLACE INTO fingerprint_templates
        (employeeId, fingerType, templateData, templateVersion, lastUpdated)
        VALUES (?, ?, ?, ?, ?)`,
        [
          template.employeeId,
          template.fingerType,
          template.templateData,
          template.templateVersion,
          template.lastUpdated,
        ],
      );
    }
  },

  async deleteFingerprintTemplates(
    templates: Array<{ employeeId: number; fingerType: string }>,
  ) {
    for (const template of templates) {
      await executeSql(
        'DELETE FROM fingerprint_templates WHERE employeeId = ? AND fingerType = ?',
        [template.employeeId, template.fingerType],
      );
    }
  },

  async listFingerprintTemplates(): Promise<FingerprintTemplate[]> {
    return queryAll<FingerprintTemplate>('SELECT * FROM fingerprint_templates');
  },

  async insertAttendance(item: AttendanceQueueItem) {
    await executeSql(
      `INSERT INTO attendance_queue
      (localId, employeeId, deviceId, attendanceType, verificationType, attendanceTime,
       photoPath, photoUrl, syncStatus, attempts, lastError, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.localId,
        item.employeeId,
        item.deviceId,
        item.attendanceType,
        item.verificationType,
        item.attendanceTime,
        item.photoPath,
        item.photoUrl ?? null,
        item.syncStatus,
        item.attempts,
        item.lastError ?? null,
        item.createdAt,
        item.updatedAt,
      ],
    );
  },

  async listAttendanceRecords(): Promise<any[]> {
    return queryAll<any>(
      `SELECT a.*, e.name AS employeeName, e.employeeCode AS employeeCode
       FROM attendance_queue a
       LEFT JOIN employees e ON a.employeeId = e.employeeId
       ORDER BY a.attendanceTime DESC`
    );
  },

  async getPendingAttendance(limit = 25): Promise<AttendanceQueueItem[]> {
    return queryAll<AttendanceQueueItem>(
      `SELECT * FROM attendance_queue
       WHERE syncStatus IN ('PENDING', 'FAILED', 'UPLOADING_PHOTO', 'SUBMITTING')
       ORDER BY createdAt ASC LIMIT ?`,
      [limit],
    );
  },

  async updateAttendanceStatus(
    localId: string,
    syncStatus: SyncStatus,
    patch: Partial<
      Pick<AttendanceQueueItem, 'photoUrl' | 'attempts' | 'lastError'>
    > = {},
  ) {
    await executeSql(
      `UPDATE attendance_queue
       SET syncStatus = ?, photoUrl = COALESCE(?, photoUrl), attempts = COALESCE(?, attempts),
           lastError = ?, updatedAt = ?
       WHERE localId = ?`,
      [
        syncStatus,
        patch.photoUrl ?? null,
        patch.attempts ?? null,
        patch.lastError ?? null,
        new Date().toISOString(),
        localId,
      ],
    );
  },

  async getMetadata(key: string): Promise<string | null> {
    const rows = await queryAll<{ value: string | null }>(
      'SELECT value FROM sync_metadata WHERE key = ?',
      [key],
    );
    return rows[0]?.value ?? null;
  },

  async setMetadata(key: string, value: string) {
    await executeSql(
      'INSERT OR REPLACE INTO sync_metadata (key, value) VALUES (?, ?)',
      [key, value],
    );
  },

  async setDeviceConfiguration(key: string, value: string) {
    await executeSql(
      'INSERT OR REPLACE INTO device_configuration (key, value, updatedAt) VALUES (?, ?, ?)',
      [key, value, new Date().toISOString()],
    );
  },

  async getLuxandPersonUuid(employeeId: number, employeeName: string): Promise<string | null> {
    // 1. Try face_templates table
    const templates = await queryAll<any>(
      "SELECT templateData FROM face_templates WHERE employeeId = ? AND templateVersion = 'luxand-v2'",
      [employeeId]
    );
    if (templates[0]?.templateData) {
      const data = templates[0].templateData;
      // It might be a raw UUID or a JSON string. If it's a UUID, it won't start with '{'.
      if (data && !data.startsWith('{')) {
        return data;
      }
      // If it is JSON, parse it to see if we can find the id/uuid
      try {
        const parsed = JSON.parse(data);
        const uuid = parsed?.id ?? parsed?.uuid ?? parsed?.person?.id ?? parsed?.person_id;
        if (uuid) return String(uuid);
      } catch { }
    }

    // 2. Try employee_faces or employees_faces table
    const employeeFaces = await queryAll<any>(
      "SELECT face_embedding FROM employees_faces WHERE employee_id = ?",
      [employeeId]
    );
    if (employeeFaces[0]?.face_embedding) {
      try {
        const parsed = JSON.parse(employeeFaces[0].face_embedding);
        const body = parsed?.body ?? parsed;
        const uuid = body?.id ?? body?.uuid ?? body?.person?.id ?? body?.person_id;
        if (uuid) return String(uuid);
      } catch { }
    }

    const employeeFacesLegacy = await queryAll<any>(
      "SELECT faceEmbedding FROM employee_faces WHERE employeeId = ?",
      [employeeId]
    );
    if (employeeFacesLegacy[0]?.faceEmbedding) {
      try {
        const parsed = JSON.parse(employeeFacesLegacy[0].faceEmbedding);
        const body = parsed?.body ?? parsed;
        const uuid = body?.id ?? body?.uuid ?? body?.person?.id ?? body?.person_id;
        if (uuid) return String(uuid);
      } catch { }
    }

    // 3. Fallback: Lookup by employeeName in luxand_face_registrations
    const registrations = await queryAll<any>(
      "SELECT luxand_person_id FROM luxand_face_registrations WHERE person_name = ? ORDER BY created_at DESC",
      [employeeName]
    );
    if (registrations[0]?.luxand_person_id) {
      return String(registrations[0].luxand_person_id);
    }

    return null;
  },

  async getAllLuxandRegistrations(): Promise<any[]> {
    return queryAll<any>('SELECT * FROM luxand_face_registrations ORDER BY created_at DESC');
  },
};
