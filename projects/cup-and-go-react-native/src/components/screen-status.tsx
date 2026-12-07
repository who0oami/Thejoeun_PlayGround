import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from './primary-button';
import { palette } from '@/constants/design';

type Props =
  | { kind: 'loading'; title: string }
  | { kind: 'error' | 'empty'; title: string; message?: string; action?: { label: string; onPress: () => void } };

export function ScreenStatus(props: Props) {
  return <View style={styles.root} accessibilityLiveRegion="polite">
    {props.kind === 'loading' && <ActivityIndicator color={palette.primary} size="large" />}
    <Text accessibilityRole={props.kind === 'error' ? 'alert' : undefined} style={styles.title}>{props.title}</Text>
    {props.kind !== 'loading' && props.message && <Text style={styles.message}>{props.message}</Text>}
    {props.kind !== 'loading' && props.action && <View style={styles.action}>
      <PrimaryButton label={props.action.label} onPress={props.action.onPress} />
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  root: { padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 170 },
  title: { color: palette.text, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  message: { color: palette.subtext, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  action: { alignSelf: 'stretch', maxWidth: 320, width: '100%', marginTop: 8 },
});
