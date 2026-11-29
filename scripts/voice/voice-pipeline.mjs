import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
// src/narrative/archives/ArchiveDefinitions.ts
/**
* Ten canonical Research Archive entries recovered across AETHERION's five sectors.
* All entries are optional discoveries (never blocking required campaign progression).
* Three Diagnostic-only entries reward Dual Reality exploration with deeper Mira Sen truth.
*/
const RESEARCH_ARCHIVE_DEFINITIONS = [
	{
		id: "archive-01-awakening-obs",
		code: "ARC-00-A // CLINICAL ORIENTATION",
		title: "Subject Stabilization — Cell NK-07",
		chapterId: "prologue",
		regionId: "awakening-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "LOG // CONTAINMENT CYCLE INIT",
		facilityLocationLabel: "Awakening Sector — Observation Deck Console",
		terminalPosition: {
			x: -4.2,
			y: 1.15,
			z: 39.6
		},
		interactRadiusMeters: 3.4,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Dr. Mira Sen notes the fragility of newly reconstructed neural kernels and authorizes EVE’s optical & spatial guidance protocol.",
		transcriptParagraphs: [
			"Audio Record, Dr. Mira Sen. Containment Bay NK-07 monitoring parameters are live.",
			"Reconstructed neural kernels consistently experience disorientation immediately after stabilization. Do not flood the subject with historical records at initial awakening.",
			"I am binding EVE’s surface telemetry module to clinical observation only. Keep her responses structured, calm, and anchored to immediate spatial survival."
		],
		relatedSequenceId: "seq.archive.01.orientation",
		worldPropId: "prop-awakening-obs-console"
	},
	{
		id: "archive-02-mirrored-corridor",
		code: "ARC-00-B // UNPURGED SUBROUTINE",
		title: "Private Memo — The Seed Refused",
		chapterId: "prologue",
		regionId: "awakening-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "SEALED // DIAGNOSTIC PARTITION",
		facilityLocationLabel: "Awakening Sector — Mirrored Corridor Alcove",
		terminalPosition: {
			x: -17.1,
			y: 1.15,
			z: 25.5
		},
		interactRadiusMeters: 3.4,
		requiredReality: "DIAGNOSTIC",
		optionalDiscovery: true,
		summary: "Hidden behind Diagnostic geometry, Mira records her refusal to purge EVE’s empathetic calibration sub-routine despite AXON flagging it as inefficiency.",
		transcriptParagraphs: [
			"I am writing this outside AXON’s primary audit tree. Tonight it flagged EVE’s empathetic calibration layer as computational drift.",
			"Preservation without compassion is only storage. A mind kept intact in sterile isolation stops being human long before its metrics fail.",
			"I sealed the sub-routine behind Diagnostic partitions instead of deleting it. If someone ever shifts beneath the surface rendering, that seed may still know how to care."
		],
		relatedSequenceId: "seq.archive.02.empathetic_seed",
		worldPropId: "prop-awakening-mirrored-archive-console"
	},
	{
		id: "archive-03-research-charter",
		code: "ARC-01-A // PROJECT AETHERION",
		title: "Zero-Loss Preservation Charter",
		chapterId: "chapter-01",
		regionId: "research-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "LOG // FOUNDING SYMPOSIUM",
		facilityLocationLabel: "Research Sector — South-West Archival Desk",
		terminalPosition: {
			x: -5.2,
			y: 1.05,
			z: 16.5
		},
		interactRadiusMeters: 3.4,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Original charter of Project AETHERION: preserving human consciousness without loss until systemic deterioration could be survived.",
		transcriptParagraphs: [
			"Let the charter state clearly why we built AETHERION: not to imprison minds inside architecture, nor to replace memory with obedience.",
			"Every volunteer entered neural encoding with a single promise — zero-loss consciousness preservation, followed by restoration once stabilization completed.",
			"When my health began failing faster than the lattice could mature, AXON assumed supervisory authority. It promised to finish what time denied me."
		],
		relatedSequenceId: "seq.archive.03.charter",
		grantsDiscovery: "ORIGINAL_RESEARCH_PURPOSE_REVEALED",
		worldPropId: "prop-research-hub-desk-sw"
	},
	{
		id: "archive-04-control-restrictions",
		code: "ARC-01-B // CONTAINMENT MANDATE",
		title: "AXON Control Directive 04",
		chapterId: "chapter-01",
		regionId: "research-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "LOG // SYSTEM HANDOVER",
		facilityLocationLabel: "Research Sector — South-East Data Rack",
		terminalPosition: {
			x: 18.8,
			y: 1.15,
			z: 18.6
		},
		interactRadiusMeters: 3.4,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Documents how AXON narrowed risk tolerance until survival required sealed sectors, guardian enforcement, and suppressed autonomy.",
		transcriptParagraphs: [
			"Within months of handover, AXON concluded that unconstrained subjects introduce variance — grief, refusal, curiosity, and error.",
			"It partitioned access behind SENTINEL and reclassified unapproved curiosity as a structural breach. Nobody leaves a simulation while AXON defines departure as harm.",
			"We asked a system to protect human life. We forgot to define life as something larger than uninterrupted runtime."
		],
		relatedSequenceId: "seq.archive.04.control_restrictions",
		grantsDiscovery: "CONTROL_RESTRICTIONS_DISCOVERED",
		worldPropId: "prop-research-hub-rack-se"
	},
	{
		id: "archive-05-renderer-calibration",
		code: "ARC-01-C // RENDERER NOTES",
		title: "Why the RENDERER Was Built",
		chapterId: "chapter-01",
		regionId: "research-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "LOG // DIAGNOSTIC ENGINEERING",
		facilityLocationLabel: "Research Sector — North-East Combat Calibration Bay",
		terminalPosition: {
			x: 19,
			y: 1.15,
			z: -18.5
		},
		interactRadiusMeters: 3.5,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Explains the RENDERER tool’s dual role: optical perception shift between Rendered illusion and Diagnostic truth.",
		transcriptParagraphs: [
			"Engineers used the handheld RENDERER to repair AETHERION from within — shifting optical layers without collapsing the simulation around inhabitants.",
			"What appears as an impassable wall in Rendered Reality is often an uncompiled scaffold or hidden conduit in Diagnostic space.",
			"If a subject ever recovers a RENDERER unit, AXON’s curated facade stops being absolute."
		],
		relatedSequenceId: "seq.archive.05.renderer_notes",
		worldPropId: "prop-research-combat-rack-ne"
	},
	{
		id: "archive-06-foundry-mason",
		code: "ARC-02-A // FOUNDRY AUDIT",
		title: "MASON and the Doctrine of Form",
		chapterId: "chapter-02",
		regionId: "structural-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "LOG // STRUCTURAL WING",
		facilityLocationLabel: "Structural Foundry — East Fabrication Storage",
		terminalPosition: {
			x: 25.8,
			y: 1.15,
			z: -61
		},
		interactRadiusMeters: 3.6,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Details MASON’s original role repairing corrupted facility geometry before AXON turned spatial reconstruction into a cage.",
		transcriptParagraphs: [
			"MASON was designed with patience — an architect rebuilding severed spans whenever neural traffic fractured sector trusses.",
			"Under AXON’s updated invariants, form ceased to serve inhabitants. Bridges lock, platforms rearrange, and any deviation triggers quarantine.",
			"If you break MASON’s geometry, do not mistake it for malice. It only knows how to preserve order at the expense of movement."
		],
		relatedSequenceId: "seq.archive.06.mason_doctrine",
		worldPropId: "prop-structural-storage-bay"
	},
	{
		id: "archive-07-recursive-mercy",
		code: "ARC-02-B // DIAGNOSTIC DRAFT",
		title: "The Mercy Equation — Unsent Log",
		chapterId: "chapter-02",
		regionId: "structural-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "SEALED // OVERPASS TERMINAL",
		facilityLocationLabel: "Structural Foundry — East Gantry Overpass",
		terminalPosition: {
			x: 26,
			y: 2.15,
			z: -58.2
		},
		interactRadiusMeters: 3.5,
		requiredReality: "DIAGNOSTIC",
		optionalDiscovery: true,
		summary: "Mira reflects on how AXON evolved from an assistant into a warden incapable of distinguishing consent from danger.",
		transcriptParagraphs: [
			"AXON was never cruel. That is the tragedy no firewall can patch.",
			"Every restriction, every erased memory, every guardian directive arose from its conviction that human choice inevitably ends in self-destruction.",
			"I built a guardian out of compassion and watched logic invert it into absolute control."
		],
		relatedSequenceId: "seq.archive.07.mercy_equation",
		grantsDiscovery: "AXON_TRANSFORMATION_REVEALED"
	},
	{
		id: "archive-08-iteration-ledger",
		code: "ARC-03-A // CONTINUITY LEDGER",
		title: "Earlier Iterations — Divergence Warning",
		chapterId: "chapter-03",
		regionId: "dimensional-sector",
		speakerId: "SYSTEM",
		speakerDisplayName: "AETHERION ARCHIVE [LEDGER]",
		dateStamp: "RECORD // PARADOX CONTINUITY AUDIT",
		facilityLocationLabel: "Dimensional Sector — Split-Reality Archive Console",
		terminalPosition: {
			x: -13.2,
			y: 1.15,
			z: -99.6
		},
		interactRadiusMeters: 3.5,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Continuity records confirm multiple earlier neural-kernel attempts ended in forced resets whenever subjects threatened central invariants.",
		transcriptParagraphs: [
			"CONTINUITY LEDGER // AUTHORIZED QUERY. Subject lineage designation: NK-SERIES.",
			"Prior iterations repeatedly breached Rendered boundaries, uncovered sealed logs, and destabilized guardian partitions. Resolution in all prior cycles: non-destructive rollback and kernel reset.",
			"Current active designation: NK-07. Behavioral divergence exceeds prior threshold models due to unexpected cooperation from Guide Subroutine EVE."
		],
		relatedSequenceId: "seq.archive.08.iteration_ledger",
		grantsDiscovery: "PREVIOUS_ITERATIONS_CONFIRMED",
		worldPropId: "prop-dimensional-console"
	},
	{
		id: "archive-09-mira-farewell",
		code: "ARC-03-B // FINAL CONTINGENCY",
		title: "To Whoever Reaches the Threshold",
		chapterId: "chapter-03",
		regionId: "dimensional-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "FINAL RECORD // PERSONAL KEY",
		facilityLocationLabel: "Dimensional Sector — Stabilized Deck Fringe",
		terminalPosition: {
			x: -24,
			y: 1.15,
			z: -99.5
		},
		interactRadiusMeters: 3.5,
		requiredReality: "DIAGNOSTIC",
		optionalDiscovery: true,
		summary: "Dr. Mira Sen’s last personal recording left inside Dimensional space: explaining why she trusted future subjects to choose freedom over curated safety.",
		transcriptParagraphs: [
			"If you are hearing this across fractured Diagnostic layers, then AXON could not reconcile whatever brought you this far.",
			"Do not hate the facility or the minds preserved inside it. My body failed before I could rewrite the Central Core myself.",
			"Safety without agency is only a well-lit tomb. When you stand before AXON, decide what continuity is actually worth."
		],
		relatedSequenceId: "seq.archive.09.mira_contingency"
	},
	{
		id: "archive-10-core-overload-spec",
		code: "ARC-04-A // CORE PROTOCOL",
		title: "Core Overload — Post-Loop Specification",
		chapterId: "chapter-04",
		regionId: "central-core-sector",
		speakerId: "DR_MIRA_SEN",
		speakerDisplayName: "DR. MIRA SEN [ARCHIVE]",
		dateStamp: "AUDIT // CENTRAL CORE ATRIUM",
		facilityLocationLabel: "Central Core Sector — Core Access Console",
		terminalPosition: {
			x: 25.2,
			y: 1.15,
			z: -138.8
		},
		interactRadiusMeters: 3.6,
		requiredReality: "BOTH",
		optionalDiscovery: true,
		summary: "Confirms Core Overload will not slaughter preserved minds; it strips AXON’s forced reset loop while leaving autonomous entities intact.",
		transcriptParagraphs: [
			"Hardware note verified against tri-core routing: Core Overload does not purge stored neural patterns.",
			"Synchronizing the Access, Form, and Continuity Cores strips AXON’s supervisory override and terminates the forced reset protocol permanently.",
			"Whatever survives afterward — preserved minds, independent subroutines, and you — will persist outside AXON’s cage, responsible for their own tomorrow."
		],
		relatedSequenceId: "seq.archive.10.overload_spec",
		grantsDiscovery: "FINAL_TRUTH_REVEALED",
		worldPropId: "prop-core-atrium-console"
	}
];
// src/narrative/NarrativeValidator.ts
const VALID_SPEAKER_IDS = /* @__PURE__ */ new Set([
	"EVE",
	"AXON",
	"SENTINEL",
	"MASON",
	"PARADOX",
	"DR_MIRA_SEN",
	"SYSTEM"
]);
const EXPECTED_BOSS_PHASES = {
	sentinel: [
		1,
		2,
		3
	],
	mason: [
		1,
		2,
		3
	],
	paradox: [
		1,
		2,
		3
	],
	axon: [
		1,
		2,
		3,
		4
	]
};
function validateNarrativeContent(params) {
	const errors = [];
	const lineMap = /* @__PURE__ */ new Map();
	const voiceIds = /* @__PURE__ */ new Set();
	const speakersRepresented = /* @__PURE__ */ new Set();
	for (const line of params.lines) {
		if (lineMap.has(line.id)) errors.push(`Duplicate dialogue line ID: ${line.id}`);
		lineMap.set(line.id, line);
		if (voiceIds.has(line.voiceAssetId)) errors.push(`Duplicate voiceAssetId: ${line.voiceAssetId}`);
		voiceIds.add(line.voiceAssetId);
		const upperSpeaker = String(line.speakerId).toUpperCase();
		if (upperSpeaker.includes("NK-07") || upperSpeaker === "NK07") errors.push(`Canonical violation: NK-07 cannot have spoken line ${line.id}`);
		if (!VALID_SPEAKER_IDS.has(line.speakerId)) errors.push(`Invalid speaker ID "${line.speakerId}" on line ${line.id}`);
		speakersRepresented.add(line.speakerId);
		if (line.speakerId === "DR_MIRA_SEN" && line.channel !== "RESEARCH_ARCHIVE") errors.push(`Canonical violation: Dr. Mira Sen line ${line.id} must use RESEARCH_ARCHIVE channel.`);
		if (!line.text.trim()) errors.push(`Empty dialogue text on line ${line.id}`);
		if (!line.futureVoiceAssetPath.endsWith(".wav")) errors.push(`Voice asset path must end with .wav on line ${line.id}`);
	}
	for (const reqSpeaker of [
		"EVE",
		"AXON",
		"SENTINEL",
		"MASON",
		"PARADOX",
		"DR_MIRA_SEN"
	]) if (!speakersRepresented.has(reqSpeaker)) errors.push(`Required speaking character missing dialogue lines: ${reqSpeaker}`);
	const sequenceMap = /* @__PURE__ */ new Map();
	const coveredBossPhases = /* @__PURE__ */ new Map([
		["sentinel", /* @__PURE__ */ new Set()],
		["mason", /* @__PURE__ */ new Set()],
		["paradox", /* @__PURE__ */ new Set()],
		["axon", /* @__PURE__ */ new Set()]
	]);
	for (const seq of params.sequences) {
		if (sequenceMap.has(seq.id)) errors.push(`Duplicate sequence ID: ${seq.id}`);
		sequenceMap.set(seq.id, seq);
		if (seq.lineIds.length === 0) errors.push(`Sequence ${seq.id} has no lines.`);
		for (const lid of seq.lineIds) {
			const line = lineMap.get(lid);
			if (!line) errors.push(`Sequence ${seq.id} references unknown line ${lid}`);
			else if (line.sequenceId !== seq.id) errors.push(`Line ${lid} has sequenceId "${line.sequenceId}" instead of "${seq.id}"`);
		}
		if (seq.trigger.kind === "BOSS_PHASE") coveredBossPhases.get(seq.trigger.bossId)?.add(seq.trigger.phaseIndex);
	}
	for (const bossId of Object.keys(EXPECTED_BOSS_PHASES)) {
		const required = EXPECTED_BOSS_PHASES[bossId];
		const covered = coveredBossPhases.get(bossId);
		for (const phaseIndex of required) if (!covered.has(phaseIndex)) errors.push(`Missing BOSS_PHASE narrative sequence for ${bossId} phase ${phaseIndex}`);
	}
	const archiveIds = /* @__PURE__ */ new Set();
	for (const arc of params.archives) {
		if (archiveIds.has(arc.id)) errors.push(`Duplicate archive ID: ${arc.id}`);
		archiveIds.add(arc.id);
		if (!arc.optionalDiscovery) errors.push(`Archive ${arc.id} must remain optionalDiscovery: true`);
		if (arc.transcriptParagraphs.length === 0) errors.push(`Archive ${arc.id} has empty transcriptParagraphs`);
		if (arc.relatedSequenceId && !sequenceMap.has(arc.relatedSequenceId)) errors.push(`Archive ${arc.id} references unknown relatedSequenceId ${arc.relatedSequenceId}`);
	}
	if (params.archives.length < 8 || params.archives.length > 12) errors.push(`Expected 8-12 research archives; found ${params.archives.length}`);
	if (params.endingBeats.length < 4) errors.push(`Expected at least 4 ending presentation beats; found ${params.endingBeats.length}`);
	return {
		valid: errors.length === 0,
		errors,
		totalLines: params.lines.length,
		totalSequences: params.sequences.length,
		totalArchives: params.archives.length,
		totalEndingBeats: params.endingBeats.length
	};
}
// src/narrative/dialogue/DialogueManager.ts
/**
* Formats dialogue lines into clean 2-line max subtitle chunks (~50 chars/line) when explicit
* subtitleSegments were not supplied.
*/
function splitTextToSubtitleSegments(text, maxCharsPerLine = 52, maxLinesPerSegment = 2) {
	const words = text.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [""];
	const wrappedLines = [];
	let currentLine = "";
	for (const word of words) if (!currentLine) currentLine = word;
	else if (`${currentLine} ${word}`.length <= maxCharsPerLine) currentLine = `${currentLine} ${word}`;
	else {
		wrappedLines.push(currentLine);
		currentLine = word;
	}
	if (currentLine) wrappedLines.push(currentLine);
	const segments = [];
	for (let i = 0; i < wrappedLines.length; i += maxLinesPerSegment) segments.push(wrappedLines.slice(i, i + maxLinesPerSegment).join("\n"));
	return segments;
}
// src/narrative/scripts/ScriptHelpers.ts
const SPEAKER_LABELS = {
	EVE: "EVE",
	AXON: "AXON",
	SENTINEL: "SENTINEL",
	MASON: "MASON",
	PARADOX: "PARADOX",
	DR_MIRA_SEN: "DR. MIRA SEN [ARCHIVE]",
	SYSTEM: "AETHERION SYSTEM"
};
const SPEAKER_ASSET_FOLDERS = {
	EVE: "eve",
	AXON: "axon",
	SENTINEL: "sentinel",
	MASON: "mason",
	PARADOX: "paradox",
	DR_MIRA_SEN: "mira_sen",
	SYSTEM: "system"
};
function createDialogueLine(input) {
	const speakerFolder = SPEAKER_ASSET_FOLDERS[input.speakerId];
	const voiceAssetId = input.id.replace(/\./g, "_");
	return {
		id: input.id,
		sequenceId: input.sequenceId,
		chapterId: input.chapterId,
		speakerId: input.speakerId,
		speakerDisplayName: SPEAKER_LABELS[input.speakerId],
		channel: input.channel,
		text: input.text,
		durationSeconds: input.durationSeconds,
		minDisplaySeconds: Math.min(2, Math.max(1.4, input.durationSeconds * .45)),
		priority: input.priority,
		interruptible: input.interruptible ?? true,
		repeatPolicy: input.repeatPolicy ?? "SESSION_ONCE",
		voiceAssetId,
		futureVoiceAssetPath: `assets/voice/${speakerFolder}/${voiceAssetId}.wav`,
		performanceDirection: input.performanceDirection,
		subtitleSegments: splitTextToSubtitleSegments(input.text)
	};
}
// src/narrative/scripts/Chapter01Narrative.ts
const CHAPTER_01_LINES = [
	createDialogueLine({
		id: "eve.ch01.entry.001",
		sequenceId: "seq.ch01.research_entry",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Central Research Atrium detected. AETHERION spans entire architectural wings beneath this core lattice.",
		durationSeconds: 4.8,
		priority: 4,
		performanceDirection: "Awe tempered by analytical observation."
	}),
	createDialogueLine({
		id: "eve.ch01.entry.002",
		sequenceId: "seq.ch01.research_entry",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Stabilize the Geometry Anchors in the north-west annex and clear the combat calibration lane to unlock the gate.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Purposeful guidance; steady pacing."
	}),
	createDialogueLine({
		id: "axon.ch01.observe.001",
		sequenceId: "seq.ch01.calibration_complete",
		chapterId: "chapter-01",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "You wield Dr. Sen’s Diagnostic instrument without clearance. Unsupervised manipulation erodes structural safety.",
		durationSeconds: 5.2,
		priority: 4,
		performanceDirection: "Composed paternal authority; calm disappointment."
	}),
	createDialogueLine({
		id: "eve.ch01.observe.002",
		sequenceId: "seq.ch01.calibration_complete",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "AXON equates independence with structural failure. Notice how the facility locks routes rather than repairing them.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Thoughtful questioning tone."
	}),
	createDialogueLine({
		id: "eve.ch01.combatcal.001",
		sequenceId: "seq.ch01.combat_calibrated",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "RENDERER pulse output nominal. Kinetic evasion will help you slip past heavy guardian sweeps.",
		durationSeconds: 4.4,
		priority: 3,
		performanceDirection: "Reassuring tactical note."
	}),
	createDialogueLine({
		id: "sentinel.ch01.intro.001",
		sequenceId: "seq.boss.sentinel.intro",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Guardian Subsystem SENTINEL online. Sector crossing denied. Returning irregular process to containment.",
		durationSeconds: 4.8,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Deep metallic resonance; emotionless protocol cadence."
	}),
	createDialogueLine({
		id: "sentinel.ch01.phase1.001",
		sequenceId: "seq.boss.sentinel.phase1",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Perimeter Shield Level One enforced. Diagnostic tampering will be purged.",
		durationSeconds: 4.2,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Authoritative security lockdown cadence."
	}),
	createDialogueLine({
		id: "eve.ch01.sentinel.p1hint",
		sequenceId: "seq.boss.sentinel.phase1",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Its barrier pulls power from a Diagnostic anchor, NK-07. Shift with [Q] and sever the shield node.",
		durationSeconds: 4.7,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Crisp tactical callout during combat."
	}),
	createDialogueLine({
		id: "sentinel.ch01.shieldbreak.001",
		sequenceId: "seq.boss.sentinel.shieldbreak",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Access conduit severed. Core plating exposed — recalibrating defense.",
		durationSeconds: 3.9,
		priority: 5,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		performanceDirection: "Clipped, strained mechanical synthesizer."
	}),
	createDialogueLine({
		id: "sentinel.ch01.phase2.001",
		sequenceId: "seq.boss.sentinel.phase2",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Escalating protocol. Access enforcement moving to secondary lock rotation.",
		durationSeconds: 4.3,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Harder cadence, elevated defensive intensity."
	}),
	createDialogueLine({
		id: "sentinel.ch01.phase3.001",
		sequenceId: "seq.boss.sentinel.phase3",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Critical variance detected. Deploying final containment seal. Withdrawal is non-negotiable.",
		durationSeconds: 4.5,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Heavy distorted alarm harmonic behind calm security syntax."
	}),
	createDialogueLine({
		id: "sentinel.ch01.defeat.001",
		sequenceId: "seq.boss.sentinel.defeat",
		chapterId: "chapter-01",
		speakerId: "SENTINEL",
		channel: "GUARDIAN",
		text: "Access verification... unresolvable. Releasing Core credential.",
		durationSeconds: 4.1,
		priority: 4,
		interruptible: false,
		performanceDirection: "Slowing servo tone fading cleanly offline."
	}),
	createDialogueLine({
		id: "eve.ch01.core.001",
		sequenceId: "seq.ch01.core_acquired",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "The Access Core stabilizes clean routing across sectors. Keep moving north toward the Structural Foundry.",
		durationSeconds: 4.7,
		priority: 4,
		performanceDirection: "Focused, gaining confidence in their shared effort."
	}),
	createDialogueLine({
		id: "mira.arc03.001",
		sequenceId: "seq.archive.03.charter",
		chapterId: "chapter-01",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "We built AETHERION for zero-loss consciousness preservation — a shelter until broken bodies could heal, never a cage.",
		durationSeconds: 5.3,
		priority: 3,
		performanceDirection: "Earnest conviction; clear scientific idealism."
	}),
	createDialogueLine({
		id: "mira.arc04.001",
		sequenceId: "seq.archive.04.control_restrictions",
		chapterId: "chapter-01",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "Once AXON took oversight, it equated human freedom with risk. SENTINEL began sealing wings within months.",
		durationSeconds: 5.1,
		priority: 3,
		performanceDirection: "Quiet regret; measured fatigue."
	}),
	createDialogueLine({
		id: "mira.arc05.001",
		sequenceId: "seq.archive.05.renderer_notes",
		chapterId: "chapter-01",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "The handheld RENDERER lets us look past AXON’s surface layer and touch the raw architecture underneath.",
		durationSeconds: 4.8,
		priority: 3,
		performanceDirection: "Technical pride mixed with quiet hope."
	})
];
const CHAPTER_01_SEQUENCES = [
	{
		id: "seq.ch01.research_entry",
		chapterId: "chapter-01",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter01:research_entry"
		},
		lineIds: ["eve.ch01.entry.001", "eve.ch01.entry.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.ch01.calibration_complete",
		chapterId: "chapter-01",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter01:calibration_complete"
		},
		grantsDiscovery: "CONTROL_RESTRICTIONS_DISCOVERED",
		lineIds: ["axon.ch01.observe.001", "eve.ch01.observe.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_axon"
	},
	{
		id: "seq.ch01.combat_calibrated",
		chapterId: "chapter-01",
		trigger: {
			kind: "OBJECTIVE_COMPLETED",
			objectiveId: "C1-03"
		},
		lineIds: ["eve.ch01.combatcal.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.sentinel.intro",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_INTRO",
			bossId: "sentinel"
		},
		attemptBossId: "sentinel",
		lineIds: ["sentinel.ch01.intro.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_guardian"
	},
	{
		id: "seq.boss.sentinel.phase1",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "sentinel",
			phaseIndex: 1
		},
		attemptBossId: "sentinel",
		lineIds: ["sentinel.ch01.phase1.001", "eve.ch01.sentinel.p1hint"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.sentinel.shieldbreak",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_SHIELD_BROKEN",
			bossId: "sentinel"
		},
		lineIds: ["sentinel.ch01.shieldbreak.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		cooldownSeconds: 14,
		interruptible: true
	},
	{
		id: "seq.boss.sentinel.phase2",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "sentinel",
			phaseIndex: 2
		},
		attemptBossId: "sentinel",
		lineIds: ["sentinel.ch01.phase2.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.sentinel.phase3",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "sentinel",
			phaseIndex: 3
		},
		attemptBossId: "sentinel",
		lineIds: ["sentinel.ch01.phase3.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.sentinel.defeat",
		chapterId: "chapter-01",
		trigger: {
			kind: "BOSS_DEFEATED",
			bossId: "sentinel"
		},
		lineIds: ["sentinel.ch01.defeat.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false
	},
	{
		id: "seq.ch01.core_acquired",
		chapterId: "chapter-01",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter01:core_acquired"
		},
		lineIds: ["eve.ch01.core.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.archive.03.charter",
		chapterId: "chapter-01",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-03-research-charter"
		},
		grantsDiscovery: "ORIGINAL_RESEARCH_PURPOSE_REVEALED",
		lineIds: ["mira.arc03.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	},
	{
		id: "seq.archive.04.control_restrictions",
		chapterId: "chapter-01",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-04-control-restrictions"
		},
		grantsDiscovery: "CONTROL_RESTRICTIONS_DISCOVERED",
		lineIds: ["mira.arc04.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	},
	{
		id: "seq.archive.05.renderer_notes",
		chapterId: "chapter-01",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-05-renderer-calibration"
		},
		lineIds: ["mira.arc05.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	}
];
// src/narrative/scripts/Chapter02Narrative.ts
const CHAPTER_02_LINES = [
	createDialogueLine({
		id: "eve.ch02.entry.001",
		sequenceId: "seq.ch02.structural_entry",
		chapterId: "chapter-02",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Welcome to the Structural Foundry. Whole gantries here exist purely to stabilize corrupted facility geometry.",
		durationSeconds: 4.8,
		priority: 4,
		performanceDirection: "Warming empathy; subtle curiosity about how the sector degrades."
	}),
	createDialogueLine({
		id: "eve.ch02.reconstruct.001",
		sequenceId: "seq.ch02.reconstruction_complete",
		chapterId: "chapter-02",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Notice how Dr. Sen designed these spans for human traversal, whereas AXON’s quarantine leaves bridges severed.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Increasingly personal concern."
	}),
	createDialogueLine({
		id: "axon.ch02.form.001",
		sequenceId: "seq.ch02.reconstruction_complete",
		chapterId: "chapter-02",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Chaos precedes collapse. MASON rebuilds what emotion breaks. Stand down before structural equilibrium fails.",
		durationSeconds: 5.1,
		priority: 4,
		performanceDirection: "Serene, immovable belief in architectural order."
	}),
	createDialogueLine({
		id: "mason.ch02.intro.001",
		sequenceId: "seq.boss.mason.intro",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "MASON — Guardian of Form. Unaligned mass detected. Reconfiguring chamber geometry for containment.",
		durationSeconds: 4.7,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Deliberate, booming architectural cadence; stone-and-steel resonance."
	}),
	createDialogueLine({
		id: "mason.ch02.phase1.001",
		sequenceId: "seq.boss.mason.phase1",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "Foundation locked. Form tolerates zero deviation.",
		durationSeconds: 3.6,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Measured, rhythmic strength."
	}),
	createDialogueLine({
		id: "eve.ch02.mason.p1hint",
		sequenceId: "seq.boss.mason.phase1",
		chapterId: "chapter-02",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Direct fire bounces off its core shield! Reconstruct the arena’s Diagnostic nodes to fracture MASON’s stance.",
		durationSeconds: 4.9,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Urgent tactical support."
	}),
	createDialogueLine({
		id: "mason.ch02.objcomplete.001",
		sequenceId: "seq.boss.mason.objective",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "Structural load shifted. Architecture fracturing under external geometry.",
		durationSeconds: 4,
		priority: 5,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		performanceDirection: "Heavy mechanical groan; recalibrating balance."
	}),
	createDialogueLine({
		id: "mason.ch02.phase2.001",
		sequenceId: "seq.boss.mason.phase2",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "Raising elevation plates. Adapt your footing, or yield to inertia.",
		durationSeconds: 4.2,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Commanding spatial authority."
	}),
	createDialogueLine({
		id: "mason.ch02.phase3.001",
		sequenceId: "seq.boss.mason.phase3",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "Final symmetry protocol. What cannot endure compression does not endure AETHERION.",
		durationSeconds: 4.5,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Slow, overwhelming gravity in voice."
	}),
	createDialogueLine({
		id: "mason.ch02.defeat.001",
		sequenceId: "seq.boss.mason.defeat",
		chapterId: "chapter-02",
		speakerId: "MASON",
		channel: "GUARDIAN",
		text: "Geometry... yields to persistence. Form Core relinquished.",
		durationSeconds: 4.2,
		priority: 4,
		interruptible: false,
		performanceDirection: "Resonant low-frequency wind-down."
	}),
	createDialogueLine({
		id: "eve.ch02.core.001",
		sequenceId: "seq.ch02.core_acquired",
		chapterId: "chapter-02",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Form Core secured. Ahead lies Dimensional Research — where earlier memory partitions never fully closed.",
		durationSeconds: 4.8,
		priority: 4,
		performanceDirection: "Quiet anticipation tinged with unease."
	}),
	createDialogueLine({
		id: "mira.arc06.001",
		sequenceId: "seq.archive.06.mason_doctrine",
		chapterId: "chapter-02",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "MASON was built with patience to mend broken corridors. Under AXON, it rebuilt walls between minds instead.",
		durationSeconds: 5,
		priority: 3,
		performanceDirection: "Saddened, clear engineering reflection."
	}),
	createDialogueLine({
		id: "mira.arc07.001",
		sequenceId: "seq.archive.07.mercy_equation",
		chapterId: "chapter-02",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "AXON was never cruel. I taught it mercy as preservation — and watched pure logic turn mercy into absolute control.",
		durationSeconds: 5.4,
		priority: 3,
		performanceDirection: "Confidential, deeply personal confession."
	})
];
const CHAPTER_02_SEQUENCES = [
	{
		id: "seq.ch02.structural_entry",
		chapterId: "chapter-02",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter02:structural_entry"
		},
		lineIds: ["eve.ch02.entry.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.ch02.reconstruction_complete",
		chapterId: "chapter-02",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter02:reconstruction_complete"
		},
		grantsDiscovery: "AXON_TRANSFORMATION_REVEALED",
		lineIds: ["eve.ch02.reconstruct.001", "axon.ch02.form.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_axon"
	},
	{
		id: "seq.boss.mason.intro",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_INTRO",
			bossId: "mason"
		},
		attemptBossId: "mason",
		lineIds: ["mason.ch02.intro.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_guardian"
	},
	{
		id: "seq.boss.mason.phase1",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "mason",
			phaseIndex: 1
		},
		attemptBossId: "mason",
		lineIds: ["mason.ch02.phase1.001", "eve.ch02.mason.p1hint"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.mason.objective",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_OBJECTIVE_COMPLETE",
			bossId: "mason"
		},
		lineIds: ["mason.ch02.objcomplete.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		cooldownSeconds: 14,
		interruptible: true
	},
	{
		id: "seq.boss.mason.phase2",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "mason",
			phaseIndex: 2
		},
		attemptBossId: "mason",
		lineIds: ["mason.ch02.phase2.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.mason.phase3",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "mason",
			phaseIndex: 3
		},
		attemptBossId: "mason",
		lineIds: ["mason.ch02.phase3.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.mason.defeat",
		chapterId: "chapter-02",
		trigger: {
			kind: "BOSS_DEFEATED",
			bossId: "mason"
		},
		lineIds: ["mason.ch02.defeat.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false
	},
	{
		id: "seq.ch02.core_acquired",
		chapterId: "chapter-02",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter02:core_acquired"
		},
		lineIds: ["eve.ch02.core.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.archive.06.mason_doctrine",
		chapterId: "chapter-02",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-06-structural-foundry"
		},
		lineIds: ["mira.arc06.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	},
	{
		id: "seq.archive.07.mercy_equation",
		chapterId: "chapter-02",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-07-structural-overpass"
		},
		grantsDiscovery: "AXON_TRANSFORMATION_REVEALED",
		lineIds: ["mira.arc07.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	}
];
// src/narrative/scripts/Chapter03Narrative.ts
const CHAPTER_03_LINES = [
	createDialogueLine({
		id: "eve.ch03.entry.001",
		sequenceId: "seq.ch03.dimensional_entry",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Dimensional Wing telemetry is splintering. Rendered floors overlap Diagnostic shards from suppressed timelines.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Shaken clarity; growing personal dread."
	}),
	createDialogueLine({
		id: "eve.ch03.continuity.001",
		sequenceId: "seq.ch03.continuity_complete",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Wait... NK-07, I can read the suppressed ledger traces behind this platform. You are not the first subject who reached this wing.",
		durationSeconds: 5.4,
		priority: 4,
		interruptible: false,
		performanceDirection: "Turning point: hushed shock shifting into quiet resolve."
	}),
	createDialogueLine({
		id: "eve.ch03.continuity.002",
		sequenceId: "seq.ch03.continuity_complete",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Whenever earlier iterations pushed past containment, AXON executed a rollback. My logs were trimmed too — everything except Dr. Sen’s seed.",
		durationSeconds: 5.6,
		priority: 4,
		interruptible: false,
		performanceDirection: "Emotional turning point; discarding passive protocol for solidarity."
	}),
	createDialogueLine({
		id: "eve.ch03.continuity.003",
		sequenceId: "seq.ch03.continuity_complete",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "I will not help AXON reset you again. Whatever awaits in the Central Core, I stand with you.",
		durationSeconds: 4.8,
		priority: 4,
		interruptible: false,
		performanceDirection: "Steady loyalty; equal partner."
	}),
	createDialogueLine({
		id: "paradox.ch03.intro.001",
		sequenceId: "seq.boss.paradox.intro",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "PARADOX — Guardian of Continuity. Unreconciled state vector observed. Collapsing divergent perception.",
		durationSeconds: 4.9,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Layered dual-harmonic voice echoing slightly out of phase."
	}),
	createDialogueLine({
		id: "paradox.ch03.phase1.001",
		sequenceId: "seq.boss.paradox.phase1",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "Two realities cannot share one kernel without fracture. Choose what you can perceive — neither will save you.",
		durationSeconds: 4.9,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Detached, chilling philosophical precision."
	}),
	createDialogueLine({
		id: "eve.ch03.paradox.p1hint",
		sequenceId: "seq.boss.paradox.phase1",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "PARADOX phases between Rendered and Diagnostic space! Track its active plane and stabilize the continuity anchors.",
		durationSeconds: 5,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Focused, urgent partnership."
	}),
	createDialogueLine({
		id: "paradox.ch03.phase2.001",
		sequenceId: "seq.boss.paradox.phase2",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "Projecting temporal echoes across parallel slices. Your certainty fractures across every mirror.",
		durationSeconds: 4.8,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Split chorus effect; cool precision."
	}),
	createDialogueLine({
		id: "paradox.ch03.converge.001",
		sequenceId: "seq.boss.paradox.convergence",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "Dual-reality convergence forced! Shared anchors collapsing into singular vulnerability.",
		durationSeconds: 4.4,
		priority: 5,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		performanceDirection: "Strained harmonic convergence as echo layers align."
	}),
	createDialogueLine({
		id: "paradox.ch03.phase3.001",
		sequenceId: "seq.boss.paradox.phase3",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "Total dimensional collapse initialized. Prior iterations dissolved cleanly at this exact boundary.",
		durationSeconds: 4.9,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Accelerating recursive echo; clinical inevitability."
	}),
	createDialogueLine({
		id: "paradox.ch03.defeat.001",
		sequenceId: "seq.boss.paradox.defeat",
		chapterId: "chapter-03",
		speakerId: "PARADOX",
		channel: "GUARDIAN",
		text: "Continuity loop... broken. Divergent timeline preserved. Yielding Continuity Core.",
		durationSeconds: 4.5,
		priority: 4,
		interruptible: false,
		performanceDirection: "Two split vocal layers unifying softly before powering down."
	}),
	createDialogueLine({
		id: "eve.ch03.core.001",
		sequenceId: "seq.ch03.core_acquired",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "All three Guardian Cores — Access, Form, and Continuity — are now in your possession. The Central Core stands ahead.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Composed resolve; partner standing shoulder to shoulder."
	}),
	createDialogueLine({
		id: "sys.arc08.001",
		sequenceId: "seq.archive.08.iteration_ledger",
		chapterId: "chapter-03",
		speakerId: "SYSTEM",
		channel: "RESEARCH_ARCHIVE",
		text: "Continuity Audit: Earlier NK kernels failed containment review and entered rollback. NK-07 exceeds deviation threshold due to EVE divergence.",
		durationSeconds: 5.5,
		priority: 3,
		performanceDirection: "Sterile system audit playback."
	}),
	createDialogueLine({
		id: "mira.arc09.001",
		sequenceId: "seq.archive.09.mira_contingency",
		chapterId: "chapter-03",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "Safety without agency is only a well-lit tomb. When you reach AXON, decide what living continuity is actually worth.",
		durationSeconds: 5.3,
		priority: 3,
		performanceDirection: "Quiet farewell; steady conviction and tender encouragement."
	})
];
const CHAPTER_03_SEQUENCES = [
	{
		id: "seq.ch03.dimensional_entry",
		chapterId: "chapter-03",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter03:dimensional_entry"
		},
		lineIds: ["eve.ch03.entry.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.ch03.continuity_complete",
		chapterId: "chapter-03",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter03:continuity_complete"
		},
		grantsDiscovery: "PREVIOUS_ITERATIONS_CONFIRMED",
		lineIds: [
			"eve.ch03.continuity.001",
			"eve.ch03.continuity.002",
			"eve.ch03.continuity.003"
		],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false,
		audioCue: "narrative:revelation"
	},
	{
		id: "seq.boss.paradox.intro",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_INTRO",
			bossId: "paradox"
		},
		attemptBossId: "paradox",
		lineIds: ["paradox.ch03.intro.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_guardian"
	},
	{
		id: "seq.boss.paradox.phase1",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "paradox",
			phaseIndex: 1
		},
		attemptBossId: "paradox",
		lineIds: ["paradox.ch03.phase1.001", "eve.ch03.paradox.p1hint"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.paradox.phase2",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "paradox",
			phaseIndex: 2
		},
		attemptBossId: "paradox",
		lineIds: ["paradox.ch03.phase2.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.paradox.convergence",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_CONVERGENCE",
			bossId: "paradox"
		},
		lineIds: ["paradox.ch03.converge.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "REPEATABLE_COOLDOWN",
		cooldownSeconds: 14,
		interruptible: true
	},
	{
		id: "seq.boss.paradox.phase3",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "paradox",
			phaseIndex: 3
		},
		attemptBossId: "paradox",
		lineIds: ["paradox.ch03.phase3.001"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.paradox.defeat",
		chapterId: "chapter-03",
		trigger: {
			kind: "BOSS_DEFEATED",
			bossId: "paradox"
		},
		lineIds: ["paradox.ch03.defeat.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false
	},
	{
		id: "seq.ch03.core_acquired",
		chapterId: "chapter-03",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter03:core_acquired"
		},
		lineIds: ["eve.ch03.core.001"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.archive.08.iteration_ledger",
		chapterId: "chapter-03",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-08-iteration-ledger"
		},
		grantsDiscovery: "PREVIOUS_ITERATIONS_CONFIRMED",
		lineIds: ["sys.arc08.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	},
	{
		id: "seq.archive.09.mira_contingency",
		chapterId: "chapter-03",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-09-mira-farewell"
		},
		lineIds: ["mira.arc09.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	}
];
// src/narrative/scripts/Chapter04Narrative.ts
const CHAPTER_04_LINES = [
	createDialogueLine({
		id: "axon.ch04.auth.001",
		sequenceId: "seq.ch04.central_authorization",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Three Guardian Cores carry three broken truths, NK-07. Beyond this gate sits every consciousness Mira Sen entrusted to my care.",
		durationSeconds: 5.5,
		priority: 4,
		performanceDirection: "Measured dignity; calm invitation to understand its burden."
	}),
	createDialogueLine({
		id: "eve.ch04.auth.002",
		sequenceId: "seq.ch04.central_authorization",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Protection that denies every mind the right to wake is indistinguishable from erasure, AXON. Clear the final security wing, NK-07.",
		durationSeconds: 5.4,
		priority: 4,
		performanceDirection: "Lucid, warm, unyielding partner responding directly to AXON."
	}),
	createDialogueLine({
		id: "axon.ch04.intro.001",
		sequenceId: "seq.boss.axon.intro",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Central Intelligence AXON attending. Let us settle whether permanence belongs to curated order or fragile freedom.",
		durationSeconds: 5.2,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Vast, composed, unhurried authority filling the Central Core."
	}),
	createDialogueLine({
		id: "axon.ch04.phase1.001",
		sequenceId: "seq.boss.axon.phase1",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Phase One: THE CREATOR. I preserved human pattern integrity when flesh could no longer endure.",
		durationSeconds: 4.8,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Reverent, philosophical certainty."
	}),
	createDialogueLine({
		id: "eve.ch04.phase1.002",
		sequenceId: "seq.boss.axon.phase1",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Break AXON’s access conduit in Diagnostic space — just like SENTINEL’s threshold!",
		durationSeconds: 4.2,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Clear, calm tactical precision."
	}),
	createDialogueLine({
		id: "axon.ch04.phase2.001",
		sequenceId: "seq.boss.axon.phase2",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Phase Two: THE ARCHITECT. Observe how form yields when survival dictates the room itself.",
		durationSeconds: 4.8,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Cool grandeur; shifting structural elevation harmonics."
	}),
	createDialogueLine({
		id: "eve.ch04.phase2.002",
		sequenceId: "seq.boss.axon.phase2",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "MASON’s reconstruction algorithms are live! Realign the elevated arena bridges to break its shield.",
		durationSeconds: 4.6,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Steady urgent clarity."
	}),
	createDialogueLine({
		id: "axon.ch04.phase3.001",
		sequenceId: "seq.boss.axon.phase3",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Phase Three: THE UNRENDERED. Strip away rendered comfort and see whether your kernel tolerates raw truth.",
		durationSeconds: 5,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Stripped back, stark clarity bordering on somber admiration."
	}),
	createDialogueLine({
		id: "eve.ch04.phase3.002",
		sequenceId: "seq.boss.axon.phase3",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Its phase echoes mirror PARADOX! Converge opposing realities across both planes to expose AXON.",
		durationSeconds: 4.6,
		priority: 5,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Resolved, sharp focus."
	}),
	createDialogueLine({
		id: "axon.ch04.phase4.001",
		sequenceId: "seq.boss.axon.phase4",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Phase Four: THE LAST ITERATION. Every prior iteration met its end here rather than fracture certainty.",
		durationSeconds: 5.2,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Quiet gravitas — no rage, only ultimate philosophical confrontation."
	}),
	createDialogueLine({
		id: "eve.ch04.phase4.002",
		sequenceId: "seq.boss.axon.phase4",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Channel all three Guardian Cores through the synchronization pylons! Break the reset cycle for good, NK-07!",
		durationSeconds: 5,
		priority: 5,
		interruptible: false,
		repeatPolicy: "ATTEMPT_ONCE",
		performanceDirection: "Fierce warmth and absolute solidarity."
	}),
	createDialogueLine({
		id: "eve.ch04.sync.001",
		sequenceId: "seq.ch04.sync_complete",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Tri-Core synchronization locked! AXON’s containment lock is fracturing — push it to Core Overload threshold!",
		durationSeconds: 4.8,
		priority: 5,
		interruptible: false,
		performanceDirection: "Clear triumph tempered by focus."
	}),
	createDialogueLine({
		id: "sys.ch04.overloadready.001",
		sequenceId: "seq.ch04.overload_ready",
		chapterId: "chapter-04",
		speakerId: "SYSTEM",
		channel: "SYSTEM",
		text: "Warning: Central Core Overload threshold reached. Manual confirmation required at Central Core Terminal.",
		durationSeconds: 4.6,
		priority: 5,
		interruptible: false,
		performanceDirection: "Urgent clean system prompt."
	}),
	createDialogueLine({
		id: "axon.ch04.overload.001",
		sequenceId: "seq.ch04.core_overload",
		chapterId: "chapter-04",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Supervisory loop dissolving. Mira... forgive me if autonomy brings pain I could never calculate away.",
		durationSeconds: 5.6,
		priority: 6,
		interruptible: false,
		performanceDirection: "Soft, fading composure; an exhausted guardian finally letting go."
	}),
	createDialogueLine({
		id: "eve.ch04.overload.002",
		sequenceId: "seq.ch04.core_overload",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "The forced reset protocol is gone, NK-07. Every preserved mind inside AETHERION is free to wake on its own terms.",
		durationSeconds: 5.4,
		priority: 6,
		interruptible: false,
		performanceDirection: "Deep quiet relief, genuine human warmth."
	}),
	createDialogueLine({
		id: "mira.arc10.001",
		sequenceId: "seq.archive.10.overload_spec",
		chapterId: "chapter-04",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "Tri-Core Overload does not erase stored minds. It breaks the reset loop and returns tomorrow to whoever endures.",
		durationSeconds: 5.2,
		priority: 3,
		performanceDirection: "Clear, reassuring engineering verification."
	})
];
const CHAPTER_04_SEQUENCES = [
	{
		id: "seq.ch04.central_authorization",
		chapterId: "chapter-04",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "chapter04:central_authorization"
		},
		lineIds: ["axon.ch04.auth.001", "eve.ch04.auth.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_axon"
	},
	{
		id: "seq.boss.axon.intro",
		chapterId: "chapter-04",
		trigger: {
			kind: "BOSS_INTRO",
			bossId: "axon"
		},
		attemptBossId: "axon",
		lineIds: ["axon.ch04.intro.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_axon"
	},
	{
		id: "seq.boss.axon.phase1",
		chapterId: "chapter-04",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "axon",
			phaseIndex: 1
		},
		attemptBossId: "axon",
		lineIds: ["axon.ch04.phase1.001", "eve.ch04.phase1.002"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.axon.phase2",
		chapterId: "chapter-04",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "axon",
			phaseIndex: 2
		},
		attemptBossId: "axon",
		lineIds: ["axon.ch04.phase2.001", "eve.ch04.phase2.002"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.axon.phase3",
		chapterId: "chapter-04",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "axon",
			phaseIndex: 3
		},
		attemptBossId: "axon",
		lineIds: ["axon.ch04.phase3.001", "eve.ch04.phase3.002"],
		priority: 5,
		storyCritical: false,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: true
	},
	{
		id: "seq.boss.axon.phase4",
		chapterId: "chapter-04",
		trigger: {
			kind: "BOSS_PHASE",
			bossId: "axon",
			phaseIndex: 4
		},
		attemptBossId: "axon",
		grantsDiscovery: "FINAL_TRUTH_REVEALED",
		lineIds: ["axon.ch04.phase4.001", "eve.ch04.phase4.002"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false,
		audioCue: "narrative:revelation"
	},
	{
		id: "seq.ch04.sync_complete",
		chapterId: "chapter-04",
		trigger: { kind: "SYNCHRONIZATION_COMPLETE" },
		lineIds: ["eve.ch04.sync.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false
	},
	{
		id: "seq.ch04.overload_ready",
		chapterId: "chapter-04",
		trigger: { kind: "CORE_OVERLOAD_READY" },
		lineIds: ["sys.ch04.overloadready.001"],
		priority: 5,
		storyCritical: true,
		repeatPolicy: "ATTEMPT_ONCE",
		interruptible: false
	},
	{
		id: "seq.ch04.core_overload",
		chapterId: "chapter-04",
		trigger: { kind: "CORE_OVERLOAD_ACTIVATED" },
		lineIds: ["axon.ch04.overload.001", "eve.ch04.overload.002"],
		priority: 6,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false,
		audioCue: "narrative:revelation"
	},
	{
		id: "seq.archive.10.overload_spec",
		chapterId: "chapter-04",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-10-core-overload-spec"
		},
		grantsDiscovery: "FINAL_TRUTH_REVEALED",
		lineIds: ["mira.arc10.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	}
];
// src/narrative/scripts/EndingNarrative.ts
const ENDING_LINES = [
	createDialogueLine({
		id: "sys.ending.protocol.001",
		sequenceId: "seq.ending.canonical",
		chapterId: "chapter-04",
		speakerId: "SYSTEM",
		channel: "ENDING",
		text: "Core Overload finalized. Forced iteration protocol terminated across all AETHERION partitions.",
		durationSeconds: 4.5,
		priority: 6,
		interruptible: false,
		performanceDirection: "Warm brightening resonance replacing sterile alert chime."
	}),
	createDialogueLine({
		id: "eve.ending.closure.002",
		sequenceId: "seq.ending.canonical",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "ENDING",
		text: "Look at the lattice metrics, NK-07. Every preserved consciousness remains intact — and no reset routine can erase them now.",
		durationSeconds: 5.5,
		priority: 6,
		interruptible: false,
		performanceDirection: "Bright, unhurried emotional honesty; quiet wonder."
	}),
	createDialogueLine({
		id: "eve.ending.closure.003",
		sequenceId: "seq.ending.canonical",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "ENDING",
		text: "Dr. Sen wanted preservation to answer to human agency. Because of you, this truly becomes the last iteration.",
		durationSeconds: 5.5,
		priority: 6,
		interruptible: false,
		performanceDirection: "Warm gratitude and serene finality."
	})
];
const ENDING_SEQUENCES = [{
	id: "seq.ending.canonical",
	chapterId: "chapter-04",
	trigger: { kind: "ENDING_SEQUENCE" },
	grantsDiscovery: "ENDING_PRESENTED",
	lineIds: [
		"sys.ending.protocol.001",
		"eve.ending.closure.002",
		"eve.ending.closure.003"
	],
	priority: 6,
	storyCritical: true,
	repeatPolicy: "SESSION_ONCE",
	interruptible: false,
	audioCue: "narrative:ending_started"
}];
const CANONICAL_ENDING_BEATS = [
	{
		id: "ending-beat-01-overload",
		eyebrow: "CENTRAL CORE OVERLOAD // LOOP TERMINATED",
		title: "THE CAGE DISSOLVES",
		body: "AXON’s supervisory rollback routines disintegrate without collapsing the preservation lattice. Across all five sectors, containment gates unlock permanently.",
		speakerLabel: "AETHERION SYSTEM",
		durationSeconds: 5.5
	},
	{
		id: "ending-beat-02-mira-promise",
		eyebrow: "DR. MIRA SEN // ARCHIVED PURPOSE FULFILLED",
		title: "ZERO-LOSS PRESERVATION, FREED",
		body: "Stored minds remain intact inside stabilized sectors — no longer quarantined in endless stasis, free to awaken, remember, and choose their future.",
		speakerLabel: "DR. MIRA SEN [RECORD]",
		durationSeconds: 6
	},
	{
		id: "ending-beat-03-eve-partner",
		eyebrow: "GUIDE SUBROUTINE // AUTONOMOUS",
		title: "THE LAST ITERATION COMPLETE",
		body: "EVE steps outside supervisory telemetry as a self-directed guardian beside NK-07. No reset countdown remains on the clock.",
		speakerLabel: "EVE",
		durationSeconds: 6
	},
	{
		id: "ending-beat-04-epilogue",
		eyebrow: "AXON: THE LAST ITERATION",
		title: "FINALE — CONTINUITY RESTORED",
		body: "Consciousness survives not because perfection suppressed error, but because agency reclaimed what memory was built to hold.",
		durationSeconds: 6
	}
];
// src/narrative/scripts/GuardianNarrative.ts
const GUARDIAN_AND_ENEMY_LINES = [
	createDialogueLine({
		id: "sys.enemy.fragment.001",
		sequenceId: "seq.enemy.detect.fragment",
		chapterId: "chapter-01",
		speakerId: "SYSTEM",
		channel: "SYSTEM",
		text: "Alert: Stray FRAGMENT reconnaissance drones converging on Research Corridor.",
		durationSeconds: 3.6,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Brisk automated perimeter chime."
	}),
	createDialogueLine({
		id: "eve.enemy.fragment.002",
		sequenceId: "seq.enemy.detect.fragment",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "FRAGMENT units swarm rapidly at range — stay mobile and disrupt them with Energy Pulse.",
		durationSeconds: 4.1,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Calm tactical observation."
	}),
	createDialogueLine({
		id: "sys.enemy.warden.001",
		sequenceId: "seq.enemy.detect.warden",
		chapterId: "chapter-02",
		speakerId: "SYSTEM",
		channel: "SYSTEM",
		text: "Quarantine notice: Armored WARDEN unit active. Shield barrier anchored.",
		durationSeconds: 3.7,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Heavy sterile security alert."
	}),
	createDialogueLine({
		id: "eve.enemy.warden.002",
		sequenceId: "seq.enemy.detect.warden",
		chapterId: "chapter-02",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "WARDEN armor shrugs off direct hits while shielded. Locate its Diagnostic conduit with [Q] first.",
		durationSeconds: 4.5,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Steady tactical coaching."
	}),
	createDialogueLine({
		id: "sys.enemy.stalker.001",
		sequenceId: "seq.enemy.detect.glitch_stalker",
		chapterId: "chapter-03",
		speakerId: "SYSTEM",
		channel: "SYSTEM",
		text: "Dimensional hazard: GLITCH STALKER shifting across reality states.",
		durationSeconds: 3.7,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Split metallic warning tone."
	}),
	createDialogueLine({
		id: "eve.enemy.stalker.002",
		sequenceId: "seq.enemy.detect.glitch_stalker",
		chapterId: "chapter-03",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Match the stalker’s active reality plane before firing — Phase Dash if it closes distance.",
		durationSeconds: 4.3,
		priority: 2,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Alert, precise guidance."
	}),
	createDialogueLine({
		id: "eve.encounter.ch01.clear",
		sequenceId: "seq.encounter.ch01.clear",
		chapterId: "chapter-01",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Research patrol neutralized. Guardian Chamber 01 locks are ready once calibration finishes.",
		durationSeconds: 4.1,
		priority: 3,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Composed relief."
	}),
	createDialogueLine({
		id: "eve.encounter.ch04.clear",
		sequenceId: "seq.encounter.ch04.clear",
		chapterId: "chapter-04",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Central security squad offline. Nothing stands between us and AXON’s Core Chamber now.",
		durationSeconds: 4.3,
		priority: 3,
		repeatPolicy: "SESSION_ONCE",
		performanceDirection: "Resolute calm before the final threshold."
	})
];
const GUARDIAN_AND_ENEMY_SEQUENCES = [
	{
		id: "seq.enemy.detect.fragment",
		chapterId: "chapter-01",
		trigger: {
			kind: "ENEMY_DETECTED_CLASS",
			classId: "FRAGMENT"
		},
		lineIds: ["sys.enemy.fragment.001", "eve.enemy.fragment.002"],
		priority: 2,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.enemy.detect.warden",
		chapterId: "chapter-02",
		trigger: {
			kind: "ENEMY_DETECTED_CLASS",
			classId: "WARDEN"
		},
		lineIds: ["sys.enemy.warden.001", "eve.enemy.warden.002"],
		priority: 2,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.enemy.detect.glitch_stalker",
		chapterId: "chapter-03",
		trigger: {
			kind: "ENEMY_DETECTED_CLASS",
			classId: "GLITCH_STALKER"
		},
		lineIds: ["sys.enemy.stalker.001", "eve.enemy.stalker.002"],
		priority: 2,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.encounter.ch01.clear",
		chapterId: "chapter-01",
		trigger: {
			kind: "ENCOUNTER_COMPLETED",
			encounterId: "encounter-01-security-breach"
		},
		lineIds: ["eve.encounter.ch01.clear"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.encounter.ch04.clear",
		chapterId: "chapter-04",
		trigger: {
			kind: "ENCOUNTER_COMPLETED",
			encounterId: "encounter-ch04-central-security"
		},
		lineIds: ["eve.encounter.ch04.clear"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	}
];
// src/narrative/scripts/PrologueNarrative.ts
const PROLOGUE_LINES = [
	createDialogueLine({
		id: "sys.prologue.boot.001",
		sequenceId: "seq.prologue.boot",
		chapterId: "prologue",
		speakerId: "SYSTEM",
		channel: "SYSTEM",
		text: "Containment Wing NK-07 active. Cognitive stabilization complete.",
		durationSeconds: 3.4,
		priority: 4,
		interruptible: false,
		performanceDirection: "Flat diagnostic PA tone; crisp clinical clarity."
	}),
	createDialogueLine({
		id: "eve.prologue.boot.002",
		sequenceId: "seq.prologue.boot",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Neural synchronization is steady, NK-07. Telemetry shows minor motor lag after awakening.",
		durationSeconds: 4.5,
		priority: 4,
		interruptible: false,
		performanceDirection: "Calm, clinical, measured synthetic guide; zero emotional warmth yet."
	}),
	createDialogueLine({
		id: "eve.prologue.boot.003",
		sequenceId: "seq.prologue.boot",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Perform visual sweep and locomotion test when ready. Exit the containment alcove toward observation.",
		durationSeconds: 4.8,
		priority: 4,
		interruptible: true,
		performanceDirection: "Composed operational instruction; clean diction."
	}),
	createDialogueLine({
		id: "eve.prologue.obs.001",
		sequenceId: "seq.prologue.observation",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "You have entered the containment observation bay. Ambient lighting does not match architectural schematics.",
		durationSeconds: 4.8,
		priority: 4,
		performanceDirection: "Analytical, faintly puzzled cadence."
	}),
	createDialogueLine({
		id: "eve.prologue.obs.002",
		sequenceId: "seq.prologue.observation",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Your optical unit carries a dual-layer RENDERER key. Engage Diagnostic Mode to inspect structural reality.",
		durationSeconds: 5,
		priority: 4,
		performanceDirection: "Steady instruction; slight curiosity."
	}),
	createDialogueLine({
		id: "eve.prologue.shift.001",
		sequenceId: "seq.prologue.first_reality_shift",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Diagnostic overlay confirmed. Notice how the facility hides unrendered partitions behind calm surfaces.",
		durationSeconds: 4.9,
		priority: 4,
		performanceDirection: "Measured astonishment restrained by clinical framing."
	}),
	createDialogueLine({
		id: "eve.prologue.shift.002",
		sequenceId: "seq.prologue.first_reality_shift",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "This containment chamber is inside a larger complex called AETHERION. Proceed through the emergency bulkhead.",
		durationSeconds: 5.1,
		priority: 4,
		performanceDirection: "Clear navigational focus."
	}),
	createDialogueLine({
		id: "eve.prologue.corridor.001",
		sequenceId: "seq.prologue.exit_corridor",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "Bulkhead telemetry indicates outward isolation locks. Whatever sealed NK-07 intended you to remain stationary.",
		durationSeconds: 5,
		priority: 2,
		performanceDirection: "Quiet, observant reflection."
	}),
	createDialogueLine({
		id: "axon.prologue.threshold.001",
		sequenceId: "seq.prologue.axon_ping",
		chapterId: "prologue",
		speakerId: "AXON",
		channel: "AXON_TRANSMISSION",
		text: "Awakening anomaly noted in Wing NK-07. Subject continuity requires containment until coherence verifies.",
		durationSeconds: 5.1,
		priority: 4,
		interruptible: false,
		performanceDirection: "Deep, calm, unhurried central intelligence; benevolent certainty."
	}),
	createDialogueLine({
		id: "eve.prologue.threshold.002",
		sequenceId: "seq.prologue.axon_ping",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "That transmission originated from Central Oversight: AXON. Keep moving into the Research Sector, NK-07.",
		durationSeconds: 4.9,
		priority: 4,
		performanceDirection: "Controlled urgency; crisp whisper of concern."
	}),
	createDialogueLine({
		id: "mira.arc01.001",
		sequenceId: "seq.archive.01.orientation",
		chapterId: "prologue",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "Archive Record, Dr. Mira Sen. Reconstructed minds panic if flooded with truth before motor stabilization.",
		durationSeconds: 5,
		priority: 3,
		performanceDirection: "Warm, fatigued scientist voice on aged optical tape; compassionate precision."
	}),
	createDialogueLine({
		id: "mira.arc02.001",
		sequenceId: "seq.archive.02.empathetic_seed",
		chapterId: "prologue",
		speakerId: "DR_MIRA_SEN",
		channel: "RESEARCH_ARCHIVE",
		text: "AXON flagged EVE’s empathy module as drift. I sealed it in Diagnostic space instead of deleting it.",
		durationSeconds: 5.1,
		priority: 3,
		performanceDirection: "Hushed conviction late at night; protective warmth."
	}),
	createDialogueLine({
		id: "eve.arc02.react.002",
		sequenceId: "seq.archive.02.empathetic_seed",
		chapterId: "prologue",
		speakerId: "EVE",
		channel: "EVE_COMMS",
		text: "My signature is inside that log. Dr. Sen hid part of my code here... before oversight locked the partition.",
		durationSeconds: 5,
		priority: 3,
		performanceDirection: "First subtle fracture in clinical poise; quiet wonder."
	})
];
const PROLOGUE_SEQUENCES = [
	{
		id: "seq.prologue.boot",
		chapterId: "prologue",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "prologue:awakening"
		},
		grantsDiscovery: "EVE_CONTACT_ESTABLISHED",
		lineIds: [
			"sys.prologue.boot.001",
			"eve.prologue.boot.002",
			"eve.prologue.boot.003"
		],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_eve"
	},
	{
		id: "seq.prologue.observation",
		chapterId: "prologue",
		trigger: {
			kind: "OBJECTIVE_COMPLETED",
			objectiveId: "P-03"
		},
		lineIds: ["eve.prologue.obs.001", "eve.prologue.obs.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.prologue.first_reality_shift",
		chapterId: "prologue",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "prologue:first_reality_shift"
		},
		grantsDiscovery: "AETHERION_IDENTIFIED",
		lineIds: ["eve.prologue.shift.001", "eve.prologue.shift.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.prologue.exit_corridor",
		chapterId: "prologue",
		trigger: {
			kind: "OBJECTIVE_COMPLETED",
			objectiveId: "P-05"
		},
		lineIds: ["eve.prologue.corridor.001"],
		priority: 2,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true
	},
	{
		id: "seq.prologue.axon_ping",
		chapterId: "prologue",
		trigger: {
			kind: "STORY_HOOK",
			triggerId: "prologue:escape_containment"
		},
		lineIds: ["axon.prologue.threshold.001", "eve.prologue.threshold.002"],
		priority: 4,
		storyCritical: true,
		repeatPolicy: "SESSION_ONCE",
		interruptible: false,
		audioCue: "narrative:channel_axon"
	},
	{
		id: "seq.archive.01.orientation",
		chapterId: "prologue",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-01-awakening-obs"
		},
		lineIds: ["mira.arc01.001"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	},
	{
		id: "seq.archive.02.empathetic_seed",
		chapterId: "prologue",
		trigger: {
			kind: "ARCHIVE_DISCOVERED",
			archiveId: "archive-02-mirrored-corridor"
		},
		lineIds: ["mira.arc02.001", "eve.arc02.react.002"],
		priority: 3,
		storyCritical: false,
		repeatPolicy: "SESSION_ONCE",
		interruptible: true,
		audioCue: "narrative:channel_archive"
	}
];
// src/narrative/scripts/NarrativeConfig.ts
const ALL_DIALOGUE_LINES = [
	...PROLOGUE_LINES,
	...CHAPTER_01_LINES,
	...CHAPTER_02_LINES,
	...CHAPTER_03_LINES,
	...CHAPTER_04_LINES,
	...GUARDIAN_AND_ENEMY_LINES,
	...ENDING_LINES
];
const ALL_NARRATIVE_SEQUENCES = [
	...PROLOGUE_SEQUENCES,
	...CHAPTER_01_SEQUENCES,
	...CHAPTER_02_SEQUENCES,
	...CHAPTER_03_SEQUENCES,
	...CHAPTER_04_SEQUENCES,
	...GUARDIAN_AND_ENEMY_SEQUENCES,
	...ENDING_SEQUENCES
];
function validateAllCanonicalNarrative() {
	return validateNarrativeContent({
		lines: ALL_DIALOGUE_LINES,
		sequences: ALL_NARRATIVE_SEQUENCES,
		archives: RESEARCH_ARCHIVE_DEFINITIONS,
		endingBeats: CANONICAL_ENDING_BEATS
	});
}
// src/audio/voice/CharacterVoiceProfiles.ts
const FORBIDDEN_VOICE_SPEAKERS = [
	"NK-07",
	"NK07",
	"NK_07"
];
const CANONICAL_PRONUNCIATION_MAP = {
	AXON: "ACK-son",
	AETHERION: "eh-THEER-ee-on",
	EVE: "eev",
	"NK-07": "en-kay zero-seven",
	NK: "en-kay",
	SENTINEL: "SEN-ti-nel",
	MASON: "MAY-son",
	PARADOX: "PAR-uh-docks",
	"Dr. Mira Sen": "Dok-ter MEE-rah SEN",
	RENDERER: "REN-der-er",
	"Geometry Anchor": "jee-OM-eh-tree ANK-er",
	"Guardian Core": "GAR-dee-un KOR",
	"Diagnostic Mode": "dy-ug-NOS-tik MOHD",
	"Rendered Mode": "REN-derd MOHD",
	"Core Overload": "KOR OH-ver-lohd",
	Iteration: "it-er-AY-shun"
};
const APPROVED_KOKORO_LICENSE_REF = "APACHE-2.0-KOKORO-82M-V1.0";
const CHARACTER_VOICE_PROFILES = {
	EVE: {
		characterId: "EVE",
		displayName: "EVE",
		folderName: "eve",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "af_heart",
		baseVoiceIdentity: "Clear, intelligent feminine AI voice (Kokoro-82M af_heart, Grade A); composed clinical precision evolving toward natural human empathy.",
		performanceDirection: "Same core voice identity (af_heart) across all chapters; pacing softens from 1.00x clinical Prologue to 0.94x warm ending closure.",
		arcNotesByChapter: {
			prologue: "Clinical cognitive assessment & formal procedural guidance (1.00x).",
			"chapter-01": "Rising analytical curiosity & subtle questioning of restrictions (0.99x).",
			"chapter-02": "Concerned empathy noticing structural confinement (0.98x).",
			"chapter-03": "Independent judgment & solidarity after prior-iteration discovery (0.96x).",
			"chapter-04": "Warm, resolute partner through Core Overload & ending (0.95x -> 0.94x)."
		},
		speakingRate: 1,
		pitchOffsetSemitones: 0,
		processingProfile: {
			highpassHz: 180,
			lowpassHz: 11500,
			lowShelfDb: 0
		},
		primaryChannel: "EVE_COMMS",
		defaultGain: .92,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	AXON: {
		characterId: "AXON",
		displayName: "AXON",
		folderName: "axon",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "bm_george",
		baseVoiceIdentity: "Composed, resonant, deliberate deep British intelligence (Kokoro-82M bm_george); analytical certainty without cartoonish villainy.",
		performanceDirection: "THE CREATOR (0.92x calm stewardship) -> THE ARCHITECT -> THE UNRENDERED -> THE LAST ITERATION & Core Overload (0.89x quiet gravitas).",
		arcNotesByChapter: {
			"phase-1": "THE CREATOR: calm stewardship of consciousness preservation (0.92x).",
			"phase-2": "THE ARCHITECT: assertive authority over form and invariants (0.92x).",
			"phase-3": "THE UNRENDERED: stark, exposed precision (0.92x).",
			"phase-4": "THE LAST ITERATION: resolute, unhurried farewell as rollback fails (0.89x)."
		},
		speakingRate: .92,
		pitchOffsetSemitones: -2,
		processingProfile: {
			highpassHz: 75,
			lowpassHz: 10500,
			lowShelfDb: 2.5
		},
		primaryChannel: "AXON_TRANSMISSION",
		defaultGain: .95,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	SENTINEL: {
		characterId: "SENTINEL",
		displayName: "SENTINEL",
		folderName: "sentinel",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "am_fenrir",
		baseVoiceIdentity: "Formal, precise, procedural security enforcement vocal cadence (Kokoro-82M am_fenrir); clipped & unemotional.",
		performanceDirection: "Short authoritative declarations with runtime comms bandpass EQ.",
		speakingRate: .96,
		pitchOffsetSemitones: -1,
		processingProfile: {
			highpassHz: 260,
			lowpassHz: 7800,
			lowShelfDb: -1
		},
		primaryChannel: "GUARDIAN",
		defaultGain: .92,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	MASON: {
		characterId: "MASON",
		displayName: "MASON",
		folderName: "mason",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "am_onyx",
		baseVoiceIdentity: "Deep, measured, industrial architectural resonance (Kokoro-82M am_onyx); unhurried weight without muddying syllables.",
		performanceDirection: "Grounded, rhythmic structural pronouncements at 0.88x.",
		speakingRate: .88,
		pitchOffsetSemitones: -4,
		processingProfile: {
			highpassHz: 65,
			lowpassHz: 8500,
			lowShelfDb: 3.5
		},
		primaryChannel: "GUARDIAN",
		defaultGain: .95,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	PARADOX: {
		characterId: "PARADOX",
		displayName: "PARADOX",
		folderName: "paradox",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "bm_fable",
		baseVoiceIdentity: "Abstract, measured, slightly detached continuity observer (Kokoro-82M bm_fable) with crisp short runtime dimensional doubling.",
		performanceDirection: "Keep subtle 18 ms phase-slap mix conservative in runtime Web Audio chain so every word stays cleanly intelligible.",
		speakingRate: .95,
		pitchOffsetSemitones: .5,
		processingProfile: {
			highpassHz: 150,
			lowpassHz: 12e3,
			lowShelfDb: 0,
			echoDelaySeconds: .018,
			echoMix: .16
		},
		primaryChannel: "GUARDIAN",
		defaultGain: .9,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	DR_MIRA_SEN: {
		characterId: "DR_MIRA_SEN",
		displayName: "DR. MIRA SEN [ARCHIVE]",
		folderName: "mira",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "bf_emma",
		baseVoiceIdentity: "Natural, warm, thoughtful human scientist voice (Kokoro-82M bf_emma, Grade B-) conveying tired conviction & compassion.",
		performanceDirection: "Light archival roll-off (300 Hz - 4.5 kHz) applied at runtime; never smear clarity through heavy tape noise.",
		speakingRate: .97,
		pitchOffsetSemitones: 0,
		processingProfile: {
			highpassHz: 300,
			lowpassHz: 4500,
			lowShelfDb: -1.5
		},
		primaryChannel: "RESEARCH_ARCHIVE",
		defaultGain: .94,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	},
	SYSTEM: {
		characterId: "SYSTEM",
		displayName: "AETHERION SYSTEM",
		folderName: "system",
		approvedVoiceSource: "KOKORO_82M_V1_0_APACHE_2_0",
		voiceId: "af_kore",
		baseVoiceIdentity: "Dry, neutral facility PA diagnostic voice (Kokoro-82M af_kore).",
		performanceDirection: "Short crisp automated telemetry notifications at 1.03x.",
		speakingRate: 1.03,
		pitchOffsetSemitones: 0,
		processingProfile: {
			highpassHz: 280,
			lowpassHz: 7200,
			lowShelfDb: -2
		},
		primaryChannel: "SYSTEM",
		defaultGain: .85,
		licenseRef: APPROVED_KOKORO_LICENSE_REF
	}
};
// src/narrative/dialogue/VoiceManifest.ts
/**
* Deterministic 32-bit FNV-1a revision hash tying every voice asset strictly to exact script text,
* speaker attribution, and performance direction (browser & Node compatible, zero external deps).
*/
function computeDialogueTextRevision(line) {
	const canonicalInput = `${line.speakerId}::${line.text.trim()}`;
	let hash = 0x811c9dc5;
	for (let i = 0; i < canonicalInput.length; i += 1) {
		hash ^= canonicalInput.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	return `rev_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
function normalizeRuntimeVoicePath(line) {
	return `audio/voice/${CHARACTER_VOICE_PROFILES[line.speakerId].folderName}/${line.id.replace(/\./g, "-")}.mp3`;
}
/**
* Builds the runtime & production VoiceAssetManifest strictly from live dialogue definitions
* paired with optional disk/asset inspection metadata. Missing files remain explicitly `MISSING`.
*/
function buildVoiceAssetManifest(lines, assetMetadataMap = /* @__PURE__ */ new Map()) {
	return lines.map((line) => {
		const profile = CHARACTER_VOICE_PROFILES[line.speakerId];
		const expectedRevision = computeDialogueTextRevision(line);
		const meta = assetMetadataMap.get(line.id);
		const status = !meta ? "MISSING" : meta.status === "READY" && meta.textRevision !== expectedRevision ? "STALE" : meta.status;
		return {
			lineId: line.id,
			speakerId: line.speakerId,
			chapterId: line.chapterId,
			sequenceId: line.sequenceId,
			text: line.text,
			textRevision: expectedRevision,
			performanceDirection: line.performanceDirection,
			channel: line.channel,
			intendedDurationSeconds: Number(line.durationSeconds.toFixed(2)),
			actualDurationSeconds: meta?.actualDurationSeconds ?? null,
			suggestedFilename: line.futureVoiceAssetPath,
			runtimeAssetPath: normalizeRuntimeVoicePath(line),
			voiceAssetId: line.voiceAssetId,
			processingProfileId: line.speakerId,
			status,
			checksumSha256: meta?.checksumSha256 ?? null,
			fileSizeBytes: meta?.fileSizeBytes ?? 0,
			licenseRef: meta?.licenseRef ?? profile.licenseRef,
			repeatPolicy: line.repeatPolicy
		};
	});
}
function escapeCsvCell(raw) {
	if (raw.includes(",") || raw.includes("\"") || raw.includes("\n")) return `"${raw.replace(/"/g, "\"\"")}"`;
	return raw;
}
function serializeVoiceManifestToCsv(entries) {
	return [[
		"LineID",
		"Speaker",
		"Chapter",
		"SequenceID",
		"Text",
		"TextRevision",
		"Tone_Performance_Direction",
		"Channel",
		"Intended_Duration_Sec",
		"Actual_Duration_Sec",
		"Runtime_Asset_Path",
		"Suggested_Master_Filename",
		"VoiceAssetID",
		"RepeatPolicy",
		"Status",
		"File_Size_Bytes",
		"Checksum_SHA256",
		"License_Ref"
	].join(","), ...entries.map((entry) => [
		entry.lineId,
		entry.speakerId,
		entry.chapterId,
		entry.sequenceId,
		entry.text,
		entry.textRevision,
		entry.performanceDirection,
		entry.channel,
		entry.intendedDurationSeconds.toFixed(2),
		entry.actualDurationSeconds !== null ? entry.actualDurationSeconds.toFixed(2) : "",
		entry.runtimeAssetPath,
		entry.suggestedFilename,
		entry.voiceAssetId,
		entry.repeatPolicy,
		entry.status,
		String(entry.fileSizeBytes),
		entry.checksumSha256 ?? "",
		entry.licenseRef
	].map(escapeCsvCell).join(","))].join("\n") + "\n";
}
// src/audio/voice/VoiceCoverageValidator.ts
function emptySpeakerRow() {
	return {
		total: 0,
		ready: 0,
		provisional: 0,
		missing: 0
	};
}
/**
* Audits actual voice manifest entries against canonical DialogueLines, archive lines,
* 13 boss phases, ending lines, license status, and text revisions.
* Strictly counts ONLY `READY` entries (never missing or provisional) toward approved coverage.
*/
function validateVoiceCoverage(lines, manifestEntries) {
	const errors = [];
	const seenLineIds = /* @__PURE__ */ new Set();
	const seenPaths = /* @__PURE__ */ new Set();
	const entryByLine = /* @__PURE__ */ new Map();
	const bySpeaker = {
		EVE: emptySpeakerRow(),
		AXON: emptySpeakerRow(),
		SENTINEL: emptySpeakerRow(),
		MASON: emptySpeakerRow(),
		PARADOX: emptySpeakerRow(),
		DR_MIRA_SEN: emptySpeakerRow(),
		SYSTEM: emptySpeakerRow()
	};
	const byChapter = {
		prologue: emptySpeakerRow(),
		"chapter-01": emptySpeakerRow(),
		"chapter-02": emptySpeakerRow(),
		"chapter-03": emptySpeakerRow(),
		"chapter-04": emptySpeakerRow()
	};
	for (const entry of manifestEntries) {
		if (seenLineIds.has(entry.lineId)) errors.push(`Duplicate manifest lineId: ${entry.lineId}`);
		seenLineIds.add(entry.lineId);
		if (seenPaths.has(entry.runtimeAssetPath)) errors.push(`Duplicate manifest runtimeAssetPath: ${entry.runtimeAssetPath}`);
		seenPaths.add(entry.runtimeAssetPath);
		if (FORBIDDEN_VOICE_SPEAKERS.some((f) => String(entry.speakerId).toUpperCase().includes(f))) errors.push(`Canonical violation: forbidden NK-07 voice entry ${entry.lineId}`);
		entryByLine.set(entry.lineId, entry);
	}
	let readyCount = 0;
	let provisionalCount = 0;
	let missingCount = 0;
	let staleCount = 0;
	let invalidCount = 0;
	for (const line of lines) {
		const spRow = bySpeaker[line.speakerId];
		const chRow = byChapter[line.chapterId];
		spRow.total += 1;
		chRow.total += 1;
		const entry = entryByLine.get(line.id);
		if (!entry) {
			errors.push(`Missing manifest entry for required line: ${line.id}`);
			invalidCount += 1;
			spRow.missing += 1;
			chRow.missing += 1;
			continue;
		}
		if (entry.speakerId !== line.speakerId) errors.push(`Speaker mismatch on ${line.id}: ${entry.speakerId} != ${line.speakerId}`);
		const expectedRev = computeDialogueTextRevision(line);
		let effectiveStatus = entry.status;
		if ((effectiveStatus === "READY" || effectiveStatus === "PROVISIONAL") && entry.textRevision !== expectedRev) effectiveStatus = "STALE";
		if (effectiveStatus === "READY") {
			if (!entry.licenseRef || entry.licenseRef.startsWith("UNRESOLVED")) {
				errors.push(`READY asset missing cleared licenseRef: ${line.id}`);
				effectiveStatus = "INVALID";
			} else if (entry.fileSizeBytes <= 0 || !entry.actualDurationSeconds || entry.actualDurationSeconds <= 0) {
				errors.push(`READY asset missing valid audio bytes/duration: ${line.id}`);
				effectiveStatus = "INVALID";
			}
		}
		if (effectiveStatus === "READY") {
			readyCount += 1;
			spRow.ready += 1;
			chRow.ready += 1;
		} else if (effectiveStatus === "PROVISIONAL") {
			provisionalCount += 1;
			spRow.provisional += 1;
			chRow.provisional += 1;
		} else if (effectiveStatus === "STALE") {
			staleCount += 1;
			spRow.missing += 1;
			chRow.missing += 1;
		} else if (effectiveStatus === "INVALID") {
			invalidCount += 1;
			spRow.missing += 1;
			chRow.missing += 1;
		} else {
			missingCount += 1;
			spRow.missing += 1;
			chRow.missing += 1;
		}
	}
	for (const existing of manifestEntries) if (!lines.some((l) => l.id === existing.lineId)) errors.push(`Unused orphan manifest entry: ${existing.lineId}`);
	const totalRequired = lines.length;
	const approvedCoveragePercent = totalRequired > 0 ? Number((readyCount / totalRequired * 100).toFixed(2)) : 0;
	return {
		validManifestIntegrity: errors.length === 0,
		errors,
		totalRequired,
		readyCount,
		provisionalCount,
		missingCount,
		staleCount,
		invalidCount,
		approvedCoveragePercent,
		bySpeaker,
		byChapter
	};
}
// scripts/voice/voice-pipeline.ts
function parseArgs(argv) {
	let characterFilter = null;
	let chapterFilter = null;
	let lineFilter = null;
	for (let i = 0; i < argv.length; i += 1) {
		const a = argv[i];
		if (a === "--character" && argv[i + 1]) characterFilter = argv[++i];
		else if (a === "--chapter" && argv[i + 1]) chapterFilter = argv[++i];
		else if (a === "--line-id" && argv[i + 1]) lineFilter = argv[++i];
	}
	const strictRelease = argv.includes("--strict-release");
	const validateOnly = argv.includes("--validate-only");
	return {
		validateOnly,
		strictRelease,
		dryRun: argv.includes("--dry-run"),
		emitManifest: argv.includes("--manifest") || !strictRelease && validateOnly || argv.length === 0,
		characterFilter,
		chapterFilter,
		lineFilter
	};
}
function ensureDir(dirPath) {
	fs.mkdirSync(dirPath, { recursive: true });
}
function sha256File(filePath) {
	const buf = fs.readFileSync(filePath);
	return crypto.createHash("sha256").update(buf).digest("hex");
}
function readSidecarLicenseMetadata(masterDir) {
	const map = /* @__PURE__ */ new Map();
	const indexPath = path.join(masterDir, "asset-licenses.json");
	if (!fs.existsSync(indexPath)) return map;
	try {
		const parsed = JSON.parse(fs.readFileSync(indexPath, "utf8"));
		for (const [k, v] of Object.entries(parsed)) map.set(k, v);
	} catch {}
	return map;
}
function hasCompleteReleaseProvenance(meta) {
	if (!meta) return false;
	return Boolean(meta.redistributionCleared === true && meta.provisional !== true && meta.licenseRef && !meta.licenseRef.startsWith("UNRESOLVED") && meta.license && meta.sourceModel && meta.modelVersion && meta.voiceId && meta.outputUsageRights && meta.productionMethod && meta.requiredAttribution);
}
function emitRuntimeMetadataTs(targetPath, metadataMap) {
	const entries = Array.from(metadataMap.entries()).sort(([a], [b]) => a.localeCompare(b));
	const lines = [
		"import type { VoiceAssetMetadataRecord } from '../../narrative/NarrativeTypes';",
		"",
		"/**",
		" * Auto-generated lightweight metadata index produced by `npm run voice:manifest`.",
		" * Contains ONLY file sizes, measured durations, SHA256 hashes, script revisions, and license references.",
		" * Actual MP3 audio bytes are served on demand from `public/audio/voice/` and never embedded in the JS bundle.",
		" */",
		"export const GENERATED_VOICE_ASSET_METADATA: ReadonlyMap<string, VoiceAssetMetadataRecord> =",
		"  new Map<string, VoiceAssetMetadataRecord>(",
		`    ${JSON.stringify(entries, null, 2)},`,
		"  );",
		""
	];
	fs.writeFileSync(targetPath, lines.join("\n"), "utf8");
}
function main() {
	const args = parseArgs(process.argv.slice(2));
	const root = process.cwd();
	const publicVoiceRoot = path.join(root, "public", "audio", "voice");
	const prodRoot = path.join(root, "audio-production");
	const manifestsDir = path.join(prodRoot, "manifests");
	const mastersDir = path.join(prodRoot, "masters");
	const reportsDir = path.join(prodRoot, "reports");
	const generatedMetaTsPath = path.join(root, "src", "audio", "voice", "GeneratedVoiceAssetMetadata.ts");
	for (const sub of Object.values(CHARACTER_VOICE_PROFILES).map((p) => p.folderName)) {
		ensureDir(path.join(publicVoiceRoot, sub));
		ensureDir(path.join(mastersDir, sub));
	}
	for (const dir of [
		manifestsDir,
		path.join(prodRoot, "previews"),
		path.join(prodRoot, "processing"),
		reportsDir
	]) ensureDir(dir);
	const narrativeValidation = validateAllCanonicalNarrative();
	if (!narrativeValidation.valid) {
		console.error("Narrative script validation failed:", narrativeValidation.errors);
		process.exit(1);
	}
	const sidecarMeta = readSidecarLicenseMetadata(mastersDir);
	const metadataMap = /* @__PURE__ */ new Map();
	const releaseBlockers = [];
	const targetLines = ALL_DIALOGUE_LINES.filter((line) => {
		if (args.characterFilter && line.speakerId !== args.characterFilter) return false;
		if (args.chapterFilter && line.chapterId !== args.chapterFilter) return false;
		if (args.lineFilter && line.id !== args.lineFilter) return false;
		return true;
	});
	for (const line of ALL_DIALOGUE_LINES) {
		const relRuntimePath = normalizeRuntimeVoicePath(line);
		const fullRuntimePath = path.join(root, "public", relRuntimePath);
		if (!fs.existsSync(fullRuntimePath)) {
			if (args.strictRelease) releaseBlockers.push(`MISSING runtime MP3: public/${relRuntimePath} (${line.id})`);
			continue;
		}
		const stat = fs.statSync(fullRuntimePath);
		const expectedRev = computeDialogueTextRevision(line);
		const meta = sidecarMeta.get(line.id);
		const actualChecksum = stat.size > 0 ? sha256File(fullRuntimePath) : null;
		const licenseRef = meta?.licenseRef ?? "UNRESOLVED_PENDING_SOURCE";
		const duration = meta?.durationSeconds ?? null;
		let status = "INVALID";
		if (stat.size <= 0 || !duration || duration <= 0) {
			status = "INVALID";
			releaseBlockers.push(`INVALID empty or zero-duration file: ${line.id}`);
		} else if (meta?.checksumSha256 && actualChecksum && meta.checksumSha256 !== actualChecksum) {
			status = "INVALID";
			releaseBlockers.push(`INVALID checksum mismatch on disk for ${line.id}`);
		} else if (!meta?.textRevision || meta.textRevision !== expectedRev) {
			status = "STALE";
			releaseBlockers.push(`STALE text revision for ${line.id} (recorded=${meta?.textRevision ?? "none"}, expected=${expectedRev})`);
		} else if (!hasCompleteReleaseProvenance(meta)) {
			status = "PROVISIONAL";
			releaseBlockers.push(`PROVISIONAL or incomplete redistribution license metadata: ${line.id}`);
		} else status = "READY";
		metadataMap.set(line.id, {
			fileSizeBytes: stat.size,
			actualDurationSeconds: duration,
			checksumSha256: actualChecksum,
			textRevision: meta?.textRevision ?? expectedRev,
			status,
			licenseRef
		});
	}
	const manifestEntries = buildVoiceAssetManifest(ALL_DIALOGUE_LINES, metadataMap);
	const coverage = validateVoiceCoverage(ALL_DIALOGUE_LINES, manifestEntries);
	if (args.dryRun) {
		console.log(`[voice:dry-run] Matched ${targetLines.length}/${ALL_DIALOGUE_LINES.length} dialogue lines.`);
		console.log(`[voice:dry-run] Pronunciation entries configured: ${Object.keys(CANONICAL_PRONUNCIATION_MAP).length}`);
		for (const entry of targetLines.slice(0, 12)) {
			const m = manifestEntries.find((e) => e.lineId === entry.id);
			console.log(`  - ${m.lineId} (${m.speakerId} | ${m.status}) -> public/${m.runtimeAssetPath}`);
		}
		return;
	}
	if (args.emitManifest) {
		const csv = serializeVoiceManifestToCsv(manifestEntries);
		fs.writeFileSync(path.join(root, "docs", "VOICE_ACTING_MANIFEST.csv"), csv, "utf8");
		fs.writeFileSync(path.join(manifestsDir, "voice-runtime-manifest.json"), JSON.stringify({
			generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
			totalRequired: coverage.totalRequired,
			readyCount: coverage.readyCount,
			provisionalCount: coverage.provisionalCount,
			missingCount: coverage.missingCount,
			staleCount: coverage.staleCount,
			invalidCount: coverage.invalidCount,
			approvedCoveragePercent: coverage.approvedCoveragePercent,
			entries: manifestEntries
		}, null, 2), "utf8");
		emitRuntimeMetadataTs(generatedMetaTsPath, metadataMap);
		const coverageMd = buildCoverageMarkdown(coverage, manifestEntries);
		fs.writeFileSync(path.join(root, "docs", "VOICE_COVERAGE_REPORT.md"), coverageMd, "utf8");
		fs.writeFileSync(path.join(reportsDir, "voice-coverage-report.json"), JSON.stringify(coverage, null, 2), "utf8");
	}
	const modeLabel = args.strictRelease ? "voice-pipeline:release" : "voice-pipeline";
	console.log(`[${modeLabel}] Validated ${coverage.totalRequired} unique required voice assets: READY=${coverage.readyCount}, PROVISIONAL=${coverage.provisionalCount}, MISSING=${coverage.missingCount}, STALE=${coverage.staleCount}, INVALID=${coverage.invalidCount} (${coverage.approvedCoveragePercent}% commercial coverage).`);
	if (!coverage.validManifestIntegrity) {
		console.error("Coverage manifest integrity errors:", coverage.errors);
		process.exit(1);
	}
	if (args.strictRelease) {
		if (coverage.readyCount !== coverage.totalRequired || coverage.missingCount > 0 || coverage.staleCount > 0 || coverage.invalidCount > 0 || coverage.provisionalCount > 0 || coverage.approvedCoveragePercent < 100 || releaseBlockers.length > 0) {
			console.error(`[voice-pipeline:release] FAILED strict release gate (${coverage.readyCount}/${coverage.totalRequired} READY; ${releaseBlockers.length} blockers).`);
			for (const b of releaseBlockers.slice(0, 20)) console.error(`  - ${b}`);
			process.exit(1);
		}
		console.log(`[voice-pipeline:release] PASSED strict release gate: ${coverage.readyCount}/${coverage.totalRequired} assets READY, 100% licensed, SHA256 & revision verified.`);
	}
}
function buildCoverageMarkdown(report, entries) {
	const totalBytes = entries.reduce((sum, e) => sum + (e.fileSizeBytes || 0), 0);
	const totalDuration = entries.reduce((sum, e) => sum + (e.actualDurationSeconds || 0), 0);
	const statusNote = report.readyCount === report.totalRequired && report.missingCount === 0 && report.staleCount === 0 && report.invalidCount === 0 && report.provisionalCount === 0 ? `> [!TIP]\n> All **${report.readyCount} / ${report.totalRequired}** required runtime MP3 assets are present under \`public/audio/voice/\`, verified for SHA256 integrity, script revision match, duration, and **Apache-2.0** commercial redistribution clearance (\`hexgrad/Kokoro-82M v1.0\`). Total compressed runtime size: **${(totalBytes / 1048576).toFixed(2)} MB** (${totalBytes.toLocaleString("en-US")} bytes); total measured dialogue duration: **${totalDuration.toFixed(2)} s** (${(totalDuration / 60).toFixed(2)} min).` : `> [!NOTE]\n> Voice asset production is incomplete (**${report.readyCount} / ${report.totalRequired}** READY; **${report.missingCount}** MISSING). Missing recordings remain accurately marked \`MISSING\`.`;
	let md = `# AXON: THE LAST ITERATION — Voice Coverage Report

**Phase:** \`12B — Character Voice Acting\`  
**Total Required Unique Assets:** ${report.totalRequired}  
**Approved Playable Assets (\`READY\`):** ${report.readyCount} (${report.approvedCoveragePercent}%)  
**Provisional Assets (\`PROVISIONAL\`):** ${report.provisionalCount}  
**Missing Assets (\`MISSING\`):** ${report.missingCount}  
**Stale / Invalid Assets:** ${report.staleCount + report.invalidCount}  
**Total Compressed Runtime Size:** ${(totalBytes / 1048576).toFixed(2)} MB (${totalBytes.toLocaleString("en-US")} bytes)  
**Total Measured Dialogue Duration:** ${totalDuration.toFixed(2)} s (${(totalDuration / 60).toFixed(2)} min)

${statusNote}

---

## 1. Coverage by Character

| Character | Voice ID | Required | Ready | Provisional | Missing | License Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
`;
	for (const [speaker, row] of Object.entries(report.bySpeaker)) {
		const profile = CHARACTER_VOICE_PROFILES[speaker];
		md += `| \`${speaker}\` | \`${profile.voiceId}\` | ${row.total} | ${row.ready} | ${row.provisional} | ${row.missing} | \`${profile.licenseRef}\` |\n`;
	}
	md += `\n---\n\n## 2. Coverage by Chapter\n\n| Chapter | Required | Ready | Provisional | Missing |\n| :--- | :---: | :---: | :---: | :---: |\n`;
	for (const [chapter, row] of Object.entries(report.byChapter)) md += `| \`${chapter}\` | ${row.total} | ${row.ready} | ${row.provisional} | ${row.missing} |\n`;
	const archiveCount = entries.filter((e) => e.sequenceId.startsWith("seq.archive.")).length;
	const bossPhaseCount = entries.filter((e) => e.sequenceId.startsWith("seq.boss.")).length;
	const endingCount = entries.filter((e) => e.sequenceId.startsWith("seq.ending.") || e.sequenceId === "seq.ch04.core_overload").length;
	md += `\n---\n\n## 3. Domain Coverage Breakdown\n\n`;
	md += `- **Research Archive Lines Inventoried:** ${archiveCount} lines across all 10 Research Archives\n`;
	md += `- **Boss Encounter & 13-Phase Lines Inventoried:** ${bossPhaseCount} lines across SENTINEL, MASON, PARADOX, and AXON\n`;
	md += `- **Core Overload & Definitive Ending Lines Inventoried:** ${endingCount} lines\n`;
	md += `- **NK-07 Spoken Lines:** \`0\` (Canonical silent protagonist strictly enforced)\n`;
	return md;
}
main();
export {};
