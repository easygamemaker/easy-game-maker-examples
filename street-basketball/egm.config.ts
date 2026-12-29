import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'Street Basketball', version: '1.1.0', bundleId: 'com.egm.streetbasketball' },
  mode: '3d',
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#10201f' },
  build: {
    ios: { deploymentTarget: '16.0' },
    android: { minSdkVersion: 26, targetSdkVersion: 34 },
    desktop: { targets: ['mac', 'windows', 'linux'] },
  },
});
