import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    scroll: { flex: 1 },
    content: { padding: t.spacing.lg, paddingBottom: 48, gap: t.spacing.lg },
    fixed: { flex: 1 },
  });
