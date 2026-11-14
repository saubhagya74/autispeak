import { Injectable } from '@nestjs/common';
import appInsights from 'applicationinsights';

type Props = Record<string, string | number | boolean>;

/**
 * Application Insights wrapper. Privacy rule: never send message text,
 * selections or device ids - only counts, durations and outcomes.
 */
@Injectable()
export class TelemetryService {
  private client: appInsights.TelemetryClient | null = null;

  init(connectionString: string) {
    if (!connectionString || this.client) return;
    appInsights.setup(connectionString).setAutoCollectConsole(false).setSendLiveMetrics(false).start();
    appInsights.defaultClient.context.tags[appInsights.defaultClient.context.keys.cloudRole] = 'autispeak-api';
    this.client = appInsights.defaultClient;
  }

  event(name: string, props: Props = {}) {
    const properties: Record<string, string> = {};
    const measurements: Record<string, number> = {};
    for (const [k, v] of Object.entries(props)) {
      if (typeof v === 'number') measurements[k] = v;
      else properties[k] = String(v);
    }
    this.client?.trackEvent({ name, properties, measurements });
  }

  error(err: unknown, props: Props = {}) {
    const e = err instanceof Error ? err : new Error(String(err));
    this.client?.trackException({ exception: e, properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, String(v)])) });
  }
}
