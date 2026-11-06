import { ApiError } from '@semblee/shared';
import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { authClient } from '@/lib/auth';
import { signOut, useMe } from '@/lib/session';

/** Sends each person to the first screen they may reach. */
export default function Index() {
  const session = authClient.useSession();
  const signedIn = Boolean(session.data);
  const me = useMe(signedIn);
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (unauthorized) void signOut();
  }, [unauthorized]);

  if (session.isPending) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!signedIn || unauthorized) return <Redirect href="/sign-in" />;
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
