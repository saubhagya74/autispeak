import { useEffect, useState } from 'react';
import { Share } from 'react-native';

import { arg, setRecording, useDevControl, useDevPage, useDevSnapshot } from '../../core/dev/dev-registry';
import { deviceInfo, devSocket, useDevSocket, type DevSocketStatus } from '../../core/dev/dev-socket';
import { useT } from '../../core/i18n';
import { clearLogs, createLogger, onLog, recentLogs, type LogEntry } from '../../core/logger';

const log = createLogger('developer');
const LOG_LIMIT = 50;

/** Recent logs, refreshed at most every 300 ms (logs can arrive in bursts or during another render). */
function useRecentLogs(): [LogEntry[], () => void] {
  const [logs, setLogs] = useState<LogEntry[]>(() => recentLogs({ limit: LOG_LIMIT }));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = onLog(() => {
      timer ??= setTimeout(() => {
        timer = null;
        setLogs(recentLogs({ limit: LOG_LIMIT }));
      }, 300);
    });
    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, []);
  const clear = () => {
    clearLogs();
    setLogs([]);
  };
  return [logs, clear];
}

const TONES: Record<DevSocketStatus, 'muted' | 'warning' | 'success' | 'danger'> = {
  disconnected: 'muted',
  connecting: 'warning',
  connected: 'success',
  error: 'danger',
};

/** Developer tools: connect the app to the local dev server so a computer can drive and inspect it. */
export function useDeveloperLogic() {
  const t = useT();
  const socket = useDevSocket();
  const dev = useDevSnapshot();
  const [logs, clear] = useRecentLogs();
  const active = socket.status !== 'disconnected';

  const connect = (url?: string) => devSocket.connect(url ?? socket.url);
  const disconnect = () => devSocket.disconnect();
  const toggleAutoConnect = (on = !socket.autoConnect) => devSocket.setAutoConnect(on);
  const toggleRecording = () => setRecording(!dev.recording);
  const shareInfo = async () => {
    try {
      await Share.share({ message: JSON.stringify({ ...deviceInfo(), server: socket.url, status: socket.status }, null, 2) });
    } catch (error) {
      log.warn('device info not shared', error);
    }
  };

  useDevControl('dev-url-input', { kind: 'input', label: t('devServerUrl'), onChangeText: devSocket.setUrl, value: socket.url });
  useDevPage('developer', {
    actions: {
      setUrl: { args: '{ url: string }', run: (a) => devSocket.setUrl(arg.str(a, 'url')) },
      connect: { args: '{ url?: string }', run: (a) => connect(arg.optStr(a, 'url')) },
      disconnect: {
        description: 'Disconnects shortly after replying (the server loses this client)',
        run: () => {
          setTimeout(disconnect, 300);
          return { disconnecting: true };
        },
      },
      toggleAutoConnect: { args: '{ on?: boolean }', run: (a) => toggleAutoConnect(typeof a.on === 'boolean' ? a.on : undefined) },
      clearLogs: { run: clear },
      deviceInfo: { run: () => deviceInfo() },
    },
    getState: () => ({ ...socket, recording: dev.recording, recordedEvents: dev.recordedEvents, pendingAlert: dev.pendingAlert, logsShown: logs.length }),
  });

  return {
    t,
    url: socket.url,
    setUrl: devSocket.setUrl,
    status: socket.status,
    statusText: t(`devStatus_${socket.status}`),
    tone: TONES[socket.status],
    lastError: socket.status === 'error' ? socket.lastError : null,
    active,
    autoConnect: socket.autoConnect,
    commands: socket.commands,
    recording: dev.recording,
    recordedEvents: dev.recordedEvents,
    pendingAlert: dev.pendingAlert?.title ?? null,
    logs: [...logs].reverse(),
    time: (ts: number) => new Date(ts).toLocaleTimeString(),
    connect: () => connect(),
    disconnect,
    toggleAutoConnect: (on: boolean) => toggleAutoConnect(on),
    toggleRecording: () => void toggleRecording(),
    clearLogs: clear,
    shareInfo: () => void shareInfo(),
  };
}
