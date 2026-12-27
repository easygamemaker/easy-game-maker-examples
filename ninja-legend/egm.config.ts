import { defineConfig } from 'easy-game-maker';

export default defineConfig({
  app: { name: 'Secret of the Last Ninja', version: '1.0.2', bundleId: 'com.egm.secretofthelastninja' },
  display: { width: 1280, height: 720, orientation: 'landscape', backgroundColor: '#05060b' },
  build: { desktop: { targets: ['mac', 'windows', 'linux'], width: 1280, height: 720 } },
});
