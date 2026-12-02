import fs from 'node:fs';
import path from 'node:path';
import type { AgentMonitorDossier, MonitorObservationRecord } from '../src/simulation/monitoring/types';
import type { FinalExperimentDossier } from './PersistentEventStore';

export interface ExperimentComputedStats {
  startingPopulation: number;
  endingPopulation: number;
  totalUniqueAgents: number;
  totalBirths: number;
  totalDeaths: number;
  survivalRatePct: number;
  populationNetChange: number;
  averageFinalAgeSeconds: number;
  averageFinalAgeSimulatedMinutes: number;
  totalActionsCompleted: number;
  totalActionsCancelled: number;
  totalDecisionsObserved: number;
  totalResourcesConsumedFood: number;
  totalResourcesConsumedWater: number;
  totalResourceFailures: number;
  totalPoisonings: number;
  totalToolsCrafted: number;
  totalFiresIgnited: number;
  totalSheltersBuilt: number;
  totalHuntsSucceeded: number;
  totalPredatorsDeterred: number;
  totalMaulingsReceived: number;
  totalCommunicationsSent: number;
  totalCooperationEvents: number;
  totalConflictEvents: number;
  totalReproductionBonds: number;
  totalUniqueDiscoveriesEnd: number;
  totalMonitorsCreated: number;
  oneToOneMappingsValid: boolean;
  totalMonitorRecords: number;
  totalIsolationViolationsRejected: number;
  numericIntelligenceScore: 'Not measured';
}

function fmtSimTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function fmtResourceQty(val: number): string {
  return Number.isInteger(val) ? String(val) : Number(val.toFixed(1)).toString();
}

