import React from 'react';
import { AgentState } from '../simulation/types';
import { PortraitCanvas } from './PortraitCanvas';

interface CharacterListPanelProps {
  agents: readonly AgentState[];
  selectedAgentId: string | null;
  onSelect: (agentId: string) => void;
  onFollow: (agentId: string) => void;
}

function summarizeStatus(agent: AgentState): string {
  if (agent.posture === 'bond_embrace') return 'Pair Bonding';
  if (agent.gestationTimer > 0) return `Expecting (${Math.ceil(agent.gestationTimer)}s)`;
  if (agent.posture === 'sleep') return 'Sleeping';
  if (agent.needs.energy < 25) return 'Tired';
  if (agent.needs.hunger > 70) return 'Hungry';
  if (agent.carrying) return `Carrying ${agent.carrying}`;
  return agent.inCave ? 'Inside Cave' : 'Outdoors';
}

export const CharacterListPanel: React.FC<CharacterListPanelProps> = ({
  agents,
  selectedAgentId,
  onSelect,
  onFollow,
}) => {
  return (
    <aside className="pixel-panel eon-left-panel" aria-label="Tribe members">
      <div className="panel-header">
        <span>Tribe Members</span>
        <span>{agents.length}</span>
      </div>
      <div className="char-list eon-scroll">
        {agents.map((agent) => {
          const isSelected = agent.id === selectedAgentId;
          return (
            <button
              key={agent.id}
              type="button"
              className={`char-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelect(agent.id)}
              onDoubleClick={() => onFollow(agent.id)}
              title="Click to inspect, double-click to follow"
            >
              <PortraitCanvas
                characterId={agent.id}
                visual={agent.visual}
                expressionKey={agent.expressionKey}
                expressionState={agent.expressionState}
                size={44}
              />
              <div>
                <div className="char-card-name-row">
                  <span className="char-card-name">{agent.name}</span>
                  <span className="char-card-mood">
                    {agent.expressionKey}·{agent.expressionState}
                  </span>
                </div>
                <div className="char-card-activity">{agent.activityLabel}</div>
                <div className="char-card-status">
                  {agent.speechText ? `"${agent.speechText}"` : summarizeStatus(agent)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
