export const DATABASE_NAME = 'mxs_biometric.db';
export const DATABASE_VERSION = '1.0';
export const DATABASE_DISPLAY_NAME = 'MxS Biometric Terminal';
export const DATABASE_SIZE = 20 * 1024 * 1024;

export const schemaSql = [
  `CREATE TABLE IF NOT EXISTS employees (
    employeeId INTEGER PRIMARY KEY NOT NULL,
    employeeCode TEXT NOT NULL,
    name TEXT NOT NULL,
    department TEXT,
    designation TEXT,
    active INTEGER NOT NULL DEFAULT 1,
    lastUpdated TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS face_templates (
    employeeId INTEGER PRIMARY KEY NOT NULL,
    templateData TEXT NOT NULL,
    templateVersion TEXT NOT NULL,
    lastUpdated TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS face_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employeeId INTEGER NOT NULL UNIQUE,
    employeeName TEXT NOT NULL,
    employeeCode TEXT,
    embedding TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS employee_faces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employeeId INTEGER NOT NULL UNIQUE,
    employeeName TEXT NOT NULL,
    employeeCode TEXT,
    faceEmbedding TEXT NOT NULL,
    faceImagePath TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS employees_faces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL UNIQUE,
    employee_name TEXT NOT NULL,
    employee_code TEXT,
    face_embedding TEXT NOT NULL,
    face_image_path TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS luxand_face_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_name TEXT NOT NULL,
    luxand_person_id TEXT,
    collection_name TEXT NOT NULL,
    api_response_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS fingerprint_templates (
    employeeId INTEGER NOT NULL,
    fingerType TEXT NOT NULL,
    templateData TEXT NOT NULL,
    templateVersion TEXT NOT NULL,
    lastUpdated TEXT NOT NULL,
    PRIMARY KEY(employeeId, fingerType)
  )`,
  `CREATE TABLE IF NOT EXISTS attendance_queue (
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
  )`,
  `CREATE TABLE IF NOT EXISTS sync_metadata (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS device_configuration (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT,
    updatedAt TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS idx_employees_active ON employees(active)',
  'CREATE INDEX IF NOT EXISTS idx_face_templates_updated ON face_templates(lastUpdated)',
  'CREATE INDEX IF NOT EXISTS idx_face_profiles_employee ON face_profiles(employeeId)',
  'CREATE INDEX IF NOT EXISTS idx_face_profiles_updated ON face_profiles(updatedAt)',
  'CREATE INDEX IF NOT EXISTS idx_employee_faces_employee ON employee_faces(employeeId)',
  'CREATE INDEX IF NOT EXISTS idx_employee_faces_updated ON employee_faces(updatedAt)',
  'CREATE INDEX IF NOT EXISTS idx_employees_faces_employee ON employees_faces(employee_id)',
  'CREATE INDEX IF NOT EXISTS idx_employees_faces_updated ON employees_faces(updated_at)',
  'CREATE INDEX IF NOT EXISTS idx_luxand_face_registrations_person ON luxand_face_registrations(luxand_person_id)',
  'CREATE INDEX IF NOT EXISTS idx_luxand_face_registrations_created ON luxand_face_registrations(created_at)',
  'CREATE INDEX IF NOT EXISTS idx_fingerprint_templates_updated ON fingerprint_templates(lastUpdated)',
  'CREATE INDEX IF NOT EXISTS idx_attendance_queue_status ON attendance_queue(syncStatus, createdAt)',
];
