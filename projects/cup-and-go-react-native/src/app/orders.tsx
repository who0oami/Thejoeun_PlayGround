import { router,useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList,Pressable,ScrollView,StyleSheet,Text,View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomNavigation } from '@/components/bottom-navigation';
import { ScreenStatus } from '@/components/screen-status';
import { OrderStatusBadge,orderLabels } from '@/components/order-status';
import { money,palette } from '@/constants/design';
import { useOrders } from '@/hooks/use-orders';
import { paymentLabels,type OrderStatus } from '@/services/cart-api';
const steps:OrderStatus[]=['demo_placed','preparing','ready','completed'];
export default function OrdersScreen(){
 const {orderId}=useLocalSearchParams<{orderId?:string}>();
 const [selected,setSelected]=useState<string|null>(orderId??null);
 const {orders,loading,error,retry}=useOrders();
 const order=orders.find(x=>x.id===selected);
 return <SafeAreaView style={styles.safe} edges={['top','bottom']}>
 <View style={styles.row}><Text style={styles.title}>{selected?'주문 상세':'주문 내역'}</Text>{selected&&<Pressable accessibilityRole="button" onPress={()=>setSelected(null)}><Text style={styles.link}>목록으로</Text></Pressable>}</View>
 <View style={styles.body}>
 {loading?<ScreenStatus kind="loading" title="주문을 확인하는 중..."/>:error?<ScreenStatus kind="error" title="주문 정보를 확인하지 못했어요" action={{label:'다시 시도',onPress:retry}}/>:selected&&!order?<ScreenStatus kind="empty" title="주문을 찾을 수 없어요" action={{label:'목록으로',onPress:()=>setSelected(null)}}/>:order?<ScrollView style={styles.body} contentContainerStyle={styles.list}>
 <View style={styles.hero}><Text style={styles.white}>주문번호</Text><Text style={styles.number}>{order.id.slice(0,8).toUpperCase()}</Text><OrderStatusBadge status={order.status}/></View>
 <View style={styles.card}><Text style={styles.name}>주문 진행 상태</Text>{order.status==='cancelled'?<><Text style={styles.cancel}>매장에서 주문을 취소했어요.</Text><Text>{order.cancelReason??'매장에 문의해 주세요.'}</Text></>:steps.map((step,i)=><Text key={step} style={i<=steps.indexOf(order.status)?styles.name:styles.muted}>{i<=steps.indexOf(order.status)?'●':'○'}  {orderLabels[step]}</Text>)}<Text style={styles.muted}>상태는 자동으로 갱신돼요. 취소는 매장에 문의해 주세요.</Text></View>
 <View style={styles.card}><Text style={styles.name}>주문 상품</Text>{order.lines.map(line=><View style={styles.line} key={line.item.id}><Text style={styles.item}>{line.item.name} × {line.quantity}</Text><Text>{money(line.item.price*line.quantity)}</Text></View>)}<Text style={styles.name}>총 주문 금액 {money(order.subtotal)}</Text><Text style={styles.muted}>실제 결제는 진행되지 않아요.</Text></View>
 {order.payment&&<View style={styles.card}><Text style={styles.name}>모의 결제 영수증</Text><Text style={styles.name}>{order.payment.status==='refunded'?'환불 완료':'결제 완료'}</Text><Text>결제 수단: {paymentLabels[order.payment.method]}</Text><Text>결제 금액: {money(order.payment.amount)}</Text><Text selectable style={styles.muted}>결제번호: {order.payment.id}</Text><Text style={styles.muted}>{new Date(order.payment.paidAt).toLocaleString('ko-KR')}</Text>{order.payment.status==='refunded'&&<><Text>환불 금액: {money(order.payment.refundAmount??0)}</Text><Text selectable style={styles.muted}>환불번호: {order.payment.refundId}</Text><Text style={styles.muted}>{order.payment.refundedAt?new Date(order.payment.refundedAt).toLocaleString('ko-KR'):''}</Text></>}<Text style={styles.muted}>실제 금융 거래가 아닌 테스트 영수증입니다.</Text></View>}
 <Pressable accessibilityRole="button" onPress={retry}><Text style={styles.link}>새로고침</Text></Pressable></ScrollView>:<FlatList style={styles.body} data={orders} keyExtractor={x=>x.id} contentContainerStyle={styles.list} ListEmptyComponent={<ScreenStatus kind="empty" title="아직 주문 내역이 없어요" action={{label:'메뉴 보러 가기',onPress:()=>router.replace('/')}}/>} renderItem={({item})=><Pressable accessibilityRole="button" style={styles.card} onPress={()=>setSelected(item.id)}><View style={styles.line}><Text style={styles.muted}>{new Date(item.createdAt).toLocaleString('ko-KR')}</Text><OrderStatusBadge status={item.status}/></View><Text style={styles.name}>{item.lines[0]?.item.name??'주문'}{item.lines.length>1?' 외 '+(item.lines.length-1)+'종':''}</Text><View style={styles.line}><Text style={styles.name}>{money(item.subtotal)}</Text><Text style={styles.link}>상세 보기 ›</Text></View></Pressable>}/>}
 </View>
 <BottomNavigation/></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:palette.background},body:{flex:1,minHeight:0},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:24},title:{fontSize:26,fontWeight:'700',color:palette.text},list:{paddingHorizontal:22,paddingBottom:24,gap:14},card:{backgroundColor:palette.card,borderWidth:1,borderColor:palette.line,borderRadius:12,padding:18,gap:12},line:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8},name:{fontSize:16,fontWeight:'600',color:palette.text},muted:{fontSize:12,color:palette.subtext,lineHeight:19},link:{color:palette.primaryDark,fontWeight:'600',paddingVertical:8},hero:{backgroundColor:palette.mint,padding:24,borderRadius:12,alignItems:'center',gap:10},white:{color:palette.subtext},number:{color:palette.primaryDark,fontSize:30,fontWeight:'700'},cancel:{color:palette.error,fontWeight:'600'},item:{flexShrink:1,color:palette.text}});