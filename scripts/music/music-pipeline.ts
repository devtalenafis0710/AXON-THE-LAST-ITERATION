import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_MUSIC_CUES,
  ORIGINAL_MUSIC_LICENSE_REF,
} from '../../src/audio/music/MusicConfig';
import {
  buildMusicAssetManifest,
  validateMusicCoverage,
} from '../../src/audio/music/MusicAssetRegistry';
import type {
  MusicAssetManifestEntry,
  MusicAssetMetadataRecord,
  MusicAssetStatus,
} from '../../src/audio/music/MusicTypes';

interface Args {
  readonly validateOnly: boolean;
  readonly strictRelease: boolean;
  readonly dryRun: boolean;
  readonly emitManifest: boolean;
  readonly cueFilter: string | null;
}

interface SidecarMusicLicense {
  readonly assetId?: string;
  readonly cueId?: string;
  readonly stemId?: string;
  readonly compositionSource?: string;
  readonly compositionRevision?: string;
  readonly sampleRateHz?: number;
  readonly channels?: number;
  readonly durationSeconds?: number;
  readonly decodedFrameCount?: number;
  readonly loopStartSeconds?: number;
  readonly loopEndSeconds?: number;
  readonly checksumSha256?: string;
  readonly fileSizeBytes?: number;
  readonly maxVolumeDb?: number | null;
  readonly meanVolumeDb?: number | null;
  readonly cueSummedMixLufs?: number | null;
  readonly cueSummedMixTruePeakDbtp?: number | null;
  readonly license?: string;
  readonly licenseRef?: string;
  readonly outputUsageRights?: string;
  readonly redistributionCleared?: boolean;
  readonly provisional?: boolean;
  readonly instrumentSources?: string;
  readonly productionMethod?: string;
  readonly requiredAttribution?: string;
}

function parseArgs(argv: readonly string[]): Args {
  let cueFilter: string | null = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--cue' && argv[i + 1]) cueFilter = argv[++i]!;
  }
  const strictRelease = argv.includes('--strict-release');
  const validateOnly = argv.includes('--validate-only');
  const dryRun = argv.includes('--dry-run');
  const emitManifest =
    argv.includes('--manifest') || (!strictRelease && validateOnly) || argv.length === 0;
  return { validateOnly, strictRelease, dryRun, emitManifest, cueFilter };
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function hasCompleteProvenance(meta: SidecarMusicLicense | undefined): boolean {
  if (!meta) return false;
  return Boolean(
    meta.redistributionCleared === true &&
      meta.provisional !== true &&
      meta.license &&
      meta.licenseRef &&
      !meta.licenseRef.startsWith('UNRESOLVED') &&
      meta.compositionSource &&
      meta.compositionRevision &&
      meta.outputUsageRights &&
      meta.instrumentSources &&
      meta.productionMethod &&
      meta.requiredAttribution,
  );
}

