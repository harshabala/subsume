import type { MessageHandlers } from '@/shared/contract';
import { MessageType } from '@/shared/types';
import { validateImportData } from '@/shared/validation';
import { archiveChanged } from '../changes';
import { connectGoogleDrive, disconnectGoogleDrive } from '../drive-sync';
import { importGoodreads } from '../goodreads';
import { addSamples, clearSamples, exportLibraryData, importLibraryData } from '../storage';
import { forgetSync, getSyncStatus, syncNow } from '../sync';

export const archiveHandlers = {
  [MessageType.EXPORT_LIBRARY]: () => exportLibraryData(),

  [MessageType.IMPORT_LIBRARY]: async (payload) => {
    await importLibraryData(validateImportData(payload), { bringBack: true });
    archiveChanged();
    return { done: true };
  },

  [MessageType.IMPORT_GOODREADS_CSV]: async (request) => {
    const result = await importGoodreads(request);
    if (result.imported > 0) archiveChanged();
    return result;
  },

  [MessageType.ADD_SAMPLES]: async () => {
    await addSamples();
    archiveChanged();
    return { done: true };
  },

  [MessageType.CLEAR_SAMPLES]: async () => {
    await clearSamples();
    archiveChanged();
    return { done: true };
  },

  [MessageType.CONNECT_GOOGLE_DRIVE]: async () => {
    await connectGoogleDrive();
    return syncNow();
  },

  [MessageType.DISCONNECT_GOOGLE_DRIVE]: async () => {
    await disconnectGoogleDrive();
    await forgetSync();
    return getSyncStatus();
  },

  [MessageType.GET_SYNC_STATUS]: () => getSyncStatus(),
  [MessageType.SYNC_NOW]: () => syncNow(),
} satisfies Partial<MessageHandlers>;
