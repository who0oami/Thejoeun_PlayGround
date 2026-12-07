import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { palette } from '@/constants/design';
import { useCart } from '@/context/cart-context';

export function BottomNavigation() {
  const pathname = usePathname();
  const { count } = useCart();
  const onCart = pathname === '/cart';
  const onOrders = pathname === '/orders';
  return <View style={styles.root}>
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: !onCart && !onOrders }}
      onPress={() => router.replace('/')} style={styles.tab}>
      <Text style={styles.icon}>⌂</Text>
      <Text style={[styles.label, !onCart && !onOrders && styles.active]}>메뉴</Text>
    </Pressable>
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: onCart }}
      onPress={() => router.push('/cart')} style={styles.tab}>
      <View><Text style={styles.icon}>▢</Text>
        {count > 0 && <View style={styles.dot}><Text style={styles.count}>{count}</Text></View>}
      </View>
      <Text style={[styles.label, onCart && styles.active]}>장바구니</Text>
    </Pressable>
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: onOrders }} onPress={() => router.replace('/orders')} style={styles.tab}><Text style={styles.icon}>≡</Text><Text style={[styles.label,onOrders && styles.active]}>주문 내역</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  root: { height: 67, flexShrink: 0, marginTop: 'auto', paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: palette.line },
  tab: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  icon: { fontSize: 28, color: palette.primaryDark, lineHeight: 31 },
  label: { marginTop: 2, color: palette.subtext, fontSize: 11, fontWeight: '600' },
  active: { color: palette.primaryDark, fontWeight: '900' },
  dot: { position: 'absolute', right: -11, top: -4, minWidth: 18, height: 18,
    paddingHorizontal: 4, backgroundColor: palette.accent, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center' },
  count: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
});
