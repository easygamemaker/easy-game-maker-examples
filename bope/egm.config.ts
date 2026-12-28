import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'Operação Alvorada', version: '1.1.0', bundleId: 'com.egm.alvorada' },
  mode: '3d',
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#0c0f13' },
  build: {
    ios: { deploymentTarget: '16.0' },
    android: { minSdkVersion: 26, targetSdkVersion: 34 },
    desktop: { targets: ['mac', 'windows', 'linux'] },
  },
});
