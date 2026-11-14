import type { ImageSourcePropType } from 'react-native';

import rawCards from './board.json';
import { PICTOGRAMS } from './pictograms.generated';

export type CategoryId = 'quick' | 'needs' | 'feelings' | 'sensory' | 'requests' | 'activities' | 'people' | 'places' | 'boundaries';

/** How a word behaves in the offline sentence template (see sentence.service.ts). */
export type WordKind = 'pronoun' | 'lead' | 'word' | 'phrase' | 'noun' | 'verb' | 'feeling';

export interface BoardCard {
  id: string;
  category: CategoryId | 'custom';
  kind: WordKind;
  en: string;
  ne: string;
  image?: ImageSourcePropType;
  /** Local file URI for user photo cards. */
  photoUri?: string;
  custom?: boolean;
}

export interface Category {
  id: CategoryId;
  /** ARASAAC card id whose pictogram is used as the tab icon. */
  icon: string;
}

/** Fixed order: categories and cards never move, so motor memory keeps working. */
export const CATEGORIES: Category[] = [
  { id: 'quick', icon: 'i' },
  { id: 'needs', icon: 'water' },
  { id: 'feelings', icon: 'happy' },
  { id: 'sensory', icon: 'too_loud' },
  { id: 'requests', icon: 'help_me' },
  { id: 'activities', icon: 'play' },
  { id: 'people', icon: 'family' },
  { id: 'places', icon: 'home' },
  { id: 'boundaries', icon: 'stop' },
];

interface RawCard {
  id: string;
  category: CategoryId;
  kind: WordKind;
  en: string;
  ne: string;
  keyword: string;
}

export const BUILTIN_CARDS: BoardCard[] = (rawCards as RawCard[]).map((card) => ({
  id: card.id,
  category: card.category,
  kind: card.kind,
  en: card.en,
  ne: card.ne,
  image: PICTOGRAMS[card.id],
}));

export const DEFAULT_FAVORITES = ['i', 'want', 'help', 'need_break', 'stop', 'yes', 'no', 'toilet'];

export function pictogram(id: string): ImageSourcePropType | undefined {
  return PICTOGRAMS[id];
}
