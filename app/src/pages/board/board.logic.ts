import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { MENU, type AppNavigation, type RootStackParamList } from '../../app/app.menu';
import { config } from '../../core/config';
import { useT } from '../../core/i18n';
import { usePreferences } from '../../core/preferences';
import { spacing } from '../../core/theme';
import { CATEGORIES, pictogram, type BoardCard } from '../../data/board';
import { boardService, cardLabel, type BoardCategoryId } from '../../services/board.service';
import type { CategoryTab, StripItem } from '../../shared/components';
import { warn, type Status } from '../../shared/status';

let stripKey = 0;

function columnsFor(width: number) {
  if (width >= 900) return 6;
  if (width >= 600) return 5;
  return 3;
}

export function useBoardLogic() {
  const navigation = useNavigation<AppNavigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'Board'>>();
  const { prefs } = usePreferences();
  const t = useT();
  const { width } = useWindowDimensions();

  const [cards, setCards] = useState<BoardCard[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [category, setCategory] = useState<BoardCategoryId>('quick');
  const [strip, setStrip] = useState<{ key: string; card: BoardCard }[]>([]);
  const [query, setQuery] = useState('');
  const [editingFavorites, setEditingFavorites] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([boardService.allCards(), boardService.favorites()]).then(([all, favorites]) => {
        if (!active) return;
        setCards(all);
        setFavoriteIds(favorites);
        // Drop strip items whose custom card was deleted meanwhile.
        const ids = new Set(all.map((card) => card.id));
        setStrip((items) => items.filter((item) => ids.has(item.card.id)));
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const resetToken = route.params?.reset;
  const [handledReset, setHandledReset] = useState(resetToken);
  if (resetToken !== handledReset) {
    // Adjusting state during render (React-recommended) when "New message" sends a fresh token.
    setHandledReset(resetToken);
    setStrip([]);
    setStatus(null);
  }

  const label = useCallback((card: BoardCard) => cardLabel(card, prefs.language), [prefs.language]);

  const columns = columnsFor(width);
  const cardSize = Math.floor((width - spacing.lg * 2 - spacing.sm * (columns - 1)) / columns);
  const favoriteSize = Math.min(112, cardSize);

  const customCards = useMemo(() => cards.filter((card) => card.custom), [cards]);

  const tabs: CategoryTab<BoardCategoryId>[] = useMemo(
    () => [
      ...CATEGORIES.map((c) => ({ id: c.id as BoardCategoryId, label: t(`cat_${c.id}`), icon: pictogram(c.icon) })),
      { id: 'custom' as const, label: t('cat_custom'), icon: customCards[0]?.photoUri ? { uri: customCards[0].photoUri } : undefined },
    ],
    [customCards, t],
  );

  const searching = query.trim().length > 0;
  const visibleCards = useMemo(() => {
    if (searching) return boardService.search(cards, query);
    return cards.filter((card) => card.category === category);
  }, [cards, category, query, searching]);

  const favorites = useMemo(() => {
    const byId = new Map(cards.map((card) => [card.id, card]));
    return favoriteIds.map((id) => byId.get(id)).filter((card): card is BoardCard => !!card);
  }, [cards, favoriteIds]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = (card: BoardCard) => {
    const next = favoriteSet.has(card.id) ? favoriteIds.filter((id) => id !== card.id) : [...favoriteIds, card.id];
    setFavoriteIds(next);
    void boardService.setFavorites(next);
  };

  const pressCard = (card: BoardCard) => {
    if (editingFavorites) {
      toggleFavorite(card);
      return;
    }
    if (strip.length >= config.maxSelections) {
      setStatus(warn(t('messageFull', { max: config.maxSelections })));
      return;
    }
    setStatus(null);
    setStrip((items) => [...items, { key: `s${++stripKey}`, card }]);
  };

  const stripItems: StripItem[] = strip.map((item) => ({ key: item.key, card: item.card, label: label(item.card) }));

  const removeAt = (index: number) => {
    setStatus(null);
    setStrip((items) => items.filter((_, i) => i !== index));
  };

  const move = (index: number, direction: -1 | 1) =>
    setStrip((items) => {
      const target = index + direction;
      if (target < 0 || target >= items.length) return items;
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const clear = () => {
    setStatus(null);
    setStrip([]);
  };

  const makeSentence = () => {
    if (strip.length === 0) return;
    navigation.navigate('Review', {
      selections: strip.map((item) => ({ id: item.card.id, kind: item.card.kind, label: label(item.card).slice(0, config.maxSelectionLength) })),
    });
  };

  return {
    t,
    status,
    stripItems,
    removeAt,
    move,
    clear,
    makeSentence,
    canMakeSentence: strip.length > 0,
    selectedCount: strip.length,
    favorites,
    favoriteSize,
    editingFavorites,
    toggleEditFavorites: () => setEditingFavorites((value) => !value),
    isFavorite: (card: BoardCard) => favoriteSet.has(card.id),
    tabs,
    category,
    selectCategory: (id: BoardCategoryId) => {
      setQuery('');
      setCategory(id);
    },
    query,
    setQuery,
    clearQuery: () => setQuery(''),
    searching,
    visibleCards,
    cardSize,
    label,
    pressCard,
    showAddCardHint: !searching && category === 'custom' && visibleCards.length === 0,
    openMyCards: () => navigation.navigate('MyCards'),
    menu: MENU.map((item) => ({ ...item, title: t(item.titleKey), open: () => navigation.navigate(item.name) })),
  };
}
