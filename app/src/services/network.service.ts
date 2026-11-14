import { useNetworkState } from 'expo-network';

/** True unless the device is known to be offline (unknown counts as online; calls still fail gracefully). */
export function useIsOnline(): boolean {
  const state = useNetworkState();
  return state.isConnected !== false && state.isInternetReachable !== false;
}
