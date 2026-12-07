import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UiIcon } from '@/components/ui-icon';
import { ProductVisual } from '@/components/product-visual';
import { BottomNavigation } from '@/components/bottom-navigation';
import { PrimaryButton } from '@/components/primary-button';
import { QuantityStepper } from '@/components/quantity-stepper';
import { money, palette } from '@/constants/design';
import {paymentLabels,type PaymentMethod,type PaymentScenario,type DemoOrder} from '@/services/cart-api';
import { useCart } from '@/context/cart-context';

export default function CartScreen() {
  const { lines, count, subtotal, changeQuantity, remove, clear, placeOrder,
    loading, busy, error, retry } = useCart();
  const [completedOrder,setCompletedOrder]=useState<DemoOrder|null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [method,setMethod]=useState<PaymentMethod>('card');
  const [scenario,setScenario]=useState<PaymentScenario>('success');

  if(completedOrder){
    const order=completedOrder,payment=order.payment;
    const cancelled=order.status==='cancelled'||payment?.status==='refunded';
    return <SafeAreaView style={styles.safe} edges={['top','bottom']}>
      <ScrollView style={styles.body} contentContainerStyle={styles.successContent}>
        <View style={styles.successMark}><UiIcon name="check" size={40} color={palette.primaryDark}/></View>
        <Text accessibilityRole="header" style={styles.successTitle}>{cancelled?'주문이 취소되었어요':payment?'결제가 완료되었어요!':'주문이 접수되었어요!'}</Text>
        <Text style={styles.successCopy}>{cancelled?'주문 내역에서 환불 정보를 확인해 주세요.':'주문이 정상적으로 접수되었어요. 매장에서 준비할게요.'}</Text>
        <Text style={styles.successAmount}>{money(payment?.amount??order.subtotal)}</Text>
        <View style={styles.successCard}>
          <View style={styles.receiptRow}><Text style={styles.muted}>주문번호</Text><Text style={styles.value}>{order.id.slice(0,8).toUpperCase()}</Text></View>
          {payment&&<View style={styles.receiptRow}><Text style={styles.muted}>결제 수단</Text><Text style={styles.value}>{paymentLabels[payment.method]}</Text></View>}
          <View style={styles.receiptRow}><Text style={styles.muted}>픽업 매장</Text><Text style={styles.value}>컵앤고 강남점</Text></View>
          <View style={styles.divider}/>
          {order.lines.map(line=><View key={line.item.id} style={styles.receiptRow}><Text style={[styles.value,{flexShrink:1}]}>{line.item.name} × {line.quantity}</Text><Text style={styles.value}>{money(line.item.price*line.quantity)}</Text></View>)}
        </View>
        <Text style={styles.note}>학습용 모의 결제 · 실제 돈이 결제되지 않았어요.</Text>
      </ScrollView>
      <View style={styles.successFooter}>
        <PrimaryButton label="결제 내역 보러 가기" onPress={()=>{setCompletedOrder(null);router.replace({pathname:'/orders',params:{orderId:order.id}});}}/>
        <Pressable accessibilityRole="button" style={styles.successSecondary} onPress={()=>{setCompletedOrder(null);router.replace('/catalog');}}><Text style={styles.goMenuTextSecondary}>메뉴 더 보기</Text></Pressable>
      </View>
    </SafeAreaView>;
  }
  return <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
    <View style={styles.heading}>
      <View>
        <Text style={styles.title}>장바구니 <Text style={styles.count}>({count})</Text></Text></View>
      {count > 0 && <Pressable accessibilityRole="button" accessibilityLabel="장바구니 전체 비우기"
        disabled={busy || loading} onPress={() => { void clear(); }}>
        <Text style={styles.clear}>전체 비우기</Text>
      </Pressable>}
    </View>

    {error && <View style={styles.errorBanner}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
      <Pressable accessibilityRole="button" disabled={busy || loading} onPress={() => void retry()}><Text style={styles.retry}>새로고침</Text></Pressable></View>}

    {loading ? <View style={styles.empty}><ActivityIndicator size="large" color={palette.primary} />
      <Text style={styles.emptySubtitle}>장바구니를 불러오는 중...</Text></View>
      : lines.length === 0 ? <View style={styles.empty}>
      <View style={styles.emptyCircle}><UiIcon name="bag" size={38} color={palette.primary} /></View>
      <Text style={styles.emptyTitle}>아직 담긴 메뉴가 없어요</Text>
      <Text style={styles.emptySubtitle}>메뉴를 선택해 장바구니에 담아 주세요.</Text>
      <Pressable accessibilityRole="button" onPress={() => { router.replace('/catalog'); }} style={styles.goMenu}>
        <Text style={styles.goMenuText}>메뉴 보기</Text>
      </Pressable>
    </View>
      : <>
        <ScrollView style={styles.body} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.pickupInfo}><UiIcon name="cup" color={palette.primary}/><View style={{flex:1}}><Text style={styles.pickupTitle}>매장 픽업 주문</Text><Text style={styles.pickupCopy}>컵앤고 강남점 · 학습용 주문</Text></View></View>
          {lines.map((line) => <View key={line.item.id} style={styles.line}>
            <View style={styles.image}>
              <ProductVisual item={line.item} size={76} />
            </View>
            <View style={styles.lineDetails}>
              <View style={styles.lineTitleRow}><Text numberOfLines={1} style={styles.itemName}>{line.item.name}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`${line.item.name} 제거`}
                  disabled={busy} onPress={() => { void remove(line.item.id); }}><UiIcon name="close" size={18} color={palette.subtext} /></Pressable></View>
              <Text style={styles.itemEnglish}>{line.item.englishName}</Text>
              <View style={styles.lineBottom}>
                <Text style={styles.itemPrice}>{money(line.item.price * line.quantity)}</Text>
                <QuantityStepper value={line.quantity} min={0} disabled={busy}
                  onChange={(next) => { void changeQuantity(line.item.id, next); }} />
              </View>
            </View>
          </View>)}
          <View style={styles.receipt}>
            <Text style={styles.sectionTitle}>주문 요약</Text>
            <View style={styles.receiptRow}><Text style={styles.muted}>상품 금액</Text><Text style={styles.value}>{money(subtotal)}</Text></View>
            <View style={styles.receiptRow}><Text style={styles.muted}>픽업 수수료</Text><Text style={styles.free}>무료</Text></View>
            <View style={styles.divider} />
            <View style={styles.receiptRow}><Text style={styles.totalLabel}>총 금액</Text>
              <Text style={styles.total}>{money(subtotal)}</Text></View>
          </View>
          <View style={styles.receipt}>
            <Text style={styles.sectionTitle}>결제 수단 (모의)</Text>
            {(['card','kakao','naver'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:method===value,disabled:busy||submitting}} disabled={busy||submitting} onPress={()=>setMethod(value)} style={[styles.paymentOption,method===value&&styles.paymentSelected]}><Text style={styles.value}>{method===value?'●':'○'}  {paymentLabels[value]}</Text></Pressable>)}
            <Text style={styles.sectionTitle}>결제 테스트</Text>
            {(['success','failure'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:scenario===value,disabled:busy||submitting}} disabled={busy||submitting} onPress={()=>setScenario(value)} style={[styles.paymentOption,scenario===value&&styles.paymentSelected]}><Text style={styles.value}>{scenario===value?'●':'○'}  {value==='success'?'결제 승인':'결제 거절 시뮬레이션'}</Text></Pressable>)}
          </View>
          <Text style={styles.note}>학습용 모의 결제입니다. 실제 돈이 결제되지 않으며 카드정보를 입력하지 않습니다.</Text>
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label={submitting ? '결제 처리 중...' : '모의 결제하기'}
            disabled={busy || loading || submitting} secondaryLabel={money(subtotal)}
            onPress={() => { void (async () => {
              setSubmitting(true);
              try {
                const order = await placeOrder(method,scenario,subtotal);
                if (order) setCompletedOrder(order);
              } finally { setSubmitting(false); }
            })(); }} />
        </View>
      </>}
    <BottomNavigation />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  successContent:{flexGrow:1,justifyContent:'center',alignItems:'center',padding:24,gap:14,maxWidth:560,width:'100%',alignSelf:'center'},successMark:{width:88,height:88,borderRadius:44,backgroundColor:palette.mint,justifyContent:'center',alignItems:'center'},successTitle:{fontSize:25,fontWeight:'700',color:palette.text,textAlign:'center'},successCopy:{fontSize:14,lineHeight:22,color:palette.subtext,textAlign:'center'},successAmount:{fontSize:32,fontWeight:'800',color:palette.primaryDark},successCard:{width:'100%',backgroundColor:palette.card,borderWidth:1,borderColor:palette.line,borderRadius:14,padding:18},successFooter:{padding:24,gap:10,borderTopWidth:1,borderTopColor:palette.line,backgroundColor:palette.card},successSecondary:{minHeight:48,alignItems:'center',justifyContent:'center'},goMenuTextSecondary:{color:palette.primaryDark,fontSize:14,fontWeight:'600'},
  safe: { flex: 1, backgroundColor: palette.background },
  heading: { paddingHorizontal: 25, paddingTop: 24, paddingBottom: 24,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  eyebrow: { color: palette.accent, fontSize: 12, fontWeight: '600', letterSpacing: 1.3, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', color: palette.text, letterSpacing: -1 },
  count: { fontSize: 18, color: palette.primary },
  errorBanner: { backgroundColor: '#FFF0EC', marginHorizontal: 22, marginBottom: 12,
    padding: 12, borderRadius: 12, gap: 7 },
  errorText: { color: '#A23A32', fontSize: 12 },
  retry: { color: palette.primaryDark, fontSize: 12, fontWeight: '600' },
  clear: { fontSize: 12, color: palette.subtext, textDecorationLine: 'underline' },
  empty: { flex: 1, paddingHorizontal: 26, justifyContent: 'center', alignItems: 'center' },
  emptyCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: palette.mint,
    alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  emptyEmoji: { fontSize: 61 }, emptyTitle: { color: palette.text, fontSize: 20, fontWeight: '700' },
  emptySubtitle: { color: palette.subtext, fontSize: 13, marginTop: 10, textAlign: 'center', lineHeight: 20 },
  goMenu: { marginTop: 27, backgroundColor: palette.primary, paddingVertical: 15, paddingHorizontal: 22, borderRadius: 15 },
  goMenuText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  body: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: 24, paddingBottom: 22, maxWidth: 560, width: '100%', alignSelf: 'center' },
  sectionTitle: { color: palette.text, fontSize: 16, fontWeight: '700', marginBottom: 19 },
  pickupInfo: { flexDirection:'row', alignItems:'center', gap:12, padding:14, backgroundColor:palette.mint, borderRadius:10, marginBottom:12 },
  pickupTitle: {fontSize:14,fontWeight:'700',color:palette.text}, pickupCopy:{fontSize:12,color:palette.subtext,marginTop:4},
  line: { backgroundColor: '#FFFFFF', paddingVertical: 18, flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.line },
  image: { width: 76, height: 82, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 48 },
  lineDetails: { flex: 1, paddingLeft: 15, paddingTop: 4, justifyContent: 'space-between' },
  lineTitleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  itemName: { color: palette.text, fontWeight: '600', fontSize: 14, flexShrink: 1 },
  itemEnglish: { color: palette.subtext, fontSize: 10 },
  delete: { color: palette.subtext, fontSize: 14, paddingHorizontal: 5 },
  lineBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemPrice: { color: palette.text, fontWeight: '600', fontSize: 14 },
  receipt: { marginTop: 21, backgroundColor: '#FFFFFF', paddingVertical: 12 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  muted: { color: palette.subtext, fontSize: 13 },
  value: { fontSize: 13, fontWeight: '700', color: palette.text },
  free: { color: palette.primary, fontSize: 13, fontWeight: '600' },
  divider: { height: 1, backgroundColor: palette.line, marginTop: 21, marginBottom: 4 },
  totalLabel: { color: palette.text, fontSize: 15, fontWeight: '700' },
  total: { color: palette.primaryDark, fontSize: 19, fontWeight: '700' },
  note: { color: palette.subtext, fontSize: 10, lineHeight: 17, textAlign: 'center', marginTop: 23 },
  paymentOption:{borderWidth:1,borderColor:palette.line,borderRadius:10,padding:14,marginBottom:10},paymentSelected:{borderColor:palette.primary,backgroundColor:palette.mint},
  footer: { backgroundColor: '#FFFFFF', paddingHorizontal: 23, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: palette.line },
});
