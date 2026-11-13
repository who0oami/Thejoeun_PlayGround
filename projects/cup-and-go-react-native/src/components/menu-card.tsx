import { Pressable, StyleSheet, Text, View } from 'react-native';
import { money, palette } from '@/constants/design';
import type { MenuItem } from '@/types/menu';

type Props = { item: MenuItem; onPress: () => void };

export function MenuCard({ item, onPress }: Props) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, ${money(item.price)}, 상세 보기`}
    onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.82 }]}>
    <View style={[styles.image, { backgroundColor: item.background }]}>
      {item.badge && <Text style={styles.badge}>{item.badge}</Text>}
      <Text style={styles.emoji}>{item.emoji}</Text>
    </View>
    <View style={styles.copy}>
      <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
      <Text numberOfLines={1} style={styles.english}>{item.englishName}</Text>
      <View style={styles.bottom}>
        <Text style={styles.price}>{money(item.price)}</Text>
        <Text style={styles.plus}>＋</Text>
      </View>
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: { width: '48%', marginBottom: 19, backgroundColor: '#FFFFFF', borderRadius: 22,
    overflow: 'hidden', borderWidth: 1, borderColor: '#F0F0EC' },
  image: { height: 150, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: '#FFFFFF',
    color: palette.primaryDark, overflow: 'hidden', paddingVertical: 5, paddingHorizontal: 8,
    borderRadius: 7, fontSize: 9, letterSpacing: 0.8, fontWeight: '900' },
  emoji: { fontSize: 62 },
  copy: { padding: 12, paddingTop: 14 },
  name: { color: palette.text, fontSize: 15, fontWeight: '800' },
  english: { color: palette.subtext, fontSize: 10, marginTop: 4 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  price: { color: palette.text, fontWeight: '800', fontSize: 14 },
  plus: { width: 28, height: 28, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center',
    backgroundColor: palette.mint, color: palette.primaryDark, borderRadius: 14, fontSize: 20 },
});
