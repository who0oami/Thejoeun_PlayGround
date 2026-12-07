import { Text,StyleSheet } from 'react-native';
import { palette } from '@/constants/design';
import type { OrderStatus } from '@/services/cart-api';
export const orderLabels: Record<OrderStatus,string>={demo_placed:'주문 접수',preparing:'제조 중',ready:'픽업 준비 완료',completed:'픽업 완료',cancelled:'주문 취소'};
export function OrderStatusBadge({status}:{status:OrderStatus}){
 return <Text style={[styles.badge,status==='cancelled'&&styles.cancel]}>{orderLabels[status]??'상태 확인 중'}</Text>;
}
const styles=StyleSheet.create({badge:{color:palette.primaryDark,backgroundColor:palette.mint,padding:8,borderRadius:8,overflow:'hidden',fontWeight:'800',fontSize:12,alignSelf:'flex-start'},cancel:{color:palette.error,backgroundColor:'#FBE9E6'}});