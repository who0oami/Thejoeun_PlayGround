import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UiIcon } from '@/components/ui-icon';
import { BottomNavigation } from '@/components/bottom-navigation';
import { ScreenStatus } from '@/components/screen-status';
import { filterMenu } from '@/domain/menu-filter';
import { MenuCard } from '@/components/menu-card';
import { palette } from '@/constants/design';
import { useCart } from '@/context/cart-context';
import { useMenu } from '@/hooks/use-menu';
import type { MenuCategory } from '@/types/menu';

const categories: { label: string; value: MenuCategory | 'all' }[] = [
  { label: '전체', value: 'all' }, { label: '커피', value: 'coffee' },
  { label: '논커피', value: 'noncoffee' }, { label: '베이커리', value: 'bakery' },
];

export default function MenuScreen() {
  const { items, loading, error, retry } = useMenu();
  const { count } = useCart();
  const [category, setCategory] = useState<MenuCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => filterMenu(items, category, search), [category, items, search]);

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <ScrollView style={styles.body} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>cup<Text style={styles.brandAnd}>&</Text>go<Text style={styles.brandDot}>.</Text></Text>
          
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="장바구니 열기" onPress={() => router.push('/cart')}
          style={styles.bag}>
          <UiIcon name="bag" />
          {count > 0 && <View style={styles.bagBadge}><Text style={styles.bagCount}>{count}</Text></View>}
        </Pressable>
      </View>

      <View style={styles.store}>
        <View style={styles.storeMark}><UiIcon name="cup" size={25} color={palette.primaryDark} /></View>
        <View style={{flex:1, gap:4}}>
          <Text style={styles.storeName}>컵앤고 강남점</Text>
          <Text style={styles.location}>서울 강남구 · 매장 픽업</Text>
        </View>
        <Text style={styles.pickup}>픽업 주문</Text>
      </View>
      <View style={styles.searchBox}>
        <UiIcon name="search" size={20} color={palette.subtext} />
        <TextInput value={search} onChangeText={setSearch} placeholder="메뉴명 검색"
          placeholderTextColor={palette.subtext} returnKeyType="search" style={styles.searchInput}
          accessibilityLabel="메뉴 검색" />
        {!!search && <Pressable accessibilityRole="button" accessibilityLabel="검색어 지우기" onPress={() => setSearch('')} hitSlop={10}><UiIcon name="close" size={18} color={palette.subtext} /></Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categories.map((option) => <Pressable key={option.value} accessibilityRole="button"
          accessibilityState={{ selected: category === option.value }} onPress={() => setCategory(option.value)}
          style={[styles.chip, category === option.value && styles.activeChip]}>
          <Text style={[styles.chipLabel, category === option.value && styles.activeChipLabel]}>{option.label}</Text>
        </Pressable>)}
      </ScrollView>

      {loading ? <ScreenStatus kind="loading" title="오늘의 메뉴를 준비하고 있어요..." />
        : error ? <ScreenStatus kind="error" title="메뉴를 불러오지 못했어요" message="잠시 후 다시 시도해 주세요." action={{ label: '다시 시도하기', onPress: retry }} />
        : filtered.length === 0 ? <ScreenStatus kind="empty" title={items.length ? '검색 결과가 없어요' : '등록된 메뉴가 없어요'}
          action={items.length ? { label: '검색 초기화', onPress: () => { setSearch(''); setCategory('all'); } } : { label: '다시 불러오기', onPress: retry }} />
        : <>
          {category === 'all' && !search.trim() && items.some(item => item.badge === 'BEST' || item.badge === 'POPULAR') &&
            <View style={styles.featureSection}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>추천 메뉴</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featureList}>
                {items.filter(item => item.badge === 'BEST' || item.badge === 'POPULAR').map(item =>
                  <MenuCard key={item.id} item={item} featured onPress={() => router.push({ pathname: '/menu/[id]', params: { id: item.id } })} />)}
              </ScrollView>
            </View>}
          <View style={styles.listHeading}><Text accessibilityRole="header" style={styles.sectionTitle}>{search.trim() ? '검색 결과' : category === 'all' ? '전체 메뉴' : categories.find(c => c.value === category)?.label}</Text><Text style={styles.location}>{filtered.length}개</Text></View>
          <View>{filtered.map((item) => <MenuCard key={item.id} item={item}
            onPress={() => router.push({ pathname: '/menu/[id]', params: { id: item.id } })} />)}</View>
        </>}
      <Text style={styles.disclaimer}>학습용 데모 서비스 · 실제 주문 및 결제는 진행되지 않아요.</Text>
    </ScrollView>
    <BottomNavigation />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  body: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, maxWidth: 600, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  brand: { color: palette.primaryDark, fontSize: 27, fontWeight: '700', letterSpacing: -1.2 },
  brandAnd: { color: palette.primaryDark }, brandDot: { color: palette.primaryDark },
  location: { color: palette.subtext, fontSize: 13, lineHeight: 19 },
  bag: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  bagBadge: { position: 'absolute', top: 0, right: 0, height: 18, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center' },
  bagCount: { fontSize: 10, color: '#fff', fontWeight: '600' },
  store: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.line, marginBottom: 20 },
  storeMark: { width: 48, height: 48, backgroundColor: palette.mint, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  storeName: { color: palette.text, fontWeight: '700', fontSize: 16 },
  pickup: { color: palette.primaryDark, fontSize: 12, fontWeight: '600' },
  searchBox: { flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: 8, gap: 10, backgroundColor: palette.muted, marginBottom: 12, paddingHorizontal: 14 },
  searchInput: { flex: 1, height: '100%', fontSize: 15, color: palette.text },
  chips: { gap: 24, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  chip: { paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeChip: { borderBottomColor: palette.primaryDark },
  chipLabel: { fontSize: 15, fontWeight: '500', color: palette.subtext },
  activeChipLabel: { color: palette.primaryDark, fontWeight: '700' },
  featureSection: { marginTop: 24, marginBottom: 12, gap: 14 },
  featureList: { gap: 14, paddingBottom: 8 },
  sectionTitle: { color: palette.text, fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -.4 },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 2 },
  disclaimer: { textAlign: 'center', color: palette.subtext, fontSize: 12, paddingTop: 24 },
});
