import {initializeDatabase} from '../../database/sqlite';
import {syncService} from './syncService';

export const backgroundSyncService = {
  async run() {
    await initializeDatabase();
    await syncService.runFullSync();
  },
};
