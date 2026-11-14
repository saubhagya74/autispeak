import { createNavigationContainerRef, StackActions } from '@react-navigation/native';

import { devRouteChanged, registerNavigator } from '../core/dev/dev-registry';
import type { RootStackParamList } from './app.menu';
import { APP_ROUTES } from './app.routes';

/** Navigation outside React components (dev remote control, logging). */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

let lastRoute: string | null = null;

export function currentRouteName(): string | null {
  return navigationRef.isReady() ? (navigationRef.getCurrentRoute()?.name ?? null) : null;
}

/** NavigationContainer onReady/onStateChange: logs and records every route change. */
export function onNavigationChange() {
  const route = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
  if (!route || route.name === lastRoute) return;
  lastRoute = route.name;
  devRouteChanged(route.name, route.params);
}

registerNavigator({
  current: () => {
    const route = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
    return route ? { name: route.name, params: route.params } : null;
  },
  routes: () => APP_ROUTES.map((route) => route.name),
  navigate: (route, params) => {
    if (!navigationRef.isReady()) throw new Error('Navigation is not ready');
    // Route names are validated by the registry; params are whatever the agent sent.
    // React Navigation 7's navigate() pushes a duplicate screen, so return to one already in the stack.
    if (navigationRef.getRootState()?.routes.some((r) => r.name === route)) {
      navigationRef.dispatch(StackActions.popTo(route, params as object | undefined));
    } else {
      (navigationRef.navigate as (name: string, params?: unknown) => void)(route, params);
    }
  },
  back: () => {
    if (!navigationRef.isReady() || !navigationRef.canGoBack()) return false;
    navigationRef.goBack();
    return true;
  },
});
