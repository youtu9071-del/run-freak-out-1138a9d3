import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.fd72eacd87214e81ae35b88b0d9f1a11',
  appName: 'run-freak-out',
  webDir: 'dist',
  // Only opt-in development builds use the remote preview. Production uses bundled assets.
  ...(process.env.CAPACITOR_LIVE_RELOAD === 'true' ? { server: {
    url: 'https://fd72eacd-8721-4e81-ae35-b88b0d9f1a11.lovableproject.com?forceHideBadge=true',
    cleartext: true
  } } : {})
};

export default config;
