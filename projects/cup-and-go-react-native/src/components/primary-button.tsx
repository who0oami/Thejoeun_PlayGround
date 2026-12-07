import { Pressable, StyleSheet, Text } from 'react-native';
import { palette } from '@/constants/design';

type Props = { label: string; onPress: () => void; disabled?: boolean; secondaryLabel?: string };

export function PrimaryButton({ label, onPress, disabled, secondaryLabel }: Props) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, !secondaryLabel && styles.centered, disabled && styles.disabled, pressed && styles.pressed]}>
    <Text style={styles.label}>{label}</Text>
    {secondaryLabel && <Text style={styles.secondary}>{secondaryLabel}</Text>}
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { backgroundColor: palette.primary, borderRadius: 10, minHeight: 54,
    paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  centered: { justifyContent: 'center' },
  disabled: { opacity: 0.45 }, pressed: { opacity: 0.84 },
  label: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
  secondary: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
