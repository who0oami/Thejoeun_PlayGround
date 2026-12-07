import { Image } from 'expo-image';
import { View, StyleSheet } from 'react-native';
import type { MenuItem } from '@/types/menu';
import { UiIcon } from './ui-icon';
const images = {
  espresso: require('../../assets/menu/espresso.svg'),
  latte: require('../../assets/menu/latte.svg'),
  americano: require('../../assets/menu/americano.svg'),
  matcha: require('../../assets/menu/matcha.svg'),
  lemonade: require('../../assets/menu/lemonade.svg'),
  croissant: require('../../assets/menu/croissant.svg'),
  cookie: require('../../assets/menu/cookie.svg'),
};
export function ProductVisual({ item, size = 64 }: { item: MenuItem; size?: number }) {
  const source = images[item.id as keyof typeof images];
  return <View style={[styles.root, { width: size, height: size }]}>
    {source ? <Image source={source} style={styles.image} contentFit="contain" accessibilityLabel={item.name} /> :
      <UiIcon name={item.category === 'bakery' ? 'bakery' : 'cup'} size={size * .5} color="#526153" />}
  </View>;
}
const styles = StyleSheet.create({ root: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 8, backgroundColor: '#F5F4F0' }, image: { width: '100%', height: '100%' } });
