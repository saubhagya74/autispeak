import { Text } from 'react-native';

import { useStyles } from '../../core/theme';
import { AppButton, Card, Notice, Screen } from '../../shared/components';
import { useGuardianLogic } from './guardian.logic';
import { createStyles } from './guardian.styles';

export function GuardianPage() {
  const vm = useGuardianLogic();
  const styles = useStyles(createStyles);
  const { t } = vm;
  return (
    <Screen>
      <Text style={styles.body}>{t('guardianIntro')}</Text>
      <Notice text={vm.status?.text} tone={vm.status?.tone} />
      {vm.code ? (
        <Card title={t('yourCode')}>
          <Text style={styles.code} selectable accessibilityLabel={vm.code.split('').join(' ')}>
            {vm.code}
          </Text>
          <Text style={styles.muted}>{t('codeHint')}</Text>
          <AppButton devId="guardian-revoke" title={t('revoke')} icon="✕" variant="danger" busy={vm.busy} disabled={!vm.online} onPress={vm.revoke} />
        </Card>
      ) : (
        <Card>
          <Text style={styles.muted}>{t('notLinked')}</Text>
          <AppButton devId="guardian-create" title={t('createCode')} icon="＋" busy={vm.busy} disabled={!vm.online} onPress={vm.create} />
        </Card>
      )}
      <AppButton devId="open-guardian-view" title={t('openGuardianView')} icon="▶" variant="secondary" onPress={vm.openGuardianView} />
    </Screen>
  );
}
