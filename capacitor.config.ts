// Capacitor configuration for PrismaTune Native Android/iOS Wrapper
// Build web bundle: `npm run build` -> Sync: `npx cap sync android`
const config = {
  appId: 'com.prismatune.launcher',
  appName: 'PrismaTune',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'open.spotify.com',
      '*.spotify.com',
      'w.soundcloud.com',
      'soundcloud.com',
      '*.soundcloud.com',
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#090b10',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#090b10',
    },
  },
};

export default config;
