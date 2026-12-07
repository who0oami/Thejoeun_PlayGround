import { View, StyleSheet } from 'react-native';
import { palette } from '@/constants/design';

export type IconName = 'user' | 'home' | 'menu' | 'bag' | 'receipt' | 'search' | 'close' | 'back' | 'plus' | 'check' | 'cup' | 'bakery';
export function UiIcon({ name, size = 24, color = palette.text }: { name: IconName; size?: number; color?: string }) {
  const line = { borderColor: color, borderWidth: 1.7 };
  const bar = (left: number, top: number, width: number, height = 1.7, rotate = '0deg') =>
    <View style={{ position: 'absolute', left, top, width, height, borderRadius: 2, backgroundColor: color, transform: [{ rotate }] }} />;
  return <View accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: 24, height: 24, transform: [{ scale: size / 24 }] }}>
      {name === 'user' ? <><View style={[styles.absolute,line,{left:8,top:2,width:8,height:8,borderRadius:4}]}/><View style={[styles.absolute,line,{left:4,top:12,width:16,height:10,borderTopLeftRadius:8,borderTopRightRadius:8,borderBottomLeftRadius:2,borderBottomRightRadius:2}]}/></> : name === 'home' ? <>{bar(2,7,12,1.7,'-42deg')}{bar(10,7,12,1.7,'42deg')}<View style={[styles.absolute,line,{left:5,top:10,width:14,height:11,borderTopWidth:0,borderRadius:2}]} /><View style={[styles.absolute,line,{left:10,top:14,width:4,height:7,borderBottomWidth:0}]} /></> : name === 'search' ? <><View style={[styles.absolute, line, { left: 3, top: 3, width: 13, height: 13, borderRadius: 7 }]} />{bar(14,17,8,1.7,'45deg')}</> :
       name === 'bag' ? <><View style={[styles.absolute,line,{left:4,top:7,width:16,height:15,borderRadius:3}]} /><View style={[styles.absolute,line,{left:8,top:2,width:8,height:9,borderRadius:5,borderBottomWidth:0}]} /></> :
       name === 'menu' ? <>{[0,1,2].map(i=><View key={i} style={[styles.absolute,line,{left:3,top:4+i*7,width:2,height:2,borderRadius:1}]} />)}{bar(8,4,13)}{bar(8,11,13)}{bar(8,18,13)}</> :
       name === 'receipt' ? <><View style={[styles.absolute,line,{left:5,top:2,width:14,height:20,borderRadius:2}]} />{bar(8,7,8)}{bar(8,11,8)}{bar(8,15,5)}</> :
       name === 'close' ? <>{bar(4,11,16,1.7,'45deg')}{bar(4,11,16,1.7,'-45deg')}</> :
       name === 'back' ? <>{bar(5,8,10,1.7,'-45deg')}{bar(5,15,10,1.7,'45deg')}</> :
       name === 'plus' ? <>{bar(5,11,14)}{bar(11,5,1.7,14)}</> :
       name === 'check' ? <>{bar(4,13,7,1.7,'45deg')}{bar(9,10,13,1.7,'-45deg')}</> :
       name === 'cup' ? <><View style={[styles.absolute,line,{left:4,top:6,width:13,height:12,borderBottomLeftRadius:5,borderBottomRightRadius:5}]} /><View style={[styles.absolute,line,{left:17,top:7,width:5,height:7,borderRadius:3,borderLeftWidth:0}]} />{bar(2,21,18)}{bar(8,1,1.7,3)}{bar(12,1,1.7,3)}</> :
       <><View style={[styles.absolute,line,{left:3,top:7,width:18,height:12,borderTopLeftRadius:8,borderTopRightRadius:8,borderBottomLeftRadius:3,borderBottomRightRadius:3}]} />{bar(8,10,4,1.7,'-45deg')}{bar(13,10,4,1.7,'-45deg')}</>}
    </View>
  </View>;
}
const styles = StyleSheet.create({ absolute: { position: 'absolute' } });
