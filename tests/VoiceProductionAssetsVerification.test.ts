import { describe, expect, it } from 'vitest';
import { AudioManager } from '../src/audio/AudioManager';
import { WebAudioVoiceAdapter } from '../src/audio/WebAudioVoiceAdapter';
import { CHARACTER_VOICE_PROFILES } from '../src/audio/voice/CharacterVoiceProfiles';
import { GENERATED_VOICE_ASSET_METADATA } from '../src/audio/voice/GeneratedVoiceAssetMetadata';
import { validateVoiceCoverage } from '../src/audio/voice/VoiceCoverageValidator';
import { TypedEventBus } from '../src/core/TypedEventBus';
import {
  buildVoiceAssetManifest,
  computeDialogueTextRevision,
  normalizeRuntimeVoicePath,
} from '../src/narrative/dialogue/VoiceManifest';
import { ALL_DIALOGUE_LINES } from '../src/narrative/scripts/NarrativeConfig';

interface NodeFsLike {
  existsSync(p: string): boolean;
  readFileSync(p: string): Uint8Array;
  readFileSync(p: string, encoding: 'utf8'): string;
}

interface NodeCryptoLike {
  createHash(alg: string): {
    update(data: Uint8Array): { digest(format: 'hex'): string };
  };
}

interface NodePathLike {
  join(...segments: string[]): string;
}

interface LicenseRecord {
  readonly sourceModel: string;
  readonly modelVersion: string;
  readonly voiceId: string;
  readonly license: string;
  readonly licenseRef: string;
  readonly outputUsageRights: string;
  readonly redistributionCleared: boolean;
  readonly provisional: boolean;
  readonly textRevision: string;
  readonly productionMethod: string;
  readonly requiredAttribution: string;
  readonly durationSeconds: number;
  readonly fileSizeBytes: number;
  readonly checksumSha256: string;
  readonly maxVolumeDb: number;
  readonly meanVolumeDb: number;
}

async function loadNodeHelpers(): Promise<{
  fs: NodeFsLike;
  crypto: NodeCryptoLike;
  path: NodePathLike;
  root: string;
}> {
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
  // ID3v2 tag header ("ID3")
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    return true;
  }
  // Raw MPEG frame sync (11 set bits: 0xFF followed by 0xE0 mask)
  return buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0;
}

