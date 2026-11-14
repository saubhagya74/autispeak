import type { ImageSourcePropType } from 'react-native';
import { Image, Pressable, ScrollView, Text } from 'react-native';

import { useT } from '../../../core/i18n';
import { useStyles, useTheme } from '../../../core/theme';
import { createStyles } from './category-tabs.styles';

export interface CategoryTab<T extends string> {
  id: T;
  label: string;
  icon?: ImageSourcePropType;
}

/** Category selector: every tab has a pictogram AND a word, in a fixed order. */
export function CategoryTabs<T extends string>({ tabs, active, onSelect }: { tabs: CategoryTab<T>[]; active: T; onSelect: (id: T) => void }) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const t = useT();
  return (
    <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator={false} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        const colours = theme.category[tab.id as keyof typeof theme.category] ?? theme.category.custom;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={t('categoryTab', { label: tab.label })}
            accessibilityState={{ selected }}
            onPress={() => onSelect(tab.id)}
            style={[
              styles.tab,
              { backgroundColor: selected ? colours.bg : theme.colors.surface, borderColor: selected ? colours.accent : theme.colors.border },
              selected && styles.selected,
            ]}
          >
            {tab.icon ? <Image source={tab.icon} style={styles.icon} resizeMode="contain" accessible={false} /> : null}
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
