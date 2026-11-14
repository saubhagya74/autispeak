import type { ImageSourcePropType } from 'react-native';
import { Image, Pressable, ScrollView, Text } from 'react-native';

import { devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useT } from '../../../core/i18n';
import { useStyles, useTheme } from '../../../core/theme';
import { createStyles } from './category-tabs.styles';

export interface CategoryTab<T extends string> {
  id: T;
  label: string;
  icon?: ImageSourcePropType;
}

function Tab<T extends string>({ tab, selected, onSelect, devPrefix }: { tab: CategoryTab<T>; selected: boolean; onSelect: (id: T) => void; devPrefix: string }) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const t = useT();
  const colours = theme.category[tab.id as keyof typeof theme.category] ?? theme.category.custom;
  const devId = `${devPrefix}-${tab.id}`;
  const select = () => onSelect(tab.id);
  useDevControl(devId, { kind: 'tab', label: tab.label, onPress: select, value: selected });
  return (
    <Pressable
      testID={devId}
      accessibilityRole="tab"
      accessibilityLabel={t('categoryTab', { label: tab.label })}
      accessibilityState={{ selected }}
      onPress={() => {
        devTouched(devId);
        select();
      }}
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
}

/** Category selector: every tab has a pictogram AND a word, in a fixed order. Dev ids: `<devPrefix>-<tab id>`. */
export function CategoryTabs<T extends string>({
  tabs,
  active,
  onSelect,
  devPrefix = 'category',
}: {
  tabs: CategoryTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  devPrefix?: string;
}) {
  const styles = useStyles(createStyles);
  return (
    <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator={false} accessibilityRole="tablist">
      {tabs.map((tab) => (
        <Tab key={tab.id} tab={tab} selected={tab.id === active} onSelect={onSelect} devPrefix={devPrefix} />
      ))}
    </ScrollView>
  );
}
