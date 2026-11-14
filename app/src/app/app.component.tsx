import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { VOICES } from '../core/config';
import { translate } from '../core/i18n';
import { DEFAULT_PREFERENCES, PreferencesProvider, type Preferences } from '../core/preferences';
import { buildTheme, useStyles, useTheme } from '../core/theme';
import { preferencesService } from '../services/preferences.service';
import { SpeakingBar } from '../shared/components';
import type { RootStackParamList } from './app.menu';
import { APP_ROUTES } from './app.routes';
import { createStyles, navigationTheme, screenOptions } from './app.styles';

const Stack = createNativeStackNavigator<RootStackParamList>();
const LOADING_THEME = buildTheme('calmLight', 1);

/** Keeps the chosen voice valid for the chosen language. */
function normalise(prefs: Preferences): Preferences {
  const voices: readonly { id: string }[] = VOICES[prefs.language];
  return voices.some((voice) => voice.id === prefs.voice) ? prefs : { ...prefs, voice: voices[0].id };
}

function Navigator({ prefs, initialRoute }: { prefs: Preferences; initialRoute: 'Onboarding' | 'Board' }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  const options = useMemo(() => screenOptions(theme, prefs.reduceMotion), [theme, prefs.reduceMotion]);
  return (
    <View style={styles.root}>
      <NavigationContainer theme={navTheme}>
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
      .catch(() => DEFAULT_PREFERENCES)
      .then((loaded) => {
        setInitialRoute(loaded.onboarded ? 'Board' : 'Onboarding');
        setPrefs(normalise(loaded));
      });
  }, []);

  const update = useCallback(
    (patch: Partial<Preferences>) =>
      setPrefs((current) => {
        const next = normalise({ ...(current ?? DEFAULT_PREFERENCES), ...patch });
        preferencesService.persist(next);
        return next;
      }),
    [],
  );

  const reset = useCallback(() => {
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
