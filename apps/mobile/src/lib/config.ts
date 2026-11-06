import Constants from 'expo-constants';

/** In development the API runs on the same machine as the dev server, on port 3000. */
function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (!__DEV__ && configured) return configured;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:3000`;
  return configured ?? 'https://semblee-api.vercel.app';
}

export const API_URL = resolveApiUrl();
