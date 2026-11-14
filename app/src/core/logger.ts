type Level = 'debug' | 'info' | 'warn' | 'error';

/** Scoped console logger: `createLogger('photo').info('photo kept', { uri })`. */
export function createLogger(scope: string) {
  const write = (level: Level) => (message: string, data?: unknown) => {
    if (!__DEV__ && level === 'debug') return;
    const line = `[${level}] [${scope}] ${message}`;
    // console.error would open the red LogBox for errors we already handle, so errors go to warn.
    const sink = level === 'error' || level === 'warn' ? console.warn : console.log;
    if (data === undefined) sink(line);
    else sink(line, data);
  };
  return { debug: write('debug'), info: write('info'), warn: write('warn'), error: write('error') };
}
