import React from 'react';
import { SimulationClockSnapshot, TribeMilestones } from '../simulation/types';

interface TopBarProps {
  clock: SimulationClockSnapshot;
  population: number;
  milestones: TribeMilestones;
  onFocusCave: () => void;
  onResetCamera: () => void;
  onOpenAtlas: () => void;
}

const RITE_LABELS = {
  abandon: 'Leave Body',
  scavenger_offering: 'Scavengers',
  burial: 'Burial',
} as const;

export const TopBar: React.FC<TopBarProps> = ({
  clock,
  population,
  milestones,
  onFocusCave,
  onResetCamera,
  onOpenAtlas,
}) => {
  return (
    <header className="eon-topbar">
      <div className="pixel-panel eon-topbar-inner">
        <div className="eon-brand">
          <span className="eon-logo-mark">EON</span>
          <span className="eon-subtitle">Dawn of Hominins</span>
        </div>

        <div className="eon-top-stats">
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Day</span>
            <strong>{clock.day}</strong>
          </div>
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Time</span>
            <strong>{clock.timeFormatted}</strong>
          </div>
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Pop</span>
            <strong>{population}</strong>
          </div>
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Tools</span>
            <strong>{milestones.toolsCrafted}</strong>
          </div>
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Rite</span>
            <strong>{RITE_LABELS[milestones.funeraryStage]}</strong>
          </div>
          <span className={`status-badge ${clock.status}`}>{clock.status}</span>
        </div>

        <div className="eon-top-actions">
          <button type="button" className="pixel-btn" onClick={onOpenAtlas}>
            Tongue Atlas
          </button>
          <button type="button" className="pixel-btn" onClick={onFocusCave}>
            Focus Cave
          </button>
          <button type="button" className="pixel-btn" onClick={onResetCamera}>
            Reset View
          </button>
        </div>
      </div>
    </header>
  );
};
