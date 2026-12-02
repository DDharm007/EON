import React, { useMemo, useState } from 'react';
import { SimEvent, SimEventCategory } from '../../../src/simulation/types';

interface EventLogPanelProps {
  events: readonly SimEvent[];
  onSelectActor: (agentId: string) => void;
}

type FilterTab = 'all' | 'discovery' | 'food' | 'danger' | 'wildlife' | 'social' | 'environment';

const CATEGORY_META: Record<
  SimEventCategory,
  { icon: string; color: string; group: FilterTab }
> = {
  discovery: { icon: '★', color: '#f2a235', group: 'discovery' },
  food: { icon: '❦', color: '#8a9946', group: 'food' },
  danger: { icon: '▲', color: '#e05238', group: 'danger' },
  wildlife: { icon: '🐾', color: '#c49d6e', group: 'wildlife' },
  social: { icon: '◈', color: '#d4a65a', group: 'social' },
  reproduction: { icon: '♥', color: '#e87f46', group: 'social' },
  death: { icon: '✝', color: '#b55248', group: 'danger' },
  exploration: { icon: '⌖', color: '#73999e', group: 'environment' },
  environment: { icon: '☁', color: '#73999e', group: 'environment' },
  resource: { icon: '✦', color: '#8a9946', group: 'food' },
  interaction: { icon: '•', color: '#73999e', group: 'food' },
  movement: { icon: '→', color: '#9e8d71', group: 'environment' },
  system: { icon: '◆', color: '#c49d6e', group: 'all' },
};

const FILTERS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'discovery', label: 'Disc' },
  { id: 'food', label: 'Food' },
  { id: 'danger', label: 'Danger' },
  { id: 'wildlife', label: 'Wild' },
  { id: 'social', label: 'Social' },
  { id: 'environment', label: 'Env' },
];

export const EventLogPanel: React.FC<EventLogPanelProps> = ({ events, onSelectActor }) => {
  const [filter, setFilter] = useState<FilterTab>('all');

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter((ev) => CATEGORY_META[ev.category]?.group === filter);
  }, [events, filter]);

  return (
    <section className="pixel-panel eon-eventlog-panel" aria-label="World event log">
      <div className="panel-header">
        <span>World Log</span>
        <span>{visibleEvents.length}</span>
      </div>

      <div className="event-filter-bar" role="group" aria-label="Filter world events">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`event-filter-btn ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="event-list eon-scroll" role="log" aria-live="polite">
        {visibleEvents.map((ev) => {
          const meta = CATEGORY_META[ev.category] ?? CATEGORY_META.system;
          const isMajor = ev.importance === 'major';
          return (
            <div
              key={ev.id}
              className={`event-item ${isMajor ? 'event-major' : ''}`}
            >
              <span
                className="event-cat-icon"
                style={{ color: meta.color }}
                title={ev.category}
              >
                {meta.icon}
              </span>
              <span className="event-time">[{ev.timeFormatted}]</span>
              {ev.actorId && ev.actorName && ev.message.startsWith(ev.actorName) ? (
                <>
                  <button
                    type="button"
                    className="event-actor-btn"
                    onClick={() => onSelectActor(ev.actorId!)}
                  >
                    {ev.actorName}
                  </button>
                  <span>{ev.message.slice(ev.actorName.length)}</span>
                </>
              ) : (
                <span>{ev.message}</span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
