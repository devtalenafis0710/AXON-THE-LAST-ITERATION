import { describe, expect, it } from 'vitest';
import { GENERATED_MUSIC_ASSET_METADATA } from '../src/audio/music/GeneratedMusicAssetMetadata';
import { MusicAssetLoader } from '../src/audio/music/MusicAssetLoader';
import {
  MusicAssetRegistry,
  buildMusicAssetManifest,
  validateMusicCoverage,
} from '../src/audio/music/MusicAssetRegistry';
import { ALL_MUSIC_CUES, ORIGINAL_MUSIC_LICENSE_REF } from '../src/audio/music/MusicConfig';

interface NodeFsLike {
  existsSync(p: string): boolean;
  readFileSync(p: string): Uint8Array;
  readFileSync(p: string, encoding: 'utf8'): string;
}
interface NodeCryptoLike {
  createHash(alg: string): { update(data: Uint8Array): { digest(fmt: 'hex'): string } };
}
interface NodePathLike {
  join(...segments: string[]): string;
}

interface MusicLicenseRecord {
  readonly assetId: string;
  readonly cueId: string;
  readonly stemId: string;
  readonly runtimeAssetPath: string;
  readonly compositionSource: string;
  readonly compositionRevision: string;
  readonly sampleRateHz: number;
  readonly channels: number;
  readonly durationSeconds: number;
  readonly decodedFrameCount: number;
  readonly loop: boolean;
  readonly loopStartSeconds: number;
  readonly loopEndSeconds: number;
  readonly loopBoundaryMaxJump: number;
  readonly fileSizeBytes: number;
  readonly checksumSha256: string;
  readonly maxVolumeDb: number;
  readonly meanVolumeDb: number;
  readonly license: string;
  readonly licenseRef: string;
  readonly redistributionCleared: boolean;
  readonly provisional: boolean;
}

async function loadNodeHelpers() {
  const fsMod = (await import('node:fs' as string)) as { default: NodeFsLike };
  const cryptoMod = (await import('node:crypto' as string)) as { default: NodeCryptoLike };
  const pathMod = (await import('node:path' as string)) as { default: NodePathLike };
  const proc = (globalThis as unknown as { process?: { cwd(): string } }).process;
  return {
    fs: fsMod.default,
    crypto: cryptoMod.default,
    path: pathMod.default,
    root: proc ? proc.cwd() : '.',
  };
}

function hasValidMp3Header(buf: Uint8Array): boolean {
  if (buf.length < 4) return false;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  return buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0;
}

