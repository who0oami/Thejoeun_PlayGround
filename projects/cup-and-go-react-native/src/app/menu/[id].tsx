import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UiIcon } from '@/components/ui-icon';
import { ProductVisual } from '@/components/product-visual';
import { ScreenStatus } from '@/components/screen-status';
import { PrimaryButton } from '@/components/primary-button';
import { QuantityStepper } from '@/components/quantity-stepper';
import { money, palette } from '@/constants/design';
import { useCart } from '@/context/cart-context';
import { useMenu } from '@/hooks/use-menu';

export default function MenuDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, loading, error, retry } = useMenu();
  const { add, busy, loading: cartLoading, error: cartError, clearError, retry: retryCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const item = items.find((entry) => entry.id === id);

  const goBack = () => router.canGoBack() ? router.back() : router.replace('/catalog');

  return <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
    <View style={styles.topRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="메뉴로 돌아가기" style={styles.back}
        onPress={goBack}><UiIcon name="back" /></Pressable>
      <Text style={styles.topTitle}>메뉴 상세</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="장바구니로 이동" style={styles.back}
        onPress={() => router.push('/cart')}><UiIcon name="bag" /></Pressable>
    </View>
    {loading ? <ScreenStatus kind="loading" title="메뉴를 확인하고 있어요..." />
      : error ? <ScreenStatus kind="error" title="메뉴를 확인할 수 없어요" message="잠시 후 다시 시도해 주세요." action={{ label: '다시 시도하기', onPress: retry }} />
      : !item ? <ScreenStatus kind="empty" title="요청하신 메뉴가 존재하지 않아요" action={{ label: '메뉴로 돌아가기', onPress: goBack }} />
      : <>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.visual}>
            <ProductVisual item={item} size={300} wide />
          </View>
          <View style={styles.section}>
            {item.badge && <Text style={styles.productBadge}>{item.badge === 'BEST' ? '인기' : item.badge === 'POPULAR' ? '추천' : '신메뉴'}</Text>}
            <Text style={styles.title}>{item.name}</Text>
            <Text style={styles.english}>{item.englishName}</Text>
            <Text style={styles.price}>{money(item.price)}</Text>
            <Text style={styles.description}>{item.description}</Text>
            <View style={styles.divider} />
            <View style={styles.choiceRow}>
              <View><Text style={styles.choiceTitle}>수량 선택</Text>
                <Text style={styles.choiceSubtitle}>한 번에 최대 20개까지 담을 수 있어요.</Text></View>
              <QuantityStepper value={quantity} onChange={setQuantity} />
            </View>
            <View style={styles.tip}><UiIcon name="receipt" size={20} color={palette.primary} />
              <View style={{ flex: 1 }}><Text style={styles.tipTitle}>픽업 안내</Text>
                <Text style={styles.tipCopy}>실제 결제는 진행되지 않아요.</Text></View></View>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          {cartError && <><Text accessibilityRole="alert" style={styles.apiError}>장바구니를 확인하지 못했어요. 다시 시도해 주세요.</Text><Pressable disabled={busy || cartLoading} accessibilityRole="button" onPress={() => { void retryCart(); }}><Text style={styles.retryText}>장바구니 다시 불러오기</Text></Pressable></>}
          <PrimaryButton label={busy ? '장바구니에 담는 중...' : '장바구니에 담기'}
            secondaryLabel={money(item.price * quantity)} disabled={cartLoading || busy}
            onPress={() => { clearError(); void (async () => {
              if (await add(item, quantity)) router.push('/cart');
            })(); }} />
        </View>
      </>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  topRow: { marginHorizontal: 22, height: 61, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 39, height: 39, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1,
    borderColor: palette.line, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 31, lineHeight: 35, color: palette.text },
  cartIcon: { fontSize: 24, color: palette.text },
  topTitle: { color: palette.text, fontSize: 15, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 26 },
  muted: { color: palette.subtext, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  errorEmoji: { fontSize: 44 },
  retry: { backgroundColor: palette.mint, paddingVertical: 13, paddingHorizontal: 23, borderRadius: 14 },
  retryText: { color: palette.primaryDark, fontWeight: '600' },
  content: { paddingHorizontal: 23, paddingBottom: 25, width: '100%', maxWidth: 560, alignSelf: 'center' },
  visual: { height: 300, backgroundColor: '#F5F4F0', borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginTop: 12 },
  visualCircle: { position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: '#FFFFFF', opacity: 0.28 },
  badge: { position: 'absolute', top: 20, left: 20, backgroundColor: '#FFFFFF',
    color: palette.primaryDark, fontWeight: '700', fontSize: 10, letterSpacing: 1,
    paddingHorizontal: 13, paddingVertical: 8, overflow: 'hidden', borderRadius: 11 },
  emoji: { fontSize: 124 },
  section: { paddingTop: 18 },
  productBadge: { alignSelf:'flex-start', backgroundColor:palette.butter, color:'#49381A', paddingHorizontal:9, paddingVertical:4, borderRadius:10, overflow:'hidden', fontSize:11, fontWeight:'700', marginBottom:9 },
  eyebrow: { color: palette.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: palette.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.4, marginTop: 0 },
  price: { color: palette.text, fontSize: 20, fontWeight: '700', marginTop: 14 },
  english: { color: palette.subtext, fontSize: 14, marginTop: 5 },
  description: { color: '#686460', fontSize: 14, lineHeight: 24, marginTop: 14 },
  divider: { height: 1, backgroundColor: palette.line, marginVertical: 25 },
  choiceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  choiceTitle: { color: palette.text, fontSize: 15, fontWeight: '800' },
  choiceSubtitle: { color: palette.subtext, fontSize: 12, marginTop: 6 },
  tip: { flexDirection: 'row', gap: 14, marginTop: 24, padding: 16, borderRadius: 10,
    backgroundColor: palette.mint, alignItems: 'flex-start' },
  tipIcon: { color: palette.primary, fontSize: 23 },
  tipTitle: { color: palette.primaryDark, fontSize: 13, fontWeight: '700' },
  tipCopy: { color: '#686460', fontSize: 13, marginTop: 5, lineHeight: 18 },
  apiError: { color: '#B23A3A', paddingVertical: 8, fontSize: 12 },
  footer: { paddingHorizontal: 23, paddingTop: 13, paddingBottom: 10, backgroundColor: '#FFFFFF',
    borderTopColor: palette.line, borderTopWidth: 1 },
});
