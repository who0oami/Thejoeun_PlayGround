import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNavigation } from '@/components/bottom-navigation';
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
  const filtered = useMemo(() => items.filter((item) =>
    (category === 'all' || item.category === category) &&
    `${item.name} ${item.englishName}`.toLowerCase().includes(search.trim().toLowerCase()),
  ), [category, items, search]);

  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={styles.topRow}>
        <View>
          <Text style={styles.brand}>cup<Text style={styles.brandAnd}>&</Text>go<Text style={styles.brandDot}>.</Text></Text>
          <Text style={styles.location}>⌁  서울 강남구  ·  픽업 주문</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="장바구니 열기" onPress={() => router.push('/cart')}
          style={styles.bag}>
          <Text style={styles.bagIcon}>▢</Text>
          {count > 0 && <View style={styles.bagBadge}><Text style={styles.bagCount}>{count}</Text></View>}
        </Pressable>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.eyebrow}>YOUR DAILY COFFEE MOMENT</Text>
          <Text style={styles.heroTitle}>기다림 없이,{"\n"}커피는 여유롭게.</Text>
          <Text style={styles.heroSub}>한 잔의 행복을 미리 준비해둘게요.</Text>
        </View>
        <View style={styles.heroCircle}><Text style={styles.heroEmoji}>☕</Text></View>
        <View style={styles.heroLine} />
      </View>

      <View style={styles.sectionIntro}>
        <View><Text style={styles.sectionEyebrow}>FIND YOUR FAVORITE</Text>
          <Text style={styles.sectionTitle}>오늘은 무엇을 마실까요?</Text></View>
        <Text style={styles.sectionDecoration}>✳</Text>
      </View>
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput value={search} onChangeText={setSearch} placeholder="메뉴를 검색해 보세요"
          placeholderTextColor="#A7B0A8" returnKeyType="search" style={styles.searchInput}
          accessibilityLabel="메뉴 검색" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {categories.map((option) => <Pressable key={option.value} accessibilityRole="button"
          accessibilityState={{ selected: category === option.value }} onPress={() => setCategory(option.value)}
          style={[styles.chip, category === option.value && styles.activeChip]}>
          <Text style={[styles.chipLabel, category === option.value && styles.activeChipLabel]}>{option.label}</Text>
        </Pressable>)}
      </ScrollView>

      {loading ? <View style={styles.status}><ActivityIndicator size="large" color={palette.primary} />
        <Text style={styles.statusText}>오늘의 메뉴를 준비하고 있어요...</Text></View>
        : error ? <View style={styles.statusCard}>
          <Text style={styles.statusEmoji}>☁️</Text>
          <Text style={styles.statusTitle}>메뉴를 불러오지 못했어요</Text>
          <Text style={styles.statusText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
            <Text style={styles.retryText}>다시 시도하기  ↻</Text>
          </Pressable>
        </View>
        : filtered.length === 0 ? <View style={styles.status}>
          <Text style={styles.statusEmoji}>🔎</Text>
          <Text style={styles.statusText}>검색 결과가 없어요. 다른 메뉴를 찾아보세요.</Text>
        </View>
        : <View style={styles.grid}>{filtered.map((item) => <MenuCard key={item.id} item={item}
          onPress={() => router.push({ pathname: '/menu/[id]', params: { id: item.id } })} />)}</View>}
      <Text style={styles.disclaimer}>학습용 데모 서비스 · 실제 주문 및 결제는 진행되지 않아요.</Text>
    </ScrollView>
    <BottomNavigation />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { paddingHorizontal: 23, paddingTop: 18, paddingBottom: 20, maxWidth: 560,
    width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  brand: { color: palette.primaryDark, fontSize: 30, fontWeight: '900', letterSpacing: -2 },
  brandAnd: { color: palette.accent }, brandDot: { color: palette.accent },
  location: { color: palette.subtext, fontSize: 11, fontWeight: '600', marginTop: 1 },
  bag: { width: 45, height: 45, borderRadius: 17, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderColor: palette.line, borderWidth: 1 },
  bagIcon: { fontSize: 26, color: palette.primaryDark },
  bagBadge: { position: 'absolute', top: -5, right: -4, height: 18, minWidth: 18,
    borderRadius: 9, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  bagCount: { fontSize: 10, color: '#FFFFFF', fontWeight: '900' },
  hero: { minHeight: 193, backgroundColor: palette.primaryDark, borderRadius: 25, overflow: 'hidden',
    padding: 23, marginBottom: 33, flexDirection: 'row', alignItems: 'center' },
  heroText: { flex: 1, zIndex: 1 },
  eyebrow: { color: '#BFD2C6', letterSpacing: 1.3, fontSize: 8, fontWeight: '800', marginBottom: 15 },
  heroTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', lineHeight: 31, letterSpacing: -0.8 },
  heroSub: { color: '#D6E2D9', fontSize: 10, marginTop: 12 },
  heroCircle: { backgroundColor: '#5D8069', width: 107, height: 107, borderRadius: 54,
    justifyContent: 'center', alignItems: 'center', marginRight: -6 },
  heroEmoji: { fontSize: 69 },
  heroLine: { position: 'absolute', bottom: -30, right: -42, width: 175, height: 175,
    borderRadius: 90, borderWidth: 1, borderColor: '#72907D' },
  sectionIntro: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 19 },
  sectionEyebrow: { fontSize: 9, color: palette.accent, fontWeight: '800', letterSpacing: 1.2 },
  sectionTitle: { color: palette.text, fontSize: 21, fontWeight: '900', marginTop: 6, letterSpacing: -0.6 },
  sectionDecoration: { fontSize: 27, color: palette.primary },
  searchBox: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 15,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line, marginBottom: 15, paddingHorizontal: 16 },
  searchIcon: { fontSize: 25, color: palette.primary, marginRight: 10 },
  searchInput: { flex: 1, height: '100%', fontSize: 13, color: palette.text },
  chips: { gap: 9, paddingBottom: 22 },
  chip: { paddingVertical: 10, paddingHorizontal: 17, borderRadius: 17, backgroundColor: '#EFF0EB' },
  activeChip: { backgroundColor: palette.primary },
  chipLabel: { fontSize: 12, fontWeight: '700', color: '#737C73' },
  activeChipLabel: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  status: { paddingVertical: 70, alignItems: 'center', gap: 14 },
  statusCard: { padding: 30, backgroundColor: '#FFFFFF', alignItems: 'center', borderRadius: 22, gap: 11 },
  statusEmoji: { fontSize: 40 },
  statusTitle: { fontWeight: '900', fontSize: 16, color: palette.text },
  statusText: { color: palette.subtext, fontSize: 12, textAlign: 'center', lineHeight: 21 },
  retryButton: { backgroundColor: palette.mint, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 13, marginTop: 10 },
  retryText: { color: palette.primaryDark, fontWeight: '800', fontSize: 13 },
  disclaimer: { textAlign: 'center', color: '#B1B6B0', fontSize: 10, paddingVertical: 9 },
});
