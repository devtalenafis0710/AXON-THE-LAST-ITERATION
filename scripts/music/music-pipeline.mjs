import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const ALL_MUSIC_CUES = [
	{
		cueId: "exp_wake_up",
		number: "01",
		title: "WAKE UP",
		category: "exploration",
		regionId: "awakening-sector",
		bpm: 78,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Dorian",
		bars: 16,
		loop: true,
		transitionGroup: "exp-d-78",
		stems: [{
			assetId: "exp_wake_up__atmosphere",
			cueId: "exp_wake_up",
			stemId: "ATMOSPHERE",
			runtimeAssetPath: "audio/music/exploration/exp-wake-up-atmosphere.mp3",
			baseGain: 1,
			loop: true,
			bars: 16
		}, {
			assetId: "exp_wake_up__melody",
			cueId: "exp_wake_up",
			stemId: "MELODY",
			runtimeAssetPath: "audio/music/exploration/exp-wake-up-melody.mp3",
			baseGain: .88,
			loop: true,
			bars: 16
		}]
	},
	{
		cueId: "exp_initialization",
		number: "02",
		title: "INITIALIZATION",
		category: "exploration",
		regionId: "research-sector",
		bpm: 104,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "A Minor",
		bars: 24,
		loop: true,
		transitionGroup: "exp-am-104",
		stems: [
			{
				assetId: "exp_initialization__atmosphere",
				cueId: "exp_initialization",
				stemId: "ATMOSPHERE",
				runtimeAssetPath: "audio/music/exploration/exp-initialization-atmosphere.mp3",
				baseGain: 1,
				loop: true,
				bars: 24
			},
			{
				assetId: "exp_initialization__pulse",
				cueId: "exp_initialization",
				stemId: "PULSE",
				runtimeAssetPath: "audio/music/exploration/exp-initialization-pulse.mp3",
				baseGain: .9,
				loop: true,
				bars: 24
			},
			{
				assetId: "exp_initialization__percussion",
				cueId: "exp_initialization",
				stemId: "PERCUSSION",
				runtimeAssetPath: "audio/music/exploration/exp-initialization-percussion.mp3",
				baseGain: .92,
				loop: true,
				bars: 24
			}
		]
	},
	{
		cueId: "boss_sentinel",
		number: "03",
		title: "ACCESS DENIED",
		category: "guardians",
		bossId: "sentinel",
		bossPhases: [
			"sentinel-phase-1",
			"sentinel-phase-2",
			"sentinel-phase-3"
		],
		bpm: 124,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "F# Minor",
		bars: 24,
		loop: true,
		transitionGroup: "boss-sentinel-124",
		stems: [
			{
				assetId: "boss_sentinel__base",
				cueId: "boss_sentinel",
				stemId: "BASE",
				runtimeAssetPath: "audio/music/guardians/boss-sentinel-base.mp3",
				baseGain: 1,
				loop: true,
				bars: 24
			},
			{
				assetId: "boss_sentinel__escalation",
				cueId: "boss_sentinel",
				stemId: "ESCALATION",
				runtimeAssetPath: "audio/music/guardians/boss-sentinel-escalation.mp3",
				baseGain: .88,
				loop: true,
				bars: 24
			},
			{
				assetId: "boss_sentinel__climax",
				cueId: "boss_sentinel",
				stemId: "CLIMAX",
				runtimeAssetPath: "audio/music/guardians/boss-sentinel-climax.mp3",
				baseGain: .86,
				loop: true,
				bars: 24
			}
		]
	},
	{
		cueId: "exp_reconstruction",
		number: "04",
		title: "RECONSTRUCTION",
		category: "exploration",
		regionId: "structural-sector",
		bpm: 92,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "C Minor",
		bars: 20,
		loop: true,
		transitionGroup: "exp-cm-92",
		stems: [
			{
				assetId: "exp_reconstruction__atmosphere",
				cueId: "exp_reconstruction",
				stemId: "ATMOSPHERE",
				runtimeAssetPath: "audio/music/exploration/exp-reconstruction-atmosphere.mp3",
				baseGain: 1,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_reconstruction__pulse",
				cueId: "exp_reconstruction",
				stemId: "PULSE",
				runtimeAssetPath: "audio/music/exploration/exp-reconstruction-pulse.mp3",
				baseGain: .88,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_reconstruction__percussion",
				cueId: "exp_reconstruction",
				stemId: "PERCUSSION",
				runtimeAssetPath: "audio/music/exploration/exp-reconstruction-percussion.mp3",
				baseGain: .9,
				loop: true,
				bars: 20
			}
		]
	},
	{
		cueId: "boss_mason",
		number: "05",
		title: "GUARDIAN OF FORM",
		category: "guardians",
		bossId: "mason",
		bossPhases: [
			"mason-phase-1",
			"mason-phase-2",
			"mason-phase-3"
		],
		bpm: 96,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "C Minor",
		bars: 20,
		loop: true,
		transitionGroup: "boss-mason-96",
		stems: [
			{
				assetId: "boss_mason__base",
				cueId: "boss_mason",
				stemId: "BASE",
				runtimeAssetPath: "audio/music/guardians/boss-mason-base.mp3",
				baseGain: 1,
				loop: true,
				bars: 20
			},
			{
				assetId: "boss_mason__escalation",
				cueId: "boss_mason",
				stemId: "ESCALATION",
				runtimeAssetPath: "audio/music/guardians/boss-mason-escalation.mp3",
				baseGain: .9,
				loop: true,
				bars: 20
			},
			{
				assetId: "boss_mason__climax",
				cueId: "boss_mason",
				stemId: "CLIMAX",
				runtimeAssetPath: "audio/music/guardians/boss-mason-climax.mp3",
				baseGain: .88,
				loop: true,
				bars: 20
			}
		]
	},
	{
		cueId: "exp_the_collapse",
		number: "06",
		title: "THE COLLAPSE",
		category: "exploration",
		regionId: "dimensional-sector",
		bpm: 100,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "E Phrygian / E Minor",
		bars: 20,
		loop: true,
		transitionGroup: "exp-em-100",
		stems: [
			{
				assetId: "exp_the_collapse__atmosphere",
				cueId: "exp_the_collapse",
				stemId: "ATMOSPHERE",
				runtimeAssetPath: "audio/music/exploration/exp-the-collapse-atmosphere.mp3",
				baseGain: 1,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_the_collapse__pulse",
				cueId: "exp_the_collapse",
				stemId: "PULSE",
				runtimeAssetPath: "audio/music/exploration/exp-the-collapse-pulse.mp3",
				baseGain: .88,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_the_collapse__percussion",
				cueId: "exp_the_collapse",
				stemId: "PERCUSSION",
				runtimeAssetPath: "audio/music/exploration/exp-the-collapse-percussion.mp3",
				baseGain: .9,
				loop: true,
				bars: 20
			}
		]
	},
	{
		cueId: "boss_paradox",
		number: "07",
		title: "CONTINUITY FAILURE",
		category: "guardians",
		bossId: "paradox",
		bossPhases: [
			"paradox-phase-1",
			"paradox-phase-2",
			"paradox-phase-3"
		],
		bpm: 112,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "E Minor / Phrygian",
		bars: 24,
		loop: true,
		transitionGroup: "boss-paradox-112",
		stems: [
			{
				assetId: "boss_paradox__base",
				cueId: "boss_paradox",
				stemId: "BASE",
				runtimeAssetPath: "audio/music/guardians/boss-paradox-base.mp3",
				baseGain: 1,
				loop: true,
				bars: 24
			},
			{
				assetId: "boss_paradox__escalation",
				cueId: "boss_paradox",
				stemId: "ESCALATION",
				runtimeAssetPath: "audio/music/guardians/boss-paradox-escalation.mp3",
				baseGain: .9,
				loop: true,
				bars: 24
			},
			{
				assetId: "boss_paradox__climax",
				cueId: "boss_paradox",
				stemId: "CLIMAX",
				runtimeAssetPath: "audio/music/guardians/boss-paradox-climax.mp3",
				baseGain: .88,
				loop: true,
				bars: 24
			}
		]
	},
	{
		cueId: "exp_the_core",
		number: "08",
		title: "THE CORE",
		category: "exploration",
		regionId: "central-core-sector",
		bpm: 88,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 20,
		loop: true,
		transitionGroup: "exp-dm-88",
		stems: [
			{
				assetId: "exp_the_core__atmosphere",
				cueId: "exp_the_core",
				stemId: "ATMOSPHERE",
				runtimeAssetPath: "audio/music/exploration/exp-the-core-atmosphere.mp3",
				baseGain: 1,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_the_core__pulse",
				cueId: "exp_the_core",
				stemId: "PULSE",
				runtimeAssetPath: "audio/music/exploration/exp-the-core-pulse.mp3",
				baseGain: .86,
				loop: true,
				bars: 20
			},
			{
				assetId: "exp_the_core__percussion",
				cueId: "exp_the_core",
				stemId: "PERCUSSION",
				runtimeAssetPath: "audio/music/exploration/exp-the-core-percussion.mp3",
				baseGain: .88,
				loop: true,
				bars: 20
			}
		]
	},
	{
		cueId: "axon_creator",
		number: "09",
		title: "THE CREATOR",
		category: "axon",
		bossId: "axon",
		bossPhases: ["axon-phase-1"],
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 20,
		loop: true,
		transitionGroup: "axon-dm-116",
		stems: [{
			assetId: "axon_creator__harmony",
			cueId: "axon_creator",
			stemId: "HARMONY",
			runtimeAssetPath: "audio/music/axon/axon-creator-harmony.mp3",
			baseGain: 1,
			loop: true,
			bars: 20
		}, {
			assetId: "axon_creator__pulse",
			cueId: "axon_creator",
			stemId: "PULSE",
			runtimeAssetPath: "audio/music/axon/axon-creator-pulse.mp3",
			baseGain: .9,
			loop: true,
			bars: 20
		}]
	},
	{
		cueId: "axon_architect",
		number: "10",
		title: "THE ARCHITECT",
		category: "axon",
		bossId: "axon",
		bossPhases: ["axon-phase-2"],
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 20,
		loop: true,
		transitionGroup: "axon-dm-116",
		stems: [{
			assetId: "axon_architect__harmony",
			cueId: "axon_architect",
			stemId: "HARMONY",
			runtimeAssetPath: "audio/music/axon/axon-architect-harmony.mp3",
			baseGain: 1,
			loop: true,
			bars: 20
		}, {
			assetId: "axon_architect__percussion",
			cueId: "axon_architect",
			stemId: "PERCUSSION",
			runtimeAssetPath: "audio/music/axon/axon-architect-percussion.mp3",
			baseGain: .94,
			loop: true,
			bars: 20
		}]
	},
	{
		cueId: "axon_unrendered",
		number: "11",
		title: "THE UNRENDERED",
		category: "axon",
		bossId: "axon",
		bossPhases: ["axon-phase-3"],
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 20,
		loop: true,
		transitionGroup: "axon-dm-116",
		stems: [{
			assetId: "axon_unrendered__harmony",
			cueId: "axon_unrendered",
			stemId: "HARMONY",
			runtimeAssetPath: "audio/music/axon/axon-unrendered-harmony.mp3",
			baseGain: 1,
			loop: true,
			bars: 20
		}, {
			assetId: "axon_unrendered__pulse",
			cueId: "axon_unrendered",
			stemId: "PULSE",
			runtimeAssetPath: "audio/music/axon/axon-unrendered-pulse.mp3",
			baseGain: .92,
			loop: true,
			bars: 20
		}]
	},
	{
		cueId: "axon_last_iteration",
		number: "12",
		title: "THE LAST ITERATION",
		category: "axon",
		bossId: "axon",
		bossPhases: ["axon-phase-4"],
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 24,
		loop: true,
		transitionGroup: "axon-dm-116",
		stems: [
			{
				assetId: "axon_last_iteration__base",
				cueId: "axon_last_iteration",
				stemId: "BASE",
				runtimeAssetPath: "audio/music/axon/axon-last-iteration-base.mp3",
				baseGain: 1,
				loop: true,
				bars: 24
			},
			{
				assetId: "axon_last_iteration__convergence",
				cueId: "axon_last_iteration",
				stemId: "CONVERGENCE",
				runtimeAssetPath: "audio/music/axon/axon-last-iteration-convergence.mp3",
				baseGain: .84,
				loop: true,
				bars: 24
			},
			{
				assetId: "axon_last_iteration__overload",
				cueId: "axon_last_iteration",
				stemId: "OVERLOAD",
				runtimeAssetPath: "audio/music/axon/axon-last-iteration-overload.mp3",
				baseGain: .88,
				loop: true,
				bars: 24
			}
		]
	},
	{
		cueId: "end_every_escape",
		number: "13",
		title: "EVERY ESCAPE HAS HAPPENED BEFORE",
		category: "ending",
		bpm: 76,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor -> D Major",
		bars: 20,
		loop: false,
		transitionGroup: "ending-d-76",
		stems: [{
			assetId: "end_every_escape__ending_intro",
			cueId: "end_every_escape",
			stemId: "ENDING_INTRO",
			runtimeAssetPath: "audio/music/ending/end-every-escape-intro.mp3",
			baseGain: 1,
			loop: false,
			bars: 20
		}, {
			assetId: "end_every_escape__credits_loop",
			cueId: "end_every_escape",
			stemId: "CREDITS_LOOP",
			runtimeAssetPath: "audio/music/ending/end-every-escape-credits.mp3",
			baseGain: .96,
			loop: true,
			bars: 16
		}]
	},
	{
		cueId: "stinger_guardian_intro",
		number: "ST",
		title: "Guardian Introduction Stinger",
		category: "transitions",
		bpm: 120,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_guardian_intro__stinger",
			cueId: "stinger_guardian_intro",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-guardian-intro.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	},
	{
		cueId: "stinger_guardian_defeat",
		number: "ST",
		title: "Guardian Defeat Resolution Stinger",
		category: "transitions",
		bpm: 100,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_guardian_defeat__stinger",
			cueId: "stinger_guardian_defeat",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-guardian-defeat.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	},
	{
		cueId: "stinger_core_acquired",
		number: "ST",
		title: "Guardian Core Acquisition Stinger",
		category: "transitions",
		bpm: 108,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_core_acquired__stinger",
			cueId: "stinger_core_acquired",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-core-acquired.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	},
	{
		cueId: "stinger_axon_phase",
		number: "ST",
		title: "AXON Phase Transition Stinger",
		category: "transitions",
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_axon_phase__stinger",
			cueId: "stinger_axon_phase",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-axon-phase.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	},
	{
		cueId: "stinger_core_sync",
		number: "ST",
		title: "Tri-Core Synchronization Stinger",
		category: "transitions",
		bpm: 116,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Minor",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_core_sync__stinger",
			cueId: "stinger_core_sync",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-core-sync.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	},
	{
		cueId: "stinger_overload_resolution",
		number: "ST",
		title: "Core Overload Resolution Stinger",
		category: "transitions",
		bpm: 96,
		beatsPerBar: 4,
		timeSignature: "4/4",
		key: "D Major",
		bars: 2,
		loop: false,
		transitionGroup: "stinger",
		stems: [{
			assetId: "stinger_overload_resolution__stinger",
			cueId: "stinger_overload_resolution",
			stemId: "STINGER",
			runtimeAssetPath: "audio/music/transitions/stinger-overload-resolution.mp3",
			baseGain: 1,
			loop: false,
			bars: 2
		}]
	}
];
new Map(ALL_MUSIC_CUES.map((c) => [c.cueId, c]));
// src/audio/music/MusicAssetRegistry.ts
function buildMusicAssetManifest(cues = ALL_MUSIC_CUES, metadataMap = /* @__PURE__ */ new Map()) {
	const entries = [];
	for (const cue of cues) for (const stem of cue.stems) {
		const meta = metadataMap.get(stem.assetId);
		const exactLoopSec = Number((stem.bars * cue.beatsPerBar * (60 / cue.bpm)).toFixed(4));
		entries.push({
			assetId: stem.assetId,
			cueId: cue.cueId,
			stemId: stem.stemId,
			title: cue.title,
			category: cue.category,
			runtimeAssetPath: stem.runtimeAssetPath,
			sampleRateHz: meta?.sampleRateHz ?? 44100,
			channels: meta?.channels ?? 2,
			actualDurationSeconds: meta?.durationSeconds ?? null,
			decodedFrameCount: meta?.decodedFrameCount ?? null,
			bpm: cue.bpm,
			timeSignature: cue.timeSignature,
			loop: stem.loop,
			loopStartSeconds: meta?.loopStartSeconds ?? 0,
			loopEndSeconds: meta?.loopEndSeconds ?? exactLoopSec,
			baseGain: stem.baseGain,
			transitionGroup: cue.transitionGroup,
			fileSizeBytes: meta?.fileSizeBytes ?? 0,
			checksumSha256: meta?.checksumSha256 ?? null,
			compositionRevision: meta?.compositionRevision ?? "UNVERIFIED",
			status: meta?.status ?? "MISSING",
			licenseRef: meta?.licenseRef ?? "ORIGINAL-AXON-PROCEDURAL-SCORE-V1"
		});
	}
	return entries;
}
function validateMusicCoverage(cues, entries) {
	const errors = [];
	const seenAssetIds = /* @__PURE__ */ new Set();
	const seenPaths = /* @__PURE__ */ new Set();
	const entryByAsset = /* @__PURE__ */ new Map();
	for (const entry of entries) {
		if (seenAssetIds.has(entry.assetId)) errors.push(`Duplicate music assetId: ${entry.assetId}`);
		seenAssetIds.add(entry.assetId);
		if (seenPaths.has(entry.runtimeAssetPath)) errors.push(`Duplicate music runtimeAssetPath: ${entry.runtimeAssetPath}`);
		seenPaths.add(entry.runtimeAssetPath);
		entryByAsset.set(entry.assetId, entry);
	}
	let readyCount = 0;
	let provisionalCount = 0;
	let missingCount = 0;
	let staleCount = 0;
	let invalidCount = 0;
	let totalBytes = 0;
	let totalDurationSeconds = 0;
	let totalRequired = 0;
	const coveredBossPhases = /* @__PURE__ */ new Set();
	for (const cue of cues) {
		for (const p of cue.bossPhases ?? []) coveredBossPhases.add(p);
		const syncFrameCountsByBars = /* @__PURE__ */ new Map();
		for (const stem of cue.stems) {
			totalRequired += 1;
			const entry = entryByAsset.get(stem.assetId);
			if (!entry) {
				errors.push(`Missing manifest entry for stem: ${stem.assetId}`);
				invalidCount += 1;
				continue;
			}
			let status = entry.status;
			if (status === "READY") {
				if (!entry.licenseRef || entry.licenseRef.startsWith("UNRESOLVED")) {
					errors.push(`READY music asset missing cleared licenseRef: ${stem.assetId}`);
					status = "INVALID";
				} else if (entry.fileSizeBytes <= 0 || !entry.actualDurationSeconds || entry.actualDurationSeconds <= 0 || entry.channels !== 2 || entry.sampleRateHz < 44100) {
					errors.push(`READY music asset failed audio specs (bytes/duration/stereo/sampleRate): ${stem.assetId}`);
					status = "INVALID";
				} else if (entry.loop && entry.loopEndSeconds <= entry.loopStartSeconds) {
					errors.push(`READY looping stem has invalid loop points: ${stem.assetId}`);
					status = "INVALID";
				} else if (entry.loop && entry.decodedFrameCount) {
					let s = syncFrameCountsByBars.get(stem.bars);
					if (!s) {
						s = /* @__PURE__ */ new Set();
						syncFrameCountsByBars.set(stem.bars, s);
					}
					s.add(entry.decodedFrameCount);
				}
			}
			if (status === "READY") {
				readyCount += 1;
				totalBytes += entry.fileSizeBytes;
				totalDurationSeconds += entry.actualDurationSeconds ?? 0;
			} else if (status === "PROVISIONAL") provisionalCount += 1;
			else if (status === "STALE") staleCount += 1;
			else if (status === "INVALID") invalidCount += 1;
			else missingCount += 1;
		}
		for (const [bars, frameSet] of syncFrameCountsByBars.entries()) if (frameSet.size > 1) errors.push(`Synchronized stem frame mismatch in cue ${cue.cueId} (${bars} bars): ${Array.from(frameSet).join(", ")}`);
	}
	for (const requiredPhase of [
		"sentinel-phase-1",
		"sentinel-phase-2",
		"sentinel-phase-3",
		"mason-phase-1",
		"mason-phase-2",
		"mason-phase-3",
		"paradox-phase-1",
		"paradox-phase-2",
		"paradox-phase-3",
		"axon-phase-1",
		"axon-phase-2",
		"axon-phase-3",
		"axon-phase-4"
	]) if (!coveredBossPhases.has(requiredPhase)) errors.push(`Missing required boss phase music mapping: ${requiredPhase}`);
	const principalCueCount = cues.filter((c) => c.category !== "transitions").length;
	const stingerCount = cues.filter((c) => c.category === "transitions").length;
	return {
		validManifestIntegrity: errors.length === 0,
		errors,
		totalRequired,
		principalCueCount,
		stingerCount,
		readyCount,
		provisionalCount,
		missingCount,
		staleCount,
		invalidCount,
		approvedCoveragePercent: totalRequired > 0 ? Math.round(readyCount / totalRequired * 1e3) / 10 : 0,
		totalBytes,
		totalDurationSeconds: Number(totalDurationSeconds.toFixed(2))
	};
}
// scripts/music/music-pipeline.ts
function parseArgs(argv) {
	let cueFilter = null;
	for (let i = 0; i < argv.length; i += 1) if (argv[i] === "--cue" && argv[i + 1]) cueFilter = argv[++i];
	const strictRelease = argv.includes("--strict-release");
	const validateOnly = argv.includes("--validate-only");
	return {
		validateOnly,
		strictRelease,
		dryRun: argv.includes("--dry-run"),
		emitManifest: argv.includes("--manifest") || !strictRelease && validateOnly || argv.length === 0,
		cueFilter
	};
}
function sha256File(filePath) {
	return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}
