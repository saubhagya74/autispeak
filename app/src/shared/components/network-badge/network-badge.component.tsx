import { Text, View } from 'react-native';

import { useT } from '../../../core/i18n';
import { useStyles } from '../../../core/theme';
import { useIsOnline } from '../../../services/network.service';
import { createStyles } from './network-badge.styles';

/** Quiet online/offline indicator (shape + word, not colour alone). */
export function NetworkBadge() {
  const styles = useStyles(createStyles);
  const t = useT();
  const online = useIsOnline();
  return (
    <View
      style={[styles.badge, online ? styles.online : styles.offline]}
      accessibilityRole="text"
      accessibilityLabel={online ? t('online') : t('offlineHint')}
    >
      <Text style={styles.text}>{online ? `● ${t('online')}` : `○ ${t('offline')}`}</Text>
    </View>
  );
}
