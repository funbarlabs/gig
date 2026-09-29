import { StyleSheet, Text, View } from 'react-native';

export function BookGiGScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.header}><Text style={styles.title}>Book a Show</Text></View>
      <View style={styles.empty}>
        <View style={styles.calendar}><Text style={styles.plus}>+</Text></View>
        <Text style={styles.emptyText}>Gig Request &amp; Booking Workflow Coming Soon</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 42 },
  header: { borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, height: 58, justifyContent: 'center', paddingHorizontal: 20 },
  title: { color: '#f9f7f2', fontSize: 20, fontWeight: '800' },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 28 },
  calendar: { alignItems: 'center', borderColor: '#ff5a3d', borderRadius: 12, borderWidth: 2, height: 58, justifyContent: 'center', marginBottom: 20, width: 58 },
  plus: { color: '#ff5a3d', fontSize: 32, fontWeight: '500' },
  emptyText: { color: '#aaa7ae', fontSize: 17, fontWeight: '600', lineHeight: 24, textAlign: 'center' },
});
