import {useState} from 'react';
import {router} from 'expo-router';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth} from '@/context/auth-context';
import {useCart} from '@/context/cart-context';
import {BottomNavigation} from '@/components/bottom-navigation';
import {palette} from '@/constants/design';
export default function Profile(){
 const {session,logout}=useAuth();const {busy}=useCart();const [notice,setNotice]=useState(''),[working,setWorking]=useState(false);
 async function exit(){if(working||busy)return;setWorking(true);try{await logout();}catch(e){setNotice(e instanceof Error?e.message:'로그아웃에 실패했어요.');}finally{setWorking(false);}}
 return <SafeAreaView style={styles.safe}><View style={styles.body}><Text style={styles.title}>마이페이지</Text><View style={styles.card}><Text style={styles.name}>{session?.user.name} 님</Text><Text style={styles.muted}>{session?.user.email}</Text><Text style={styles.muted}>가입일 {session?.user.createdAt.slice(0,10)}</Text></View><Pressable style={styles.row} onPress={()=>router.push('/orders')} accessibilityRole="button"><Text style={styles.text}>주문 내역</Text><Text>›</Text></Pressable><Pressable style={styles.row} disabled={working||busy} onPress={()=>void exit()} accessibilityRole="button"><Text style={styles.logout}>{working?'처리 중…':'로그아웃'}</Text><Text>›</Text></Pressable>{!!notice&&<Text accessibilityRole="alert" style={styles.muted}>{notice}</Text>}</View><BottomNavigation/></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:palette.background},body:{flex:1,padding:24,gap:16},title:{fontSize:26,fontWeight:'700',color:palette.text},card:{backgroundColor:palette.mint,padding:20,borderRadius:12,gap:8},name:{fontSize:21,fontWeight:'700',color:palette.text},muted:{color:palette.subtext,fontSize:14},row:{flexDirection:'row',justifyContent:'space-between',paddingVertical:18,borderBottomWidth:1,borderColor:palette.line},text:{fontSize:16,color:palette.text},logout:{fontSize:16,color:palette.primaryDark,fontWeight:'600'}});
