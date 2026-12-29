import fs from 'fs';
import { resolve } from 'path';
import type { PluginOption } from 'vite';

// Plugin to remove dev icons from prod build
export function stripDevIcons(isDev: boolean): PluginOption {
  if (isDev) return null;

  return {
    name: 'strip-dev-icons',
    resolveId(source: string) {
      return source === 'virtual-module' ? source : null;
    },
    renderStart(outputOptions) {
      const outDir = outputOptions.dir;
      if (!outDir) return;
      for (const file of ['dev-icon-32.png', 'dev-icon-128.png']) {
        const target = resolve(outDir, file);
        if (fs.existsSync(target)) {
          fs.rmSync(target, { force: true });
        }
      }
    },
  };
}

// Plugin to support i18n
export function crxI18n(options: { localize: boolean; src: string }): PluginOption {
  if (!options.localize) return null;

  const getJsonFiles = (dir: string): Array<string> => {
    const files = fs.readdirSync(dir, { recursive: true }) as string[];
    return files.filter((file) => !!file && file.endsWith('.json'));
  };
  const entry = resolve(__dirname, options.src);
  const localeFiles = getJsonFiles(entry);
  const files = localeFiles.map((file) => ({
    id: '',
    fileName: file,
    source: fs.readFileSync(resolve(entry, file)),
  }));
  return {
    name: 'crx-i18n',
    enforce: 'pre',
    buildStart: {
      order: 'post',
      handler() {
        files.forEach((file) => {
          const refId = this.emitFile({
            type: 'asset',
            source: file.source,
            fileName: '_locales/' + file.fileName,
          });
          file.id = refId;
        });
      },
    },
  };
}

// Copy icons/ into the output directory so dynamic runtime URLs (e.g. notifications) resolve reliably
export function copyStaticIcons(): PluginOption {
  const iconsDir = resolve(__dirname, 'icons');
  return {
    name: 'copy-static-icons',
    writeBundle(outputOptions) {
      const outDir = outputOptions.dir;
      if (!outDir || !fs.existsSync(iconsDir)) return;
      const destDir = resolve(outDir, 'icons');
      fs.mkdirSync(destDir, { recursive: true });
      for (const entry of fs.readdirSync(iconsDir)) {
        const srcPath = resolve(iconsDir, entry);
        if (fs.statSync(srcPath).isFile()) {
          fs.copyFileSync(srcPath, resolve(destDir, entry));
        }
      }
    },
  };
}
