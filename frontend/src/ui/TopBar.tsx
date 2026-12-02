import React from 'react';
import {
  SimEvent,
  SimulationClockSnapshot,
  TribeMilestones,
  WeatherSnapshot,
} from '../../../src/simulation/types';

interface TopBarProps {
  clock: SimulationClockSnapshot;
  population: number;
  milestones: TribeMilestones;
  weather: WeatherSnapshot;
  totalDiscoveries: number;
  latestMajorEvent: SimEvent | null;
  audioMuted: boolean;
  onSelectActor: (agentId: string) => void;
  onToggleAudio: () => void;
  onOpenDiscoveries: () => void;
  onOpenAtlas: () => void;
  onFocusCave: () => void;
  onResetCamera: () => void;
}

const WEATHER_ICONS: Record<WeatherSnapshot['kind'], string> = {
  clear: '☀',
  windy: '〰',
  rain: '☂',
  storm: '⚡',
};

export const TopBar: React.FC<TopBarProps> = ({
  clock,
  population,
  milestones,
  weather,
  totalDiscoveries,
  latestMajorEvent,
  audioMuted,
  onSelectActor,
  onToggleAudio,
  onOpenDiscoveries,
  onOpenAtlas,
  onFocusCave,
  onResetCamera,
}) => {
  return (
    <header className="eon-topbar">
      <div className="pixel-panel eon-topbar-inner">
        <div className="eon-brand">
          <span className="eon-logo-mark">PRIMORDIA</span>
          <span className="eon-subtitle">EON</span>
        </div>

        <div className="eon-top-stats">
          <div className="eon-stat-chip">
            <span className="eon-stat-label">Day</span>
            <strong>{clock.day}</strong>
          </div>
          <div className="eon-stat-chip">
            <span className="eon-stat-label">{weather.dayPhase}</span>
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
          <div className={`eon-stat-chip weather-chip weather-${weather.kind}`} title={weather.label}>
            <span aria-hidden="true">{WEATHER_ICONS[weather.kind]}</span>
            <strong>{weather.kind.toUpperCase()}</strong>
          </div>
          <span className={`status-badge ${clock.status}`}>
            {clock.status} · {clock.speed}x
          </span>
        </div>

        {latestMajorEvent && (
          <div className="eon-alert-ticker" title={latestMajorEvent.message}>
            <span className="eon-alert-dot" aria-hidden="true">!</span>
            {latestMajorEvent.actorId ? (
              <button
                type="button"
                className="eon-alert-btn"
                onClick={() => onSelectActor(latestMajorEvent.actorId!)}
              >
                {latestMajorEvent.message}
              </button>
            ) : (
              <span className="eon-alert-text">{latestMajorEvent.message}</span>
            )}
          </div>
        )}

        <div className="eon-top-actions">
          <button type="button" className="pixel-btn" onClick={onOpenDiscoveries}>
            Discoveries ({totalDiscoveries})
          </button>
          <button type="button" className="pixel-btn" onClick={onOpenAtlas}>
            Tongue Atlas
          </button>
          <button
            type="button"
            className={`pixel-btn ${!audioMuted ? 'active' : ''}`}
            onClick={onToggleAudio}
            title={audioMuted ? 'Enable ambient nature audio' : 'Mute ambient nature audio'}
          >
            {audioMuted ? 'Sound Off' : 'Sound On'}
          </button>
          <button type="button" className="pixel-btn" onClick={onFocusCave}>
            Cave
          </button>
          <button type="button" className="pixel-btn" onClick={onResetCamera}>
            Reset View
          </button>
        </div>
      </div>
    </header>
  );
};