describe('Phase 12C Production Music Assets, Stem Alignment & Release Coverage', () => {
  it('verifies all 40 runtime MP3 files on disk, stereo specs, SHA256 hashes, synchronized frame counts, loop continuity, and provenance', async () => {
    const { fs, crypto, path, root } = await loadNodeHelpers();
    const publicDir = path.join(root, 'public');
    const licensesPath = path.join(
      root,
      'audio-production',
      'music',
      'masters',
      'asset-licenses.json',
    );

    expect(fs.existsSync(licensesPath)).toBe(true);
    const licenses = JSON.parse(fs.readFileSync(licensesPath, 'utf8')) as Record<
      string,
      MusicLicenseRecord
    >;

    const manifest = buildMusicAssetManifest(ALL_MUSIC_CUES, GENERATED_MUSIC_ASSET_METADATA);
    const report = validateMusicCoverage(ALL_MUSIC_CUES, manifest);

    expect(report.validManifestIntegrity).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.principalCueCount).toBe(13);
    expect(report.stingerCount).toBe(6);
    expect(report.totalRequired).toBe(40);
    expect(report.readyCount).toBe(40);
    expect(report.missingCount).toBe(0);
    expect(report.staleCount).toBe(0);
    expect(report.invalidCount).toBe(0);
    expect(report.provisionalCount).toBe(0);
    expect(report.approvedCoveragePercent).toBe(100);

    for (const cue of ALL_MUSIC_CUES) {
      const compPath = path.join(root, 'audio-production', 'music', 'compositions', `${cue.cueId}.json`);
      expect(fs.existsSync(compPath), `Missing editable composition JSON for ${cue.cueId}`).toBe(true);

      const syncFrames = new Map<number, number>();
      for (const stem of cue.stems) {
        const fullPath = path.join(publicDir, stem.runtimeAssetPath);
        expect(fs.existsSync(fullPath), `Missing music MP3: ${fullPath}`).toBe(true);

        const bytes = fs.readFileSync(fullPath);
        expect(bytes.length).toBeGreaterThan(2048);
        expect(hasValidMp3Header(bytes), `Invalid MP3 header: ${stem.assetId}`).toBe(true);

        const actualSha = crypto.createHash('sha256').update(bytes).digest('hex');
        const lic = licenses[stem.assetId];
        expect(lic, `Missing license record: ${stem.assetId}`).toBeDefined();
        expect(lic!.checksumSha256).toBe(actualSha);
        expect(lic!.fileSizeBytes).toBe(bytes.length);
        expect(lic!.sampleRateHz).toBe(44100);
        expect(lic!.channels).toBe(2);
        expect(lic!.durationSeconds).toBeGreaterThan(1.0);
        expect(lic!.decodedFrameCount).toBeGreaterThan(44100);
        expect(lic!.maxVolumeDb).toBeLessThanOrEqual(-0.1);
        expect(lic!.meanVolumeDb).toBeGreaterThan(-48.0);
        expect(lic!.licenseRef).toBe(ORIGINAL_MUSIC_LICENSE_REF);
        expect(lic!.redistributionCleared).toBe(true);
        expect(lic!.provisional).toBe(false);

        if (stem.loop) {
          expect(lic!.loopStartSeconds).toBe(0);
          expect(lic!.loopEndSeconds).toBeGreaterThan(10);
          expect(lic!.loopBoundaryMaxJump).toBeLessThan(0.15);
          const prev = syncFrames.get(stem.bars);
          if (prev !== undefined) {
            expect(lic!.decodedFrameCount).toBe(prev);
          } else {
            syncFrames.set(stem.bars, lic!.decodedFrameCount);
          }
        }
      }
    }
  });

  it('loads real music MP3s from public/audio/music/, deduplicates fetches, and enforces byte-bounded LRU pinning', async () => {
    const { fs, path, root } = await loadNodeHelpers();
    const publicDir = path.join(root, 'public');
    const manifest = buildMusicAssetManifest(ALL_MUSIC_CUES, GENERATED_MUSIC_ASSET_METADATA);
    const registry = new MusicAssetRegistry(manifest, '/');

    let fetchCount = 0;
    const loader = new MusicAssetLoader({
      maxDecodedBytes: 1800, // Tight budget for deterministic eviction test
      fetchFn: async (url) => {
        fetchCount += 1;
        const diskPath = path.join(publicDir, url.replace(/^\/+/, ''));
        const bytes = fs.readFileSync(diskPath);
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      },
      decodeFn: async (_ctx, bytes) => {
        expect(bytes.byteLength).toBeGreaterThan(2048);
        // 100 stereo Float32 frames = 800 bytes
        const arr = new Float32Array(100);
        return {
          sampleRate: 100,
          length: 100,
          numberOfChannels: 2,
          getChannelData: () => arr,
        };
      },
    });

    const dummyCtx = {} as never;
    const url1 = registry.getPlayableAssetUrl('exp_wake_up__atmosphere')!;
    const url2 = registry.getPlayableAssetUrl('exp_wake_up__melody')!;
    const url3 = registry.getPlayableAssetUrl('boss_sentinel__base')!;

    // Concurrent fetch deduplication
    const [a, b] = await Promise.all([
      loader.load(dummyCtx, 'exp_wake_up__atmosphere', url1),
      loader.load(dummyCtx, 'exp_wake_up__atmosphere', url1),
    ]);
    expect(a).not.toBeNull();
    expect(a).toBe(b);
    expect(fetchCount).toBe(1);

    // Pin active stem and load 2 more -> unpinned stem evicts, pinned stem stays resident
    loader.setPinned('exp_wake_up__atmosphere', true);
    await loader.load(dummyCtx, 'exp_wake_up__melody', url2);
    await loader.load(dummyCtx, 'boss_sentinel__base', url3);

    expect(loader.getCached('exp_wake_up__atmosphere')).not.toBeNull();
    expect(loader.getCached('exp_wake_up__melody')).toBeNull();
    expect(loader.getTotalDecodedBytes()).toBeLessThanOrEqual(1800);
  });
});
