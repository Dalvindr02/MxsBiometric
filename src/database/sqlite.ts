import SQLite from 'react-native-sqlite-storage';
import {
  DATABASE_DISPLAY_NAME,
  DATABASE_NAME,
  DATABASE_SIZE,
  DATABASE_VERSION,
  schemaSql,
} from './migrations';

type SqlArg = string | number | null | undefined;
type Database = {
  executeSql: (sql: string, args?: SqlArg[]) => Promise<[any]>;
  transaction: (callback: (tx: any) => void) => Promise<void>;
};

SQLite.enablePromise(true);

let db: Database | null = null;

export const getDatabase = async () => {
  if (db) {
    return db;
  }

  db = (await SQLite.openDatabase(
    DATABASE_NAME,
    DATABASE_VERSION,
    DATABASE_DISPLAY_NAME,
    DATABASE_SIZE,
  )) as Database;
  return db;
};

export const initializeDatabase = async () => {
  const database = await getDatabase();
  await database.transaction(tx => {
    schemaSql.forEach(sql => {
      tx.executeSql(sql);
    });
  });
};

export const executeSql = async (sql: string, args: SqlArg[] = []) => {
  const database = await getDatabase();
  const [result] = await database.executeSql(sql, args);
  return result;
};

export const queryAll = async <T>(sql: string, args: SqlArg[] = []): Promise<T[]> => {
  const result = await executeSql(sql, args);
  const rows: T[] = [];
  for (let index = 0; index < result.rows.length; index += 1) {
    rows.push(result.rows.item(index));
  }
  return rows;
};
