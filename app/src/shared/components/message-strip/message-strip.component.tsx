import { Pressable, ScrollView, Text, View } from 'react-native';

import { devTouched, useDevControl } from '../../../core/dev/dev-registry';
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

/** One picked card. Dev ids: `strip-remove-<index>`, `strip-left-<index>`, `strip-right-<index>`. */
function StripChip({ item, index, count, onRemove, onMove }: { item: StripItem; index: number; count: number } & Pick<MessageStripProps, 'onRemove' | 'onMove'>) {
  const styles = useStyles(createStyles);
  const t = useT();
  const first = index === 0;
  const last = index === count - 1;
  const remove = () => onRemove(index);
  const left = () => onMove(index, -1);
  const right = () => onMove(index, 1);
  useDevControl(`strip-remove-${index}`, { kind: 'chip', label: item.label, onPress: remove });
  useDevControl(`strip-left-${index}`, { kind: 'button', label: t('moveLeftOf', { label: item.label }), onPress: left, disabled: first });
  useDevControl(`strip-right-${index}`, { kind: 'button', label: t('moveRightOf', { label: item.label }), onPress: right, disabled: last });
  return (
    <View style={styles.item}>
      <Pressable
        testID={`strip-remove-${index}`}
        accessibilityRole="button"
        accessibilityLabel={t('removeItem', { label: item.label })}
        accessibilityHint={t('removeHint')}
        onPress={() => {
          devTouched(`strip-remove-${index}`);
          remove();
        }}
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
          testID={`strip-left-${index}`}
          accessibilityRole="button"
          accessibilityLabel={t('moveLeftOf', { label: item.label })}
          disabled={first}
          hitSlop={6}
          onPress={() => {
            devTouched(`strip-left-${index}`);
            left();
          }}
          style={[styles.move, first && styles.hidden]}
        >
          <Text style={styles.moveText}>◀</Text>
        </Pressable>
        <Pressable
          testID={`strip-right-${index}`}
          accessibilityRole="button"
          accessibilityLabel={t('moveRightOf', { label: item.label })}
          disabled={last}
          hitSlop={6}
          onPress={() => {
            devTouched(`strip-right-${index}`);
            right();
          }}
          style={[styles.move, last && styles.hidden]}
        >
          <Text style={styles.moveText}>▶</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The sentence being built: tap a picture to remove it, arrows to reorder. No dragging needed. */
export function MessageStrip({ items, onRemove, onMove, onClear }: MessageStripProps) {
  const styles = useStyles(createStyles);
  const t = useT();
  useDevControl(items.length > 0 ? 'strip-clear' : undefined, { kind: 'button', label: t('clearAll'), onPress: onClear });
  return (
    <View style={styles.strip} accessibilityLabel={t('stripLabel')}>
      {items.length === 0 ? (
        <Text style={styles.empty}>{t('stripEmpty')}</Text>
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator>
          {items.map((item, index) => (
            <StripChip key={item.key} item={item} index={index} count={items.length} onRemove={onRemove} onMove={onMove} />
          ))}
        </ScrollView>
      )}
      {items.length > 0 ? (
        <Pressable
          testID="strip-clear"
          accessibilityRole="button"
          accessibilityLabel={t('clearAll')}
          onPress={() => {
            devTouched('strip-clear');
            onClear();
          }}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
        >
          <Text style={styles.clearText}>✕ {t('clearAll')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
