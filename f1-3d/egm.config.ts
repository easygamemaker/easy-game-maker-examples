import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'Formula Z - 3D', version: '1.0.1', bundleId: 'com.egm.formulaz3d' },
  mode: '3d',
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#14171c' },
  build: {
    ios: { deploymentTarget: '16.0' },
    android: { minSdkVersion: 26, targetSdkVersion: 34 },
    desktop: { targets: ['mac', 'windows', 'linux'] },
  },
});
