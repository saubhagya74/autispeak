import type { Language } from '../core/preferences';
import type { WordKind } from '../data/board';

/** One picked card as the sentence builder sees it. */
export interface Selection {
  id: string;
  kind: WordKind;
  label: string;
}

const EN_LEADS_TAKING_TO = new Set(['want', 'need']);

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function endSentence(text: string, stop: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return /[.!?।]$/.test(trimmed) ? trimmed : `${trimmed}${stop}`;
}

function englishClause(items: Selection[]): string {
  const words: string[] = [];
  let previous: Selection | undefined;
  for (const item of items) {
    const label = item.label.trim();
    const prevLabel = previous?.label.trim().toLowerCase();
    switch (item.kind) {
      case 'lead':
        if (EN_LEADS_TAKING_TO.has(label.toLowerCase())) {
          if (!previous) words.push('I');
          else if (previous.kind === 'feeling') words.push('and', 'I');
        }
        words.push(label);
        break;
      case 'feeling':
        if (previous?.kind === 'feeling') words.push('and');
        else if (previous?.kind === 'pronoun') words.push('feel');
        else if (!previous) words.push('I', 'feel');
        else words.push('and I feel');
        words.push(label);
        break;
      case 'verb':
        if (previous?.kind === 'lead' && EN_LEADS_TAKING_TO.has(prevLabel ?? '')) words.push('to');
        words.push(label);
        break;
      case 'noun':
        if (previous?.kind === 'noun') words.push('and');
        words.push(label);
        break;
      default:
        words.push(label);
    }
    previous = item;
  }
  return endSentence(capitalise(words.join(' ')), '.');
}

const NE_SUBJECT_ME = 'म';
const NE_SUBJECT_YOU = 'तपाईं';
const NE_TO_ME = 'मलाई';

function nepaliClause(items: Selection[]): string {
  let subject: string | undefined;
  let tail: string | undefined;
  const prefix: string[] = [];
  const body: string[] = [];
  const feelings: string[] = [];
  let previous: Selection | undefined;

  for (const item of items) {
    const label = item.label.trim();
    switch (item.kind) {
      case 'pronoun':
        subject = label;
        break;
      case 'lead':
        tail = label;
        break;
      case 'feeling':
        feelings.push(label);
        break;
      case 'noun':
        if (previous?.kind === 'noun') body.push('र');
        body.push(label);
        break;
      case 'word':
        if (label === 'कृपया') prefix.push(label);
        else body.push(label);
        break;
      default:
        body.push(label);
    }
    previous = item;
  }

  // "खेल्ने" (to play, adjectival) becomes "खेल्न" before चाहन्छु / चाहिन्छ.
  if (tail === 'चाहन्छु' || tail === 'चाहिन्छ') {
    for (let i = 0; i < body.length; i++) {
      if (body[i].endsWith('ने')) body[i] = `${body[i].slice(0, -2)}न`;
    }
  }

  const parts: string[] = [...prefix];
  if (feelings.length > 0) {
    const you = subject === NE_SUBJECT_YOU;
    parts.push(you ? NE_SUBJECT_YOU : NE_SUBJECT_ME, feelings.join(' र '), you ? 'हुनुहुन्छ' : 'छु');
    const rest = body.length > 0 || tail ? nepaliClause(items.filter((item) => item.kind !== 'feeling' && item.kind !== 'pronoun')) : '';
    return [endSentence(parts.join(' '), '।'), rest].filter(Boolean).join(' ');
  }

  if (tail === 'चाहन्छु') parts.push(subject ?? NE_SUBJECT_ME);
  else if (tail === 'चाहिन्छ') parts.push(!subject || subject === NE_SUBJECT_ME ? NE_TO_ME : `${subject}लाई`);
  else if (tail && tail.startsWith(NE_TO_ME)) {
    // "मलाई दिनुहोस्" → "मलाई पानी दिनुहोस्": the person goes first, the verb last.
    parts.push(NE_TO_ME, ...body, tail.slice(NE_TO_ME.length).trim());
    return endSentence(parts.join(' '), '।');
  } else if (subject) parts.push(subject);

  parts.push(...body);
  if (tail) parts.push(tail);
  return endSentence(parts.join(' '), '।');
}

/**
 * Deterministic, offline sentence template. It only joins what the user picked, in the
 * user's order, adding the smallest glue words ("I", "to", "and", "feel"). It never adds meaning.
 */
export function buildSimpleSentence(selections: Selection[], language: Language): string {
  const sentences: string[] = [];
  let clause: Selection[] = [];
  const build = language === 'ne' ? nepaliClause : englishClause;
  const flush = () => {
    if (clause.length > 0) sentences.push(build(clause));
    clause = [];
  };
  for (const item of selections) {
    if (item.kind === 'phrase') {
      // "I" + "I need a break" should not become "I. I need a break."
      const firstWord = item.label.trim().split(/\s+/)[0]?.toLowerCase();
      const last = clause[clause.length - 1];
      if (clause.length === 1 && last.kind === 'pronoun' && last.label.trim().toLowerCase() === firstWord) clause = [];
      flush();
      sentences.push(language === 'ne' ? endSentence(item.label, '।') : endSentence(capitalise(item.label.trim()), '.'));
    } else {
      clause.push(item);
    }
  }
  flush();
  return sentences.filter(Boolean).join(' ');
}
