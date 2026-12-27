import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';

async function pickAndSavePhoto(
  folder: 'bike-photos' | 'upgrade-photos',
  prefix: string
): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const pickedUri = asset.uri;
  const docDir = FileSystem.documentDirectory;
  if (!docDir) {
    return pickedUri;
  }

  try {
    const photosDir = `${docDir}${folder}/`;
    const dirInfo = await FileSystem.getInfoAsync(photosDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(photosDir, { intermediates: true });
    }

    const nameSource = asset.name || pickedUri;
    const extMatch = nameSource.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const destUri = `${photosDir}${prefix}-${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: pickedUri, to: destUri });
    return destUri;
  } catch {
    return pickedUri;
  }
}

export function pickAndSaveBikePhoto(): Promise<string | null> {
  return pickAndSavePhoto('bike-photos', 'bike');
}

export function pickAndSaveUpgradePhoto(): Promise<string | null> {
  return pickAndSavePhoto('upgrade-photos', 'upgrade');
}
