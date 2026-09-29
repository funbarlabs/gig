import { StyleSheet, Text, View } from 'react-native';

export function HomeScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.logo}>GiG</Text>
        <View style={styles.actions}>
          <Text accessibilityLabel="Notifications" style={styles.actionIcon}>♢</Text>
          <Text accessibilityLabel="Direct messages" style={styles.actionIcon}>➤</Text>
        </View>
      </View>
      <View style={styles.empty}><Text style={styles.emptyText}>Live Music Feed Coming Soon</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 42 },
  header: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', height: 58, justifyContent: 'space-between', paddingHorizontal: 20 },
  logo: { color: '#f9f7f2', fontSize: 28, fontStyle: 'italic', fontWeight: '900', letterSpacing: -1 },
  actions: { flexDirection: 'row', gap: 20 },
  actionIcon: { color: '#f9f7f2', fontSize: 25 },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 28 },
  emptyText: { color: '#aaa7ae', fontSize: 17, fontWeight: '600', textAlign: 'center' },
});
