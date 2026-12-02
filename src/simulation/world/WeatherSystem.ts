import { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/SeededRandom';
import { DayPhase, SimulationClockSnapshot, WeatherKind, WeatherSnapshot } from '../types';

const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: 'Clear Skies',
  windy: 'Breezy Wind',
  rain: 'Steady Rain',
  storm: 'Prehistoric Storm',
};

export function computeDayPhase(hourFloat: number): DayPhase {
  if (hourFloat >= 5 && hourFloat < 7.5) return 'Dawn';
  if (hourFloat >= 7.5 && hourFloat < 12) return 'Morning';
  if (hourFloat >= 12 && hourFloat < 17.5) return 'Afternoon';
  if (hourFloat >= 17.5 && hourFloat < 20) return 'Sunset';
  return 'Night';
}

export class WeatherSystem {
  private kind: WeatherKind = 'clear';
  private intensity = 0.1;
  private targetIntensity = 0.1;
  private windStrength = 0.2;
  private targetWind = 0.2;
  private windAngle = 0.35;
  private stateTimer = 110;
  private lightningFlash = 0;
  private lightningCooldown = 14;

  reset(rng: SeededRandom): void {
    this.kind = 'clear';
    this.intensity = 0.1;
    this.targetIntensity = 0.1;
    this.windStrength = 0.2;
    this.targetWind = 0.2;
    this.windAngle = rng.range(0.15, 0.7);
    this.stateTimer = rng.range(95, 160);
    this.lightningFlash = 0;
    this.lightningCooldown = 12;
  }

  update(
    dt: number,
    rng: SeededRandom,
    clock: SimulationClockSnapshot,
    eventBus: EventBus,
  ): void {
    this.stateTimer -= dt;

    if (this.stateTimer <= 0) {
      const prev = this.kind;
      const roll = rng.next();
      if (this.kind === 'clear') {
        this.kind = roll < 0.5 ? 'windy' : roll < 0.85 ? 'rain' : 'clear';
      } else if (this.kind === 'windy') {
        this.kind = roll < 0.4 ? 'clear' : roll < 0.8 ? 'rain' : 'storm';
      } else if (this.kind === 'rain') {
        this.kind = roll < 0.45 ? 'clear' : roll < 0.72 ? 'windy' : 'storm';
      } else {
        this.kind = roll < 0.55 ? 'rain' : 'windy';
      }

      this.stateTimer =
        this.kind === 'storm'
          ? rng.range(45, 80)
          : this.kind === 'rain'
            ? rng.range(65, 115)
            : rng.range(90, 175);

      if (this.kind === 'clear') {
        this.targetIntensity = 0.05;
        this.targetWind = rng.range(0.12, 0.26);
      } else if (this.kind === 'windy') {
        this.targetIntensity = 0.35;
        this.targetWind = rng.range(0.55, 0.82);
        this.windAngle = rng.range(0.15, 0.85);
      } else if (this.kind === 'rain') {
        this.targetIntensity = rng.range(0.55, 0.78);
        this.targetWind = rng.range(0.35, 0.6);
      } else {
        this.targetIntensity = rng.range(0.85, 1.0);
        this.targetWind = rng.range(0.82, 1.0);
      }

      if (prev !== this.kind) {
        const msg =
          this.kind === 'storm'
            ? 'Dark thunderheads gather over the valley as a storm breaks!'
            : this.kind === 'rain'
              ? 'Warm rain begins pattering across the forest canopy and river.'
              : this.kind === 'windy'
                ? 'Strong valley winds rustle the ferns and tall grass.'
                : 'The skies clear above the valley.';
        eventBus.emit(
          clock,
          'environment',
          msg,
          undefined,
          undefined,
          undefined,
          this.kind === 'storm' ? 'major' : 'normal',
        );
      }
    }

    const lerp = Math.min(1, dt * 0.35);
    this.intensity += (this.targetIntensity - this.intensity) * lerp;
    this.windStrength += (this.targetWind - this.windStrength) * lerp;

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
    }
    if (this.kind === 'storm') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = rng.range(8, 22);
        this.lightningFlash = 0.85;
      }
    }
  }

  getKind(): WeatherKind {
    return this.kind;
  }

  getSnapshot(clock: SimulationClockSnapshot): WeatherSnapshot {
    const hourFloat = clock.hour + clock.minute / 60;
    return {
      kind: this.kind,
      label: WEATHER_LABELS[this.kind],
      intensity: this.intensity,
      windStrength: this.windStrength,
      windAngle: this.windAngle,
      lightningFlash: this.lightningFlash,
      dayPhase: computeDayPhase(hourFloat),
    };
  }
}
