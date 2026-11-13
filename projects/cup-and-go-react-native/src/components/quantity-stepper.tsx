import { Pressable, StyleSheet, Text, View } from 'react-native';
import { palette } from '@/constants/design';

type Props = { value: number; onChange: (next: number) => void; min?: number; max?: number; disabled?: boolean };

export function QuantityStepper({ value, onChange, min = 1, max = 20, disabled = false }: Props) {
  return <View style={styles.root}>
    <Pressable accessibilityRole="button" accessibilityLabel="수량 줄이기" disabled={disabled || value <= min}
      onPress={() => onChange(value - 1)} style={styles.control}>
      <Text style={[styles.symbol, (disabled || value <= min) && styles.muted]}>−</Text>
    </Pressable>
    <Text accessibilityLabel={`수량 ${value}`} style={styles.count}>{value}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="수량 늘리기" disabled={disabled || value >= max}
      onPress={() => onChange(value + 1)} style={styles.control}>
      <Text style={[styles.symbol, (disabled || value >= max) && styles.muted]}>＋</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 5,
    backgroundColor: palette.muted, borderRadius: 15 },
  control: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  symbol: { color: palette.text, fontSize: 21, fontWeight: '500' },
  muted: { color: '#C5C9C4' },
  count: { fontSize: 16, fontWeight: '800', color: palette.text, minWidth: 15, textAlign: 'center' },
});
