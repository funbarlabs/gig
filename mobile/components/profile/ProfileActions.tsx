import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  label: string;
  disabled?: boolean;
  onAction: () => void;
  onShare: () => void;
};

export function ProfileActions({ label, disabled = false, onAction, onShare }: Props) {
  return (
    <View style={styles.actionRow}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: disabled }} disabled={disabled} onPress={onAction} style={[styles.actionButton, disabled && { opacity: 0.5 }]}><Text style={styles.actionText}>{label}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={onShare} style={styles.actionButton}><Text style={styles.actionText}>Share Profile</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actionRow: { flexDirection: 'row', gap: 10, padding: 20 },
  actionButton: { alignItems: 'center', borderColor: '#45434b', borderRadius: 9, borderWidth: 1, flex: 1, paddingVertical: 11 },
  actionText: { color: '#f9f7f2', fontSize: 13, fontWeight: '700' },
});
