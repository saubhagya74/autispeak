import type { Language, MessageResult } from './message.types.js';

const MAX_LEN = 280;

const EN_STOP = new Set(['i', 'a', 'an', 'the', 'to', 'my', 'me', 'is', 'am', 'are', 'it', 'of', 'and', 'or', 'please', 'want', 'need', 'do', 'not', 'go', 'be', 'on', 'in', 'at', 'for', 'with', 'some', 'you']);

/** Feeling words the model must never introduce unless the user selected them. */
const FEELINGS: Record<Language, string[]> = {
  en: ['happy', 'sad', 'angry', 'mad', 'scared', 'afraid', 'tired', 'frustrat', 'upset', 'anxious', 'nervous', 'worried', 'excited', 'bored', 'lonely', 'hurt', 'sick', 'pain', 'overwhelm', 'calm', 'love', 'hate', 'annoyed', 'stressed', 'embarrass', 'confus', 'grateful', 'sorry'],
  ne: ['खुसी', 'दुःखी', 'दुखी', 'रिस', 'डर', 'थाक', 'चिन्ता', 'उदास', 'बोर', 'एक्लो', 'दुख्', 'बिरामी', 'माया', 'घृणा', 'तनाव', 'अलमल', 'माफ'],
};

const norm = (s: string) => s.toLowerCase().normalize('NFC');
const contentWords = (s: string) =>
  norm(s)
    .split(/[^\p{L}\p{M}\p{N}']+/u)
    .filter((w) => w.length >= 3 && !EN_STOP.has(w));

export interface ValidationOutcome {
  ok: boolean;
  reason?: string;
}

/**
 * Guards against the model changing the user's meaning. An LLM prompt alone cannot
 * guarantee intent preservation, so outputs that fail are replaced by the template.
 */
export function validateMessage(result: unknown, selections: string[], language: Language): ValidationOutcome {
  if (!result || typeof result !== 'object') return { ok: false, reason: 'not_object' };
  const r = result as Partial<MessageResult>;
  if (typeof r.suggested_message !== 'string' || typeof r.alternative_message !== 'string') return { ok: false, reason: 'schema' };
  if (typeof r.clarification_required !== 'boolean' || typeof r.clarification_question !== 'string') return { ok: false, reason: 'schema' };
  if (r.clarification_required) return r.clarification_question.trim() ? { ok: true } : { ok: false, reason: 'empty_question' };

  const messages = [r.suggested_message, r.alternative_message];
  for (const m of messages) {
    if (!m.trim()) return { ok: false, reason: 'empty' };
    if (m.length > MAX_LEN) return { ok: false, reason: 'too_long' };
    if (/https?:\/\/|[<>{}]/.test(m)) return { ok: false, reason: 'unsafe_content' };
  }

  const selected = norm(selections.join(' '));
  for (const m of messages) {
    const text = norm(m);
    for (const feeling of FEELINGS[language].concat(language === 'ne' ? FEELINGS.en : [])) {
      if (text.includes(feeling) && !selected.includes(feeling)) return { ok: false, reason: 'invented_feeling' };
    }
  }

  // Each English selection must still be represented (word or 4-letter stem) in the suggested message.
  if (language === 'en') {
    const suggested = norm(r.suggested_message);
    for (const sel of selections) {
      const words = contentWords(sel);
      if (words.length === 0) continue;
      const present = words.some((w) => suggested.includes(w) || suggested.includes(w.slice(0, 4)));
      if (!present) return { ok: false, reason: 'missing_selection' };
    }
  }
  return { ok: true };
}
