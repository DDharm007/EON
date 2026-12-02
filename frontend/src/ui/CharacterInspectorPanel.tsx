import React, { useMemo, useState } from 'react';
import { getBelief } from '../../../src/simulation/ai/AgentKnowledge';
import { PROTO_DIGITS } from '../../../src/simulation/communication/PrimalLanguage';
import { AgentState, WeatherSnapshot } from '../../../src/simulation/types';
import {
  type BrainRuntimeStatus,
  formatAgentAge,
  resolveAgentBrainLabel,
} from './CharacterListPanel';
import { PortraitCanvas } from './PortraitCanvas';

interface CharacterInspectorPanelProps {
  agent: AgentState | null;
  allAgents: readonly AgentState[];
  weather: WeatherSnapshot;
  brainStatus?: BrainRuntimeStatus | null;
  isFollowing: boolean;
  onToggleFollow: (agentId: string) => void;
  onFocusAgent: (agentId: string) => void;
}

interface NeedMeterProps {
  label: string;
  value: number;
  color: string;
}

type InspectorTab = 'state' | 'observations' | 'knowledge';

const NeedMeter: React.FC<NeedMeterProps> = ({ label, value, color }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="need-row">
      <span className="need-label">{label}</span>
      <div className="need-bar-track">
        <div
          className="need-bar-fill"
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
      <span className="need-val">{clamped}</span>
    </div>
  );
};

