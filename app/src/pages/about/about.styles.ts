import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    header: { alignItems: 'center', gap: t.spacing.sm },
    logo: { width: 96, height: 96, backgroundColor: '#FFFFFF', borderRadius: t.radius.lg },
    title: { color: t.colors.text, fontSize: t.font.heading, fontWeight: '800' },
    tagline: { color: t.colors.primary, fontSize: t.font.title, fontWeight: '700', textAlign: 'center' },
    body: { color: t.colors.text, fontSize: t.font.body, lineHeight: Math.round(t.font.body * 1.5) },
    muted: { color: t.colors.muted, fontSize: t.font.small, textAlign: 'center' },
  });
