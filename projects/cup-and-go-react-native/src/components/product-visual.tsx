import { View, StyleSheet } from 'react-native';
import type { MenuItem } from '@/types/menu';
import { UiIcon } from './ui-icon';

// Deliberate category pictograms, not emoji or unlicensed product photos.
export function ProductVisual({ item, size = 64 }: { item: MenuItem; size?: number }) {
  return <View style={[styles.root, { width: size, height: size, borderRadius: size / 2 }]}>
    <UiIcon name={item.category === 'bakery' ? 'bakery' : 'cup'} size={size * 0.58} color="#526153" />
  </View>;
}
const styles = StyleSheet.create({ root: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.42)' } });
