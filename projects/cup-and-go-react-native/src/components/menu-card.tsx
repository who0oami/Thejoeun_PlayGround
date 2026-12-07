import { Pressable, StyleSheet, Text, View } from 'react-native';
import { money, palette } from '@/constants/design';
import type { MenuItem } from '@/types/menu';
import { ProductVisual } from './product-visual';
import { UiIcon } from './ui-icon';

const badges: Record<string,string> = { BEST: '인기', POPULAR: '추천', NEW: '신메뉴' };
export function MenuCard({ item, onPress }: { item: MenuItem; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={item.name + ', ' + money(item.price) + ', 상세 보기'}
    onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
    <View style={[styles.image, { backgroundColor: item.background }]}>
      <ProductVisual item={item} size={72} />
    </View>
    <View style={styles.copy}>
      <View style={styles.badgeRow}>{item.badge && <Text style={styles.badge}>{badges[item.badge] ?? item.badge}</Text>}</View>
      <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
      <Text numberOfLines={2} style={styles.description}>{item.description}</Text>
      <View style={styles.bottom}><Text style={styles.price}>{money(item.price)}</Text><View style={styles.add}><UiIcon name="plus" size={18} color={palette.primary} /></View></View>
    </View>
  </Pressable>;
}
const styles = StyleSheet.create({
  card: { width: '48%', marginBottom: 20, backgroundColor: palette.card, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: palette.line },
  image: { height: 118, justifyContent: 'center', alignItems: 'center' },
  copy: { padding: 12, gap: 6 }, badgeRow: { minHeight: 18 },
  badge: { color: palette.primary, fontWeight: '600', fontSize: 11 },
  name: { color: palette.text, fontSize: 15, lineHeight: 21, fontWeight: '600', minHeight: 42 },
  description: { color: palette.subtext, fontSize: 12, lineHeight: 18, minHeight: 36 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  price: { color: palette.text, fontSize: 15, fontWeight: '700' },
  add: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.line, borderRadius: 8 },
});
