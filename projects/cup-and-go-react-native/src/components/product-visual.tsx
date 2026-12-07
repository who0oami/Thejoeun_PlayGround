import { Image } from 'expo-image';
import { View, StyleSheet } from 'react-native';
import type { MenuItem } from '@/types/menu';
import { UiIcon } from './ui-icon';
import { productImages as images } from './product-assets';
export function ProductVisual({ item, size = 64, wide = false }: { item: MenuItem; size?: number; wide?: boolean }) {
  const source = images[item.id as keyof typeof images];
  return <View style={[styles.root, { width: wide ? '100%' : size, height: size }]}>
    {source ? <Image source={source} style={styles.image} contentFit="cover" accessibilityLabel={item.name} /> :
      <UiIcon name={item.category === 'bakery' ? 'bakery' : 'cup'} size={size * .5} color="#9A6E55" />}
  </View>;
}
const styles = StyleSheet.create({ root: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 10, backgroundColor: '#F5F4F0' }, image: { width: '100%', height: '100%' } });
