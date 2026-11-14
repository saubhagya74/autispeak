import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, CategoryTabs, MessageStrip, NetworkBadge, Notice, PictogramCard } from '../../shared/components';
import { useBoardLogic } from './board.logic';
import { createStyles } from './board.styles';

export function BoardPage() {
  const vm = useBoardLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <View style={styles.top}>
        <View style={styles.statusRow}>
          <NetworkBadge />
          <Text style={styles.count}>{t('selectedCount', { count: vm.selectedCount })}</Text>
        </View>
        <MessageStrip items={vm.stripItems} onRemove={vm.removeAt} onMove={vm.move} onClear={vm.clear} />
        <AppButton devId="make-sentence" title={t('makeSentence')} icon="✎" hint={t('makeSentenceHint')} onPress={vm.makeSentence} disabled={!vm.canMakeSentence} />
        <Notice text={vm.status?.text} tone={vm.status?.tone} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            ★ {t('cat_favorites')}
          </Text>
          <AppButton
            devId="edit-favorites"
            title={vm.editingFavorites ? t('doneFavorites') : t('editFavorites')}
            variant="secondary"
            compact
            grow={false}
            onPress={vm.toggleEditFavorites}
          />
        </View>
        {vm.editingFavorites ? <Notice text={t('favoritesEditHint')} /> : null}
        {vm.favorites.length === 0 ? (
          <Text style={styles.muted}>{t('favoritesEmpty')}</Text>
        ) : (
          <ScrollView horizontal contentContainerStyle={styles.favorites} showsHorizontalScrollIndicator={false}>
            {vm.favorites.map((card) => (
              <PictogramCard
                key={card.id}
                devId={`fav-${card.id}`}
                card={card}
                label={vm.label(card)}
                size={vm.favoriteSize}
                tone="favorites"
                marked={vm.editingFavorites}
                markLabel={t('isFavorite')}
                hint={vm.editingFavorites ? t('favoriteToggleHint', { label: vm.label(card) }) : t('addCardHint', { label: vm.label(card) })}
                onPress={() => vm.pressCard(card)}
              />
            ))}
          </ScrollView>
        )}

        <View style={styles.searchRow}>
          <TextInput
            testID="board-search"
            value={vm.query}
            onChangeText={vm.setQuery}
            placeholder={t('searchPlaceholder')}
            placeholderTextColor={theme.colors.muted}
            accessibilityLabel={t('searchLabel')}
            style={styles.search}
            returnKeyType="search"
          />
          {vm.searching ? <AppButton devId="clear-search" title={t('clearSearch')} variant="secondary" compact grow={false} onPress={vm.clearQuery} /> : null}
        </View>

        {vm.searching ? (
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t('searchResults')}
          </Text>
        ) : (
          <CategoryTabs tabs={vm.tabs} active={vm.category} onSelect={vm.selectCategory} />
        )}

        {vm.searching && vm.visibleCards.length === 0 ? <Text style={styles.muted}>{t('noResults')}</Text> : null}
        {vm.showAddCardHint ? (
          <View style={styles.emptyCustom}>
            <Text style={styles.muted}>{t('noCards')}</Text>
            <AppButton devId="new-card" title={t('newCard')} icon="＋" variant="secondary" onPress={vm.openMyCards} />
          </View>
        ) : null}

        <View style={styles.grid}>
          {vm.visibleCards.map((card) => (
            <PictogramCard
              key={card.id}
              card={card}
              label={vm.label(card)}
              size={vm.cardSize}
              marked={vm.editingFavorites && vm.isFavorite(card)}
              markLabel={t('isFavorite')}
              hint={vm.editingFavorites ? t('favoriteToggleHint', { label: vm.label(card) }) : t('addCardHint', { label: vm.label(card) })}
              onPress={() => vm.pressCard(card)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.nav} accessibilityRole="menubar">
        {vm.menu.map((item) => (
          <AppButton key={item.name} devId={`nav-${item.name}`} title={item.title} icon={item.icon} variant="secondary" compact onPress={item.open} />
        ))}
      </View>
    </SafeAreaView>
  );
}
