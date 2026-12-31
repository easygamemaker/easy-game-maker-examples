import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'Super Star Football', version: '1.1.0', bundleId: 'com.egm.superstarfootball' },
  mode: '3d',
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#0d1f18' },
  build: { ios: { deploymentTarget: '16.0' }, android: { minSdkVersion: 26, targetSdkVersion: 34 }, desktop: { targets: ['mac', 'windows', 'linux'] } },
});
