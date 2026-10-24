import { Stack } from 'expo-router';

export default function RootLayout() {
  return <Stack screenOptions={{ contentStyle: { backgroundColor: '#0b0b0d' }, headerStyle: { backgroundColor: '#0b0b0d' }, headerTintColor: '#f9f7f2' }}>
    <Stack.Screen name="index" options={{ headerShown: false }} />
    <Stack.Screen name="users/[id]" options={{ title: 'Profile', headerBackTitle: 'Search' }} />
  </Stack>;
}
