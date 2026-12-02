import React, { useState } from 'react';
import { SimulationClockSnapshot, SimulationSpeed } from '../../../src/simulation/types';

interface BottomControlsProps {
  clock: SimulationClockSnapshot;
  onTogglePlay: () => void;
  onSetSpeed: (speed: SimulationSpeed) => void;
  onReset: () => void;
}

const SPEEDS: readonly SimulationSpeed[] = [1, 2, 5, 10];

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  clock,
  onTogglePlay,
  onSetSpeed,
  onReset,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const isRunning = clock.status === 'running';
  const playLabel =
    clock.status === 'completed'
      ? 'Done'
      : isRunning
        ? 'Pause'
        : clock.elapsedSimSeconds === 0
          ? 'Start'
          : 'Play';

  return (
    <footer className="pixel-panel eon-bottom-bar" aria-label="Simulation controls">
      <button
        type="button"
        className={`pixel-btn ${isRunning ? 'active' : ''}`}
        onClick={onTogglePlay}
        disabled={clock.status === 'completed'}
      >
        {playLabel}
      </button>

      <div className="speed-group" role="group" aria-label="Simulation speed">
        {SPEEDS.map((spd) => (
          <button
            key={spd}
            type="button"
            className={`pixel-btn ${clock.speed === spd ? 'active' : ''}`}
            onClick={() => onSetSpeed(spd)}
          >
            {spd}x
          </button>
        ))}
      </div>

      {!confirmingReset ? (
        <button
          type="button"
          className="pixel-btn"
          onClick={() => setConfirmingReset(true)}
        >
          Reset
        </button>
      ) : (
        <div className="reset-confirm-group">
          <span className="reset-confirm-label">Reset?</span>
          <button
            type="button"
            className="pixel-btn btn-danger"
            onClick={() => {
              setConfirmingReset(false);
              onReset();
            }}
          >
            Yes
          </button>
          <button
            type="button"
            className="pixel-btn"
            onClick={() => setConfirmingReset(false)}
          >
            No
          </button>
        </div>
      )}

      <div className="timer-box">
        <span>
          {formatDuration(clock.elapsedSimSeconds)} / {formatDuration(clock.maxDurationSeconds)}
        </span>
        <div className="timer-progress" title={`Simulation timeline (${Math.round(clock.progressRatio * 100)}%)`}>
          <div
            className="timer-progress-fill"
            style={{ width: `${Math.round(clock.progressRatio * 100)}%` }}
          />
        </div>
        <span className="timer-world-clock">
          D{clock.day} {clock.timeFormatted}
        </span>
      </div>

      <span className="controls-hint">WASD/Drag: Pan · Wheel: Zoom</span>
    </footer>
  );
};
