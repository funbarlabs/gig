import { StyleSheet, Text, TextInput, View } from 'react-native';

const filters = ['Artists', 'Venues', 'Bookers', 'Shows'];

export function SearchScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.searchBar}><Text style={styles.searchIcon}>⌕</Text><TextInput accessibilityLabel="Search" placeholder="Search GiG" placeholderTextColor="#7f7c85" style={styles.input} /></View>
        <View style={styles.filters}>{filters.map((filter) => <View key={filter} style={styles.pill}><Text style={styles.pillText}>{filter}</Text></View>)}</View>
      </View>
      <View style={styles.empty}><Text style={styles.emptyText}>Discover Artists, Venues &amp; Shows Coming Soon</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 46 },
  header: { borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, gap: 13, padding: 16 },
  searchBar: { alignItems: 'center', backgroundColor: '#202025', borderRadius: 12, flexDirection: 'row', paddingHorizontal: 13 },
  searchIcon: { color: '#aaa7ae', fontSize: 23 },
  input: { color: '#f9f7f2', flex: 1, fontSize: 16, paddingHorizontal: 9, paddingVertical: 12 },
  filters: { flexDirection: 'row', gap: 7 },
  pill: { borderColor: '#45434b', borderRadius: 18, borderWidth: 1, flex: 1, paddingVertical: 7 },
  pillText: { color: '#d1ced5', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 28 },
  emptyText: { color: '#aaa7ae', fontSize: 17, fontWeight: '600', lineHeight: 24, textAlign: 'center' },
});
