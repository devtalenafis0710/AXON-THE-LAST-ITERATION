#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION_TAG = `v${PKG.version}`;
const RELEASE_DIR = path.join(ROOT, 'release');
const STAGE_DIR = path.join(RELEASE_DIR, '.stage-web');
const ZIP_NAME = `axon-the-last-iteration-${VERSION_TAG}-web.zip`;
const ZIP_PATH = path.join(RELEASE_DIR, ZIP_NAME);

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function main() {
  // 1. Validate dist/ and regenerate docs/RELEASE_ASSET_MANIFEST.json
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'release', 'validate-dist.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });

  mkdirSync(RELEASE_DIR, { recursive: true });
  if (existsSync(STAGE_DIR)) rmSync(STAGE_DIR, { recursive: true, force: true });
  if (existsSync(ZIP_PATH)) rmSync(ZIP_PATH, { force: true });

  // 2. Stage clean static distribution + THIRD_PARTY_NOTICES.md + RELEASE_ASSET_MANIFEST.json
  mkdirSync(STAGE_DIR, { recursive: true });
  execFileSync('cp', ['-R', path.join(ROOT, 'dist', '.'), STAGE_DIR], { stdio: 'inherit' });
  copyFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(STAGE_DIR, 'THIRD_PARTY_NOTICES.md'));
  copyFileSync(
    path.join(ROOT, 'docs', 'RELEASE_ASSET_MANIFEST.json'),
    path.join(STAGE_DIR, 'RELEASE_ASSET_MANIFEST.json'),
  );

  // 3. Build reproducible ZIP archive (excludes macOS metadata)
  execFileSync('zip', ['-r', '-q', '-X', '-9', ZIP_PATH, '.'], {
    cwd: STAGE_DIR,
    stdio: 'inherit',
  });

  // 4. Verify ZIP integrity using unzip -t
  execFileSync('unzip', ['-t', '-q', ZIP_PATH], { stdio: 'inherit' });

  // Clean temporary staging folder
  rmSync(STAGE_DIR, { recursive: true, force: true });

  // 5. Copy companion release artifacts into release/
  const companions = [
    { src: path.join(ROOT, 'RELEASE_NOTES.md'), dest: 'RELEASE_NOTES.md' },
    { src: path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), dest: 'THIRD_PARTY_NOTICES.md' },
    { src: path.join(ROOT, 'docs', 'RELEASE_ASSET_MANIFEST.json'), dest: 'RELEASE_ASSET_MANIFEST.json' },
  ];

  const checksumLines = [`${sha256File(ZIP_PATH)}  ${ZIP_NAME}`];
  for (const item of companions) {
    if (!existsSync(item.src)) {
      throw new Error(`Missing required release companion file: ${item.src}`);
    }
    const destPath = path.join(RELEASE_DIR, item.dest);
    copyFileSync(item.src, destPath);
    checksumLines.push(`${sha256File(destPath)}  ${item.dest}`);
  }

  writeFileSync(path.join(RELEASE_DIR, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8');

  const zipBytes = statSync(ZIP_PATH).size;
  console.log(
    `[release:package] SUCCESS: Built ${ZIP_NAME} (${(zipBytes / (1024 * 1024)).toFixed(2)} MB) + SHA256SUMS.txt + release docs in release/`,
  );
}

main();
