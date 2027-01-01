import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const releaseDir = path.resolve(rootDir, 'release');

const TARGETS = {
  chrome: {
    distDir: path.resolve(rootDir, 'dist_chrome'),
    label: 'Chrome Web Store',
  },
  firefox: {
    distDir: path.resolve(rootDir, 'dist_firefox'),
    label: 'Firefox AMO',
  },
};

const EXCLUDED_NAMES = new Set(['.DS_Store', 'Thumbs.db']);
const EXCLUDED_EXTENSIONS = new Set(['.map']);

// Precompute IEEE 802.3 CRC-32 lookup table
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function collectFiles(dir, baseDir = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const files = [];
  for (const entry of entries) {
    if (EXCLUDED_NAMES.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath, baseDir));
    } else if (entry.isFile()) {
      if (EXCLUDED_EXTENSIONS.has(path.extname(entry.name))) continue;
      const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
      files.push({ fullPath, relPath });
    }
  }
  return files;
}

const SOURCE_INCLUDE_DIRS = [
  'bg',
  'content_scripts',
  'icons',
  'libs',
  'main',
  'options',
  'scripts',
  'styles',
  'tests',
];

const SOURCE_INCLUDE_FILES = [
  'LICENSE',
  'README.md',
  'custom-vite-plugins.ts',
  'global.d.ts',
  'manifest.dev.json',
  'manifest.json',
  'package-lock.json',
  'package.json',
  'tsconfig.json',
  'vite-env.d.ts',
  'vite.config.base.ts',
  'vite.config.chrome.ts',
  'vite.config.firefox.ts',
  'vitest.config.ts',
];

function createZipBuffer(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const raw = file.content ?? fs.readFileSync(file.fullPath);
    const mtime = file.mtime ?? fs.statSync(file.fullPath).mtime;
    const compressed = zlib.deflateRawSync(raw, { level: zlib.constants.Z_BEST_COMPRESSION });
    const useDeflate = compressed.length < raw.length;
    const data = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;

    const nameBuf = Buffer.from(file.relPath, 'utf8');
    const crc = crc32(raw);
    const { dosTime, dosDate } = toDosDateTime(mtime);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // general purpose bit flag (UTF-8)
    localHeader.writeUInt16LE(method, 8); // compression method
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBuf, data);

    // Central directory file header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE((3 << 8) | 20, 4); // version made by (Unix, 2.0)
    centralHeader.writeUInt16LE(20, 6); // version needed (2.0)
    centralHeader.writeUInt16LE(0x0800, 8); // general purpose bit flag (UTF-8)
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE((0o100644 << 16) >>> 0, 38); // external file attributes (regular file 0644)
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);

  // End of central directory record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(0, 4); // number of this disk
  eocd.writeUInt16LE(0, 6); // disk with central directory
  eocd.writeUInt16LE(files.length, 8); // entries on this disk
  eocd.writeUInt16LE(files.length, 10); // total entries
  eocd.writeUInt32LE(centralSize, 12); // size of central directory
  eocd.writeUInt32LE(offset, 16); // offset of central directory
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function validateManifest(browser, manifest) {
  if (!manifest.version || typeof manifest.version !== 'string') {
    throw new Error(`Invalid manifest.json for ${browser}: missing "version" field.`);
  }
  if (browser === 'firefox') {
    if (!manifest.browser_specific_settings?.gecko?.id) {
      throw new Error('Firefox manifest.json is missing browser_specific_settings.gecko.id (required for AMO).');
    }
  } else if (browser === 'chrome') {
    if (manifest.browser_specific_settings) {
      throw new Error('Chrome manifest.json should not contain browser_specific_settings.');
    }
    if (!manifest.background?.service_worker) {
      throw new Error('Chrome manifest.json is missing background.service_worker.');
    }
  }
}

function packageBrowser(browser) {
  const target = TARGETS[browser];
  if (!target) {
    throw new Error(`Unknown target "${browser}". Expected one of: ${[...Object.keys(TARGETS), 'source'].join(', ')}`);
  }

  if (!fs.existsSync(target.distDir)) {
    throw new Error(`Build directory not found: ${target.distDir}. Run "npm run build:${browser}" first.`);
  }

  const manifestPath = path.join(target.distDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`manifest.json not found in ${target.distDir}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  validateManifest(browser, manifest);

  const files = collectFiles(target.distDir);
  if (files.length === 0) {
    throw new Error(`No files found in ${target.distDir}`);
  }

  fs.mkdirSync(releaseDir, { recursive: true });
  const zipName = `nicolivehelperxx_${browser}_${manifest.version}.zip`;
  const zipPath = path.join(releaseDir, zipName);

  const zipBuffer = createZipBuffer(files);
  fs.writeFileSync(zipPath, zipBuffer);

  const sizeKB = (zipBuffer.length / 1024).toFixed(2);
  console.log(
    `[package] ${target.label}: ${path.relative(rootDir, zipPath)} (${files.length} files, ${sizeKB} KB)`
  );
}

function buildAmoInstructions(version) {
  return [
    '# Build Instructions for AMO Review',
    '',
    '## Environment',
    `- Node.js: ${process.version} (Node.js 22 LTS recommended)`,
    '- Package manager: npm (uses `package-lock.json`)',
    '',
    '## Steps to Reproduce the Firefox Extension Build',
    '```bash',
    'npm ci',
    'npm run build:firefox',
    '```',
    '',
    'The built extension files are output to `dist_firefox/`.',
    '',
    'To also generate the packaged ZIP archive:',
    '```bash',
    'npm run package:firefox',
    '```',
    '',
    `The packaged archive is output to \`release/nicolivehelperxx_firefox_${version}.zip\`.`,
    '',
  ].join('\n');
}

function packageSource() {
  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.version || typeof pkg.version !== 'string') {
    throw new Error('Invalid package.json: missing "version" field.');
  }

  const files = [];

  for (const dirName of SOURCE_INCLUDE_DIRS) {
    const dirPath = path.join(rootDir, dirName);
    if (fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()) {
      files.push(...collectFiles(dirPath, rootDir));
    }
  }

  for (const fileName of SOURCE_INCLUDE_FILES) {
    const filePath = path.join(rootDir, fileName);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      files.push({ fullPath: filePath, relPath: fileName });
    }
  }

  files.push({
    relPath: 'BUILD_AMO.md',
    content: Buffer.from(buildAmoInstructions(pkg.version), 'utf8'),
    mtime: new Date(),
  });

  files.sort((a, b) => a.relPath.localeCompare(b.relPath));

  fs.mkdirSync(releaseDir, { recursive: true });
  const zipName = `nicolivehelperxx_source_${pkg.version}.zip`;
  const zipPath = path.join(releaseDir, zipName);

  const zipBuffer = createZipBuffer(files);
  fs.writeFileSync(zipPath, zipBuffer);

  const sizeKB = (zipBuffer.length / 1024).toFixed(2);
  console.log(
    `[package] Firefox AMO Source: ${path.relative(rootDir, zipPath)} (${files.length} files, ${sizeKB} KB)`
  );
}

const args = process.argv.slice(2);
const requested = args.length > 0 ? args : [...Object.keys(TARGETS), 'source'];

for (const target of requested) {
  if (target === 'source') {
    packageSource();
  } else {
    packageBrowser(target);
  }
}
