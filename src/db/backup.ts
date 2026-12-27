import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { AlagaBackup } from '../types/models';
import { getTodayISO } from '../utils/formatters';
import { exportDatabaseData, importDatabaseData } from './repository';

export async function exportBackupFile(): Promise<{
  filePath: string;
  bikeCount: number;
  logCount: number;
}> {
  const backup = await exportDatabaseData();
  const filename = `alaga-backup-${getTodayISO()}.json`;
  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!directory) {
    throw new Error('Local file storage is unavailable.');
  }

  const filePath = `${directory}${filename}`;
  await FileSystem.writeAsStringAsync(filePath, JSON.stringify(backup, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/json',
      dialogTitle: 'Export ALAGA Backup',
      UTI: 'public.json',
    });
  }

  return {
    filePath,
    bikeCount: backup.data.bikes.length,
    logCount: backup.data.service_logs.length,
  };
}

export async function importBackupFile(): Promise<{
  cancelled: boolean;
  bikeCount?: number;
  logCount?: number;
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { cancelled: true };
  }

  const asset = result.assets[0];
  const raw = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  let parsed: AlagaBackup;
  try {
    parsed = JSON.parse(raw) as AlagaBackup;
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  await importDatabaseData(parsed);
  return {
    cancelled: false,
    bikeCount: parsed.data.bikes.length,
    logCount: parsed.data.service_logs.length,
  };
}
