import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { VOICES } from '../core/config';
import { DevError, installAlertHook, useDevPage } from '../core/dev/dev-registry';
import { installErrorHandlers } from '../core/dev/dev-errors';
import { devSocket } from '../core/dev/dev-socket';
import { translate } from '../core/i18n';
import { createLogger } from '../core/logger';
import { DEFAULT_PREFERENCES, PreferencesProvider, usePreferences, type Preferences } from '../core/preferences';
import { buildTheme, useStyles, useTheme } from '../core/theme';
import { useIsOnline } from '../services/network.service';
import { preferencesService } from '../services/preferences.service';
import { speechService } from '../services/speech.service';
import { SpeakingBar } from '../shared/components';
import type { RootStackParamList } from './app.menu';
import { currentRouteName, navigationRef, onNavigationChange } from './app.navigation';
import { APP_ROUTES } from './app.routes';
import { createStyles, navigationTheme, screenOptions } from './app.styles';

const Stack = createNativeStackNavigator<RootStackParamList>();
const LOADING_THEME = buildTheme('calmLight', 1);
const log = createLogger('app');

// Dev remote control: error reporting, alert capture and (only when enabled) the socket to the dev server.
installErrorHandlers();
installAlertHook();
void devSocket.init({ getRoute: currentRouteName });

/** Checks a remote `settings.set` against the type of the default value. */
function preferencePatch(key: string, value: unknown): Partial<Preferences> {
  if (!(key in DEFAULT_PREFERENCES)) throw new DevError(`Unknown setting "${key}". Valid: ${Object.keys(DEFAULT_PREFERENCES).join(', ')}`);
  const expected = typeof DEFAULT_PREFERENCES[key as keyof Preferences];
  if (typeof value !== expected) throw new DevError(`"${key}" must be a ${expected}`);
  return { [key]: value } as Partial<Preferences>;
}

/** App-wide dev actions (settings, speech, network) that work on every page. */
function useAppDevControl(prefs: Preferences, update: (patch: Partial<Preferences>) => void, reset: () => void) {
  const online = useIsOnline();
  const wasOnline = useRef(online);
  useEffect(() => {
    if (wasOnline.current !== online) log.info('network changed', { online });
    wasOnline.current = online;
  }, [online]);

  useDevPage('app', {
    actions: {
      'settings.get': { description: 'All preferences', run: () => prefs },
      'settings.set': {
        args: '{ key: keyof Preferences, value }',
        description: `Keys: ${Object.keys(DEFAULT_PREFERENCES).join(', ')}`,
        run: (a) => {
          update(preferencePatch(String(a.key), a.value));
          return { [String(a.key)]: a.value };
        },
      },
      'settings.reset': { description: 'Reset all preferences to defaults', run: reset },
      'speech.stop': { run: () => speechService.stop() },
      'speech.state': { run: () => ({ speaking: speechService.isSpeaking() }) },
      'network.state': { run: () => ({ online }) },
    },
    getState: () => ({ online, language: prefs.language, theme: prefs.theme }),
  });
}

/** Keeps the chosen voice valid for the chosen language. */
function normalise(prefs: Preferences): Preferences {
  const voices: readonly { id: string }[] = VOICES[prefs.language];
  return voices.some((voice) => voice.id === prefs.voice) ? prefs : { ...prefs, voice: voices[0].id };
}

function Navigator({ prefs, initialRoute }: { prefs: Preferences; initialRoute: 'Onboarding' | 'Board' }) {
  const { update, reset } = usePreferences();
  useAppDevControl(prefs, update, reset);
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  const options = useMemo(() => screenOptions(theme, prefs.reduceMotion), [theme, prefs.reduceMotion]);
  return (
    <View style={styles.root}>
      <NavigationContainer ref={navigationRef} theme={navTheme} onReady={onNavigationChange} onStateChange={onNavigationChange}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <Stack.Navigator screenOptions={options} initialRouteName={initialRoute}>
          {APP_ROUTES.map((route) => (
            <Stack.Screen
              key={route.name}
              name={route.name}
              component={route.component}
              options={{ title: translate(prefs.language, route.titleKey), headerShown: route.headerShown }}
            />
          ))}
        </Stack.Navigator>
      </NavigationContainer>
      <SpeakingBar />
    </View>
  );
}

export default function App() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [initialRoute, setInitialRoute] = useState<'Onboarding' | 'Board'>('Onboarding');
  const styles = useStyles(createStyles);

  useEffect(() => {
    preferencesService
      .load()
      .catch((error) => {
        log.warn('preferences not loaded, using defaults', error);
        return DEFAULT_PREFERENCES;
      })
      .then((loaded) => {
        log.info('preferences loaded', { onboarded: loaded.onboarded, language: loaded.language });
        setInitialRoute(loaded.onboarded ? 'Board' : 'Onboarding');
        setPrefs(normalise(loaded));
      });
  }, []);

  const update = useCallback(
    (patch: Partial<Preferences>) => {
      log.info('preferences changed', { patch });
      setPrefs((current) => {
        const next = normalise({ ...(current ?? DEFAULT_PREFERENCES), ...patch });
        preferencesService.persist(next);
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => {
    log.info('preferences reset');
    preferencesService.cancelPush();
    setPrefs(DEFAULT_PREFERENCES);
    void preferencesService.save(DEFAULT_PREFERENCES);
  }, []);

  const context = useMemo(() => (prefs ? { prefs, update, reset } : null), [prefs, update, reset]);

  if (!context) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={LOADING_THEME.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <PreferencesProvider value={context}>
        <Navigator prefs={context.prefs} initialRoute={initialRoute} />
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}
