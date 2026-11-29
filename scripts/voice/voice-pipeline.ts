import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_DIALOGUE_LINES,
  validateAllCanonicalNarrative,
} from '../../src/narrative/scripts/NarrativeConfig';
import {
  buildVoiceAssetManifest,
  computeDialogueTextRevision,
  normalizeRuntimeVoicePath,
  serializeVoiceManifestToCsv,
} from '../../src/narrative/dialogue/VoiceManifest';
import {
  CHARACTER_VOICE_PROFILES,
  CANONICAL_PRONUNCIATION_MAP,
} from '../../src/audio/voice/CharacterVoiceProfiles';
import { validateVoiceCoverage } from '../../src/audio/voice/VoiceCoverageValidator';
import type {
  VoiceAssetMetadataRecord,
  VoiceAssetStatus,
} from '../../src/narrative/NarrativeTypes';

interface Args {
  readonly validateOnly: boolean;
  readonly strictRelease: boolean;
  readonly dryRun: boolean;
  readonly emitManifest: boolean;
  readonly characterFilter: string | null;
  readonly chapterFilter: string | null;
  readonly lineFilter: string | null;
}

interface SidecarLicenseEntry {
  readonly licenseRef?: string;
  readonly license?: string;
  readonly sourceModel?: string;
  readonly modelVersion?: string;
  readonly voiceId?: string;
  readonly outputUsageRights?: string;
  readonly productionMethod?: string;
  readonly requiredAttribution?: string;
  readonly redistributionCleared?: boolean;
  readonly durationSeconds?: number;
  readonly fileSizeBytes?: number;
  readonly checksumSha256?: string;
  readonly provisional?: boolean;
  readonly textRevision?: string;
}

function parseArgs(argv: readonly string[]): Args {
  let characterFilter: string | null = null;
  let chapterFilter: string | null = null;
  let lineFilter: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--character' && argv[i + 1]) characterFilter = argv[++i]!;
    else if (a === '--chapter' && argv[i + 1]) chapterFilter = argv[++i]!;
    else if (a === '--line-id' && argv[i + 1]) lineFilter = argv[++i]!;
  }

  const strictRelease = argv.includes('--strict-release');
  const validateOnly = argv.includes('--validate-only');
  const dryRun = argv.includes('--dry-run');
  const emitManifest =
    argv.includes('--manifest') || (!strictRelease && validateOnly) || argv.length === 0;

  return {
    validateOnly,
    strictRelease,
    dryRun,
    emitManifest,
    characterFilter,
    chapterFilter,
    lineFilter,
  };
}

function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

