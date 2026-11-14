import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { arg, DevError, useDevControl, useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { CATEGORIES, type BoardCard } from '../../data/board';
import { boardService, type BoardCategoryId } from '../../services/board.service';
import { photoService, type PhotoResult } from '../../services/photo.service';
import type { Option } from '../../shared/components';
import { fail, ok, warn, type Status } from '../../shared/status';

const log = createLogger('my-cards');

export function useMyCardsLogic() {
  const t = useT();
  const [cards, setCards] = useState<BoardCard[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<BoardCategoryId>('custom');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const reload = useCallback(async () => {
    try {
      setCards(await boardService.customCards());
    } catch (error) {
      log.error('custom cards not loaded', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const pick = async (source: () => Promise<PhotoResult>) => {
    setStatus(null);
    try {
      const result = await source();
      if (result && 'denied' in result) setStatus(warn(t('permissionDenied')));
      else if (result) setPhotoUri(result.uri);
    } catch (error) {
      log.error('photo pick failed', error);
      setStatus(fail(t('somethingWrong')));
    }
  };

  const add = async () => {
    if (!photoUri || !label.trim()) {
      log.info('card not added: missing photo or label', { hasPhoto: !!photoUri, hasLabel: !!label.trim() });
      setStatus(warn(t('needPhotoAndLabel')));
      return;
    }
    setBusy(true);
    try {
      await boardService.addCustomCard(label, category, photoUri);
      setPhotoUri(null);
      setLabel('');
      setStatus(ok(t('cardAdded')));
      await reload();
    } catch (error) {
      log.error('card not added', { category, error });
      setStatus(fail(t('somethingWrong')));
    } finally {
      setBusy(false);
    }
  };

  const remove = (card: BoardCard) => {
    Alert.alert(t('deleteCardTitle'), card.en, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await boardService.removeCustomCard(card);
          } catch (error) {
            log.error('card not removed', { id: card.id, error });
            setStatus(fail(t('somethingWrong')));
          }
          await reload();
        },
      },
    ]);
  };

  const categoryOptions: Option<BoardCategoryId>[] = [
    { value: 'custom', label: t('cat_custom') },
    ...CATEGORIES.map((c) => ({ value: c.id as BoardCategoryId, label: t(`cat_${c.id}`) })),
  ];

  useDevControl('card-label-input', { kind: 'input', label: t('cardLabel'), onChangeText: setLabel, value: label });
  useDevPage('myCards', {
    actions: {
      takePhoto: { description: 'Open the camera (needs a human on the device)', run: () => pick(photoService.takePhoto) },
      choosePhoto: { description: 'Open the photo library (needs a human on the device)', run: () => pick(photoService.chooseFromLibrary) },
      setPhoto: {
        args: '{ uri: string }',
        description: 'Use an existing file:// or content:// image instead of picking one',
        run: (a) => {
          const uri = arg.str(a, 'uri');
          log.info('photo set by dev', { scheme: uri.split(':')[0] });
          setPhotoUri(uri);
        },
      },
      setLabel: { args: '{ text: string }', run: (a) => setLabel(arg.str(a, 'text')) },
      setCategory: {
        args: `{ id: ${categoryOptions.map((o) => o.value).join(' | ')} }`,
        run: (a) => {
          const id = arg.str(a, 'id');
          if (!categoryOptions.some((o) => o.value === id)) throw new DevError(`Unknown category. Use: ${categoryOptions.map((o) => o.value).join(', ')}`);
          setCategory(id as BoardCategoryId);
        },
      },
      add: { description: 'Add the card (needs photo + label)', run: () => add() },
      remove: {
        args: '{ id: string }',
        description: 'Opens the confirm alert; answer with ui.alert',
        run: (a) => {
          const card = cards.find((c) => c.id === arg.str(a, 'id'));
          if (!card) throw new DevError(`No custom card with that id. Ids: ${cards.map((c) => c.id).join(', ') || '(none)'}`);
          remove(card);
        },
      },
      reload: { run: reload },
    },
    getState: () => ({
      cards: cards.map((card) => ({ id: card.id, label: card.en, category: card.category })),
      hasPhoto: !!photoUri,
      label,
      category,
      busy,
      status,
    }),
  });

  return {
    t,
    cards,
    photoUri,
    label,
    setLabel,
    category,
    setCategory,
    categoryOptions,
    categoryName: (card: BoardCard) => t(`cat_${card.category}`),
    takePhoto: () => void pick(photoService.takePhoto),
    choosePhoto: () => void pick(photoService.chooseFromLibrary),
    add: () => void add(),
    busy,
    remove,
    status,
  };
}
