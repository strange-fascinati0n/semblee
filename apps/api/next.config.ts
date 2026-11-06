import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@semblee/shared'],
  serverExternalPackages: ['pg', 'expo-server-sdk'],
};

export default nextConfig;