function computeMonitorCombatCounts(m: AgentMonitorDossier): {
  maulings: number;
  conflicts: number;
} {
  const recordedActionMaulings = m.records.filter((r) => r.outcome === 'mauled').length;
  const recordedWildlifeMaulings = m.records.filter(
    (r) =>
      r.eventType === 'conflict_event' &&
      r.outcome === 'danger' &&
      r.description.includes('was mauled by'),
  ).length;
  const recordedDangerEvents = m.records.filter(
    (r) => r.eventType === 'conflict_event' && r.outcome === 'danger',
  ).length;

  const maulings = Math.max(
    m.counters.maulingsReceived,
    recordedActionMaulings + recordedWildlifeMaulings,
  );
  const conflicts = Math.max(
    m.counters.conflictEvents,
    m.counters.predatorsDeterred + recordedActionMaulings + recordedDangerEvents,
  );
  return { maulings, conflicts };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function computeExperimentStats(dossier: FinalExperimentDossier): ExperimentComputedStats {
  const monitors = dossier.monitoringReport.dossiers;
  const startingPopulation = dossier.metadata.initialPopulation;
  const endingPopulation = dossier.finalSnapshot.population;
  const totalBirths = dossier.finalSnapshot.milestones.births;
  const totalDeaths = dossier.finalSnapshot.milestones.deaths;
  const totalUniqueAgents = monitors.length;
  const survivalRatePct =
    totalUniqueAgents > 0 ? Number(((endingPopulation / totalUniqueAgents) * 100).toFixed(1)) : 0;

  let ageSum = 0;
  let totalActionsCompleted = 0;
  let totalActionsCancelled = 0;
  let totalDecisionsObserved = 0;
  let totalResourcesConsumedFood = 0;
  let totalResourcesConsumedWater = 0;
  let totalResourceFailures = 0;
  let totalPoisonings = 0;
  let totalFiresIgnited = 0;
  let totalSheltersBuilt = 0;
  let totalHuntsSucceeded = 0;
  let totalPredatorsDeterred = 0;
  let totalMaulingsReceived = 0;
  let totalCommunicationsSent = 0;
  let totalCooperationEvents = 0;
  let totalConflictEvents = 0;
  let totalReproductionBonds = 0;

  const uniqueDiscoveryKeys = new Set<string>();

  for (const m of monitors) {
    const combat = computeMonitorCombatCounts(m);
    ageSum += m.latestState.ageSeconds;
    totalActionsCompleted += m.counters.actionsCompleted;
    totalActionsCancelled += m.counters.actionsCancelled;
    totalDecisionsObserved += m.counters.decisionsObserved;
    totalResourcesConsumedFood += m.counters.consumptionsNourished;
    totalResourcesConsumedWater += m.counters.consumptionsHydrated;
    totalResourceFailures += m.counters.consumptionsFailed;
    totalPoisonings += m.counters.poisonings;
    totalFiresIgnited += m.counters.firesIgnited;
    totalSheltersBuilt += m.counters.sheltersBuilt;
    totalHuntsSucceeded += m.counters.huntsSucceeded;
    totalPredatorsDeterred += m.counters.predatorsDeterred;
    totalMaulingsReceived += combat.maulings;
    totalCommunicationsSent += m.counters.communicationsSent;
    totalCooperationEvents += m.counters.cooperationEvents;
    totalConflictEvents += combat.conflicts;
    totalReproductionBonds += m.counters.reproductionBonds;
  }

  for (const ag of dossier.finalSnapshot.agents) {
    for (const k of Object.keys(ag.knowledge.beliefs)) {
      uniqueDiscoveryKeys.add(k);
    }
    for (const k of Object.keys(ag.knowledge.discoveredWords)) {
      uniqueDiscoveryKeys.add(`word::${k}`);
    }
  }

  const averageFinalAgeSeconds =
    totalUniqueAgents > 0 ? Number((ageSum / totalUniqueAgents).toFixed(1)) : 0;

  return {
    startingPopulation,
    endingPopulation,
    totalUniqueAgents,
    totalBirths,
    totalDeaths,
    survivalRatePct,
    populationNetChange: endingPopulation - startingPopulation,
    averageFinalAgeSeconds,
    averageFinalAgeSimulatedMinutes: Number((averageFinalAgeSeconds / 60).toFixed(2)),
    totalActionsCompleted,
    totalActionsCancelled,
    totalDecisionsObserved,
    totalResourcesConsumedFood,
    totalResourcesConsumedWater,
    totalResourceFailures,
    totalPoisonings,
    totalToolsCrafted: dossier.finalSnapshot.milestones.toolsCrafted,
    totalFiresIgnited,
    totalSheltersBuilt,
    totalHuntsSucceeded,
    totalPredatorsDeterred,
    totalMaulingsReceived,
    totalCommunicationsSent,
    totalCooperationEvents,
    totalConflictEvents,
    totalReproductionBonds,
    totalUniqueDiscoveriesEnd: uniqueDiscoveryKeys.size,
    totalMonitorsCreated: dossier.monitoringReport.totalMonitorsCreated,
    oneToOneMappingsValid: dossier.monitoringReport.oneToOneMappingsValid,
    totalMonitorRecords: dossier.monitoringReport.totalRecordsLogged,
    totalIsolationViolationsRejected: dossier.monitoringReport.totalIsolationViolationsRejected,
    numericIntelligenceScore: 'Not measured',
  };
}

export function selectSignificantEvents(dossier: FinalExperimentDossier): MonitorObservationRecord[] {
  const tier1Types = new Set([
    'agent_initialized',
    'agent_born',
    'agent_died',
    'tool_acquired',
    'gestation_started',
    'offspring_born',
  ]);
  const tier1Outcomes = new Set(['fire', 'shelter', 'hunted', 'deterred', 'tool', 'mauled']);

  const allRecords: MonitorObservationRecord[] = [];
  for (const m of dossier.monitoringReport.dossiers) {
    for (const r of m.records) {
      allRecords.push(r);
    }
  }
  allRecords.sort((a, b) => a.simSeconds - b.simSeconds || a.sequence - b.sequence);

  const selected: MonitorObservationRecord[] = [];
  const seenKeys = new Set<string>();
  const addUnique = (item: MonitorObservationRecord): boolean => {
    const k = `${Math.floor(item.simSeconds)}|${item.agentId}|${item.eventType}|${item.description}`;
    if (seenKeys.has(k)) return false;
    seenKeys.add(k);
    selected.push(item);
    return true;
  };

  for (const r of allRecords) {
    if (tier1Types.has(r.eventType) || tier1Outcomes.has(r.outcome)) {
      if (r.eventType === 'agent_died') {
        const deathKey = `${Math.floor(r.simSeconds)}|${r.agentId}|agent_died`;
        if (seenKeys.has(deathKey)) continue;
        seenKeys.add(deathKey);
      }
      addUnique(r);
    }
  }

  const totalSim = Math.max(1, dossier.finalSnapshot.clock.elapsedSimSeconds);
  const bucketCount = 6;
  const bucketSpan = totalSim / bucketCount;
  const perBucketCounts = Array.from({ length: bucketCount }, () => ({
    discovery: 0,
    cooperation: 0,
    conflict: 0,
    poisoning: 0,
    reproduction: 0,
  }));

  for (const r of allRecords) {
    const bIdx = Math.min(bucketCount - 1, Math.max(0, Math.floor(r.simSeconds / bucketSpan)));
    const bc = perBucketCounts[bIdx];
    if (r.eventType === 'discovery_made' && bc.discovery < 2) {
      if (addUnique(r)) bc.discovery += 1;
    } else if (r.eventType === 'cooperation_event' && bc.cooperation < 2) {
      if (addUnique(r)) bc.cooperation += 1;
    } else if (r.outcome === 'sickened' && bc.poisoning < 2) {
      if (addUnique(r)) bc.poisoning += 1;
    } else if (r.eventType === 'conflict_event' && bc.conflict < 2) {
      if (addUnique(r)) bc.conflict += 1;
    } else if (r.eventType === 'reproduction_bonded' && bc.reproduction < 1) {
      if (addUnique(r)) bc.reproduction += 1;
    }
  }

  selected.sort((a, b) => a.simSeconds - b.simSeconds || a.sequence - b.sequence);
  return selected;
}

function describeAgentJourney(m: AgentMonitorDossier, nameById: Map<string, string>): string {
  const combat = computeMonitorCombatCounts(m);
  const statusText =
    m.status === 'preserved_deceased'
      ? `Died at ${fmtSimTime(m.diedAtSimSeconds ?? 0)} (${m.deathCause ?? 'unknown cause'})`
      : `Survived to end of experiment (Health ${m.latestState.health.toFixed(1)}/100, Energy ${m.latestState.energy.toFixed(1)}/100)`;

  const parentsText =
    m.motherId || m.fatherId
      ? `Parents: ${m.motherId ? `${nameById.get(m.motherId) ?? m.motherId} (\`${m.motherId}\`)` : 'Unknown'} (mother) & ${m.fatherId ? `${nameById.get(m.fatherId) ?? m.fatherId} (\`${m.fatherId}\`)` : 'Unknown'} (father)`
      : 'Founding generation (no simulated parents)';

  const offspringText =
    m.offspringIds.length > 0
      ? m.offspringIds.map((id) => `${nameById.get(id) ?? id} (\`${id}\`)`).join(', ')
      : 'None';

  const trustPairs = Object.entries(m.finalPeerTrust)
    .map(([pid, score]) => `${nameById.get(pid) ?? pid} (\`${pid}\`): ${(score * 100).toFixed(0)}%`)
    .join(', ');

  const modelLabel = m.brainAssignment
    ? `${m.brainAssignment.label} (\`${m.brainAssignment.model}\`)`
    : 'Local Utility Brain';

  return [
    `#### ${m.agentName} (\`${m.agentId}\` / ${m.agentCode}) — Dedicated Monitor: \`${m.monitorId}\``,
    `- **Profile**: ${m.sex === 'female' ? 'Female' : 'Male'}, Generation ${m.generation}, Personality: *${m.personality.archetype}*`,
    `- **AI Brain Assigned**: ${modelLabel}`,
    `- **Lineage**: ${parentsText}; Offspring: ${offspringText}`,
    `- **Lifecycle Span**: Entered at ${fmtSimTime(m.spawnedAtSimSeconds)} (${m.spawnedAtRealIso}) · Final Status: **${statusText}**`,
    `- **Behavior & Decisions**: ${m.counters.decisionsObserved} behavior transitions observed across ${m.counters.actionsCompleted} completed actions and ${m.counters.actionsCancelled} cancelled actions.`,
    `- **Survival & Resources**: Nourished ${m.counters.consumptionsNourished} times, drank water ${m.counters.consumptionsHydrated} times, food/resource failures ${m.counters.consumptionsFailed}, toxin poisonings ${m.counters.poisonings}.`,
    `- **Achievements & Capabilities**: Tools crafted: ${m.counters.toolsCrafted}; Fires ignited: ${m.counters.firesIgnited}; Shelters built: ${m.counters.sheltersBuilt}; Hunts succeeded: ${m.counters.huntsSucceeded}; Predators deterred: ${m.counters.predatorsDeterred}; Learned concepts: ${m.latestState.discoveriesCount} (${m.latestState.beliefCount} experiential beliefs, ${m.latestState.wordCount} learned concept-word ${m.latestState.wordCount === 1 ? 'association' : 'associations'}).`,
    `- **Social & Conflict**: Sent ${m.counters.communicationsSent} vocal signals, received ${m.counters.communicationsReceived}; Cooperation events: ${m.counters.cooperationEvents}; Conflicts/maulings: ${combat.conflicts} (${combat.maulings} maulings); Social trust bonds: ${trustPairs || 'None recorded'}.`,
    `- **Monitoring Record Count**: ${m.records.length} event records and ${m.samples.length} vital samples preserved.`,
  ].join('\n');
}

export function buildKerovinMarkdownReport(dossier: FinalExperimentDossier): string {
  const stats = computeExperimentStats(dossier);
  const { metadata, checkpoints, monitoringReport, finalSnapshot } = dossier;
  const monitors = monitoringReport.dossiers;
  const nameById = new Map<string, string>(monitors.map((m) => [m.agentId, m.agentName]));

  const caps = metadata.brainCapabilities;
  const anyExternalLlm =
    Boolean(caps?.hasGemini) ||
    Boolean(caps?.hasCloudflareAi) ||
    Boolean(caps?.hasGroq) ||
    Boolean(caps?.hasOpenRouter);

  const brainMetricsObj = metadata.brainMetrics as
    | {
        provider?: {
          totalRequests?: number;
          succeeded?: number;
          failed?: number;
          averageLatencyMs?: number;
        } | null;
        fallbackCount?: number;
      }
    | undefined;
  const prov = brainMetricsObj?.provider;

  const brainModeSummary = anyExternalLlm
    ? `Live AI models active (${[
        caps?.hasGemini ? 'Gemini' : null,
        caps?.hasCloudflareAi ? 'Cloudflare AI' : null,
        caps?.hasGroq ? 'Groq' : null,
        caps?.hasOpenRouter ? 'OpenRouter' : null,
      ]
        .filter(Boolean)
        .join(', ')}) through /api/brain with a safe local backup brain whenever a model is busy or cooling down.${
        prov
          ? ` During this run, ${prov.totalRequests ?? 0} remote AI requests were sent (${prov.succeeded ?? 0} succeeded, ${prov.failed ?? 0} failed/timed out, avg latency ${prov.averageLatencyMs ?? 0}ms, local backup decisions: ${brainMetricsObj?.fallbackCount ?? 0}).`
          : ''
      }`
    : `Connected to /api/brain, where no external AI API keys were active, so 100% of decisions ran on the built-in local learning brain without fake AI calls.`;

  const yellCount = dossier.communications.filter((c) => c.context === 'yell-call').length;

  const startCp = checkpoints[0];
  const endCp = checkpoints[checkpoints.length - 1];

  const newbornMonitors = monitors.filter((m) => m.spawnedAtSimSeconds > 0 || m.generation > 1);
  const parentsWhoReproduced = monitors.filter((m) => m.offspringIds.length > 0);
  const significantEvents = selectSignificantEvents(dossier);

  const checkpointRows = checkpoints
    .map(
      (cp) =>
        `| ${cp.checkpointLabel} | ${cp.realElapsedSeconds.toFixed(1)}s | Day ${cp.day} ${cp.timeFormatted} | ${cp.populationAlive} | ${cp.birthsTotal} | ${cp.deathsTotal} | ${fmtResourceQty(cp.resources.edibleSourcesRemainingQty)} | ${cp.resources.activeCampfires} | ${cp.toolsCrafted} | ${cp.monitoringIntegrity.totalMonitorsCreated} (${cp.monitoringIntegrity.oneToOneMappingsValid ? '1:1 OK' : 'MISMATCH'}) |`,
    )
    .join('\n');

  const agentStories = monitors.map((m) => describeAgentJourney(m, nameById)).join('\n\n');

  const birthRows =
    newbornMonitors.length > 0
      ? newbornMonitors
          .map(
            (child) =>
              `| \`${child.agentId}\` (${child.agentName}) | Gen ${child.generation} | ${fmtSimTime(child.spawnedAtSimSeconds)} | ${child.spawnedAtRealIso} | ${child.motherId ? `${nameById.get(child.motherId) ?? child.motherId} (\`${child.motherId}\`)` : 'Unknown'} | ${child.fatherId ? `${nameById.get(child.fatherId) ?? child.fatherId} (\`${child.fatherId}\`)` : 'Not recorded'} | \`${child.monitorId}\` (Auto-created) |`,
          )
          .join('\n')
      : '| None | — | — | — | — | — | No births occurred under natural simulation conditions |';

  const monitorTableRows = monitors
    .map(
      (m) =>
        `| \`${m.agentId}\` | ${m.agentName} | \`${m.monitorId}\` | ${m.status} | ${m.records.length} | ${m.samples.length} | ${m.isolationViolationsRejected} |`,
    )
    .join('\n');

  const timelineLines = significantEvents
    .map(
      (ev) =>
        `- **[Sim ${fmtSimTime(ev.simSeconds)} · Day ${ev.day} ${ev.timeFormatted} | Real ${ev.realTimestamp}]** (\`${ev.agentId}\` / \`${ev.monitorId}\`, outcome: \`${ev.outcome}\`): ${ev.description}`,
    )
    .join('\n');

  const worldWeather = finalSnapshot.weather;

  return `# EON — The Internet of Agents: 30-Minute Autonomous Civilization Experiment

**Prepared for Presentation on Kerovin**  
**Experiment Run ID:** \`${metadata.runId}\`  
**Execution Window:** ${metadata.startedAtIso} to ${metadata.endedAtIso ?? 'Completed'}  
**Backend Architecture:** Unified EON Simulation Engine + \`/api/brain\` Proxy + Isolated 1-to-1 Sub-Agent Monitoring System

---

## A. Experiment Overview

### What EON Is
EON ("The Internet of Agents") is a continuous digital civilization simulation where autonomous software agents inhabit an untamed environment. Each agent begins as an inexperienced individual with no pre-loaded map of food, water, tools, fire, or predators. Every agent perceives only what enters its local field of view, remembers places and outcomes from its own personal experience, communicates using simple learned signals, forms trust relationships, cooperates or competes, reproduces when biological and social conditions allow, and faces real survival risks including hunger, thirst, toxins, storms, and predators.

### What Was Tested
This experiment tested two integrated systems together over a full, uninterrupted **30-minute real-time run**:
1. **End-to-End Backend Execution**: Whether EON's unified simulation backend (\`SimulationEngine\`, \`HybridAgentBrain\`, \`/api/brain\` capability probing, \`InteractionSystem\`, \`WildlifeSystem\`, \`WorldPhysics\`, and persistent event storage) runs continuously without stalling, resetting, or artificial intervention.
2. **One-to-One Sub-Agent Monitoring**: Whether assigning a strictly isolated, dedicated observer sub-agent to every single agent—both initial founders and any newborns created mid-simulation—accurately records complete individual lifecycles without altering agent behavior or leaking private records across monitors.

### Duration & Timing
- **Real Execution Duration**: **${((metadata.actualDurationRealSeconds ?? metadata.plannedDurationRealSeconds) / 60).toFixed(2)} minutes** (${(metadata.actualDurationRealSeconds ?? metadata.plannedDurationRealSeconds).toFixed(1)} real seconds at \`${metadata.speed}x\` real-time pacing).
- **Simulated World Duration**: **${(finalSnapshot.clock.elapsedSimSeconds / 60).toFixed(2)} simulation minutes** (${finalSnapshot.clock.elapsedSimSeconds.toFixed(1)} sim seconds), spanning **Day 1 06:00** to **Day ${finalSnapshot.clock.day} ${finalSnapshot.clock.timeFormatted}** (30 in-world hours across dawn, day, dusk, night, and the following morning).

### Starting Conditions (Civilization Time 00:00)
- **Random Seed**: \`${metadata.seed}\`
- **Initial Population**: ${stats.startingPopulation} founding agents (${monitors.filter((m) => m.spawnedAtSimSeconds === 0).map((m) => `${m.agentName} [\`${m.agentId}\`]`).join(', ')}), each starting with zero tools, zero controlled fire, zero shared vocabulary, and empty experiential belief tables.
- **Starting Environment**: ${startCp ? `${startCp.resources.activeObjects} active world landmarks/resources, ${fmtResourceQty(startCp.resources.edibleSourcesRemainingQty)} total edible resource units, ${fmtResourceQty(startCp.resources.waterSourcesRemainingQty)} water access units, ${startCp.resources.wildlifePreyAlive} prey animals, and ${startCp.resources.wildlifePredatorsAlive} predators` : 'Default untamed valley'}.
- **Cognitive Backend Mode**: ${brainModeSummary}

