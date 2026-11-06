import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'SEMBLEE',
  slug: 'semblee',
  version: '1.0.0',
  // Locked to portrait in code; `default` lets the floor plan editor unlock it.
  orientation: 'default',
  icon: './assets/images/icon.png',
  scheme: 'semblee',
  userInterfaceStyle: 'automatic',
  runtimeVersion: { policy: 'fingerprint' },
  android: {
    package: 'ph.tshs.semblee',
    // EAS provides the file through the GOOGLE_SERVICES_JSON file env var.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    permissions: ['android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE'],
    adaptiveIcon: {
      backgroundColor: '#D32F2F',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    './plugins/with-short-cxx.js',
    'expo-router',
    [
      'expo-splash-screen',
      { backgroundColor: '#D32F2F', image: './assets/images/splash-icon.png', imageWidth: 76 },
    ],
    ['expo-audio', { microphonePermission: false }],
    'expo-secure-store',
    ['expo-image-picker', { cameraPermission: false, microphonePermission: false }],
    [
      'expo-notifications',
      {
        color: '#D32F2F',
        sounds: [
          './assets/sounds/alarm.wav',
          './assets/sounds/ring.wav',
          './assets/sounds/checkin.wav',
          './assets/sounds/drill.wav',
        ],
      },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  owner: 'strange_fascinati0n',
  updates: { url: 'https://u.expo.dev/3a7c6d08-10fc-4b2e-8a38-1748cc5b54b8' },
  extra: {
    ...config.extra,
    eas: { projectId: '3a7c6d08-10fc-4b2e-8a38-1748cc5b54b8' },
  },
});
