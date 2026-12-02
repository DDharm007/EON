import { PROTO_LEXICON } from '../communication/PrimalLanguage';
import { AgentState, ExperienceBelief, WorldObjectSnapshot } from '../types';

export type DiscoveryCategory =
  | 'plants'
  | 'food_sources'
  | 'animals'
  | 'natural_resources'
  | 'object_properties'
  | 'survival_techniques'
  | 'interactions'
  | 'communication';

export interface DiscoveredEntry {
  key: string;
  title: string;
  detail: string;
  category: DiscoveryCategory;
  outcome: 'positive' | 'negative' | 'neutral';
  trials: number;
  discoveredByAgentIds: string[];
  discoveredByNames: string[];
}

export interface AgentDiscoveryProfile {
  agentId: string;
  agentName: string;
  entries: DiscoveredEntry[];
  wordCount: number;
  biomeCount: number;
}

export interface ThreeTierDiscoveryReport {
  selectedAgent: AgentDiscoveryProfile | null;
  otherAgents: AgentDiscoveryProfile[];
  sharedKnowledge: DiscoveredEntry[];
  totalUniqueDiscoveries: number;
}

function classifySpeciesAndAction(
  belief: ExperienceBelief,
  labelLookup: Map<string, string>,
): { category: DiscoveryCategory; title: string; detail: string; outcome: 'positive' | 'negative' | 'neutral' } {
  const { action, speciesKey } = belief;
  const baseSpecies = speciesKey.includes('+') ? speciesKey.split('+')[0] : speciesKey;
  const friendlyLabel =
    labelLookup.get(baseSpecies) ??
    baseSpecies.replace(/^(plant:|mat:|wild:|obj:|env:|food:|item:|agent:)/, '').replace(/_/g, ' ');

  const isPositiveSurvival =
    belief.avgHungerDelta <= -10 ||
    belief.avgThirstDelta <= -15 ||
    belief.avgEnergyDelta >= 10 ||
    belief.avgSafetyDelta >= 8;
  const isHarmful = belief.avgHealthDelta <= -4 || belief.avgSafetyDelta <= -10;
  const outcome: 'positive' | 'negative' | 'neutral' = isHarmful
    ? 'negative'
    : isPositiveSurvival || belief.avgSocialDelta >= 10
      ? 'positive'
      : 'neutral';

  if (speciesKey.startsWith('wild:')) {
    const detail = isHarmful
      ? 'Dangerous predator / painful encounter'
      : belief.avgHungerDelta < -10
        ? 'Huntable prey source'
        : 'Observed wildlife behavior';
    return {
      category: action === 'confront' || action === 'retreat' ? 'animals' : 'animals',
      title: friendlyLabel,
      detail,
      outcome,
    };
  }

  if (action === 'experiment' || action === 'craft_tool') {
    const parts = speciesKey.split('+').map((p) => labelLookup.get(p) ?? p.replace(/^.*:/, '').replace(/_/g, ' '));
    const comboLabel = parts.join(' + ');
    const isTechnique = isPositiveSurvival || belief.avgCuriosityDelta < -8;
    return {
      category: speciesKey.includes('flint') || speciesKey.includes('branch') || speciesKey.includes('log')
        ? 'survival_techniques'
        : 'object_properties',
      title: `Tested ${comboLabel}`,
      detail: isHarmful
        ? 'Unsafe combination'
        : isTechnique
          ? 'Functional combination discovered'
          : 'Tested physical interaction',
      outcome,
    };
  }

  if (action === 'vocalize' || action === 'socialize' || action === 'give_item' || action === 'observe_peer' || action === 'reproduce') {
    return {
      category: action === 'vocalize' ? 'communication' : 'interactions',
      title: `${action.replace(/_/g, ' ')} (${friendlyLabel})`,
      detail: `Social trust / bonding response (${belief.trials}x)`,
      outcome,
    };
  }

  if (speciesKey.startsWith('food:') || (action === 'consume' && belief.avgHungerDelta <= -10)) {
    return {
      category: 'food_sources',
      title: friendlyLabel,
      detail: `Nourishing food (~${Math.round(-belief.avgHungerDelta)} hunger relief)`,
      outcome: 'positive',
    };
  }

  if (speciesKey.startsWith('plant:')) {
    return {
      category: 'plants',
      title: friendlyLabel,
      detail: isHarmful
        ? 'Toxic / sickening flora (avoid eating)'
        : belief.avgHungerDelta <= -10
          ? 'Edible wild plant'
          : 'Examined wild flora',
      outcome,
    };
  }

  if (speciesKey.startsWith('mat:')) {
    return {
      category: action === 'touch_examine' ? 'object_properties' : 'natural_resources',
      title: friendlyLabel,
      detail:
        action === 'pick_up'
          ? 'Portable natural material'
          : 'Raw stone/wood/mud resource',
      outcome,
    };
  }

  if (speciesKey === 'env:water' || speciesKey === 'env:fresh_spring') {
    return {
      category: 'natural_resources',
      title: friendlyLabel,
      detail: 'Drinkable freshwater source',
      outcome: 'positive',
    };
  }

  if (speciesKey === 'env:fire' || speciesKey === 'obj:leaf_hollow' || speciesKey === 'obj:cave_shelter') {
    return {
      category: 'survival_techniques',
      title: friendlyLabel,
      detail:
        speciesKey === 'env:fire'
          ? 'Warmth, light & predator deterrence'
          : 'Sheltered resting refuge',
      outcome: 'positive',
    };
  }

  return {
    category: 'object_properties',
    title: friendlyLabel,
    detail: `Observed ${action.replace(/_/g, ' ')} response`,
    outcome,
  };
}