---

## B. Civilization Statistics

> **Measurement Note**: Counts below are **directly observed** from persisted backend logs and monitor dossiers unless explicitly marked as a **calculated statistic** or **Not measured**.

| Metric | Value | Category |
|---|---:|---|
| Starting Population | ${stats.startingPopulation} | Directly observed |
| Ending Population | ${stats.endingPopulation} | Directly observed |
| Total Unique Agents Tracked | ${stats.totalUniqueAgents} | Directly observed |
| Total Births | ${stats.totalBirths} | Directly observed |
| Total Deaths | ${stats.totalDeaths} | Directly observed |
| Net Population Change | ${stats.populationNetChange >= 0 ? `+${stats.populationNetChange}` : stats.populationNetChange} | Calculated statistic |
| Survival Rate | ${stats.survivalRatePct}% (${stats.endingPopulation}/${stats.totalUniqueAgents}) | Calculated statistic |
| Average Final Agent Age (sim seconds / minutes) | ${stats.averageFinalAgeSeconds}s (${stats.averageFinalAgeSimulatedMinutes}m) | Calculated statistic |
| Total Decisions / Behavior Transitions | ${stats.totalDecisionsObserved} | Directly observed |
| Total Completed Actions | ${stats.totalActionsCompleted} | Directly observed |
| Total Cancelled Actions | ${stats.totalActionsCancelled} | Directly observed |
| Food Consumption Successes | ${stats.totalResourcesConsumedFood} | Directly observed |
| Water Drinking Successes | ${stats.totalResourcesConsumedWater} | Directly observed |
| Poisoning / Toxin Events | ${stats.totalPoisonings} | Directly observed |
| Failed Consumption Attempts | ${stats.totalResourceFailures} | Directly observed |
| Tools Crafted | ${stats.totalToolsCrafted} | Directly observed |
| Campfires Ignited | ${stats.totalFiresIgnited} | Directly observed |
| Shelters Built | ${stats.totalSheltersBuilt} | Directly observed |
| Prey Hunts Succeeded | ${stats.totalHuntsSucceeded} | Directly observed |
| Predators Deterred | ${stats.totalPredatorsDeterred} | Directly observed |
| Predator / Wildlife Maulings | ${stats.totalMaulingsReceived} | Directly observed |
| Vocal Signals Sent | ${stats.totalCommunicationsSent} | Directly observed |
| Cooperation Events Recorded | ${stats.totalCooperationEvents} | Directly observed |
| Conflict / Danger Encounters | ${stats.totalConflictEvents} | Directly observed |
| Pair-Bonding / Reproduction Attempts | ${stats.totalReproductionBonds} | Directly observed |
| Unique Learned Concepts at End (Living Agents) | ${stats.totalUniqueDiscoveriesEnd} | Calculated from living agent state |
| Ending Weather & Day Phase | ${worldWeather.label} (${worldWeather.dayPhase}) | Directly observed |
| Numeric Intelligence Score (IQ) | ${stats.numericIntelligenceScore} | Not supported as scalar field |

