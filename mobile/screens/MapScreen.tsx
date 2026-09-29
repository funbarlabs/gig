import { StyleSheet, Text, View } from 'react-native';

export function MapScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.mapPlaceholder}>
        <View style={styles.gridOne} /><View style={styles.gridTwo} />
        <Text style={styles.pin}>●</Text>
        <Text style={styles.emptyText}>Live Shows Map View Coming Soon</Text>
      </View>
      <View style={styles.searchBar}><Text style={styles.searchIcon}>⌕</Text><Text style={styles.searchText}>Search this area</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#151519', flex: 1 },
  mapPlaceholder: { alignItems: 'center', backgroundColor: '#202126', flex: 1, justifyContent: 'center', overflow: 'hidden', padding: 28 },
  gridOne: { backgroundColor: '#292a30', height: 2, position: 'absolute', transform: [{ rotate: '25deg' }], width: '150%' },
  gridTwo: { backgroundColor: '#292a30', height: '150%', position: 'absolute', transform: [{ rotate: '42deg' }], width: 2 },
  pin: { color: '#ff5a3d', fontSize: 36, marginBottom: 12 },
  emptyText: { color: '#e4e1dd', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  searchBar: { alignItems: 'center', backgroundColor: '#f5f4f1', borderRadius: 14, elevation: 5, flexDirection: 'row', gap: 10, left: 18, paddingHorizontal: 16, paddingVertical: 14, position: 'absolute', right: 18, top: 54 },
  searchIcon: { color: '#242329', fontSize: 23 },
  searchText: { color: '#65636b', fontSize: 15 },
});
