import { SimEvent, SimulationClockSnapshot } from '../types';

export type SimEventListener = (event: SimEvent) => void;

export class EventBus {
  private events: SimEvent[] = [];
  private listeners = new Set<SimEventListener>();
  private nextId = 1;
  private maxEvents: number;

  constructor(maxEvents = 140) {
    this.maxEvents = maxEvents;
  }

  subscribe(listener: SimEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(
    clock: SimulationClockSnapshot,
    category: SimEvent['category'],
    message: string,
    actorId?: string,
    actorName?: string,
    targetId?: string,
    importance: 'normal' | 'major' = 'normal',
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
      importance,
      message,
    };
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
    for (const listener of this.listeners) {
      listener(event);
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
