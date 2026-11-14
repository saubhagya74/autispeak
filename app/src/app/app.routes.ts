import type { ComponentType } from 'react';

import { AboutPage } from '../pages/about/about.page';
import { BoardPage } from '../pages/board/board.page';
import { DeveloperPage } from '../pages/developer/developer.page';
import { GuardianViewPage } from '../pages/guardian-view/guardian-view.page';
import { GuardianPage } from '../pages/guardian/guardian.page';
import { MyCardsPage } from '../pages/my-cards/my-cards.page';
import { OnboardingPage } from '../pages/onboarding/onboarding.page';
import { PhrasesPage } from '../pages/phrases/phrases.page';
import { ReviewPage } from '../pages/review/review.page';
import { SettingsPage } from '../pages/settings/settings.page';
import { ShowPage } from '../pages/show/show.page';
import { ROUTE_TITLES, type RouteName } from './app.menu';
import type { TranslationKey } from '../core/i18n';

/** The route table, like Angular's `Routes`: one entry per page. Add a page here and in app.menu.ts. */
export interface AppRoute {
  name: RouteName;
  titleKey: TranslationKey;
  component: ComponentType;
  /** Full-screen pages (Show mode) hide the header. */
  headerShown?: boolean;
}

const PAGES: Record<RouteName, ComponentType> = {
  Onboarding: OnboardingPage,
  Board: BoardPage,
  Review: ReviewPage,
  Show: ShowPage,
  Phrases: PhrasesPage,
  MyCards: MyCardsPage,
  Settings: SettingsPage,
  Guardian: GuardianPage,
  GuardianView: GuardianViewPage,
  About: AboutPage,
  Developer: DeveloperPage,
};

export const APP_ROUTES: AppRoute[] = (Object.keys(PAGES) as RouteName[]).map((name) => ({
  name,
  titleKey: ROUTE_TITLES[name],
  component: PAGES[name],
  headerShown: name !== 'Show',
}));
