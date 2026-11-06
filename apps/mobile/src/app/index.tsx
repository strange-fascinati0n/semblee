import { ApiError } from '@semblee/shared';
import { Redirect } from 'expo-router';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { useMe } from '@/lib/session';

/** Sends each person to the first screen they may reach. The server decides who is signed in. */
export default function Index() {
  const me = useMe();

  if (me.error instanceof ApiError && me.error.status === 401) return <Redirect href="/sign-in" />;
  if (me.isError) {
    return (
      <Screen>
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (!me.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!me.data.consentAccepted) return <Redirect href="/consent" />;
  if (me.data.mustChangePassword) return <Redirect href="/change-password" />;
  return <Redirect href="/home" />;
}
