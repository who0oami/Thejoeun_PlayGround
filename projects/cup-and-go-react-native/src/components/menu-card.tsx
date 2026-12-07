import { Pressable, StyleSheet, Text, View } from 'react-native';
import { money, palette } from '@/constants/design';
import type { MenuItem } from '@/types/menu';
import { ProductVisual } from './product-visual';
const badges: Record<string,string> = { BEST: '인기', POPULAR: '추천', NEW: '신메뉴' };
export function MenuCard({ item, onPress, featured = false }: { item: MenuItem; onPress: () => void; featured?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={item.name + ', ' + money(item.price) + ', 상세 보기'}
    onPress={onPress} style={({ pressed }) => [featured ? styles.featured : styles.row, pressed && { opacity: .75 }]}>
    <ProductVisual item={item} size={featured ? 124 : 100} />
    <View style={styles.copy}>
      {!featured && item.badge && <Text style={styles.badge}>{badges[item.badge] ?? item.badge}</Text>}
      <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
      {!featured && <Text numberOfLines={2} style={styles.description}>{item.description}</Text>}
      <Text style={styles.price}>{money(item.price)}</Text>
    </View>
    {!featured && <Text style={styles.chevron}>›</Text>}
  </Pressable>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  featured: { width: 124, gap: 8 },
  copy: { flex: 1, minWidth: 0, gap: 5 },
  badge: { color: '#634512', backgroundColor: palette.butter, alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden', fontWeight: '600', fontSize: 11 },
  name: { color: palette.text, fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -.25 },
  description: { color: palette.subtext, fontSize: 13, lineHeight: 19 },
  price: { color: palette.text, fontSize: 15, fontWeight: '700', marginTop: 2 },
  chevron: { color: palette.subtext, fontSize: 25, paddingHorizontal: 2 },
});
