import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';

type Props = Record<string, string | number | boolean>;
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;

/**
 * Structured JSON-line logs on stdout (read them with `docker compose logs -f api`).
 * Privacy rule: never log message text, selections or device ids - only counts, durations and outcomes.
 */
@Injectable()
export class TelemetryService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  private write(level: keyof typeof LEVELS, name: string, props: Props) {
    if (LEVELS[level] < LEVELS[this.config.logLevel]) return;
    const line = JSON.stringify({ ts: new Date().toISOString(), level, event: name, ...props });
    if (level === 'error' || level === 'warn') console.error(line);
    else console.log(line);
  }

  event(name: string, props: Props = {}) {
    this.write('info', name, props);
  }

  error(err: unknown, props: Props = {}) {
    const e = err instanceof Error ? err : new Error(String(err));
    this.write('error', 'exception', { ...props, message: e.message });
  }
}
