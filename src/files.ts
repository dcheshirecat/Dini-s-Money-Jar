import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export const canSaveToFolder = Platform.OS === 'android';

/** Opens the phone's share sheet with the file (Drive, Gmail, WhatsApp...). */
export async function shareFile(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/** Lets the user choose a folder on the phone. Resolves false when they back out. */
export async function saveToFolder(name: string, text: string, mimeType: string) {
  let folder: Directory;
  try { folder = await Directory.pickDirectoryAsync(); } catch { return false; }
  folder.createFile(name, mimeType).write(text);
  return true;
}

/** Resolves null when the user backs out. */
export async function pickTextFile(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (res.canceled) return null;
  return new File(res.assets[0].uri).text();
}
