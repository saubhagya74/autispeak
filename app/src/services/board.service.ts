import { BUILTIN_CARDS, CATEGORIES, DEFAULT_FAVORITES, type BoardCard, type CategoryId } from '../data/board';
import { createLogger } from '../core/logger';
import type { Language } from '../core/preferences';
import { databaseService, db, localId } from './database.service';
import { photoService } from './photo.service';

const log = createLogger('board');
const FAVORITES_KEY = 'favorites';

interface CustomRow {
  id: string;
  label: string;
  category: string;
  photo_uri: string;
  created_at: string;
}

export type BoardCategoryId = CategoryId | 'custom';

function toCard(row: CustomRow): BoardCard {
  return {
    id: row.id,
    category: row.category as BoardCategoryId,
    kind: 'noun',
    en: row.label,
    ne: row.label,
    photoUri: row.photo_uri,
    custom: true,
  };
}

export function cardLabel(card: BoardCard, language: Language): string {
  return language === 'ne' ? card.ne : card.en;
}

/** Built-in ARASAAC cards plus the user's own photo cards and favourites. */
export const boardService = {
  categories: CATEGORIES,

  async customCards(): Promise<BoardCard[]> {
    const rows = await (await db()).getAllAsync<CustomRow>('SELECT * FROM custom_cards ORDER BY created_at ASC');
    return rows.map(toCard);
  },

  async addCustomCard(label: string, category: BoardCategoryId, photoUri: string): Promise<BoardCard> {
    const id = localId('card');
    const stored = photoService.keep(photoUri, id);
    const row: CustomRow = { id, label: label.trim(), category, photo_uri: stored, created_at: new Date().toISOString() };
    await (await db()).runAsync(
      'INSERT INTO custom_cards (id, label, category, photo_uri, created_at) VALUES (?, ?, ?, ?, ?)',
      row.id,
      row.label,
      row.category,
      row.photo_uri,
      row.created_at,
    );
    log.info('custom card added', { id, category, labelLength: row.label.length });
    return toCard(row);
  },

  async removeCustomCard(card: BoardCard) {
    await (await db()).runAsync('DELETE FROM custom_cards WHERE id = ?', card.id);
    log.info('custom card removed', { id: card.id });
    if (card.photoUri) photoService.remove(card.photoUri);
    const favorites = await this.favorites();
    if (favorites.includes(card.id)) await this.setFavorites(favorites.filter((id) => id !== card.id));
  },

  /** All cards in a stable order: built-ins first (fixed positions), then custom cards by creation date. */
  async allCards(): Promise<BoardCard[]> {
    return [...BUILTIN_CARDS, ...(await this.customCards())];
  },

  async favorites(): Promise<string[]> {
    return (await databaseService.getValue<string[]>(FAVORITES_KEY)) ?? DEFAULT_FAVORITES;
  },

  async setFavorites(ids: string[]) {
    log.debug('favorites saved', { count: ids.length });
    await databaseService.setValue(FAVORITES_KEY, ids);
  },

  search(cards: BoardCard[], query: string): BoardCard[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return cards.filter((card) => card.en.toLowerCase().includes(q) || card.ne.includes(q));
  },
};