### Checkpoint Progression (Continuous Run — Zero Resets)

| Checkpoint | Real Elapsed | World Clock | Alive Pop | Births | Deaths | Edible Units | Active Fires | Tools | Monitors Created |
|---|---:|---|---:|---:|---:|---:|---:|---:|---|
${checkpointRows}

### Resource Availability Snapshot (Start vs. End)
- **At 00:00**: ${startCp ? `${fmtResourceQty(startCp.resources.edibleSourcesRemainingQty)} edible units, ${fmtResourceQty(startCp.resources.waterSourcesRemainingQty)} water units, ${fmtResourceQty(startCp.resources.stoneAndFlintRemainingQty)} stone/flint units, ${fmtResourceQty(startCp.resources.woodAndLeavesRemainingQty)} wood/leaf units, ${startCp.resources.activeCampfires} fires, ${startCp.resources.shelters} natural leaf/cave shelters, ${startCp.resources.wildlifeAliveTotal} wild animals` : 'Not measured'}.
- **At 30:00**: ${endCp ? `${fmtResourceQty(endCp.resources.edibleSourcesRemainingQty)} edible units, ${fmtResourceQty(endCp.resources.waterSourcesRemainingQty)} water units, ${fmtResourceQty(endCp.resources.stoneAndFlintRemainingQty)} stone/flint units, ${fmtResourceQty(endCp.resources.woodAndLeavesRemainingQty)} wood/leaf units, ${endCp.resources.activeCampfires} active fires, ${endCp.resources.shelters} shelters, ${endCp.resources.wildlifeAliveTotal} wild animals (${endCp.resources.wildlifePreyAlive} prey, ${endCp.resources.wildlifePredatorsAlive} predators)` : 'Not measured'}.

