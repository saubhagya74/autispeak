import { createLogger } from '../core/logger';
import type { Language } from '../core/preferences';
import { ApiError, apiService } from './api.service';
import { db, localId } from './database.service';

const log = createLogger('phrases');

export interface Phrase {
  id: string;
  remoteId: string | null;
  text: string;
  language: Language;
  createdAt: string;
  synced: boolean;
}

interface PhraseRow {
  id: string;
  remote_id: string | null;
  text: string;
  language: string;
  created_at: string;
  synced: number;
  deleted: number;
}

function toPhrase(row: PhraseRow): Phrase {
  return {
    id: row.id,
    remoteId: row.remote_id,
    text: row.text,
    language: row.language === 'ne' ? 'ne' : 'en',
    createdAt: row.created_at,
    synced: row.synced === 1,
  };
}

/** Saved phrases. SQLite is the source of truth; the server is an optional backup. */
export const phrasesService = {
  async list(): Promise<Phrase[]> {
    const rows = await (await db()).getAllAsync<PhraseRow>('SELECT * FROM phrases WHERE deleted = 0 ORDER BY created_at DESC');
    return rows.map(toPhrase);
  },

  async add(text: string, language: Language): Promise<Phrase> {
    const clean = text.trim();
    const database = await db();
    const existing = await database.getFirstAsync<PhraseRow>('SELECT * FROM phrases WHERE text = ? AND deleted = 0', clean);
    if (existing) {
      log.debug('phrase already saved', { id: existing.id });
      return toPhrase(existing);
    }
    const row: PhraseRow = {
      id: localId('phrase'),
      remote_id: null,
      text: clean,
      language,
      created_at: new Date().toISOString(),
      synced: 0,
      deleted: 0,
    };
    await database.runAsync(
      'INSERT INTO phrases (id, remote_id, text, language, created_at, synced, deleted) VALUES (?, ?, ?, ?, ?, 0, 0)',
      row.id,
      row.remote_id,
      row.text,
      row.language,
      row.created_at,
    );
    log.info('phrase added', { id: row.id, language, length: clean.length });
    return toPhrase(row);
  },

  /** Marks as deleted; the row is removed once the server copy is gone too. */
  async remove(phrase: Phrase) {
    const database = await db();
    if (phrase.remoteId) await database.runAsync('UPDATE phrases SET deleted = 1 WHERE id = ?', phrase.id);
    else await database.runAsync('DELETE FROM phrases WHERE id = ?', phrase.id);
    log.info('phrase removed', { id: phrase.id, pendingServerDelete: !!phrase.remoteId });
  },

  /** Pushes new phrases and deletions, then pulls phrases saved from elsewhere. Throws if offline. */
  async sync(): Promise<void> {
    const database = await db();
    const deleted = await database.getAllAsync<PhraseRow>('SELECT * FROM phrases WHERE deleted = 1');
    for (const row of deleted) {
      if (row.remote_id) {
        try {
          await apiService.deletePhrase(row.remote_id);
        } catch (error) {
          if (!(error instanceof ApiError && error.kind === 'notFound')) throw error;
          log.debug('phrase already deleted on server', { id: row.id });
        }
      }
      await database.runAsync('DELETE FROM phrases WHERE id = ?', row.id);
    }

    const pending = await database.getAllAsync<PhraseRow>('SELECT * FROM phrases WHERE synced = 0 AND deleted = 0');
    for (const row of pending) {
      const remote = await apiService.addPhrase(row.text, row.language === 'ne' ? 'ne' : 'en');
      await database.runAsync('UPDATE phrases SET remote_id = ?, synced = 1 WHERE id = ?', remote.id, row.id);
    }

    const remote = await apiService.listPhrases();
    const known = new Set((await database.getAllAsync<{ remote_id: string }>('SELECT remote_id FROM phrases WHERE remote_id IS NOT NULL')).map((r) => r.remote_id));
    for (const phrase of remote) {
      if (known.has(phrase.id)) continue;
      await database.runAsync(
        'INSERT INTO phrases (id, remote_id, text, language, created_at, synced, deleted) VALUES (?, ?, ?, ?, ?, 1, 0)',
        localId('phrase'),
        phrase.id,
        phrase.text,
        phrase.language,
        phrase.createdAt,
      );
    }
    log.info('phrases synced', { deleted: deleted.length, pushed: pending.length, remote: remote.length, pulled: remote.filter((p) => !known.has(p.id)).length });
  },
};
