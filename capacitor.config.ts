import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.exrtn.performance',
  appName: 'EXRTN',
  webDir: 'www',
  backgroundColor: '#050505',
  ios: { contentInset: 'automatic', preferredContentMode: 'mobile' },
  android: { backgroundColor: '#050505' }
};
export default config;
