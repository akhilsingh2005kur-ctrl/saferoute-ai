import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'SafeRoute AI',
  slug: 'saferoute-ai',
  scheme: 'saferoute',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    ...config.ios,
    supportsTablet: true,
    bundleIdentifier: 'com.saferoute.ai',
    infoPlist: {
      ...config.ios?.infoPlist,
      NSLocationWhenInUseUsageDescription: 'SafeRoute shares the bus location during an active trip.',
    },
  },
  android: {
    ...config.android,
    package: 'com.saferoute.ai',
    permissions: [...(config.android?.permissions ?? []), 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'POST_NOTIFICATIONS'],
    config: {
      ...config.android?.config,
      ...(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
        ? { googleMaps: { apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY } }
        : {}),
    },
  },
  plugins: [
    ...(config.plugins ?? []),
    ['expo-location', { locationWhenInUsePermission: 'Allow SafeRoute to share bus location during an active trip.' }],
    ['expo-notifications', { defaultChannel: 'safety-alerts', color: '#2563eb' }],
    'expo-secure-store',
    'react-native-maps',
  ],
  extra: {
    ...config.extra,
    eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '' },
  },
});
