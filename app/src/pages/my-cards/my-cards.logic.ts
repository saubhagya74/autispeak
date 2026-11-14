import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { useT } from '../../core/i18n';
import { CATEGORIES, type BoardCard } from '../../data/board';
import { boardService, type BoardCategoryId } from '../../services/board.service';
import { photoService, type PhotoResult } from '../../services/photo.service';
import type { Option } from '../../shared/components';
import { fail, ok, warn, type Status } from '../../shared/status';

export function useMyCardsLogic() {
  const t = useT();
  const [cards, setCards] = useState<BoardCard[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<BoardCategoryId>('custom');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const reload = useCallback(async () => setCards(await boardService.customCards()), []);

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
    } catch {
      setStatus(fail(t('somethingWrong')));
    }
  };

  const add = async () => {
    if (!photoUri || !label.trim()) {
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
    } catch {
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
          await boardService.removeCustomCard(card);
          await reload();
        },
      },
    ]);
  };

  const categoryOptions: Option<BoardCategoryId>[] = [
    { value: 'custom', label: t('cat_custom') },
    ...CATEGORIES.map((c) => ({ value: c.id as BoardCategoryId, label: t(`cat_${c.id}`) })),
  ];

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
