import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trinetry.polymind',
  appName: 'Polymind',
  webDir: 'dist',
  backgroundColor: '#F2EADB',
  plugins: {
    // Held until the web loader has closed (src/native/setup.ts), so the two never show together.
    SplashScreen: { launchAutoHide: false, backgroundColor: '#F2EADB', showSpinner: false },
  },
};

export default config;
