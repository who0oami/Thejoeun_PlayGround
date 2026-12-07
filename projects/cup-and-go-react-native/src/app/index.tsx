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
          <Text style={styles.location}>서울 강남구 · 픽업 주문</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="장바구니 열기" onPress={() => router.push('/cart')}
          style={styles.bag}>
          <UiIcon name="bag" />
          {count > 0 && <View style={styles.bagBadge}><Text style={styles.bagCount}>{count}</Text></View>}
        </Pressable>
      </View>

      <View style={styles.sectionIntro}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>메뉴</Text>
        <Text style={styles.sectionSubtitle}>원하는 메뉴를 골라 주문하세요.</Text>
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
        : <View style={styles.grid}>{filtered.map((item) => <MenuCard key={item.id} item={item}
          onPress={() => router.push({ pathname: '/menu/[id]', params: { id: item.id } })} />)}</View>}
      <Text style={styles.disclaimer}>학습용 데모 서비스 · 실제 주문 및 결제는 진행되지 않아요.</Text>
    </ScrollView>
    <BottomNavigation />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  body: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 23, paddingTop: 18, paddingBottom: 20, maxWidth: 560,
    width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 },
  brand: { color: palette.primaryDark, fontSize: 25, fontWeight: '700', letterSpacing: -1.2 },
  brandAnd: { color: palette.accent }, brandDot: { color: palette.accent },
  location: { color: palette.subtext, fontSize: 12, fontWeight: '400', marginTop: 4 },
  bag: { width: 45, height: 45, borderRadius: 12, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderColor: palette.line, borderWidth: 1 },
  bagIcon: { fontSize: 26, color: palette.primaryDark },
  bagBadge: { position: 'absolute', top: -5, right: -4, height: 18, minWidth: 18,
    borderRadius: 9, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  bagCount: { fontSize: 10, color: '#FFFFFF', fontWeight: '900' },
  sectionIntro: { marginBottom: 20, gap: 6 },
  sectionTitle: { color: palette.text, fontSize: 28, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  sectionSubtitle: { color: palette.subtext, fontSize: 14, lineHeight: 21 },
  searchBox: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 12, gap: 10,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line, marginBottom: 15, paddingHorizontal: 16 },
  searchIcon: { fontSize: 25, color: palette.primary, marginRight: 10 },
  searchInput: { flex: 1, height: '100%', fontSize: 15, color: palette.text },
  chips: { gap: 9, paddingBottom: 22 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, backgroundColor: palette.muted },
  activeChip: { backgroundColor: palette.primary },
  chipLabel: { fontSize: 14, fontWeight: '500', color: palette.subtext },
  activeChipLabel: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  status: { paddingVertical: 70, alignItems: 'center', gap: 14 },
  statusCard: { padding: 30, backgroundColor: '#FFFFFF', alignItems: 'center', borderRadius: 22, gap: 11 },
  statusEmoji: { fontSize: 40 },
  statusTitle: { fontWeight: '900', fontSize: 16, color: palette.text },
  statusText: { color: palette.subtext, fontSize: 12, textAlign: 'center', lineHeight: 21 },
  retryButton: { backgroundColor: palette.mint, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 13, marginTop: 10 },
  retryText: { color: palette.primaryDark, fontWeight: '800', fontSize: 13 },
  disclaimer: { textAlign: 'center', color: palette.subtext, fontSize: 12, paddingVertical: 9 },
});