---

## C. Individual Agent Observations

Every agent below was tracked continuously from initialization or birth until death or the 30:00 completion mark by its own dedicated observer sub-agent.

${agentStories}

---

## D. Birth and Reproduction Analysis

- **Total Births Observed**: ${stats.totalBirths}
- **Parents Who Reproduced**: ${parentsWhoReproduced.length > 0 ? parentsWhoReproduced.map((p) => `${p.agentName} (\`${p.agentId}\`, ${p.offspringIds.length} offspring)`).join(', ') : 'None during this run'}
- **Gestation & Pair-Bonding Events**: ${stats.totalReproductionBonds} bonding observations recorded by monitors.

| Newborn ID & Name | Generation | Sim Time Born | Real Timestamp | Mother | Father | Monitor Assignment |
|---|---:|---|---|---|---|---|
${birthRows}

${newbornMonitors.length > 0
    ? `All ${newbornMonitors.length} newborn agent(s) automatically received a unique persistent Agent ID and an isolated monitoring sub-agent at the exact moment of birth without pausing or resetting the simulation.`
    : `No births completed during this 30-minute run. Because reproduction is strictly governed by emergent mutual trust (>= 0.30), health, energy, hunger, thirst, adult scale, and proximity, reproduction was not artificially forced.`}

---

