import { createLogger } from '../logger';
import { devEvent } from './dev-registry';

const log = createLogger('crash');
let installed = false;

type RejectionTracker = (options: {
  allRejections: boolean;
  onUnhandled: (id: number, rejection: unknown) => void;
  onHandled: (id: number) => void;
}) => void;

/**
 * Global JS error + unhandled promise rejection logging. Errors still reach React Native's
 * default handler (red box in dev, crash report in release) after being logged and streamed.
 */
export function installErrorHandlers() {
  if (installed) return;
  installed = true;

  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    try {
      log.error(isFatal ? 'fatal JS error' : 'uncaught JS error', { error, isFatal: !!isFatal });
      devEvent('error', { fatal: !!isFatal, message: error instanceof Error ? error.message : String(error) });
    } catch {
      // Never let logging hide the original error.
    }
    previous(error, isFatal);
  });

  const hermes = (globalThis as { HermesInternal?: { enablePromiseRejectionTracker?: RejectionTracker } }).HermesInternal;
  hermes?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (id, rejection) => {
      log.error('unhandled promise rejection', { id, error: rejection });
      devEvent('error', { unhandledRejection: true, message: rejection instanceof Error ? rejection.message : String(rejection) });
    },
    onHandled: (id) => log.info('promise rejection handled late', { id }),
  });
}
