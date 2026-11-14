import type { NoticeTone } from './components';

/** A message shown by a page's <Notice>; every logic hook exposes one. */
export type Status = { text: string; tone: NoticeTone } | null;

export const ok = (text: string): Status => ({ text, tone: 'success' });
export const info = (text: string): Status => ({ text, tone: 'info' });
export const warn = (text: string): Status => ({ text, tone: 'warning' });
export const fail = (text: string): Status => ({ text, tone: 'error' });
