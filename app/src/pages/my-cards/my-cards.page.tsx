import { Image, Text, TextInput, View } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, ButtonRow, Card, CardImage, Notice, OptionGroup, Screen, SectionTitle } from '../../shared/components';
import { useMyCardsLogic } from './my-cards.logic';
import { createStyles } from './my-cards.styles';

export function MyCardsPage() {
  const vm = useMyCardsLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;
  return (
    <Screen>
      <Card title={t('newCard')}>
        <View style={styles.previewRow}>
          {vm.photoUri ? (
            <Image source={{ uri: vm.photoUri }} style={styles.preview} accessibilityLabel={t('photoPreview')} />
          ) : (
            <View style={[styles.preview, styles.previewEmpty]} />
          )}
          <View style={styles.photoButtons}>
            <AppButton devId="take-photo" title={t('takePhoto')} icon="◉" variant="secondary" onPress={vm.takePhoto} />
            <AppButton devId="choose-photo" title={t('choosePhoto')} icon="▤" variant="secondary" onPress={vm.choosePhoto} />
          </View>
        </View>
        <Text style={styles.label}>{t('cardLabel')}</Text>
        <TextInput
          testID="card-label-input"
          value={vm.label}
          onChangeText={vm.setLabel}
          placeholder={t('cardLabelPlaceholder')}
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('cardLabel')}
          style={styles.input}
          maxLength={40}
        />
        <OptionGroup devId="card-category" title={t('cardCategory')} options={vm.categoryOptions} value={vm.category} onChange={vm.setCategory} />
        <AppButton devId="add-card" title={t('addCard')} icon="＋" busy={vm.busy} onPress={vm.add} />
        <Notice text={vm.status?.text} tone={vm.status?.tone} />
      </Card>

      <SectionTitle text={t('yourCards')} />
      {vm.cards.length === 0 ? <Text style={styles.muted}>{t('noCards')}</Text> : null}
      {vm.cards.map((card) => (
        <View key={card.id} style={styles.item}>
          <CardImage card={card} size={72} />
          <View style={styles.itemText}>
            <Text style={styles.itemLabel}>{card.en}</Text>
            <Text style={styles.muted}>{vm.categoryName(card)}</Text>
          </View>
          <ButtonRow>
            <AppButton devId={`delete-card-${card.id}`} title={t('delete')} icon="✕" variant="secondary" compact grow={false} onPress={() => vm.remove(card)} />
          </ButtonRow>
        </View>
      ))}
    </Screen>
  );
}
