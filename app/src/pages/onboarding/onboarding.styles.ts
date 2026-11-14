import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    welcome: { gap: t.spacing.lg },
    hero: { width: 120, height: 120, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: t.radius.lg },
    title: { color: t.colors.text, fontSize: t.font.heading, fontWeight: '800' },
    tagline: { color: t.colors.primary, fontSize: t.font.title, fontWeight: '700' },
    body: { color: t.colors.text, fontSize: t.font.body, lineHeight: Math.round(t.font.body * 1.5) },
    step: { gap: t.spacing.lg },
    stepLabel: { color: t.colors.muted, fontSize: t.font.small, fontWeight: '700' },
  });
