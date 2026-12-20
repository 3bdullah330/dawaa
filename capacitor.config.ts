import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dawaa.meds',
  appName: 'دواء',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_dawaa',
      iconColor: '#1565C0',
      sound: 'beep.wav',
    },
  },
};

export default config;