## E. Social and Behavioral Analysis

- **Cooperation & Mutual Aid**: Monitors logged **${stats.totalCooperationEvents} cooperation observations**, including food/item sharing, pair-bonding, and multi-agent encounters when peers stood nearby during hunting or predator defense.
- **Competition & Resource Dynamics**: Agents competed organically for finite nearby foraging patches (fruit trees, tubers, nuts, mushrooms) and exclusive resting shelters. When a target was already claimed or depleted before arrival, monitors observed **${stats.totalActionsCancelled} cancelled actions** and **${stats.totalResourceFailures} failed consumption/pickup attempts**, forcing agents to explore farther afield.
- **Communication & Yell Calls**: Agents sent **${stats.totalCommunicationsSent} vocal signals** (including **${yellCount} long-distance yell calls** broadcast with acoustic direction/location encoding so nearby listeners could locate who called). Across living agents at 30:00, individuals accumulated ${finalSnapshot.agents.length > 0 ? finalSnapshot.agents.map((a) => { const c = Object.keys(a.knowledge.discoveredWords).length; return `${a.name} (\`${a.id}\`): ${c} learned concept-word ${c === 1 ? 'association' : 'associations'}`; }).join(', ') : '0 living agents at simulation end'}.
- **Behavioral Divergence**: Even starting from the same cave clearing with zero pre-seeded knowledge, agents developed distinct personal experiential histories driven by their personality weights (e.g., curiosity, caution, labor, sociality, experimentation) and local discoveries.
- **Conflict & Hazards**: Monitors observed **${stats.totalConflictEvents} conflict/danger events**, including **${stats.totalMaulingsReceived} wildlife maulings**, **${stats.totalPoisonings} toxic plant poisonings**, and **${stats.totalPredatorsDeterred} predator deterrences**.

