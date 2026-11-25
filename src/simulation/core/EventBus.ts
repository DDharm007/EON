import { SimEvent, SimulationClockSnapshot } from '../types';

export class EventBus {
  private events: SimEvent[] = [];
  private nextId = 1;
  private maxEvents: number;

  constructor(maxEvents = 140) {
    this.maxEvents = maxEvents;
  }

  emit(
    clock: SimulationClockSnapshot,
    category: SimEvent['category'],
    message: string,
    actorId?: string,
    actorName?: string,
    targetId?: string,
  ): SimEvent {
    const event: SimEvent = {
      id: this.nextId++,
      simSeconds: clock.elapsedSimSeconds,
      day: clock.day,
      timeFormatted: clock.timeFormatted,
      actorId,
      actorName,
      targetId,
      category,
      message,
    };
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
    return event;
  }

  getEvents(): SimEvent[] {
    return this.events;
  }

  clear(): void {
    this.events = [];
    this.nextId = 1;
  }
}
