import React from 'react';
import { SimEvent } from '../simulation/types';

interface EventLogPanelProps {
  events: readonly SimEvent[];
  onSelectActor: (agentId: string) => void;
}

export const EventLogPanel: React.FC<EventLogPanelProps> = ({ events, onSelectActor }) => {
  return (
    <section
      className="pixel-panel eon-eventlog-panel"
      aria-label="World event log"
    >
      <div className="panel-header">
        <span>World Log</span>
        <span>{events.length}</span>
      </div>
      <div className="event-list eon-scroll" role="log" aria-live="polite">
        {events.map((ev) => (
          <div key={ev.id} className="event-item">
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
        ))}
      </div>
    </section>
  );
};
