import { Text, TextInput, View } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, Card, Notice, Screen, ToggleRow } from '../../shared/components';
import { useDeveloperLogic } from './developer.logic';
import { createStyles } from './developer.styles';

export function DeveloperPage() {
  const vm = useDeveloperLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;
  return (
    <Screen>
      <Text style={styles.body}>{t('devIntro')}</Text>
      <Card title={t('devApiUrl')}>
        <TextInput
          testID="dev-api-input"
          value={vm.apiUrl}
          onChangeText={vm.setApiUrl}
          placeholder="http://192.168.1.5:3000/api"
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('devApiUrl')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />
        <Text style={styles.hint}>{t('devApiHint')}</Text>
        {vm.apiStatus ? <Text style={styles.status}>{vm.apiStatus}</Text> : null}
        <AppButton devId="dev-api-save" title={t('devApiSave')} icon="✓" onPress={vm.saveApi} />
        <AppButton devId="dev-api-reset" title={t('devApiReset')} variant="quiet" onPress={vm.resetApi} />
      </Card>
      <Card title={t('devServerUrl')}>
        <TextInput
          testID="dev-url-input"
          value={vm.url}
          onChangeText={vm.setUrl}
          placeholder="ws://10.0.2.2:8787/ws"
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('devServerUrl')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          editable={!vm.active}
          style={styles.input}
        />
        <Text style={styles.hint}>{t('devServerHint')}</Text>
        <View style={styles.statusRow} accessible accessibilityLabel={vm.statusText}>
          <View style={[styles.dot, styles[vm.tone]]} />
          <Text style={styles.status}>{vm.statusText}</Text>
        </View>
        {vm.lastError ? <Text style={styles.hint}>{vm.lastError}</Text> : null}
        {vm.active ? (
          <AppButton devId="dev-disconnect" title={t('devDisconnect')} icon="■" variant="secondary" onPress={vm.disconnect} />
        ) : (
          <AppButton devId="dev-connect" title={t('devConnect')} icon="▶" onPress={vm.connect} />
        )}
        <Text style={styles.hint}>{t('devCommands', { count: vm.commands })}</Text>
      </Card>
      <ToggleRow devId="dev-auto-connect" label={t('devAutoConnect')} hint={t('devAutoConnectHint')} value={vm.autoConnect} onChange={vm.toggleAutoConnect} />
      <ToggleRow devId="dev-record" label={t('devRecord')} hint={t('devRecordHint')} value={vm.recording} onChange={vm.toggleRecording} />
      {vm.recording ? <Notice text={t('devRecordingOn', { count: vm.recordedEvents })} tone="warning" /> : null}
      {vm.pendingAlert ? <Notice text={t('devPendingAlert', { title: vm.pendingAlert })} tone="info" /> : null}
      <AppButton devId="dev-share-info" title={t('devShareInfo')} icon="↗" variant="secondary" onPress={vm.shareInfo} />
      <Card title={t('devLogs')}>
        {vm.logs.length === 0 ? <Text style={styles.hint}>{t('devNoLogs')}</Text> : null}
        {vm.logs.map((entry, index) => (
          <View key={`${entry.ts}-${index}`} style={styles.logRow}>
            <Text style={styles.logMeta}>
              {vm.time(entry.ts)} {entry.level.toUpperCase()} [{entry.tag}]
            </Text>
            <Text style={[styles.logText, (entry.level === 'warn' || entry.level === 'error') && styles.logWarn]}>{entry.msg}</Text>
          </View>
        ))}
        <AppButton devId="dev-clear-logs" title={t('devClearLogs')} variant="quiet" onPress={vm.clearLogs} />
      </Card>
    </Screen>
  );
}
