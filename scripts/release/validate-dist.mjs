#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const PKG = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const MANIFEST_OUT = path.join(ROOT, 'docs', 'RELEASE_ASSET_MANIFEST.json');

const FORBIDDEN_PATTERNS = [
  /\.map$/i,
  /\.wav$/i,
  /\.pth$/i,
  /\.py$/i,
  /\.venv/i,
  /(^|\/)\.env/i,
  /(^|\/)\.DS_Store$/i,
  /node_modules\//i,
  /audio-production\//i,
];

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (entry.isFile()) {
      results.push({
        fullPath: full,
        relPath: path.relative(baseDir, full).split(path.sep).join('/'),
      });
    }
  }
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function classifyAsset(relPath) {
  if (relPath.endsWith('.html')) return 'html';
  if (relPath.endsWith('.css')) return 'css';
  if (relPath.endsWith('.js')) return 'javascript';
  if (relPath.endsWith('.wasm')) return 'wasm';
  if (relPath.startsWith('audio/voice/') && relPath.endsWith('.mp3')) return 'voice_audio';
  if (relPath.startsWith('audio/music/') && relPath.endsWith('.mp3')) return 'music_audio';
  if (relPath.endsWith('.svg') || relPath.endsWith('.png') || relPath.endsWith('.webp')) {
    return 'visual_asset';
  }
  return 'other';
}

function main() {
  if (!existsSync(DIST_DIR)) {
    console.error('[release:validate-dist] ERROR: dist/ directory does not exist. Run npm run build first.');
    process.exit(1);
  }

  const files = walkFiles(DIST_DIR);
  const errors = [];
  const entries = [];
  const categoryTotals = {};
  let totalBytes = 0;

  for (const file of files) {
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.test(file.relPath)) {
        errors.push(`Forbidden file found in dist/: ${file.relPath}`);
      }
    }

    const sizeBytes = statSync(file.fullPath).size;
    const sha256 = sha256File(file.fullPath);
    const category = classifyAsset(file.relPath);
    totalBytes += sizeBytes;

    categoryTotals[category] = categoryTotals[category] ?? { count: 0, bytes: 0 };
    categoryTotals[category].count += 1;
    categoryTotals[category].bytes += sizeBytes;

    entries.push({
      path: file.relPath,
      sizeBytes,
      sha256,
      category,
    });

    // Scan built HTML/CSS/app JS for exposed local paths or localhost URLs
    if (
      (category === 'html' || category === 'css' || category === 'javascript') &&
      !file.relPath.includes('vendor-')
    ) {
      const text = readFileSync(file.fullPath, 'utf8');
      if (text.includes('/Users/')) {
        errors.push(`Hardcoded workstation path (/Users/) found in dist/${file.relPath}`);
      }
      if (text.includes('localhost:') || text.includes('127.0.0.1:')) {
        errors.push(`Hardcoded localhost URL found in dist/${file.relPath}`);
      }
    }
  }

  const entryByPath = new Map(entries.map((e) => [e.path, e]));

  // Verify core web artifacts
  if (!entryByPath.has('index.html')) errors.push('Missing dist/index.html');
  if (!entryByPath.has('favicon.svg')) errors.push('Missing dist/favicon.svg');
  const cssCount = categoryTotals.css?.count ?? 0;
  const jsCount = categoryTotals.javascript?.count ?? 0;
  if (cssCount < 1) errors.push('Missing hashed CSS bundle in dist/assets/');
  if (jsCount < 3) {
    errors.push(`Expected at least 3 JS chunks (app, vendor-three, vendor-rapier), found ${jsCount}`);
  }

  // Verify all 83 voice MP3s against voice runtime manifest
  const voiceManifestPath = path.join(ROOT, 'audio-production', 'manifests', 'voice-runtime-manifest.json');
  const voiceManifest = JSON.parse(readFileSync(voiceManifestPath, 'utf8'));
  const voiceItems = Array.isArray(voiceManifest.entries) ? voiceManifest.entries : [];
  if (voiceItems.length !== 83) {
    errors.push(`Voice manifest count mismatch: expected 83, got ${voiceItems.length}`);
  }
  for (const item of voiceItems) {
    const rel = String(item.runtimeAssetPath ?? '').replace(/^\/+/, '');
    const distEntry = entryByPath.get(rel);
    if (!distEntry) {
      errors.push(`Missing voice asset in dist/: ${rel}`);
    } else if (item.sha256 && distEntry.sha256 !== item.sha256) {
      errors.push(`SHA256 mismatch for dist/${rel}`);
    }
  }

  // Verify all 40 music MP3s against music runtime manifest
  const musicManifestPath = path.join(ROOT, 'audio-production', 'music', 'reports', 'music-runtime-manifest.json');
  const musicManifest = JSON.parse(readFileSync(musicManifestPath, 'utf8'));
  const musicItems = Array.isArray(musicManifest.assets)
    ? musicManifest.assets
    : Array.isArray(musicManifest.entries)
      ? musicManifest.entries
      : [];
  if (musicItems.length !== 40) {
    errors.push(`Music manifest count mismatch: expected 40, got ${musicItems.length}`);
  }
  for (const item of musicItems) {
    const rel = String(item.runtimeAssetPath ?? '').replace(/^\/+/, '');
    const distEntry = entryByPath.get(rel);
    if (!distEntry) {
      errors.push(`Missing music asset in dist/: ${rel}`);
    } else if (item.sha256 && distEntry.sha256 !== item.sha256) {
      errors.push(`SHA256 mismatch for dist/${rel}`);
    }
  }

  // Verify THIRD_PARTY_NOTICES.md exists
  const noticesPath = path.join(ROOT, 'THIRD_PARTY_NOTICES.md');
  if (!existsSync(noticesPath)) {
    errors.push('Missing THIRD_PARTY_NOTICES.md');
  }

  if (errors.length > 0) {
    console.error(`[release:validate-dist] FAILED with ${errors.length} error(s):`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  const noticesEntry = {
    path: 'THIRD_PARTY_NOTICES.md',
    sizeBytes: statSync(noticesPath).size,
    sha256: sha256File(noticesPath),
    category: 'license_notice',
  };

  const manifestDoc = {
    project: 'AXON: THE LAST ITERATION',
    version: PKG.version,
    releaseTag: `v${PKG.version}`,
    generatedAt: new Date().toISOString(),
    distributionDirectory: 'dist',
    totalDistFiles: entries.length,
    totalDistBytes: totalBytes,
    categorySummary: categoryTotals,
    voiceAssetsVerified: voiceItems.length,
    musicAssetsVerified: musicItems.length,
    licenseNotices: [noticesEntry],
    files: entries,
  };

  mkdirSync(path.dirname(MANIFEST_OUT), { recursive: true });
  writeFileSync(MANIFEST_OUT, `${JSON.stringify(manifestDoc, null, 2)}\n`, 'utf8');

  console.log(
    `[release:validate-dist] PASSED: ${entries.length} dist files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB), ` +
      `${voiceItems.length}/83 voice MP3s & ${musicItems.length}/40 music MP3s SHA256-verified, 0 forbidden files.`,
  );
  console.log(`[release:validate-dist] Wrote ${path.relative(ROOT, MANIFEST_OUT)}`);
}

main();