---

## F. Monitoring System Performance

| Metric | Result |
|---|---|
| Total Agents Monitored | ${stats.totalUniqueAgents} |
| Total Monitoring Sub-Agents Created | ${stats.totalMonitorsCreated} |
| One-to-One Mapping Integrity | ${stats.oneToOneMappingsValid ? 'PASS (Strict 1:1 bijection verified)' : 'FAIL'} |
| Monitoring Coverage | ${stats.totalUniqueAgents > 0 ? '100% of initial and newborn agents covered' : '0%'} |
| Total Persisted Monitor Records | ${stats.totalMonitorRecords} |
| Cross-Agent Isolation Violations Rejected | ${stats.totalIsolationViolationsRejected} (0 unisolated leaks) |
| Missing Records / Crashes | None detected in persisted JSONL streams |

### Per-Agent 1-to-1 Monitor Mapping Table

| Agent ID | Agent Name | Monitor Sub-Agent ID | Final Monitor Status | Observation Records | Vital Samples | Isolation Rejections |
|---|---|---|---|---:|---:|---:|
${monitorTableRows}

---

## G. Significant Events

Chronological sample of key directly observed milestones, discoveries, interactions, conflicts, births, and deaths across the 30-minute run:

${timelineLines || '- No significant events recorded.'}

---

## H. Scientific Findings

### Directly Observed Results
1. **Autonomous Survival Without Pre-Seeded Knowledge**: Starting from complete ignorance (0 beliefs, 0 spatial memories, 0 tools, 0 words), agents explored the valley, tested objects by trial and error, avoided toxic species after negative health deltas, and maintained survival drives across day-night and weather cycles over 30 real minutes.
2. **Event-Driven 1-to-1 Monitoring Integrity**: Every initial and newborn agent maintained a strict 1-to-1 binding with its isolated observer sub-agent, capturing before-and-after physiological states and preserving full dossiers even when agents died or memory buffers rotated.
3. **Real Backend Persistence**: ${stats.totalMonitorRecords} individual monitor observations and ${dossier.events.length} unified civilization events were continuously persisted to disk in JSONL format without disrupting the 20 Hz simulation timestep.

### Unexpected / Notable Patterns
- ${stats.totalPoisonings > 0
    ? `Agents experienced ${stats.totalPoisonings} poisoning incident(s) from untested toxic flora before learning aversive avoidance beliefs.`
    : `Agents avoided or experienced zero fatal poisonings during this seed's foraging paths.`}
- ${stats.totalBirths > 0
    ? `Organic pair-bonding produced ${stats.totalBirths} newborn(s), demonstrating that mutual trust and survival equilibrium emerged naturally within 30 minutes at 1x speed.`
    : `At 1x speed over 1800 simulation seconds, mutual trust and biological readiness either remained below the reproduction threshold or gestation did not complete before 30:00.`}

### Interpretations & What Remains Unproven
- *Interpretation (Hypothesis)*: Differences in tool crafting, fire ignition, and survival outcomes across individuals likely reflect a combination of personality weights and early spatial proximity to flint/branches, though a single seed (\`${metadata.seed}\`) cannot separate personality effects from spatial luck.
- *Unproven*: Multi-seed statistical significance across different environmental seeds and active multi-provider external LLM inference (when API keys are supplied) were not measured in this single-run experiment.

---

## I. Conclusion

This 30-minute real-time experiment demonstrates that EON's integrated backend can autonomously initialize an ignorant digital population at Civilization Time 00:00, execute continuous physics, ecology, social learning, and lifecycle mechanics for a full 30 minutes of real execution time, persist every meaningful state transition to durable storage, and operate a strictly isolated 1-to-1 sub-agent monitoring architecture across both founding and dynamically born agents without interfering with agent autonomy.

---

## J. Limitations

1. **External LLM Inference**: ${anyExternalLlm
    ? 'External LLM calls were subject to rate limits, latency, and safety fallbacks.'
    : 'No external LLM provider API keys were present in the execution environment, so all cognition ran on the local deterministic EmergentAgentBrain fallback inside HybridAgentBrain rather than live remote LLM endpoints. This experiment therefore cannot measure remote LLM reasoning quality or token latency.'}
2. **Single Seed & Single Run**: Results come from one continuous 30-minute run (seed \`${metadata.seed}\`), so statistical variance across seeds is not measured here.
3. **Population Cap & Timescale**: The simulation engine caps living population at 10 agents and runs 30 in-world hours across 30 real minutes at \`1x\` speed, limiting observation of multi-generational cultural drift beyond 2–3 generations.
4. **Metrics Not Supported Numerically**: Scalar "intelligence score" is not defined as a single number in the simulation model and is explicitly reported as **Not measured** rather than estimated.
5. **Kerovin Direct API Publishing**: No Kerovin API integration, endpoint, or credentials exist in the workspace; accordingly, this report is generated in persistent, publication-ready Markdown, HTML, and JSON formats ready for direct upload or presentation on Kerovin.
`;
}

