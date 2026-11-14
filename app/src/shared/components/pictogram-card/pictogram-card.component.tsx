import { Image, Pressable, Text, View } from 'react-native';

import { devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useStyles, useTheme } from '../../../core/theme';
import type { BoardCard } from '../../../data/board';
import { createStyles } from './pictogram-card.styles';

export interface PictogramCardProps {
  card: BoardCard;
  label: string;
  size: number;
  onPress: () => void;
  hint?: string;
  /** Shows a star marker (favourites edit mode). */
  marked?: boolean;
  markLabel?: string;
  /** Override the category colour (e.g. favourites row). */
  tone?: 'favorites';
  /** Dev remote-control id (also the testID). Defaults to `card-<card id>`. */
  devId?: string;
}

export function CardImage({ card, size }: { card: Pick<BoardCard, 'image' | 'photoUri'>; size: number }) {
  const styles = useStyles(createStyles);
  const source = card.photoUri ? { uri: card.photoUri } : card.image;
  if (!source) return <View style={[styles.imagePlaceholder, { width: size, height: size }]} />;
  return (
    <Image
      source={source}
      style={[card.photoUri ? styles.photo : styles.image, { width: size, height: size }]}
      resizeMode={card.photoUri ? 'cover' : 'contain'}
      accessibilityIgnoresInvertColors
      accessible={false}
    />
  );
}

/** One big pictogram button. Picture + word, category colour, no animation. */
export function PictogramCard({ card, label, size, onPress, hint, marked, markLabel, tone, devId }: PictogramCardProps) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const colours = theme.category[tone ?? card.category];
  const id = devId ?? `card-${card.id}`;
  useDevControl(id, { kind: 'card', label, onPress, value: marked ? 'marked' : undefined });
  return (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={marked && markLabel ? `${label}, ${markLabel}` : label}
      accessibilityHint={hint}
      onPress={() => {
        devTouched(id);
        onPress();
      }}
      style={({ pressed }) => [
        styles.card,
        { width: size, backgroundColor: colours.bg, borderColor: colours.accent },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.imageBox}>
        <CardImage card={card} size={Math.round(size * 0.62)} />
      </View>
      <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      {marked ? (
        <View style={[styles.mark, { borderColor: colours.accent }]} accessible={false}>
          <Text style={styles.markText}>★</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
