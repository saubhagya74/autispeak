import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import type { TranslationKey } from '../core/i18n';
import type { Selection } from '../services/sentence.service';

/** Menu metadata for every page. Kept apart from app.routes.ts so pages can import it without a cycle. */
export type RouteName = 'Onboarding' | 'Board' | 'Review' | 'Show' | 'Phrases' | 'MyCards' | 'Settings' | 'Guardian' | 'GuardianView' | 'About' | 'Developer';

export type RootStackParamList = {
  Onboarding: undefined;
  /** `reset` changes when the message strip should be cleared (after "New message"). */
  Board: { reset?: number } | undefined;
  Review: { selections: Selection[] };
  Show: { text: string };
  Phrases: undefined;
  MyCards: undefined;
  Settings: undefined;
  Guardian: undefined;
  GuardianView: undefined;
  About: undefined;
  Developer: undefined;
};

export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;
export type AppScreenProps<T extends RouteName> = NativeStackScreenProps<RootStackParamList, T>;

/** Header title key for every route. */
export const ROUTE_TITLES: Record<RouteName, TranslationKey> = {
  Onboarding: 'routeOnboarding',
  Board: 'routeBoard',
  Review: 'routeReview',
  Show: 'routeShow',
  Phrases: 'routePhrases',
  MyCards: 'routeMyCards',
  Settings: 'routeSettings',
  Guardian: 'routeGuardian',
  GuardianView: 'routeGuardianView',
  About: 'routeAbout',
  Developer: 'routeDeveloper',
};

export interface MenuItem {
  name: Extract<RouteName, 'Phrases' | 'MyCards' | 'Settings' | 'About'>;
  titleKey: TranslationKey;
  icon: string;
}

/** The board's bottom navigation: always the same four places, in the same order. */
export const MENU: MenuItem[] = [
  { name: 'Phrases', titleKey: 'navSaved', icon: '☰' },
  { name: 'MyCards', titleKey: 'navMyCards', icon: '＋' },
  { name: 'Settings', titleKey: 'navSettings', icon: '⚙︎' },
  { name: 'About', titleKey: 'navAbout', icon: 'ⓘ' },
];