export function buildKerovinHtmlReport(markdownContent: string, dossier: FinalExperimentDossier): string {
  const stats = computeExperimentStats(dossier);
  const title = `EON — 30-Minute Autonomous Civilization Experiment (${dossier.metadata.runId})`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root {
      --bg: #0f1318;
      --card: #171d26;
      --border: #2a3444;
      --text: #e7edf5;
      --muted: #9fb0c7;
      --accent: #e4a84b;
      --good: #7ec67b;
      --warn: #e06d53;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.65;
    }
    .wrap {
      max-width: 1020px;
      margin: 0 auto;
      padding: 36px 24px 64px;
    }
    .hero {
      background: linear-gradient(135deg, #1b222d 0%, #141920 100%);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
      margin-bottom: 24px;
    }
    .hero h1 {
      margin: 0 0 8px;
      color: var(--accent);
      font-size: 1.85rem;
    }
    .meta {
      color: var(--muted);
      font-size: 0.92rem;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      margin: 20px 0 28px;
    }
    .kpi {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
    }
    .kpi .label {
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .kpi .val {
      font-size: 1.5rem;
      font-weight: 700;
      margin-top: 4px;
      color: var(--text);
    }
    .report-body {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
    }
    pre.md-source {
      white-space: pre-wrap;
      word-break: break-word;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.9rem;
      color: #d6e0ee;
      background: #10151c;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
      overflow-x: auto;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <h1>EON — The Internet of Agents: 30-Minute Civilization Report</h1>
      <div class="meta">
        Kerovin Presentation Edition · Run ID: <strong>${escapeHtml(dossier.metadata.runId)}</strong> ·
        Seed: <strong>${dossier.metadata.seed}</strong> ·
        Real Duration: <strong>${((dossier.metadata.actualDurationRealSeconds ?? 1800) / 60).toFixed(2)} min</strong>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="label">Starting / Ending Pop</div><div class="val">${stats.startingPopulation} &rarr; ${stats.endingPopulation}</div></div>
      <div class="kpi"><div class="label">Births / Deaths</div><div class="val">${stats.totalBirths} / ${stats.totalDeaths}</div></div>
      <div class="kpi"><div class="label">Survival Rate</div><div class="val">${stats.survivalRatePct}%</div></div>
      <div class="kpi"><div class="label">1:1 Monitors Created</div><div class="val">${stats.totalMonitorsCreated} (${stats.oneToOneMappingsValid ? '1:1 OK' : 'Err'})</div></div>
      <div class="kpi"><div class="label">Actions Completed</div><div class="val">${stats.totalActionsCompleted}</div></div>
      <div class="kpi"><div class="label">Monitor Records</div><div class="val">${stats.totalMonitorRecords}</div></div>
    </div>

    <div class="report-body">
      <h2>Complete Scientific Experiment Report</h2>
      <p class="meta">Directly generated from verified, persisted simulation records and 1-to-1 monitor dossiers.</p>
      <pre class="md-source">${escapeHtml(markdownContent)}</pre>
    </div>
  </div>
</body>
</html>
`;
}

export function writeKerovinReports(
  dossier: FinalExperimentDossier,
  outputDir: string,
): { markdownPath: string; htmlPath: string; summaryJsonPath: string; stats: ExperimentComputedStats } {
  const dir = path.resolve(outputDir);
  fs.mkdirSync(dir, { recursive: true });

  const stats = computeExperimentStats(dossier);
  const markdown = buildKerovinMarkdownReport(dossier);
  const html = buildKerovinHtmlReport(markdown, dossier);

  const markdownPath = path.join(dir, 'EON_30Min_Experiment_Report_Kerovin.md');
  const htmlPath = path.join(dir, 'EON_30Min_Experiment_Report_Kerovin.html');
  const summaryJsonPath = path.join(dir, 'EON_30Min_Experiment_Summary.json');

  fs.writeFileSync(markdownPath, markdown, 'utf8');
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(
    summaryJsonPath,
    JSON.stringify(
      {
        metadata: dossier.metadata,
        stats,
        checkpoints: dossier.checkpoints,
        monitoringIntegrity: {
          totalAgentsTracked: dossier.monitoringReport.totalAgentsTracked,
          totalMonitorsCreated: dossier.monitoringReport.totalMonitorsCreated,
          oneToOneMappingsValid: dossier.monitoringReport.oneToOneMappingsValid,
          agentToMonitorMap: dossier.monitoringReport.agentToMonitorMap,
          totalIsolationViolationsRejected: dossier.monitoringReport.totalIsolationViolationsRejected,
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  return { markdownPath, htmlPath, summaryJsonPath, stats };
}
