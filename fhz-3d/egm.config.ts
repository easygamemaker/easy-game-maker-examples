import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'FHZ 3D', version: '1.0.0', bundleId: 'com.egm.fhz3d' },
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#14210f' },
  build: { desktop: { targets: ['mac', 'windows', 'linux'], width: 1280, height: 720 } },
});
