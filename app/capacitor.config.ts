import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.trinetry.polymind',
  appName: 'Polymind',
  webDir: 'dist',
  backgroundColor: '#F2EADB',
  plugins: {
    // Held until the web loader has closed (src/native/setup.ts), so the two never show together.
    // Version 1 has no sign-in, so none of the sign-in SDKs are built in. Facebook's would add the advertising ID
    // permission. To turn sign-in on, set google and apple to true here and see .env.example.
    SocialLogin: { providers: { google: false, apple: false, facebook: false, twitter: false } },
    SplashScreen: { launchAutoHide: false, backgroundColor: '#F2EADB', showSpinner: false },
  },
};

export default config;