function hasCompleteProvenance(meta) {
	if (!meta) return false;
	return Boolean(meta.redistributionCleared === true && meta.provisional !== true && meta.license && meta.licenseRef && !meta.licenseRef.startsWith("UNRESOLVED") && meta.compositionSource && meta.compositionRevision && meta.outputUsageRights && meta.instrumentSources && meta.productionMethod && meta.requiredAttribution);
}
function emitGeneratedMetadataTs(targetPath, metadataMap) {
	const entries = Array.from(metadataMap.entries()).sort(([a], [b]) => a.localeCompare(b));
	const lines = [
		"import type { MusicAssetMetadataRecord } from './MusicTypes';",
		"",
		"/**",
		" * Auto-generated lightweight metadata index produced by `npm run music:manifest`.",
		" * Contains ONLY file sizes, durations, decoded frame counts, loop boundaries, SHA256 hashes,",
		" * composition revisions, and license references. Zero raw audio bytes are embedded in JS.",
		" */",
		"export const GENERATED_MUSIC_ASSET_METADATA: ReadonlyMap<string, MusicAssetMetadataRecord> =",
		"  new Map<string, MusicAssetMetadataRecord>(",
		`    ${JSON.stringify(entries, null, 2)},`,
		"  );",
		""
	];
	fs.writeFileSync(targetPath, lines.join("\n"), "utf8");
}
function serializeCsv(entries) {
	const header = [
		"AssetID",
		"CueID",
		"StemID",
		"Title",
		"Category",
		"Runtime_Asset_Path",
		"SampleRate_Hz",
		"Channels",
		"Duration_Sec",
		"Decoded_Frames",
		"BPM",
		"TimeSignature",
		"Loop",
		"LoopStart_Sec",
		"LoopEnd_Sec",
		"BaseGain",
		"TransitionGroup",
		"File_Size_Bytes",
		"Checksum_SHA256",
		"CompositionRevision",
		"Status",
		"License_Ref"
	].join(",");
	const esc = (v) => v.includes(",") || v.includes("\"") ? `"${v.replace(/"/g, "\"\"")}"` : v;
	return `${header}\n${entries.map((e) => [
		e.assetId,
		e.cueId,
		e.stemId,
		e.title,
		e.category,
		e.runtimeAssetPath,
		String(e.sampleRateHz),
		String(e.channels),
		e.actualDurationSeconds !== null ? e.actualDurationSeconds.toFixed(4) : "",
		e.decodedFrameCount !== null ? String(e.decodedFrameCount) : "",
		String(e.bpm),
		e.timeSignature,
		String(e.loop),
		e.loopStartSeconds.toFixed(4),
		e.loopEndSeconds.toFixed(4),
		e.baseGain.toFixed(2),
		e.transitionGroup,
		String(e.fileSizeBytes),
		e.checksumSha256 ?? "",
		e.compositionRevision,
		e.status,
		e.licenseRef
	].map(esc).join(",")).join("\n")}\n`;
}
function buildCoverageMd(report, entries) {
	const totalMb = (report.totalBytes / 1048576).toFixed(2);
	const totalMin = (report.totalDurationSeconds / 60).toFixed(2);
	let md = `# AXON: THE LAST ITERATION — Music Coverage Report

**Phase:** \`12C — Adaptive Music System & Original Cinematic Soundtrack\`  
**Principal Themes:** ${report.principalCueCount}  
**Transition Stingers:** ${report.stingerCount}  
**Total Required Music Assets:** ${report.totalRequired}  
**Approved Playable Assets (\`READY\`):** ${report.readyCount} (${report.approvedCoveragePercent}%)  
**Provisional / Missing / Stale / Invalid:** ${report.provisionalCount} / ${report.missingCount} / ${report.staleCount} / ${report.invalidCount}  
**Total Deployed Music Size:** ${totalMb} MB (${report.totalBytes.toLocaleString("en-US")} bytes)  
**Total Unique Rendered Duration:** ${report.totalDurationSeconds.toFixed(2)} s (${totalMin} min)

---

## 1. Asset Coverage Table

| Asset ID | Cue | Stem | Category | BPM | Loop | Duration (s) | Size (KB) | Status | License |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
`;
	for (const e of entries) md += `| \`${e.assetId}\` | ${e.title} | \`${e.stemId}\` | ${e.category} | ${e.bpm} | ${e.loop ? "Yes" : "No"} | ${e.actualDurationSeconds?.toFixed(2) ?? "—"} | ${(e.fileSizeBytes / 1024).toFixed(1)} | \`${e.status}\` | \`${e.licenseRef}\` |\n`;
	return md;
}
function main() {
	const args = parseArgs(process.argv.slice(2));
	const root = process.cwd();
	const prodMusicDir = path.join(root, "audio-production", "music");
	const compDir = path.join(prodMusicDir, "compositions");
	const mastersDir = path.join(prodMusicDir, "masters");
	const reportsDir = path.join(prodMusicDir, "reports");
	fs.mkdirSync(reportsDir, { recursive: true });
	const licensesPath = path.join(mastersDir, "asset-licenses.json");
	const sidecar = fs.existsSync(licensesPath) ? JSON.parse(fs.readFileSync(licensesPath, "utf8")) : {};
	const expectedRevByCue = /* @__PURE__ */ new Map();
	for (const cue of ALL_MUSIC_CUES) {
		const compPath = path.join(compDir, `${cue.cueId}.json`);
		if (fs.existsSync(compPath)) {
			const parsed = JSON.parse(fs.readFileSync(compPath, "utf8"));
			if (parsed.compositionRevision) expectedRevByCue.set(cue.cueId, parsed.compositionRevision);
		}
	}
	const metadataMap = /* @__PURE__ */ new Map();
	const releaseBlockers = [];
	for (const cue of ALL_MUSIC_CUES) for (const stem of cue.stems) {
		const fullPath = path.join(root, "public", stem.runtimeAssetPath);
		const meta = sidecar[stem.assetId];
		const expectedRev = expectedRevByCue.get(cue.cueId) ?? meta?.compositionRevision ?? "UNVERIFIED";
		if (!fs.existsSync(fullPath)) {
			if (args.strictRelease) releaseBlockers.push(`MISSING music file: public/${stem.runtimeAssetPath} (${stem.assetId})`);
			continue;
		}
		const stat = fs.statSync(fullPath);
		const actualSha = stat.size > 0 ? sha256File(fullPath) : null;
		let status = "INVALID";
		if (stat.size <= 2048 || !meta?.durationSeconds || meta.durationSeconds <= .5) {
			status = "INVALID";
			releaseBlockers.push(`INVALID size/duration: ${stem.assetId}`);
		} else if (!meta.checksumSha256 || actualSha !== meta.checksumSha256) {
			status = "INVALID";
			releaseBlockers.push(`INVALID checksum mismatch: ${stem.assetId}`);
		} else if (meta.compositionRevision !== expectedRev) {
			status = "STALE";
			releaseBlockers.push(`STALE composition revision for ${stem.assetId}`);
		} else if (!hasCompleteProvenance(meta)) {
			status = "PROVISIONAL";
			releaseBlockers.push(`PROVISIONAL or incomplete provenance: ${stem.assetId}`);
		} else status = "READY";
		metadataMap.set(stem.assetId, {
			fileSizeBytes: stat.size,
			sampleRateHz: meta?.sampleRateHz ?? 44100,
			channels: meta?.channels ?? 2,
			durationSeconds: meta?.durationSeconds ?? 0,
			decodedFrameCount: meta?.decodedFrameCount ?? 0,
			loopStartSeconds: meta?.loopStartSeconds ?? 0,
			loopEndSeconds: meta?.loopEndSeconds ?? meta?.durationSeconds ?? 0,
			checksumSha256: actualSha,
			compositionRevision: meta?.compositionRevision ?? expectedRev,
			status,
			licenseRef: meta?.licenseRef ?? "ORIGINAL-AXON-PROCEDURAL-SCORE-V1",
			maxVolumeDb: meta?.maxVolumeDb ?? null,
			meanVolumeDb: meta?.meanVolumeDb ?? null,
			cueSummedMixLufs: meta?.cueSummedMixLufs ?? null,
			cueSummedMixTruePeakDbtp: meta?.cueSummedMixTruePeakDbtp ?? null
		});
	}
	const entries = buildMusicAssetManifest(ALL_MUSIC_CUES, metadataMap);
	const coverage = validateMusicCoverage(ALL_MUSIC_CUES, entries);
	if (args.dryRun) {
		const filtered = args.cueFilter ? entries.filter((e) => e.cueId === args.cueFilter) : entries;
		console.log(`[music:dry-run] Matched ${filtered.length}/${entries.length} music assets.`);
		for (const e of filtered) console.log(`  - ${e.assetId} (${e.status}) -> public/${e.runtimeAssetPath}`);
		return;
	}
	if (args.emitManifest) {
		fs.writeFileSync(path.join(root, "docs", "MUSIC_ASSET_MANIFEST.csv"), serializeCsv(entries), "utf8");
		fs.writeFileSync(path.join(reportsDir, "music-runtime-manifest.json"), JSON.stringify({
			generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
			...coverage,
			entries
		}, null, 2), "utf8");
		fs.writeFileSync(path.join(root, "docs", "MUSIC_COVERAGE_REPORT.md"), buildCoverageMd(coverage, entries), "utf8");
		emitGeneratedMetadataTs(path.join(root, "src", "audio", "music", "GeneratedMusicAssetMetadata.ts"), metadataMap);
	}
	const label = args.strictRelease ? "music-pipeline:release" : "music-pipeline";
	console.log(`[${label}] Validated ${coverage.totalRequired} music assets (${coverage.principalCueCount} principal cues + ${coverage.stingerCount} stingers): READY=${coverage.readyCount}, PROVISIONAL=${coverage.provisionalCount}, MISSING=${coverage.missingCount}, STALE=${coverage.staleCount}, INVALID=${coverage.invalidCount} (${coverage.approvedCoveragePercent}% coverage).`);
	if (!coverage.validManifestIntegrity) {
		console.error("Music manifest integrity errors:", coverage.errors);
		process.exit(1);
	}
	if (args.strictRelease) {
		if (coverage.readyCount !== coverage.totalRequired || coverage.missingCount > 0 || coverage.staleCount > 0 || coverage.invalidCount > 0 || coverage.provisionalCount > 0 || coverage.approvedCoveragePercent < 100 || releaseBlockers.length > 0) {
			console.error(`[music-pipeline:release] FAILED strict release gate (${releaseBlockers.length} blockers).`);
			for (const b of releaseBlockers.slice(0, 20)) console.error(`  - ${b}`);
			process.exit(1);
		}
		console.log(`[music-pipeline:release] PASSED strict release gate: ${coverage.readyCount}/${coverage.totalRequired} assets READY, 100% cleared, aligned & SHA256 verified.`);
	}
}
main();
export {};
