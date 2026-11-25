import { SimulationClockSnapshot, SimulationSpeed, SimulationStatus } from '../types';

export const DEFAULT_SIMULATION_DURATION_SECONDS = 1800; // 30 minutes real-time at 1x

export class SimulationClock {
  private elapsedSimSeconds = 0;
  private maxDurationSeconds: number;
  private speed: SimulationSpeed = 1;
  private status: SimulationStatus = 'running';

  constructor(maxDurationSeconds: number = DEFAULT_SIMULATION_DURATION_SECONDS) {
    this.maxDurationSeconds = Math.max(10, maxDurationSeconds);
  }

  advance(simDeltaSeconds: number): boolean {
    if (this.status !== 'running' || simDeltaSeconds <= 0) {
      return false;
    }

    this.elapsedSimSeconds += simDeltaSeconds;
    if (this.elapsedSimSeconds >= this.maxDurationSeconds - 1e-6) {
      this.elapsedSimSeconds = this.maxDurationSeconds;
      this.status = 'completed';
      return true;
    }
    return false;
  }

  play(): void {
    if (this.status === 'paused') {
      this.status = 'running';
    }
  }

  pause(): void {
    if (this.status === 'running') {
      this.status = 'paused';
    }
  }

  resume(): void {
    this.play();
  }

  togglePlay(): void {
    if (this.status === 'running') {
      this.pause();
    } else if (this.status === 'paused') {
      this.resume();
    }
  }

  setSpeed(speed: SimulationSpeed): void {
    this.speed = speed;
  }

  reset(maxDurationSeconds?: number): void {
    if (maxDurationSeconds !== undefined) {
      this.maxDurationSeconds = Math.max(10, maxDurationSeconds);
    }
    this.elapsedSimSeconds = 0;
    this.status = 'running';
  }

  getSpeed(): SimulationSpeed {
    return this.speed;
  }

  getStatus(): SimulationStatus {
    return this.status;
  }

  getElapsedSeconds(): number {
    return this.elapsedSimSeconds;
  }

  getMaxDurationSeconds(): number {
    return this.maxDurationSeconds;
  }

  /**
   * Maps simulation seconds to in-world prehistoric time.
   * Starts at Day 1, 06:00. 1 real-time minute (60 sim seconds) = 1 in-game hour.
   * Over a 30-minute simulation, the tribe experiences 30 in-world hours (dawn -> dusk -> night -> next midday).
   */
  getSnapshot(): SimulationClockSnapshot {
    const startMinutes = 6 * 60;
    const totalGameMinutes = startMinutes + this.elapsedSimSeconds;
    const day = Math.floor(totalGameMinutes / (24 * 60)) + 1;
    const minuteOfDay = Math.floor(totalGameMinutes) % (24 * 60);
    const hour = Math.floor(minuteOfDay / 60);
    const minute = minuteOfDay % 60;
    const timeFormatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const remainingSimSeconds = Math.max(0, this.maxDurationSeconds - this.elapsedSimSeconds);
    const progressRatio = Math.min(1, this.elapsedSimSeconds / this.maxDurationSeconds);

    return {
      day,
      hour,
      minute,
      timeFormatted,
      timeOfDayNormalized: minuteOfDay / (24 * 60),
      elapsedSimSeconds: this.elapsedSimSeconds,
      maxDurationSeconds: this.maxDurationSeconds,
      remainingSimSeconds,
      progressRatio,
      speed: this.speed,
      status: this.status,
    };
  }
}
