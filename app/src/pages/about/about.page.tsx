import { Image, Text, View } from 'react-native';

import { useStyles } from '../../core/theme';
import { pictogram } from '../../data/board';
import { AppButton, ButtonRow, Card, Screen } from '../../shared/components';
import { useAboutLogic } from './about.logic';
import { createStyles } from './about.styles';

export function AboutPage() {
  const vm = useAboutLogic();
  const styles = useStyles(createStyles);
  const { t } = vm;
  return (
    <Screen>
      <View style={styles.header}>
        <Image source={pictogram('i')} style={styles.logo} resizeMode="contain" accessible={false} />
        <Text style={styles.title} accessibilityRole="header">
          {t('appName')}
        </Text>
        <Text style={styles.tagline}>{t('tagline')}</Text>
      </View>
      <Card>
        <Text style={styles.body}>{t('coreIdea')}</Text>
        <Text style={styles.body}>{t('aboutBody')}</Text>
      </Card>
      <Card title={t('privacyTitle')}>
        {vm.privacy.map((line) => (
          <Text key={line} style={styles.body}>
            • {line}
          </Text>
        ))}
      </Card>
      <Card title={t('attributionTitle')}>
        <Text style={styles.body}>{t('attribution')}</Text>
        <ButtonRow>
          <AppButton devId="open-arasaac" title={t('openArasaac')} icon="↗" variant="secondary" onPress={vm.openArasaac} />
          <AppButton devId="open-license" title={t('openLicense')} icon="↗" variant="secondary" onPress={vm.openLicense} />
        </ButtonRow>
      </Card>
      <AppButton devId="open-developer" title={t('openDeveloper')} icon="⌘" variant="quiet" onPress={vm.openDeveloper} />
      <Text style={styles.muted}>{vm.version}</Text>
    </Screen>
  );
}