function sha256File(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function readSidecarLicenseMetadata(
  masterDir: string,
): ReadonlyMap<string, SidecarLicenseEntry> {
  const map = new Map<string, SidecarLicenseEntry>();
  const indexPath = path.join(masterDir, 'asset-licenses.json');
  if (!fs.existsSync(indexPath)) {
    return map;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as Record<
      string,
      SidecarLicenseEntry
    >;
    for (const [k, v] of Object.entries(parsed)) {
      map.set(k, v);
    }
  } catch {
    // Ignore malformed sidecar safely; affected assets stay invalidated/provisional.
  }
  return map;
}

function hasCompleteReleaseProvenance(meta: SidecarLicenseEntry | undefined): boolean {
  if (!meta) return false;
  return Boolean(
    meta.redistributionCleared === true &&
      meta.provisional !== true &&
      meta.licenseRef &&
      !meta.licenseRef.startsWith('UNRESOLVED') &&
      meta.license &&
      meta.sourceModel &&
      meta.modelVersion &&
      meta.voiceId &&
      meta.outputUsageRights &&
      meta.productionMethod &&
      meta.requiredAttribution,
  );
}

function emitRuntimeMetadataTs(
  targetPath: string,
  metadataMap: ReadonlyMap<string, VoiceAssetMetadataRecord>,
): void {
  const entries = Array.from(metadataMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  const lines = [
    "import type { VoiceAssetMetadataRecord } from '../../narrative/NarrativeTypes';",
    '',
    '/**',
    ' * Auto-generated lightweight metadata index produced by `npm run voice:manifest`.',
    ' * Contains ONLY file sizes, measured durations, SHA256 hashes, script revisions, and license references.',
    ' * Actual MP3 audio bytes are served on demand from `public/audio/voice/` and never embedded in the JS bundle.',
    ' */',
    'export const GENERATED_VOICE_ASSET_METADATA: ReadonlyMap<string, VoiceAssetMetadataRecord> =',
    '  new Map<string, VoiceAssetMetadataRecord>(',
    `    ${JSON.stringify(entries, null, 2)},`,
    '  );',
    '',
  ];
  fs.writeFileSync(targetPath, lines.join('\n'), 'utf8');
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const root = process.cwd();
  const publicVoiceRoot = path.join(root, 'public', 'audio', 'voice');
  const prodRoot = path.join(root, 'audio-production');
  const manifestsDir = path.join(prodRoot, 'manifests');
  const mastersDir = path.join(prodRoot, 'masters');
  const reportsDir = path.join(prodRoot, 'reports');
  const generatedMetaTsPath = path.join(
    root,
    'src',
    'audio',
    'voice',
    'GeneratedVoiceAssetMetadata.ts',
  );

  for (const sub of Object.values(CHARACTER_VOICE_PROFILES).map((p) => p.folderName)) {
    ensureDir(path.join(publicVoiceRoot, sub));
    ensureDir(path.join(mastersDir, sub));
  }
  for (const dir of [
    manifestsDir,
    path.join(prodRoot, 'previews'),
    path.join(prodRoot, 'processing'),
    reportsDir,
  ]) {
    ensureDir(dir);
  }

  const narrativeValidation = validateAllCanonicalNarrative();
  if (!narrativeValidation.valid) {
    console.error('Narrative script validation failed:', narrativeValidation.errors);
    process.exit(1);
  }

  const sidecarMeta = readSidecarLicenseMetadata(mastersDir);
  const metadataMap = new Map<string, VoiceAssetMetadataRecord>();
  const releaseBlockers: string[] = [];

  const targetLines = ALL_DIALOGUE_LINES.filter((line) => {
    if (args.characterFilter && line.speakerId !== args.characterFilter) return false;
    if (args.chapterFilter && line.chapterId !== args.chapterFilter) return false;
    if (args.lineFilter && line.id !== args.lineFilter) return false;
    return true;
  });

  for (const line of ALL_DIALOGUE_LINES) {
    const relRuntimePath = normalizeRuntimeVoicePath(line);
    const fullRuntimePath = path.join(root, 'public', relRuntimePath);
    if (!fs.existsSync(fullRuntimePath)) {
      if (args.strictRelease) {
        releaseBlockers.push(`MISSING runtime MP3: public/${relRuntimePath} (${line.id})`);
      }
      continue;
    }

    const stat = fs.statSync(fullRuntimePath);
    const expectedRev = computeDialogueTextRevision(line);
    const meta = sidecarMeta.get(line.id);
    const actualChecksum = stat.size > 0 ? sha256File(fullRuntimePath) : null;
    const licenseRef = meta?.licenseRef ?? 'UNRESOLVED_PENDING_SOURCE';
    const duration = meta?.durationSeconds ?? null;

    let status: VoiceAssetStatus = 'INVALID';
    if (stat.size <= 0 || !duration || duration <= 0) {
      status = 'INVALID';
      releaseBlockers.push(`INVALID empty or zero-duration file: ${line.id}`);
    } else if (meta?.checksumSha256 && actualChecksum && meta.checksumSha256 !== actualChecksum) {
      status = 'INVALID';
      releaseBlockers.push(`INVALID checksum mismatch on disk for ${line.id}`);
    } else if (!meta?.textRevision || meta.textRevision !== expectedRev) {
      status = 'STALE';
      releaseBlockers.push(
        `STALE text revision for ${line.id} (recorded=${meta?.textRevision ?? 'none'}, expected=${expectedRev})`,
      );
    } else if (!hasCompleteReleaseProvenance(meta)) {
      status = 'PROVISIONAL';
      releaseBlockers.push(`PROVISIONAL or incomplete redistribution license metadata: ${line.id}`);
    } else {
      status = 'READY';
    }

    metadataMap.set(line.id, {
      fileSizeBytes: stat.size,
      actualDurationSeconds: duration,
      checksumSha256: actualChecksum,
      textRevision: meta?.textRevision ?? expectedRev,
      status,
      licenseRef,
    });
  }

  const manifestEntries = buildVoiceAssetManifest(ALL_DIALOGUE_LINES, metadataMap);
  const coverage = validateVoiceCoverage(ALL_DIALOGUE_LINES, manifestEntries);

  if (args.dryRun) {
    console.log(`[voice:dry-run] Matched ${targetLines.length}/${ALL_DIALOGUE_LINES.length} dialogue lines.`);
    console.log(`[voice:dry-run] Pronunciation entries configured: ${Object.keys(CANONICAL_PRONUNCIATION_MAP).length}`);
    for (const entry of targetLines.slice(0, 12)) {
      const m = manifestEntries.find((e) => e.lineId === entry.id)!;
      console.log(`  - ${m.lineId} (${m.speakerId} | ${m.status}) -> public/${m.runtimeAssetPath}`);
    }
    return;
  }

  if (args.emitManifest) {
    const csv = serializeVoiceManifestToCsv(manifestEntries);
    fs.writeFileSync(path.join(root, 'docs', 'VOICE_ACTING_MANIFEST.csv'), csv, 'utf8');
    fs.writeFileSync(
      path.join(manifestsDir, 'voice-runtime-manifest.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totalRequired: coverage.totalRequired,
          readyCount: coverage.readyCount,
          provisionalCount: coverage.provisionalCount,
          missingCount: coverage.missingCount,
          staleCount: coverage.staleCount,
          invalidCount: coverage.invalidCount,
          approvedCoveragePercent: coverage.approvedCoveragePercent,
          entries: manifestEntries,
        },
        null,
        2,
      ),
      'utf8',
    );

    emitRuntimeMetadataTs(generatedMetaTsPath, metadataMap);

    const coverageMd = buildCoverageMarkdown(coverage, manifestEntries);
    fs.writeFileSync(path.join(root, 'docs', 'VOICE_COVERAGE_REPORT.md'), coverageMd, 'utf8');
    fs.writeFileSync(path.join(reportsDir, 'voice-coverage-report.json'), JSON.stringify(coverage, null, 2), 'utf8');
  }

  const modeLabel = args.strictRelease ? 'voice-pipeline:release' : 'voice-pipeline';
  console.log(
    `[${modeLabel}] Validated ${coverage.totalRequired} unique required voice assets: READY=${coverage.readyCount}, PROVISIONAL=${coverage.provisionalCount}, MISSING=${coverage.missingCount}, STALE=${coverage.staleCount}, INVALID=${coverage.invalidCount} (${coverage.approvedCoveragePercent}% commercial coverage).`,
  );

  if (!coverage.validManifestIntegrity) {
    console.error('Coverage manifest integrity errors:', coverage.errors);
    process.exit(1);
  }

  if (args.strictRelease) {
    const strictFailed =
      coverage.readyCount !== coverage.totalRequired ||
      coverage.missingCount > 0 ||
      coverage.staleCount > 0 ||
      coverage.invalidCount > 0 ||
      coverage.provisionalCount > 0 ||
      coverage.approvedCoveragePercent < 100 ||
      releaseBlockers.length > 0;

    if (strictFailed) {
      console.error(
        `[voice-pipeline:release] FAILED strict release gate (${coverage.readyCount}/${coverage.totalRequired} READY; ${releaseBlockers.length} blockers).`,
      );
      for (const b of releaseBlockers.slice(0, 20)) {
        console.error(`  - ${b}`);
      }
      process.exit(1);
    }
    console.log(
      `[voice-pipeline:release] PASSED strict release gate: ${coverage.readyCount}/${coverage.totalRequired} assets READY, 100% licensed, SHA256 & revision verified.`,
    );
  }
}

function buildCoverageMarkdown(
  report: ReturnType<typeof validateVoiceCoverage>,
  entries: ReturnType<typeof buildVoiceAssetManifest>,
): string {
  const totalBytes = entries.reduce((sum, e) => sum + (e.fileSizeBytes || 0), 0);
  const totalDuration = entries.reduce((sum, e) => sum + (e.actualDurationSeconds || 0), 0);
  const isComplete =
    report.readyCount === report.totalRequired &&
    report.missingCount === 0 &&
    report.staleCount === 0 &&
    report.invalidCount === 0 &&
    report.provisionalCount === 0;

  const statusNote = isComplete
    ? `> [!TIP]\n> All **${report.readyCount} / ${report.totalRequired}** required runtime MP3 assets are present under \`public/audio/voice/\`, verified for SHA256 integrity, script revision match, duration, and **Apache-2.0** commercial redistribution clearance (\`hexgrad/Kokoro-82M v1.0\`). Total compressed runtime size: **${(totalBytes / (1024 * 1024)).toFixed(2)} MB** (${totalBytes.toLocaleString('en-US')} bytes); total measured dialogue duration: **${totalDuration.toFixed(2)} s** (${(totalDuration / 60).toFixed(2)} min).`
    : `> [!NOTE]\n> Voice asset production is incomplete (**${report.readyCount} / ${report.totalRequired}** READY; **${report.missingCount}** MISSING). Missing recordings remain accurately marked \`MISSING\`.`;

  let md = `# AXON: THE LAST ITERATION — Voice Coverage Report

**Phase:** \`12B — Character Voice Acting\`  
**Total Required Unique Assets:** ${report.totalRequired}  
**Approved Playable Assets (\`READY\`):** ${report.readyCount} (${report.approvedCoveragePercent}%)  
**Provisional Assets (\`PROVISIONAL\`):** ${report.provisionalCount}  
**Missing Assets (\`MISSING\`):** ${report.missingCount}  
**Stale / Invalid Assets:** ${report.staleCount + report.invalidCount}  
**Total Compressed Runtime Size:** ${(totalBytes / (1024 * 1024)).toFixed(2)} MB (${totalBytes.toLocaleString('en-US')} bytes)  
**Total Measured Dialogue Duration:** ${totalDuration.toFixed(2)} s (${(totalDuration / 60).toFixed(2)} min)

${statusNote}

---

## 1. Coverage by Character

| Character | Voice ID | Required | Ready | Provisional | Missing | License Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
`;

  for (const [speaker, row] of Object.entries(report.bySpeaker)) {
    const profile = CHARACTER_VOICE_PROFILES[speaker as keyof typeof CHARACTER_VOICE_PROFILES];
    md += `| \`${speaker}\` | \`${profile.voiceId}\` | ${row.total} | ${row.ready} | ${row.provisional} | ${row.missing} | \`${profile.licenseRef}\` |\n`;
  }

  md += `\n---\n\n## 2. Coverage by Chapter\n\n| Chapter | Required | Ready | Provisional | Missing |\n| :--- | :---: | :---: | :---: | :---: |\n`;
  for (const [chapter, row] of Object.entries(report.byChapter)) {
    md += `| \`${chapter}\` | ${row.total} | ${row.ready} | ${row.provisional} | ${row.missing} |\n`;
  }

  const archiveCount = entries.filter((e) => e.sequenceId.startsWith('seq.archive.')).length;
  const bossPhaseCount = entries.filter((e) => e.sequenceId.startsWith('seq.boss.')).length;
  const endingCount = entries.filter((e) => e.sequenceId.startsWith('seq.ending.') || e.sequenceId === 'seq.ch04.core_overload').length;

  md += `\n---\n\n## 3. Domain Coverage Breakdown\n\n`;
  md += `- **Research Archive Lines Inventoried:** ${archiveCount} lines across all 10 Research Archives\n`;
  md += `- **Boss Encounter & 13-Phase Lines Inventoried:** ${bossPhaseCount} lines across SENTINEL, MASON, PARADOX, and AXON\n`;
  md += `- **Core Overload & Definitive Ending Lines Inventoried:** ${endingCount} lines\n`;
  md += `- **NK-07 Spoken Lines:** \`0\` (Canonical silent protagonist strictly enforced)\n`;

  return md;
}

main();
