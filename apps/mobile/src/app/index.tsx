import { ApiError } from '@semblee/shared';
import { Redirect } from 'expo-router';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { usePhoneFlags } from '@/features/onboarding/storage';
import { useMe } from '@/lib/session';

/** Sends each person to the first screen they may reach. The server decides who is signed in. */
export default function Index() {
  const me = useMe();
  const flags = usePhoneFlags(me.data?.id);

  if (me.error instanceof ApiError && me.error.status === 401) return <Redirect href="/sign-in" />;
  if (me.isError) {
    return (
      <Screen>
        <ErrorState error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }
  if (!me.data || !flags.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  const required = !me.data.consentAccepted || me.data.mustChangePassword;
  if (required || !flags.data.onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/home" />;
}
