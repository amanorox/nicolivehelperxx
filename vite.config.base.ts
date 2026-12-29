import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import type { ManifestV3Export } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type BuildOptions } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { stripDevIcons, crxI18n, copyStaticIcons } from './custom-vite-plugins';
import manifest from './manifest.json';
import devManifest from './manifest.dev.json';
import pkg from './package.json';

const isDev = process.env.__DEV__ === 'true';
const localize = false;

export const baseManifest = {
  ...manifest,
  version: pkg.version,
  ...(isDev ? devManifest : ({} as ManifestV3Export)),
  ...(localize
    ? {
        name: '__MSG_extName__',
        description: '__MSG_extDescription__',
        default_locale: 'en',
      }
    : {}),
} as ManifestV3Export;

export const baseBuildOptions: BuildOptions = {
  sourcemap: isDev,
  emptyOutDir: !isDev,
  rollupOptions: {
    input: {
      verup: resolve(__dirname, 'bg/verup.html'),
      main: resolve(__dirname, 'main/main.html'),
      continuouscomment: resolve(__dirname, 'main/cc/continuouscomment.html'),
      videodb: resolve(__dirname, 'main/db/videodb.html'),
      mylistmanager: resolve(__dirname, 'main/mylistmanager/mylistmanager.html'),
      enquete: resolve(__dirname, 'main/q/enquete.html'),
      chatbot_settings: resolve(__dirname, 'options/chatbot_settings.html'),
    },
  },
};

export default defineConfig({
  plugins: [
    tailwindcss(),
    tsconfigPaths(),
    react(),
    stripDevIcons(isDev),
    crxI18n({ localize, src: './locales' }),
    copyStaticIcons(),
  ],
  publicDir: false,
});
