import React from 'react';
import { PROTO_DIGITS } from '../simulation/communication/PrimalLanguage';
import { AgentState } from '../simulation/types';
import { PortraitCanvas } from './PortraitCanvas';

interface CharacterInspectorPanelProps {
  agent: AgentState | null;
  isFollowing: boolean;
  onToggleFollow: (agentId: string) => void;
}

interface NeedMeterProps {
  label: string;
  value: number;
  color: string;
}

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
  isFollowing,
  onToggleFollow,
}) => {
  if (!agent) return null;

  return (
    <aside className="pixel-panel eon-right-panel" aria-label="Selected character details">
      <div className="panel-header">
        <span>Inspector</span>
        <button
          type="button"
          className={`pixel-btn ${isFollowing ? 'active' : ''}`}
          onClick={() => onToggleFollow(agent.id)}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
      </div>

      <div className="inspector-body eon-scroll">
        <div className="inspector-hero">
          <PortraitCanvas
            characterId={agent.id}
            visual={agent.visual}
            expressionKey={agent.expressionKey}
            expressionState={agent.expressionState}
            size={56}
          />
          <div>
            <div className="inspector-title">{agent.name}</div>
            <div className="inspector-code">
              {agent.code} · Gen {agent.generation} · {agent.sex}
            </div>
            <div className="inspector-archetype">{agent.personality.archetype}</div>
          </div>
        </div>

        <div className="inspector-kv">
          <span className="inspector-k">Activity</span>
          <span className="inspector-v">{agent.activityLabel}</span>
          <span className="inspector-k">Goal</span>
          <span className="inspector-v">{agent.goalLabel}</span>
          <span className="inspector-k">Mood</span>
          <span className="inspector-v">
            [{agent.expressionKey}] {agent.expressionState}
          </span>
          <span className="inspector-k">Tool</span>
          <span className="inspector-v">{agent.hasTool ? 'Flaked Flint Stone' : 'None'}</span>
          <span className="inspector-k">Carrying</span>
          <span className="inspector-v">{agent.carrying ?? 'nothing'}</span>
          {agent.gestationTimer > 0 && (
            <>
              <span className="inspector-k">Gestation</span>
              <span className="inspector-v">{Math.ceil(agent.gestationTimer)}s</span>
            </>
          )}
        </div>

        {agent.lastUtterance && (
          <div className="inspector-speech-box">
            <div className="inspector-k">Primal Speech</div>
            <div className="inspector-speech-raw">
              &ldquo;{agent.lastUtterance.raw}&rdquo;{' '}
              {agent.lastDecision?.quantity
                ? `(${PROTO_DIGITS[agent.lastDecision.quantity].tally})`
                : ''}
            </div>
            <div className="inspector-speech-tr">{agent.lastUtterance.translation}</div>
          </div>
        )}

        <div className="needs-list">
          <NeedMeter label="Health" value={agent.health} color="#8a9946" />
          <NeedMeter label="Hunger" value={agent.needs.hunger} color="#c9502d" />
          <NeedMeter label="Energy" value={agent.needs.energy} color="#6c7c35" />
          <NeedMeter label="Social" value={agent.needs.social} color="#c49d6e" />
          <NeedMeter label="Safety" value={agent.needs.safety} color="#d9581b" />
          <NeedMeter label="Curiosity" value={agent.needs.curiosity} color="#73999e" />
        </div>
      </div>
    </aside>
  );
};
