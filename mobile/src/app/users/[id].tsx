import { router, useLocalSearchParams } from 'expo-router';

import { UserProfileScreen } from '../../../screens/UserProfileScreen';

export default function UserProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <UserProfileScreen key={id} profileId={id} onSignIn={() => router.replace('/')} />;
}
