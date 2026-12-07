import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomNavigation } from '@/components/bottom-navigation';
import { UiIcon } from '@/components/ui-icon';
import { ProductVisual } from '@/components/product-visual';
import { heroImage } from '@/components/product-assets';
import { ScreenStatus } from '@/components/screen-status';
import { money, palette } from '@/constants/design';
import { useCart } from '@/context/cart-context';
import { useMenu } from '@/hooks/use-menu';

export default function HomeScreen() {
  const { items, loading, error, retry } = useMenu();
  const { count } = useCart();
  const picks = [...items].filter(i => i.badge === 'BEST' || i.badge === 'POPULAR').sort((a,b) => Number(b.id === 'latte') - Number(a.id === 'latte') || Number(b.id === 'croissant') - Number(a.id === 'croissant')).slice(0,2);
  return <SafeAreaView style={styles.safe} edges={['top','bottom']}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.brand}>cup&go.</Text>
        <Pressable style={styles.bag} accessibilityRole="button" accessibilityLabel="장바구니" onPress={() => router.push('/cart')}>
          <UiIcon name="bag" />{count > 0 && <View style={styles.count}><Text style={styles.countText}>{count}</Text></View>}
        </Pressable>
      </View>
      <View style={styles.hero}>
        <Image source={heroImage} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false}/>
        <View style={styles.heroCopy}>
          <Text style={styles.store}>컵앤고 강남점 · 픽업</Text>
          <Text style={styles.headline}>Good Coffee,{'\n'}Better Day</Text>
          <Text style={styles.tagline}>오늘도, 컵앤고와 함께.</Text>
          <Pressable style={styles.heroButton} accessibilityRole="button" onPress={() => router.push('/catalog')}><Text style={styles.heroButtonText}>메뉴 보러가기  ›</Text></Pressable>
        </View>
      </View>
      <View style={styles.section}>
        <View style={styles.sectionHeader}><Text style={styles.heading}>추천 메뉴</Text><Pressable accessibilityRole="button" onPress={() => router.push('/catalog')}><Text style={styles.more}>전체 보기  ›</Text></Pressable></View>
        {loading ? <ScreenStatus kind="loading" title="메뉴를 불러오는 중..." /> : error ? <ScreenStatus kind="error" title="메뉴를 불러오지 못했어요" action={{label:'다시 시도',onPress:retry}} /> : picks.length === 0 ? <ScreenStatus kind="empty" title="추천 메뉴가 없어요" /> :
          <View style={styles.picks}>{picks.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.name + ', ' + money(item.price)} style={styles.pick} onPress={() => router.push({pathname:'/menu/[id]',params:{id:item.id}})}>
            <View><ProductVisual item={item} size={170} wide/><Text style={styles.badge}>{item.badge === 'BEST' ? '인기' : '추천'}</Text></View>
            <Text style={styles.name} numberOfLines={2}>{item.name}</Text><Text style={styles.price}>{money(item.price)}</Text>
          </Pressable>)}</View>}
        <Pressable style={styles.all} accessibilityRole="button" onPress={() => router.push('/catalog')}><Text style={styles.allText}>전체 메뉴 보기</Text><Text style={styles.allText}>›</Text></Pressable>
        <Text style={styles.note}>학습용 데모 매장 · 실제 결제는 진행되지 않아요.</Text>
      </View>
    </ScrollView>
    <BottomNavigation/>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:palette.background},scroll:{flex:1,minHeight:0},content:{width:'100%',maxWidth:600,alignSelf:'center',paddingBottom:20},
  header:{height:64,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20},
  brand:{fontSize:30,fontWeight:'800',letterSpacing:-1.8,color:palette.primary},bag:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  count:{position:'absolute',right:0,top:1,backgroundColor:palette.primary,borderRadius:10,minWidth:18,height:18,alignItems:'center',justifyContent:'center'},countText:{color:'#fff',fontSize:10,fontWeight:'700'},
  hero:{height:280,backgroundColor:'#F3E5D6',overflow:'hidden',justifyContent:'center'},heroCopy:{paddingHorizontal:20,alignItems:'flex-start',maxWidth:'62%'},
  store:{fontSize:12,fontWeight:'600',color:'#382D27',marginBottom:25},headline:{fontSize:29,lineHeight:34,fontWeight:'700',letterSpacing:-1,color:'#302720'},tagline:{fontSize:13,color:'#4A3E35',marginTop:10},
  heroButton:{backgroundColor:'#FFFFFF',borderRadius:24,paddingHorizontal:15,paddingVertical:12,marginTop:24},heroButtonText:{fontSize:13,fontWeight:'600',color:palette.text},
  section:{paddingHorizontal:20,paddingTop:24},sectionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:14},heading:{fontSize:21,fontWeight:'700',color:palette.text},more:{fontSize:13,color:palette.subtext},
  picks:{flexDirection:'row',gap:12},pick:{flex:1,minWidth:0,gap:6},badge:{position:'absolute',top:8,left:8,backgroundColor:palette.butter,color:'#49381A',paddingHorizontal:8,paddingVertical:4,borderRadius:10,fontSize:11,fontWeight:'700',overflow:'hidden'},
  name:{fontSize:15,color:palette.text,fontWeight:'600'},price:{fontSize:16,color:palette.text,fontWeight:'700'},
  all:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:palette.muted,borderRadius:10,padding:16,marginTop:24},allText:{fontSize:14,fontWeight:'600',color:palette.text},note:{textAlign:'center',fontSize:11,color:palette.subtext,marginTop:20}
});
