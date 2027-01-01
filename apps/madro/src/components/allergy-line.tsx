import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

/**
 * Linjen om allergier på dagens ret: et flueben, når retten passer til alle,
 * ellers en advarsel. Ikonet bærer betydningen sammen med farven, ikke farven alene.
 */
export function AllergyLine({ safe, text, center }: { safe: boolean; text: string; center?: boolean }) {
  return (
    <View style={[styles.row, center && styles.center]}>
      <Icon name={safe ? 'check' : 'alert'} size={18} weight={2.4} color={safe ? 'leaf' : 'bad'} />
      <ThemedText type="sub" themeColor={safe ? 'leaf' : 'bad'} style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  center: {
    justifyContent: 'center',
  },
  text: {
    fontWeight: '600',
    flexShrink: 1,
  },
});
