import React from 'react';
import type { AIProviderMetrics, ServerBrainCapabilities } from '../../../src/simulation/ai/AIProvider';
import { AgentState } from '../../../src/simulation/types';
import { PortraitCanvas } from './PortraitCanvas';

export interface BrainRuntimeStatus {
  provider: AIProviderMetrics | null;
  capabilities?: ServerBrainCapabilities | null;
  capabilitiesProbed?: boolean;
}

interface CharacterListPanelProps {
  agents: readonly AgentState[];
  selectedAgentId: string | null;
  followAgentId: string | null;
  brainStatus?: BrainRuntimeStatus | null;
  onSelect: (agentId: string) => void;
  onFollow: (agentId: string) => void;
  onFocusAgent: (agentId: string) => void;
}

export function formatAgentAge(seconds: number): string {
  const mins = Math.floor(Math.max(0, seconds) / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function resolveAgentBrainLabel(
  agent: AgentState,
  brainStatus?: BrainRuntimeStatus | null,
): { label: string; activeExternal: boolean; title: string } {
  const assignment = agent.brainAssignment;
  if (!assignment || assignment.provider === 'local-utility') {
    return {
      label: 'Local Utility',
      activeExternal: false,
      title: 'Powered locally by EmergentAgentBrain',
    };
  }

  const modelLabel = assignment.label || assignment.model;

  if (brainStatus?.provider?.circuitState === 'open') {
    return {
      label: modelLabel,
      activeExternal: false,
      title: `${modelLabel} (circuit cooldown — temporary local fallback active)`,
    };
  }

  if (assignment.provider === 'server-proxy' && brainStatus?.capabilitiesProbed) {
    const caps = brainStatus.capabilities;
    const anyAvailable =
      caps !== null &&
      caps !== undefined &&
      (caps.hasGemini || caps.hasGroq || caps.hasOpenRouter || caps.hasCloudflareAi);

    if (!anyAvailable) {
      return {
        label: modelLabel,
        activeExternal: false,
        title: `${modelLabel} (no server API key configured — local fallback active)`,
      };
    }
  }

  return {
    label: modelLabel,
    activeExternal: true,
    title: `Powered by ${modelLabel} (${assignment.model})`,
  };
}

function getStatusBadge(agent: AgentState): { icon: string; text: string; tone: string } {
  if (agent.sicknessTimer > 0) return { icon: '☣', text: 'Sick', tone: 'danger' };
  if (agent.posture === 'bond_embrace') return { icon: '♥', text: 'Bonding', tone: 'warm' };
  if (agent.gestationTimer > 0) return { icon: '✦', text: `Expecting ${Math.ceil(agent.gestationTimer)}s`, tone: 'warm' };
  if (agent.posture === 'sleep') return { icon: '☾', text: 'Sleeping', tone: 'muted' };
  if (agent.needs.safety < 30) return { icon: '!', text: 'Alarmed', tone: 'danger' };
  if (agent.needs.thirst > 72) return { icon: '💧', text: 'Thirsty', tone: 'water' };
  if (agent.needs.hunger > 70) return { icon: '🍖', text: 'Hungry', tone: 'amber' };
  if (agent.hasTool) return { icon: '⚒', text: agent.inCave ? 'Cave · Tool' : 'Tool', tone: 'good' };
  if (agent.carrying) return { icon: '◈', text: agent.carrying, tone: 'sand' };
  return { icon: agent.inCave ? '⌂' : '☼', text: agent.inCave ? 'Cave' : 'Wilds', tone: 'muted' };
}

function healthColor(health: number): string {
  if (health >= 65) return '#8a9946';
  if (health >= 35) return '#f2a235';
  return '#c9502d';
}

export const CharacterListPanel: React.FC<CharacterListPanelProps> = ({
  agents,
  selectedAgentId,
  followAgentId,
  brainStatus,
  onSelect,
  onFollow,
  onFocusAgent,
}) => {
  return (
    <aside className="pixel-panel eon-left-panel" aria-label="Tribe members">
      <div className="panel-header">
        <span>Tribe Members</span>
        <span>{agents.length} alive</span>
      </div>
      <div className="char-list eon-scroll">
        {agents.map((agent) => {
          const isSelected = agent.id === selectedAgentId;
          const isFollowed = agent.id === followAgentId;
          const badge = getStatusBadge(agent);
          const hpPct = Math.max(0, Math.min(100, Math.round(agent.health)));
          const brain = resolveAgentBrainLabel(agent, brainStatus);
          const ageLabel = formatAgentAge(agent.ageSeconds);

          return (
            <div
              key={agent.id}
              className={`char-card ${isSelected ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(agent.id)}
              onDoubleClick={() => onFollow(agent.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(agent.id);
                }
              }}
              title="Click to inspect, double-click to follow"
            >
              <PortraitCanvas
                characterId={agent.visualTemplateId || agent.id}
                visual={agent.visual}
                expressionKey={agent.expressionKey}
                expressionState={agent.expressionState}
                size={42}
              />
              <div className="char-card-body">
                <div className="char-card-name-row">
                  <span className="char-card-name">
                    {agent.name} <em className="char-gen-tag">G{agent.generation} · {ageLabel}</em>
                  </span>
                  <span className="char-card-mood">
                    {agent.expressionKey}·{agent.expressionState}
                  </span>
                </div>

                <div className="char-card-brain-row" title={brain.title}>
                  <span className={`char-brain-pill ${brain.activeExternal ? 'external' : 'local'}`}>
                    {brain.label}
                  </span>
                </div>

                <div className="char-card-activity">
                  {agent.speechText ? `"${agent.speechText}"` : agent.activityLabel}
                </div>

                <div className="char-card-meta-row">
                  <div className="char-hp-track" title={`Health ${hpPct}%`}>
                    <div
                      className="char-hp-fill"
                      style={{ width: `${hpPct}%`, backgroundColor: healthColor(hpPct) }}
                    />
                  </div>
                  <span className={`char-status-pill tone-${badge.tone}`}>
                    {badge.icon} {badge.text}
                  </span>
                  <button
                    type="button"
                    className={`char-mini-btn ${isFollowed ? 'active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onFollow(agent.id);
                    }}
                    title={isFollowed ? 'Stop following' : 'Follow camera'}
                  >
                    {isFollowed ? '◉' : '◎'}
                  </button>
                  <button
                    type="button"
                    className="char-mini-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFocusAgent(agent.id);
                    }}
                    title="Center camera on agent"
                  >
                    ⌖
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