/**
 * Builds a strict 3-tier knowledge report ONLY from discoveries actually made by living agents.
 * Undiscovered world objects, plants, or mechanics never appear in this report.
 */
export function buildThreeTierDiscoveryReport(
  agents: readonly AgentState[],
  objects: readonly WorldObjectSnapshot[],
  selectedAgentId: string | null,
): ThreeTierDiscoveryReport {
  // Label map only resolves speciesKeys that an agent has actually tested/perceived
  const speciesLabelLookup = new Map<string, string>();
  for (const obj of objects) {
    if (!speciesLabelLookup.has(obj.speciesKey)) {
      speciesLabelLookup.set(obj.speciesKey, obj.label);
    }
  }
  for (const ag of agents) {
    for (const mem of Object.values(ag.knowledge.spatialMemory)) {
      if (!speciesLabelLookup.has(mem.speciesKey)) {
        speciesLabelLookup.set(mem.speciesKey, mem.label);
      }
    }
  }

  const globalMap = new Map<string, DiscoveredEntry>();
  const profiles: AgentDiscoveryProfile[] = [];

  for (const agent of agents) {
    const agentEntries: DiscoveredEntry[] = [];

    for (const [beliefKey, belief] of Object.entries(agent.knowledge.beliefs)) {
      if (belief.trials <= 0) continue;
      // Only surface meaningful interactions (skip pure self/ground rest noise unless notable)
      if (belief.speciesKey === 'env:terrain') continue;

      const info = classifySpeciesAndAction(belief, speciesLabelLookup);
      const entry: DiscoveredEntry = {
        key: beliefKey,
        title: info.title,
        detail: info.detail,
        category: info.category,
        outcome: info.outcome,
        trials: belief.trials,
        discoveredByAgentIds: [agent.id],
        discoveredByNames: [agent.name],
      };
      agentEntries.push(entry);

      const existing = globalMap.get(beliefKey);
      if (!existing) {
        globalMap.set(beliefKey, { ...entry });
      } else {
        existing.trials += belief.trials;
        if (!existing.discoveredByAgentIds.includes(agent.id)) {
          existing.discoveredByAgentIds.push(agent.id);
          existing.discoveredByNames.push(agent.name);
        }
      }
    }

    // Add learned proto-words as communication discoveries
    for (const [conceptKey, protoKey] of Object.entries(agent.knowledge.discoveredWords)) {
      const wordKey = `word::${conceptKey}`;
      const root = PROTO_LEXICON[protoKey]?.root ?? protoKey;
      const conceptLabel = speciesLabelLookup.get(conceptKey) ?? conceptKey;
      const wordEntry: DiscoveredEntry = {
        key: wordKey,
        title: `"${root}" → ${conceptLabel}`,
        detail: `Shared proto-signal (${protoKey})`,
        category: 'communication',
        outcome: 'positive',
        trials: 1,
        discoveredByAgentIds: [agent.id],
        discoveredByNames: [agent.name],
      };
      agentEntries.push(wordEntry);
      const existing = globalMap.get(wordKey);
      if (!existing) {
        globalMap.set(wordKey, { ...wordEntry });
      } else if (!existing.discoveredByAgentIds.includes(agent.id)) {
        existing.discoveredByAgentIds.push(agent.id);
        existing.discoveredByNames.push(agent.name);
      }
    }

    profiles.push({
      agentId: agent.id,
      agentName: agent.name,
      entries: agentEntries,
      wordCount: Object.keys(agent.knowledge.discoveredWords).length,
      biomeCount: Object.keys(agent.knowledge.discoveredBiomes).length,
    });
  }

  const selectedProfile =
    profiles.find((p) => p.agentId === selectedAgentId) ?? profiles[0] ?? null;
  const otherProfiles = profiles.filter((p) => p.agentId !== selectedProfile?.agentId);

  // Shared knowledge: discoveries confirmed by 2+ individuals OR learned via peer observation/shared words
  const sharedKnowledge = Array.from(globalMap.values()).filter(
    (entry) => entry.discoveredByAgentIds.length >= 2 || entry.key.startsWith('word::'),
  );

  return {
    selectedAgent: selectedProfile,
    otherAgents: otherProfiles,
    sharedKnowledge,
    totalUniqueDiscoveries: globalMap.size,
  };
}