export const CharacterInspectorPanel: React.FC<CharacterInspectorPanelProps> = ({
  agent,
  allAgents,
  weather,
  brainStatus,
  isFollowing,
  onToggleFollow,
  onFocusAgent,
}) => {
  const [tab, setTab] = useState<InspectorTab>('state');

  const observations = useMemo(() => {
    if (!agent) return { objects: [], wildlife: [], peers: [] };
    const perceived = new Set(agent.knowledge.perceivedEntityIds);
    const entries = Object.values(agent.knowledge.spatialMemory).filter((m) => perceived.has(m.id));
    return {
      objects: entries.filter((e) => e.category === 'object'),
      wildlife: entries.filter((e) => e.category === 'wildlife'),
      peers: entries.filter((e) => e.category === 'agent'),
    };
  }, [agent]);

  const learnedKnowledge = useMemo(() => {
    if (!agent) {
      return {
        foodSources: [] as Array<{ label: string; toxic: boolean; trials: number }>,
        discoveredObjects: [] as string[],
        rememberedPlaces: [] as Array<{ id: string; label: string; biome: string; category: string }>,
        behaviors: [] as string[],
      };
    }

    const labelBySpecies = new Map<string, string>();
    for (const mem of Object.values(agent.knowledge.spatialMemory)) {
      if (!labelBySpecies.has(mem.speciesKey)) {
        labelBySpecies.set(mem.speciesKey, mem.label);
      }
    }

    const foodSources: Array<{ label: string; toxic: boolean; trials: number }> = [];
    const discoveredObjects = new Set<string>();

    for (const belief of Object.values(agent.knowledge.beliefs)) {
      if (belief.trials <= 0) continue;
      const baseSpecies = belief.speciesKey.split('+')[0];
      const label =
        labelBySpecies.get(baseSpecies) ??
        baseSpecies.replace(/^(plant:|mat:|wild:|obj:|env:|food:|item:|agent:)/, '').replace(/_/g, ' ');

      if (belief.speciesKey !== 'env:terrain' && belief.speciesKey !== 'env:ground') {
        discoveredObjects.add(label);
      }

      if (belief.action === 'consume' && (belief.avgHungerDelta <= -10 || belief.avgHealthDelta <= -4)) {
        foodSources.push({
          label,
          toxic: belief.avgHealthDelta <= -4,
          trials: belief.trials,
        });
      }
    }

    const rememberedPlaces = Object.values(agent.knowledge.rememberedPlaces).map((p) => ({
      id: p.id,
      label: p.label,
      biome: p.biome.replace(/_/g, ' '),
      category: p.category,
    }));

    return {
      foodSources,
      discoveredObjects: Array.from(discoveredObjects),
      rememberedPlaces,
      behaviors: agent.knowledge.learnedBehaviors,
    };
  }, [agent]);

  if (!agent) return null;

  const peerNames = new Map(allAgents.map((a) => [a.id, a.name]));

  return (
    <aside className="pixel-panel eon-right-panel" aria-label="Selected character details">
      <div className="panel-header">
        <span>Inspector</span>
        <div className="inspector-header-actions">
          <button
            type="button"
            className="pixel-btn btn-xs"
            onClick={() => onFocusAgent(agent.id)}
            title="Center camera on agent"
          >
            Focus
          </button>
          <button
            type="button"
            className={`pixel-btn btn-xs ${isFollowing ? 'active' : ''}`}
            onClick={() => onToggleFollow(agent.id)}
          >
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        </div>
      </div>

      {/* Section 1: Identity */}
      <div className="inspector-identity">
        <PortraitCanvas
          characterId={agent.visualTemplateId || agent.id}
          visual={agent.visual}
          expressionKey={agent.expressionKey}
          expressionState={agent.expressionState}
          size={60}
        />
        <div className="inspector-identity-meta">
          <div className="inspector-title">{agent.name}</div>
          <div className="inspector-code">
            {agent.code} · Gen {agent.generation} · Age {formatAgentAge(agent.ageSeconds)} · {agent.sex}
          </div>
          <div className="inspector-archetype">{agent.personality.archetype}</div>
          <div className="inspector-personality-note">{agent.personality.summary}</div>
        </div>
      </div>

      {/* Section tabs */}
      <div className="inspector-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'state'}
          className={`inspector-tab-btn ${tab === 'state' ? 'active' : ''}`}
          onClick={() => setTab('state')}
        >
          State &amp; Needs
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'observations'}
          className={`inspector-tab-btn ${tab === 'observations' ? 'active' : ''}`}
          onClick={() => setTab('observations')}
        >
          Senses ({agent.knowledge.perceivedEntityIds.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'knowledge'}
          className={`inspector-tab-btn ${tab === 'knowledge' ? 'active' : ''}`}
          onClick={() => setTab('knowledge')}
        >
          Learned ({agent.knowledge.discoveriesCount})
        </button>
      </div>

      <div className="inspector-body eon-scroll">
        {tab === 'state' && (
          <>
            <div className="inspector-section-title">Current State</div>
            <div className="inspector-kv">
              <span className="inspector-k">Activity</span>
              <span className="inspector-v">{agent.activityLabel}</span>
              <span className="inspector-k">Goal</span>
              <span className="inspector-v">{agent.goalLabel}</span>
              <span className="inspector-k">Emotion</span>
              <span className="inspector-v">
                [{agent.expressionKey}] {agent.expressionState}
              </span>
              <span className="inspector-k">Location</span>
              <span className="inspector-v">{agent.inCave ? 'Sheltered Cave' : 'Open Valley'}</span>
              <span className="inspector-k">Brain Model</span>
              <span className="inspector-v" title={resolveAgentBrainLabel(agent, brainStatus).title}>
                {resolveAgentBrainLabel(agent, brainStatus).label}
              </span>
              <span className="inspector-k">Tool</span>
              <span className="inspector-v">{agent.hasTool ? 'Flaked Flint / Bone' : 'None'}</span>
              <span className="inspector-k">Carrying</span>
              <span className="inspector-v">{agent.carrying ?? 'Empty-handed'}</span>
              {agent.sicknessTimer > 0 && (
                <>
                  <span className="inspector-k">Condition</span>
                  <span className="inspector-v text-danger">Sick / Poisoned</span>
                </>
              )}
              {agent.gestationTimer > 0 && (
                <>
                  <span className="inspector-k">Gestation</span>
                  <span className="inspector-v">{Math.ceil(agent.gestationTimer)}s</span>
                </>
              )}
            </div>

            {agent.lastUtterance && (
              <div className="inspector-speech-box">
                <div className="inspector-k">Latest Primal Utterance</div>
                <div className="inspector-speech-raw">
                  &ldquo;{agent.lastUtterance.raw}&rdquo;{' '}
                  {agent.lastDecision?.quantity
                    ? `(${PROTO_DIGITS[agent.lastDecision.quantity].tally})`
                    : ''}
                </div>
                <div className="inspector-speech-tr">{agent.lastUtterance.translation}</div>
              </div>
            )}

            <div className="inspector-section-title">Biological Needs</div>
            <div className="needs-list">
              <NeedMeter label="Health" value={agent.health} color="#8a9946" />
              <NeedMeter label="Hunger" value={agent.needs.hunger} color="#c9502d" />
              <NeedMeter label="Thirst" value={agent.needs.thirst} color="#4e8ca8" />
              <NeedMeter label="Energy" value={agent.needs.energy} color="#6c7c35" />
              <NeedMeter label="Social" value={agent.needs.social} color="#c49d6e" />
              <NeedMeter label="Safety" value={agent.needs.safety} color="#d9581b" />
              <NeedMeter label="Curiosity" value={agent.needs.curiosity} color="#73999e" />
            </div>
          </>
        )}

        {tab === 'observations' && (
          <>
            <div className="inspector-section-title">Environmental Stimuli</div>
            <div className="inspector-kv">
              <span className="inspector-k">Weather</span>
              <span className="inspector-v">{weather.label} ({weather.dayPhase})</span>
              <span className="inspector-k">Shelter</span>
              <span className="inspector-v">
                {agent.inCave ? 'Inside rock cave (sheltered)' : 'Exposed outdoors'}
              </span>
            </div>

            <div className="inspector-section-title">
              Nearby Objects ({observations.objects.length})
            </div>
            <div className="inspector-tag-list">
              {observations.objects.length === 0 ? (
                <span className="inspector-empty">No interactive objects in sight</span>
              ) : (
                observations.objects.map((o) => (
                  <span key={o.id} className="inspector-tag">
                    {o.label}
                  </span>
                ))
              )}
            </div>

            <div className="inspector-section-title">
              Nearby Wildlife ({observations.wildlife.length})
            </div>
            <div className="inspector-tag-list">
              {observations.wildlife.length === 0 ? (
                <span className="inspector-empty">No wildlife currently spotted</span>
              ) : (
                observations.wildlife.map((w) => {
                  const threat = (getBelief(agent, 'confront', w.speciesKey)?.avgHealthDelta ?? 0) < -3;
                  return (
                    <span key={w.id} className={`inspector-tag ${threat ? 'tag-danger' : ''}`}>
                      {w.label} {threat ? '(Known Danger)' : ''}
                    </span>
                  );
                })
              )}
            </div>

            <div className="inspector-section-title">
              Nearby Peers ({observations.peers.length})
            </div>
            <div className="inspector-tag-list">
              {observations.peers.length === 0 ? (
                <span className="inspector-empty">Alone in immediate sight</span>
              ) : (
                observations.peers.map((p) => {
                  const trust = agent.knowledge.peerTrust[p.id] ?? 0;
                  return (
                    <span key={p.id} className="inspector-tag">
                      {p.label} (Trust {Math.round(trust * 100)}%)
                    </span>
                  );
                })
              )}
            </div>
          </>
        )}

        {tab === 'knowledge' && (
          <>
            <div className="inspector-section-title">
              Known Food &amp; Toxins ({learnedKnowledge.foodSources.length})
            </div>
            <div className="inspector-tag-list">
              {learnedKnowledge.foodSources.length === 0 ? (
                <span className="inspector-empty">No foods tasted yet (still ignorant)</span>
              ) : (
                learnedKnowledge.foodSources.map((f, i) => (
                  <span key={`${f.label}-${i}`} className={`inspector-tag ${f.toxic ? 'tag-danger' : 'tag-good'}`}>
                    {f.label} · {f.toxic ? 'Toxic!' : 'Edible'}
                  </span>
                ))
              )}
            </div>

            <div className="inspector-section-title">
              Discovered Objects ({learnedKnowledge.discoveredObjects.length})
            </div>
            <div className="inspector-tag-list">
              {learnedKnowledge.discoveredObjects.length === 0 ? (
                <span className="inspector-empty">Nothing personally tested yet</span>
              ) : (
                learnedKnowledge.discoveredObjects.map((name) => (
                  <span key={name} className="inspector-tag">
                    {name}
                  </span>
                ))
              )}
            </div>

            <div className="inspector-section-title">
              Remembered Places ({learnedKnowledge.rememberedPlaces.length})
            </div>
            <div className="inspector-list-stack">
              {learnedKnowledge.rememberedPlaces.length === 0 ? (
                <span className="inspector-empty">No remembered landmarks yet</span>
              ) : (
                learnedKnowledge.rememberedPlaces.slice(0, 8).map((pl) => (
                  <div key={pl.id} className="inspector-mem-row">
                    <strong>{pl.label}</strong> <span>({pl.biome})</span>
                  </div>
                ))
              )}
            </div>

            <div className="inspector-section-title">
              Learned Behaviors ({learnedKnowledge.behaviors.length})
            </div>
            <div className="inspector-list-stack">
              {learnedKnowledge.behaviors.length === 0 ? (
                <span className="inspector-empty">No survival habits learned yet</span>
              ) : (
                learnedKnowledge.behaviors.slice(0, 8).map((b, i) => (
                  <div key={i} className="inspector-mem-row">
                    • {b}
                  </div>
                ))
              )}
            </div>

            <div className="inspector-section-title">
              Important Experiences ({agent.memory.length})
            </div>
            <div className="inspector-list-stack">
              {agent.memory.length === 0 ? (
                <span className="inspector-empty">Blank slate — no episodic memories yet</span>
              ) : (
                agent.memory.slice(0, 8).map((m, i) => (
                  <div key={i} className={`inspector-mem-row mem-${m.kind}`}>
                    [{Math.floor(m.simSeconds)}s] {m.summary}
                  </div>
                ))
              )}
            </div>

            {Object.keys(agent.knowledge.peerTrust).length > 0 && (
              <>
                <div className="inspector-section-title">Social Bonds</div>
                <div className="inspector-tag-list">
                  {Object.entries(agent.knowledge.peerTrust).map(([pid, trust]) => (
                    <span key={pid} className="inspector-tag">
                      {peerNames.get(pid) ?? pid}: {Math.round(trust * 100)}%
                    </span>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