describe('Phase 12B Production Voice Assets & Strict Release Verification', () => {
  it('verifies all 83 runtime MP3 files on disk, SHA256 checksums, revisions, peak bounds, and Apache-2.0 licenses', async () => {
    const { fs, crypto, path, root } = await loadNodeHelpers();
    const publicDir = path.join(root, 'public');
    const licensesPath = path.join(root, 'audio-production', 'masters', 'asset-licenses.json');

    expect(fs.existsSync(licensesPath)).toBe(true);
    const licenses = JSON.parse(fs.readFileSync(licensesPath, 'utf8')) as Record<
      string,
      LicenseRecord
    >;

    const manifest = buildVoiceAssetManifest(ALL_DIALOGUE_LINES, GENERATED_VOICE_ASSET_METADATA);
    const coverage = validateVoiceCoverage(ALL_DIALOGUE_LINES, manifest);

    expect(coverage.validManifestIntegrity).toBe(true);
    expect(coverage.errors).toEqual([]);
    expect(coverage.totalRequired).toBe(83);
    expect(coverage.readyCount).toBe(83);
    expect(coverage.missingCount).toBe(0);
    expect(coverage.staleCount).toBe(0);
    expect(coverage.invalidCount).toBe(0);
    expect(coverage.provisionalCount).toBe(0);
    expect(coverage.approvedCoveragePercent).toBe(100);

    for (const line of ALL_DIALOGUE_LINES) {
      const relPath = normalizeRuntimeVoicePath(line);
      const fullPath = path.join(publicDir, relPath);
      expect(fs.existsSync(fullPath), `Missing MP3 for ${line.id}: ${fullPath}`).toBe(true);

      const bytes = fs.readFileSync(fullPath);
      expect(bytes.length).toBeGreaterThan(1024);
      expect(hasValidMp3Header(bytes), `Invalid MP3 header for ${line.id}`).toBe(true);

      const actualSha = crypto.createHash('sha256').update(bytes).digest('hex');
      const lic = licenses[line.id];
      expect(lic, `Missing license entry for ${line.id}`).toBeDefined();
      expect(lic!.sourceModel).toBe('hexgrad/Kokoro-82M');
      expect(lic!.modelVersion).toBe('v1.0');
      expect(lic!.voiceId).toBe(CHARACTER_VOICE_PROFILES[line.speakerId].voiceId);
      expect(lic!.license).toBe('Apache-2.0');
      expect(lic!.licenseRef).toBe('APACHE-2.0-KOKORO-82M-V1.0');
      expect(lic!.redistributionCleared).toBe(true);
      expect(lic!.provisional).toBe(false);
      expect(lic!.outputUsageRights.length).toBeGreaterThan(10);
      expect(lic!.productionMethod.length).toBeGreaterThan(10);
      expect(lic!.requiredAttribution.length).toBeGreaterThan(10);
      expect(lic!.textRevision).toBe(computeDialogueTextRevision(line));
      expect(lic!.checksumSha256).toBe(actualSha);
      expect(lic!.fileSizeBytes).toBe(bytes.length);
      expect(lic!.durationSeconds).toBeGreaterThan(0.5);
      expect(lic!.maxVolumeDb).toBeLessThanOrEqual(-0.3);
      expect(lic!.meanVolumeDb).toBeGreaterThan(-40.0);

      const genMeta = GENERATED_VOICE_ASSET_METADATA.get(line.id);
      expect(genMeta?.status).toBe('READY');
      expect(genMeta?.checksumSha256).toBe(actualSha);
      expect(genMeta?.textRevision).toBe(computeDialogueTextRevision(line));
    }
  });

  it('hydrates WebAudioVoiceAdapter with all 83 playable URLs and loads real MP3 bytes from public/audio/voice/', async () => {
    const { fs, path, root } = await loadNodeHelpers();
    const publicDir = path.join(root, 'public');

    const bus = new TypedEventBus();
    const audio = new AudioManager({ eventBus: bus });
    const adapter = new WebAudioVoiceAdapter(audio, {
      baseUrl: '/',
      fetchFn: async (url) => {
        const diskPath = path.join(publicDir, url.replace(/^\/+/, ''));
        const buf = fs.readFileSync(diskPath);
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      },
      decodeFn: async (_ctx, bytes) => {
        expect(bytes.byteLength).toBeGreaterThan(1024);
        const samples = new Float32Array(2400);
        return {
          sampleRate: 2400,
          length: samples.length,
          numberOfChannels: 1,
          getChannelData: () => samples,
        };
      },
    });

    for (const line of ALL_DIALOGUE_LINES) {
      const url = adapter.registry.getPlayableAssetUrl(line.voiceAssetId);
      expect(url).toBe(`/${normalizeRuntimeVoicePath(line)}`);
    }

    const sampleLineIds = [
      'sys.prologue.boot.001',
      'eve.prologue.boot.002',
      'mira.arc01.001',
      'sentinel.ch01.intro.001',
      'mason.ch02.intro.001',
      'paradox.ch03.intro.001',
      'axon.ch04.phase4.001',
      'eve.ending.closure.003',
    ];
    const dummyCtx = {} as never;
    for (const lineId of sampleLineIds) {
      const entry = adapter.registry.getByLineId(lineId)!;
      const url = adapter.registry.getPlayableAssetUrl(entry.voiceAssetId)!;
      const loaded = await adapter.loader.load(dummyCtx, entry.voiceAssetId, url);
      expect(loaded).not.toBeNull();
      expect(loaded!.durationSeconds).toBeGreaterThan(0);
    }

    audio.dispose();
  });
});
