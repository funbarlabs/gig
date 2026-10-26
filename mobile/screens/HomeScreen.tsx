import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { supabase } from '../lib/supabase';

type GiGNotification = { id: string; title: string; body: string; created_at: string };

export function HomeScreen() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<GiGNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error: loadError } = await supabase.from('gig_notifications')
          .select('id, title, body, created_at').order('created_at', { ascending: false }).limit(50);
        if (!active) return;
        if (loadError) { setError('Could not load notifications. Try refreshing.'); return; }
        setNotifications(data ?? []); setError('');
      } catch { if (active) setError('Could not load notifications. Try refreshing.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => { active = false; clearInterval(timer); };
  }, [revision]);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.logo}>GiG</Text>
        <View style={styles.actions}>
          <Pressable accessibilityLabel={`Notifications, ${notifications.length} recent`} accessibilityRole="button"
            accessibilityState={{ expanded: showNotifications }} onPress={() => { setShowNotifications(!showNotifications); setRevision((n) => n + 1); }}>
            <Text style={styles.actionIcon}>♢{notifications.length > 0 ? <Text style={styles.count}>{notifications.length}</Text> : null}</Text>
          </Pressable>
          <Text accessibilityLabel="Direct messages" style={styles.actionIcon}>➤</Text>
        </View>
      </View>
      {showNotifications ? <ScrollView contentContainerStyle={styles.notifications}>
        <View style={styles.notificationHeading}><Text style={styles.notificationTitle}>Notifications</Text>
          <Pressable accessibilityRole="button" disabled={loading} onPress={() => { setLoading(true); setRevision((n) => n + 1); }}><Text style={styles.refresh}>Refresh</Text></Pressable></View>
        {loading && <ActivityIndicator color="#ff5a3d" />}
        {!!error && <Text accessibilityRole="alert" style={styles.emptyText}>{error}</Text>}
        {!loading && !error && !notifications.length && <Text style={styles.emptyText}>Your GiG booking notifications will appear here.</Text>}
        {notifications.map((notification) => <View key={notification.id} style={styles.notification}>
          <Text style={styles.notificationTitle}>{notification.title}</Text><Text style={styles.notificationBody}>{notification.body}</Text>
          <Text style={styles.notificationDate}>{new Date(notification.created_at).toLocaleString()}</Text>
        </View>)}
      </ScrollView> : <View style={styles.empty}><Text style={styles.emptyText}>Live Music Feed Coming Soon</Text></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 42 },
  header: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', height: 58, justifyContent: 'space-between', paddingHorizontal: 20 },
  logo: { color: '#f9f7f2', fontSize: 28, fontStyle: 'italic', fontWeight: '900', letterSpacing: -1 },
  actions: { flexDirection: 'row', gap: 20 },
  actionIcon: { color: '#f9f7f2', fontSize: 25 },
  count: { color: '#ff8068', fontSize: 12, fontWeight: '800' },
  notifications: { padding: 20, gap: 14, paddingBottom: 36 },
  notificationHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notification: { backgroundColor: '#19191d', borderRadius: 12, padding: 16, gap: 8 },
  notificationTitle: { color: '#f9f7f2', fontSize: 17, fontWeight: '700' },
  notificationBody: { color: '#d5d1d8', fontSize: 14, lineHeight: 21 },
  notificationDate: { color: '#aaa7ae', fontSize: 12 },
  refresh: { color: '#ff8068', fontSize: 14, padding: 12 },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: 28 },
  emptyText: { color: '#aaa7ae', fontSize: 17, fontWeight: '600', textAlign: 'center' },
});
