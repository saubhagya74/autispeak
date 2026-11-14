import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { createLogger } from '../core/logger';

const log = createLogger('photo');

export type PhotoResult = { uri: string } | { denied: true } | null;

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.6,
};

function cardsFolder(): Directory {
  const dir = new Directory(Paths.document, 'cards');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Camera / library access for custom picture cards, and the app folder that keeps the photos. */
export const photoService = {
  async takePhoto(): Promise<PhotoResult> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      log.info('camera permission denied', { canAskAgain: permission.canAskAgain });
      return { denied: true };
    }
    const result = await ImagePicker.launchCameraAsync(PICK_OPTIONS);
    log.info('camera finished', { canceled: result.canceled, width: result.assets?.[0]?.width, height: result.assets?.[0]?.height });
    return result.canceled ? null : { uri: result.assets[0].uri };
  },

  async chooseFromLibrary(): Promise<PhotoResult> {
    const result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
    log.info('library finished', { canceled: result.canceled, width: result.assets?.[0]?.width, height: result.assets?.[0]?.height });
    return result.canceled ? null : { uri: result.assets[0].uri };
  },

  /** Copies a picked photo into the app's document directory so it survives cache clean-ups. */
  keep(uri: string, id: string): string {
    const extension = uri.split('?')[0].split('.').pop()?.toLowerCase() ?? 'jpg';
    const target = new File(cardsFolder(), `${id}.${extension.length <= 4 ? extension : 'jpg'}`);
    if (target.exists) target.delete();
    new File(uri).copySync(target);
    log.info('photo kept', { id, extension, bytes: target.size });
    return target.uri;
  },

  remove(uri: string) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch (error) {
      log.debug('photo already gone', { error });
    }
  },

  removeAll() {
    const dir = new Directory(Paths.document, 'cards');
    if (dir.exists) dir.delete();
    log.info('all card photos removed');
  },
};
