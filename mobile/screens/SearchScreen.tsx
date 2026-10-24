import { ActivityIndicator, FlatList, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { useProfileSearch } from '../lib/useProfileSearch';

const filters = ['Artists', 'Venues', 'Bookers', 'Shows'];

export function SearchScreen({ ownHandle, onViewOwnProfile }: { ownHandle: string; onViewOwnProfile: () => void }) {
  const search = useProfileSearch();
  const submitSearch = () => {
    Keyboard.dismiss();
    search.submit();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            accessibilityLabel="Search users"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={search.changeQuery}
            onSubmitEditing={submitSearch}
            placeholder="Search GiG"
            placeholderTextColor="#7f7c85"
            returnKeyType="search"
            submitBehavior="blurAndSubmit"
            style={styles.input}
            value={search.query}
          />
          {search.query.length > 0 && <Pressable accessibilityLabel="Clear search" accessibilityRole="button" hitSlop={8} onPress={() => search.changeQuery('')} style={styles.clearButton}><Text style={styles.clearText}>×</Text></Pressable>}
        </View>
        <View style={styles.filters}>{filters.map((filter) => <View key={filter} style={styles.pill}><Text style={styles.pillText}>{filter}</Text></View>)}</View>
      </View>
      <FlatList
        contentContainerStyle={search.results.length === 0 ? styles.emptyList : styles.results}
        data={search.results}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={search.results.length > 0 ? <Text style={styles.resultsHeading}>{search.submitted ? `Results for “${search.term}”` : 'Suggestions'}</Text> : undefined}
        ListEmptyComponent={
          <View accessibilityLiveRegion="polite" style={styles.empty}>
            {search.loading ? <><ActivityIndicator color="#ff5a3d" /><Text style={styles.statusText}>Searching…</Text></>
              : search.error ? <><Text style={styles.emptyText}>Couldn’t load results</Text><Text style={styles.statusText}>Check your connection and try again.</Text><Pressable accessibilityRole="button" onPress={search.retry} style={styles.textButton}><Text style={styles.buttonText}>Try again</Text></Pressable></>
                : search.term ? <><Text style={styles.emptyText}>No users found</Text><Text style={styles.statusText}>Try a different name or @handle.</Text></>
                  : <><Text style={styles.emptyText}>Find your next connection</Text><Text style={styles.statusText}>Search artists, venues, and bookers by name or @handle.</Text></>}
          </View>
        }
        ListFooterComponent={search.results.length > 0 ? <View style={styles.footer}>
          {search.loading ? <ActivityIndicator accessibilityLabel="Loading more results" color="#ff5a3d" />
            : search.error ? <Pressable accessibilityRole="button" onPress={search.retry} style={styles.textButton}><Text style={styles.buttonText}>Couldn’t load more. Tap to retry</Text></Pressable>
              : !search.submitted ? <Pressable accessibilityRole="button" onPress={submitSearch} style={styles.textButton}><Text style={styles.buttonText}>See all results for “{search.term}”</Text></Pressable>
                : search.hasMore ? <Pressable accessibilityRole="button" onPress={search.loadMore} style={styles.textButton}><Text style={styles.buttonText}>Load more</Text></Pressable> : null}
        </View> : undefined}
        onEndReached={search.loadMore}
        onEndReachedThreshold={0.4}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`View @${item.handle}'s profile`} onPress={() => {
            Keyboard.dismiss();
            if (item.handle === ownHandle) onViewOwnProfile();
            else router.push({ pathname: '/users/[id]', params: { id: item.id } });
          }} style={styles.resultRow}>
            {item.avatar_url ? <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
              : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.initial}>{(item.display_name || item.handle).charAt(0).toUpperCase()}</Text></View>}
            <View style={styles.resultIdentity}>
              <Text numberOfLines={1} style={styles.resultHandle}>@{item.handle}</Text>
              <Text numberOfLines={1} style={styles.resultName}>{item.display_name}</Text>
            </View>
            <Text style={styles.role}>{item.role}</Text>
          </Pressable>
        )}
        style={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 46 },
  header: { borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, gap: 13, padding: 16 },
  searchBar: { alignItems: 'center', backgroundColor: '#202025', borderRadius: 12, flexDirection: 'row', paddingHorizontal: 13 },
  searchIcon: { color: '#aaa7ae', fontSize: 23 },
  input: { color: '#f9f7f2', flex: 1, fontSize: 16, paddingHorizontal: 9, paddingVertical: 12 },
  clearButton: { alignItems: 'center', height: 36, justifyContent: 'center', width: 30 },
  clearText: { color: '#aaa7ae', fontSize: 25 },
  filters: { flexDirection: 'row', gap: 7 },
  pill: { borderColor: '#45434b', borderRadius: 18, borderWidth: 1, flex: 1, paddingVertical: 7 },
  pillText: { color: '#d1ced5', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  list: { flex: 1 },
  emptyList: { flexGrow: 1 },
  results: { paddingBottom: 20 },
  resultsHeading: { color: '#aaa7ae', fontSize: 13, fontWeight: '700', paddingHorizontal: 20, paddingVertical: 16 },
  resultRow: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingVertical: 11 },
  avatar: { borderRadius: 25, height: 50, width: 50 },
  avatarPlaceholder: { alignItems: 'center', backgroundColor: '#29282e', justifyContent: 'center' },
  initial: { color: '#ff8068', fontSize: 21, fontWeight: '800' },
  resultIdentity: { flex: 1, gap: 4 },
  resultHandle: { color: '#f9f7f2', fontSize: 15, fontWeight: '700' },
  resultName: { color: '#aaa7ae', fontSize: 14 },
  role: { color: '#ff8068', fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  footer: { alignItems: 'center', padding: 16 },
  textButton: { padding: 12 },
  buttonText: { color: '#ff8068', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 28 },
  statusText: { color: '#aaa7ae', fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  emptyText: { color: '#aaa7ae', fontSize: 17, fontWeight: '600', lineHeight: 24, textAlign: 'center' },
});
