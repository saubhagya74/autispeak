import type { Language, MessageResult } from './message.types.js';

const FIRST_PERSON = /^(i|i'm|i am|my|me)\b/i;

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const endWith = (s: string, mark: string) => (/[.!?।]$/.test(s) ? s : s + mark);

/**
 * Deterministic, meaning-preserving sentence built only from the user's own selections.
 * Always available (no AI, no network) and used whenever the AI output is not trustworthy.
 */
export function buildTemplateMessage(selections: string[], language: Language): MessageResult {
  const clean = selections.map((s) => s.trim()).filter(Boolean);
  let suggested: string;
  let alternative: string;
  if (language === 'ne') {
    suggested = endWith(clean.join(' '), '।');
    alternative = clean.map((s) => endWith(s, '।')).join(' ');
  } else if (clean.length > 0 && FIRST_PERSON.test(clean[0])) {
    suggested = endWith(capitalize(clean.join(' ')), '.');
    alternative = clean.map((s) => endWith(capitalize(s), '.')).join(' ');
  } else {
    suggested = clean.map((s) => endWith(capitalize(s), '.')).join(' ');
    alternative = endWith(capitalize(clean.join(', ')), '.');
  }
  return {
    suggested_message: suggested,
    alternative_message: alternative,
    source_selections: clean,
    clarification_required: false,
    clarification_question: '',
  };
}
