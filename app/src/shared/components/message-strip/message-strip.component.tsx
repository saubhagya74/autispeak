import { Pressable, ScrollView, Text, View } from 'react-native';

import { useT } from '../../../core/i18n';
import { useStyles } from '../../../core/theme';
import type { BoardCard } from '../../../data/board';
import { CardImage } from '../pictogram-card/pictogram-card.component';
import { createStyles } from './message-strip.styles';

export interface StripItem {
  key: string;
  label: string;
  card: BoardCard;
}

export interface MessageStripProps {
  items: StripItem[];
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onClear: () => void;
}

/** The sentence being built: tap a picture to remove it, arrows to reorder. No dragging needed. */
export function MessageStrip({ items, onRemove, onMove, onClear }: MessageStripProps) {
  const styles = useStyles(createStyles);
  const t = useT();
  return (
    <View style={styles.strip} accessibilityLabel={t('stripLabel')}>
      {items.length === 0 ? (
        <Text style={styles.empty}>{t('stripEmpty')}</Text>
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator>
          {items.map((item, index) => (
            <View key={item.key} style={styles.item}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('removeItem', { label: item.label })}
                accessibilityHint={t('removeHint')}
                onPress={() => onRemove(index)}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <CardImage card={item.card} size={44} />
                <Text style={styles.chipLabel} numberOfLines={2}>
                  {item.label}
                </Text>
                <Text style={styles.remove}>✕</Text>
              </Pressable>
              <View style={styles.moves}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('moveLeftOf', { label: item.label })}
                  disabled={index === 0}
                  hitSlop={6}
                  onPress={() => onMove(index, -1)}
                  style={[styles.move, index === 0 && styles.hidden]}
                >
                  <Text style={styles.moveText}>◀</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('moveRightOf', { label: item.label })}
                  disabled={index === items.length - 1}
                  hitSlop={6}
                  onPress={() => onMove(index, 1)}
                  style={[styles.move, index === items.length - 1 && styles.hidden]}
                >
                  <Text style={styles.moveText}>▶</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      {items.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('clearAll')}
          onPress={onClear}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
        >
          <Text style={styles.clearText}>✕ {t('clearAll')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