function emitGeneratedMetadataTs(
  targetPath: string,
  metadataMap: ReadonlyMap<string, MusicAssetMetadataRecord>,
): void {
  const entries = Array.from(metadataMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  const lines = [
    "import type { MusicAssetMetadataRecord } from './MusicTypes';",
    '',
    '/**',
    ' * Auto-generated lightweight metadata index produced by `npm run music:manifest`.',
    ' * Contains ONLY file sizes, durations, decoded frame counts, loop boundaries, SHA256 hashes,',
    ' * composition revisions, and license references. Zero raw audio bytes are embedded in JS.',
    ' */',
    'export const GENERATED_MUSIC_ASSET_METADATA: ReadonlyMap<string, MusicAssetMetadataRecord> =',
    '  new Map<string, MusicAssetMetadataRecord>(',
    `    ${JSON.stringify(entries, null, 2)},`,
    '  );',
    '',
  ];
  fs.writeFileSync(targetPath, lines.join('\n'), 'utf8');
}

function serializeCsv(entries: readonly MusicAssetManifestEntry[]): string {
  const header = [
    'AssetID',
    'CueID',
    'StemID',
    'Title',
    'Category',
    'Runtime_Asset_Path',
    'SampleRate_Hz',
    'Channels',
    'Duration_Sec',
    'Decoded_Frames',
    'BPM',
    'TimeSignature',
    'Loop',
    'LoopStart_Sec',
    'LoopEnd_Sec',
    'BaseGain',
    'TransitionGroup',
    'File_Size_Bytes',
    'Checksum_SHA256',
    'CompositionRevision',
    'Status',
    'License_Ref',
  ].join(',');

  const esc = (v: string) =>
    v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;

  const rows = entries.map((e) =>
    [
      e.assetId,
      e.cueId,
      e.stemId,
      e.title,
      e.category,
      e.runtimeAssetPath,
      String(e.sampleRateHz),
      String(e.channels),
      e.actualDurationSeconds !== null ? e.actualDurationSeconds.toFixed(4) : '',
      e.decodedFrameCount !== null ? String(e.decodedFrameCount) : '',
      String(e.bpm),
      e.timeSignature,
      String(e.loop),
      e.loopStartSeconds.toFixed(4),
      e.loopEndSeconds.toFixed(4),
      e.baseGain.toFixed(2),
      e.transitionGroup,
      String(e.fileSizeBytes),
      e.checksumSha256 ?? '',
      e.compositionRevision,
      e.status,
      e.licenseRef,
    ]
      .map(esc)
      .join(','),
  );
  return `${header}\n${rows.join('\n')}\n`;
}

function buildCoverageMd(
  report: ReturnType<typeof validateMusicCoverage>,
  entries: readonly MusicAssetManifestEntry[],
): string {
  const totalMb = (report.totalBytes / (1024 * 1024)).toFixed(2);
  const totalMin = (report.totalDurationSeconds / 60).toFixed(2);
  let md = `# AXON: THE LAST ITERATION — Music Coverage Report

**Phase:** \`12C — Adaptive Music System & Original Cinematic Soundtrack\`  
**Principal Themes:** ${report.principalCueCount}  
**Transition Stingers:** ${report.stingerCount}  
**Total Required Music Assets:** ${report.totalRequired}  
**Approved Playable Assets (\`READY\`):** ${report.readyCount} (${report.approvedCoveragePercent}%)  
**Provisional / Missing / Stale / Invalid:** ${report.provisionalCount} / ${report.missingCount} / ${report.staleCount} / ${report.invalidCount}  
**Total Deployed Music Size:** ${totalMb} MB (${report.totalBytes.toLocaleString('en-US')} bytes)  
**Total Unique Rendered Duration:** ${report.totalDurationSeconds.toFixed(2)} s (${totalMin} min)

---

## 1. Asset Coverage Table

| Asset ID | Cue | Stem | Category | BPM | Loop | Duration (s) | Size (KB) | Status | License |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
`;
  for (const e of entries) {
    md += `| \`${e.assetId}\` | ${e.title} | \`${e.stemId}\` | ${e.category} | ${e.bpm} | ${e.loop ? 'Yes' : 'No'} | ${e.actualDurationSeconds?.toFixed(2) ?? '—'} | ${(e.fileSizeBytes / 1024).toFixed(1)} | \`${e.status}\` | \`${e.licenseRef}\` |\n`;
  }
  return md;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const root = process.cwd();
  const prodMusicDir = path.join(root, 'audio-production', 'music');
  const compDir = path.join(prodMusicDir, 'compositions');
  const mastersDir = path.join(prodMusicDir, 'masters');
  const reportsDir = path.join(prodMusicDir, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });

  const licensesPath = path.join(mastersDir, 'asset-licenses.json');
  const sidecar: Record<string, SidecarMusicLicense> = fs.existsSync(licensesPath)
    ? (JSON.parse(fs.readFileSync(licensesPath, 'utf8')) as Record<string, SidecarMusicLicense>)
    : {};

  // Read live composition revisions from exported JSON sources if present
  const expectedRevByCue = new Map<string, string>();
  for (const cue of ALL_MUSIC_CUES) {
    const compPath = path.join(compDir, `${cue.cueId}.json`);
    if (fs.existsSync(compPath)) {
      const parsed = JSON.parse(fs.readFileSync(compPath, 'utf8')) as {
        compositionRevision?: string;
      };
      if (parsed.compositionRevision) {
        expectedRevByCue.set(cue.cueId, parsed.compositionRevision);
      }
    }
  }

  const metadataMap = new Map<string, MusicAssetMetadataRecord>();
  const releaseBlockers: string[] = [];

  for (const cue of ALL_MUSIC_CUES) {
    for (const stem of cue.stems) {
      const fullPath = path.join(root, 'public', stem.runtimeAssetPath);
      const meta = sidecar[stem.assetId];
      const expectedRev = expectedRevByCue.get(cue.cueId) ?? meta?.compositionRevision ?? 'UNVERIFIED';

      if (!fs.existsSync(fullPath)) {
        if (args.strictRelease) {
          releaseBlockers.push(`MISSING music file: public/${stem.runtimeAssetPath} (${stem.assetId})`);
        }
        continue;
      }

      const stat = fs.statSync(fullPath);
      const actualSha = stat.size > 0 ? sha256File(fullPath) : null;

      let status: MusicAssetStatus = 'INVALID';
      if (stat.size <= 2048 || !meta?.durationSeconds || meta.durationSeconds <= 0.5) {
        status = 'INVALID';
        releaseBlockers.push(`INVALID size/duration: ${stem.assetId}`);
      } else if (!meta.checksumSha256 || actualSha !== meta.checksumSha256) {
        status = 'INVALID';
        releaseBlockers.push(`INVALID checksum mismatch: ${stem.assetId}`);
      } else if (meta.compositionRevision !== expectedRev) {
        status = 'STALE';
        releaseBlockers.push(`STALE composition revision for ${stem.assetId}`);
      } else if (!hasCompleteProvenance(meta)) {
        status = 'PROVISIONAL';
        releaseBlockers.push(`PROVISIONAL or incomplete provenance: ${stem.assetId}`);
      } else {
        status = 'READY';
      }

      metadataMap.set(stem.assetId, {
        fileSizeBytes: stat.size,
        sampleRateHz: meta?.sampleRateHz ?? 44100,
        channels: meta?.channels ?? 2,
        durationSeconds: meta?.durationSeconds ?? 0,
        decodedFrameCount: meta?.decodedFrameCount ?? 0,
        loopStartSeconds: meta?.loopStartSeconds ?? 0,
        loopEndSeconds: meta?.loopEndSeconds ?? (meta?.durationSeconds ?? 0),
        checksumSha256: actualSha,
        compositionRevision: meta?.compositionRevision ?? expectedRev,
        status,
        licenseRef: meta?.licenseRef ?? ORIGINAL_MUSIC_LICENSE_REF,
        maxVolumeDb: meta?.maxVolumeDb ?? null,
        meanVolumeDb: meta?.meanVolumeDb ?? null,
        cueSummedMixLufs: meta?.cueSummedMixLufs ?? null,
        cueSummedMixTruePeakDbtp: meta?.cueSummedMixTruePeakDbtp ?? null,
      });
    }
  }

  const entries = buildMusicAssetManifest(ALL_MUSIC_CUES, metadataMap);
  const coverage = validateMusicCoverage(ALL_MUSIC_CUES, entries);

  if (args.dryRun) {
    const filtered = args.cueFilter ? entries.filter((e) => e.cueId === args.cueFilter) : entries;
    console.log(`[music:dry-run] Matched ${filtered.length}/${entries.length} music assets.`);
    for (const e of filtered) {
      console.log(`  - ${e.assetId} (${e.status}) -> public/${e.runtimeAssetPath}`);
    }
    return;
  }

  if (args.emitManifest) {
    fs.writeFileSync(path.join(root, 'docs', 'MUSIC_ASSET_MANIFEST.csv'), serializeCsv(entries), 'utf8');
    fs.writeFileSync(
      path.join(reportsDir, 'music-runtime-manifest.json'),
      JSON.stringify({ generatedAt: new Date().toISOString(), ...coverage, entries }, null, 2),
      'utf8',
    );
    fs.writeFileSync(path.join(root, 'docs', 'MUSIC_COVERAGE_REPORT.md'), buildCoverageMd(coverage, entries), 'utf8');
    emitGeneratedMetadataTs(
      path.join(root, 'src', 'audio', 'music', 'GeneratedMusicAssetMetadata.ts'),
      metadataMap,
    );
  }

  const label = args.strictRelease ? 'music-pipeline:release' : 'music-pipeline';
  console.log(
    `[${label}] Validated ${coverage.totalRequired} music assets (${coverage.principalCueCount} principal cues + ${coverage.stingerCount} stingers): READY=${coverage.readyCount}, PROVISIONAL=${coverage.provisionalCount}, MISSING=${coverage.missingCount}, STALE=${coverage.staleCount}, INVALID=${coverage.invalidCount} (${coverage.approvedCoveragePercent}% coverage).`,
  );

  if (!coverage.validManifestIntegrity) {
    console.error('Music manifest integrity errors:', coverage.errors);
    process.exit(1);
  }

  if (args.strictRelease) {
    const failed =
      coverage.readyCount !== coverage.totalRequired ||
      coverage.missingCount > 0 ||
      coverage.staleCount > 0 ||
      coverage.invalidCount > 0 ||
      coverage.provisionalCount > 0 ||
      coverage.approvedCoveragePercent < 100 ||
      releaseBlockers.length > 0;
    if (failed) {
      console.error(`[music-pipeline:release] FAILED strict release gate (${releaseBlockers.length} blockers).`);
      for (const b of releaseBlockers.slice(0, 20)) console.error(`  - ${b}`);
      process.exit(1);
    }
    console.log(
      `[music-pipeline:release] PASSED strict release gate: ${coverage.readyCount}/${coverage.totalRequired} assets READY, 100% cleared, aligned & SHA256 verified.`,
    );
  }
}

main();
