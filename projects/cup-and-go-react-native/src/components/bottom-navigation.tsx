import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { palette } from '@/constants/design';
import { useCart } from '@/context/cart-context';
import { UiIcon, type IconName } from './ui-icon';

const tabs = [
  { path: '/', label: '홈', icon: 'home' },
  { path: '/catalog', label: '메뉴', icon: 'cup' },
  { path: '/cart', label: '장바구니', icon: 'bag' },
  { path: '/orders', label: '주문 내역', icon: 'receipt' },
  { path: '/profile', label: 'MY', icon: 'user' },
] as const;
export function BottomNavigation() {
  const pathname = usePathname();
  const { count } = useCart();
  return <View style={styles.root}>
    {tabs.map(tab => {
      const active = pathname === tab.path;
      return <Pressable key={tab.path} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => { if (!active) router.replace(tab.path); }} style={styles.tab}>
        <View style={styles.iconWrap}><UiIcon name={tab.icon as IconName} color={active ? palette.primaryDark : palette.subtext} />
          {tab.path === '/cart' && count > 0 && <View style={styles.dot}><Text style={styles.count}>{count}</Text></View>}
        </View>
        <Text style={[styles.label, active && styles.active]}>{tab.label}</Text>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  root: { height: 64, flexShrink: 0, marginTop: 'auto', flexDirection: 'row', backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5 },
  iconWrap: { position: 'relative' },
  label: { color: palette.subtext, fontSize: 12, fontWeight: '400' },
  active: { color: palette.primaryDark, fontWeight: '700' },
  dot: { position: 'absolute', right: -10, top: -4, minWidth: 17, height: 17, paddingHorizontal: 4, backgroundColor: palette.primary, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  count: { color: '#FFFFFF', fontSize: 10, fontWeight: '600' },
});
