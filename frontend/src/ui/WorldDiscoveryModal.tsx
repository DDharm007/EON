import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildThreeTierDiscoveryReport,
  DiscoveredEntry,
  DiscoveryCategory,
} from '../../../src/simulation/ai/DiscoveryAnalyzer';
import { AgentState, WorldObjectSnapshot } from '../../../src/simulation/types';

interface WorldDiscoveryModalProps {
  open: boolean;
  agents: readonly AgentState[];
  objects: readonly WorldObjectSnapshot[];
  selectedAgentId: string | null;
  onClose: () => void;
}

type TierTab = 'individual' | 'others' | 'shared';

const CATEGORIES: Array<{ id: DiscoveryCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'plants', label: 'Plants' },
  { id: 'food_sources', label: 'Food Sources' },
  { id: 'animals', label: 'Animals' },
  { id: 'natural_resources', label: 'Resources' },
  { id: 'object_properties', label: 'Properties' },
  { id: 'survival_techniques', label: 'Techniques' },
  { id: 'interactions', label: 'Interactions' },
  { id: 'communication', label: 'Language' },
];

export const WorldDiscoveryModal: React.FC<WorldDiscoveryModalProps> = ({
  open,
  agents,
  objects,
  selectedAgentId,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [tier, setTier] = useState<TierTab>('individual');
  const [category, setCategory] = useState<DiscoveryCategory | 'all'>('all');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const report = useMemo(
    () => buildThreeTierDiscoveryReport(agents, objects, selectedAgentId),
    [agents, objects, selectedAgentId],
  );

  const filterEntries = (list: readonly DiscoveredEntry[]) =>
    category === 'all' ? list : list.filter((e) => e.category === category);

  const renderEntryCard = (entry: DiscoveredEntry) => (
    <div key={entry.key} className={`discovery-card outcome-${entry.outcome}`}>
      <div className="discovery-card-top">
        <strong>{entry.title}</strong>
        <span className="discovery-cat-pill">{entry.category.replace(/_/g, ' ')}</span>
      </div>
      <div className="discovery-card-detail">{entry.detail}</div>
      <div className="discovery-card-meta">
        <span>Trials: {entry.trials}</span>
        <span>Known by: {entry.discoveredByNames.join(', ')}</span>
      </div>
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="world-discovery-title"
      className="pixel-panel atlas-dialog discovery-dialog"
    >
      <div className="panel-header atlas-header">
        <h1 id="world-discovery-title" className="atlas-title">
          World Discoveries · Epistemic Ledger ({report.totalUniqueDiscoveries} Discovered)
        </h1>
        <form method="dialog">
          <button type="submit" className="pixel-btn" autoFocus>
            Close
          </button>
        </form>
      </div>

      <div className="discovery-tier-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tier === 'individual'}
          className={`pixel-btn ${tier === 'individual' ? 'active' : ''}`}
          onClick={() => setTier('individual')}
        >
          1. Individual ({report.selectedAgent?.agentName ?? 'None'}: {report.selectedAgent?.entries.length ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tier === 'others'}
          className={`pixel-btn ${tier === 'others' ? 'active' : ''}`}
          onClick={() => setTier('others')}
        >
          2. Other Agents ({report.otherAgents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tier === 'shared'}
          className={`pixel-btn ${tier === 'shared' ? 'active' : ''}`}
          onClick={() => setTier('shared')}
        >
          3. Shared Group ({report.sharedKnowledge.length})
        </button>
      </div>

      <div className="discovery-cat-bar">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`event-filter-btn ${category === c.id ? 'active' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="atlas-body eon-scroll">
        {tier === 'individual' && (
          <section className="atlas-section">
            <h2 className="atlas-h2">
              {report.selectedAgent?.agentName ?? 'Selected Agent'}&apos;s Personal Discoveries
            </h2>
            <p className="discovery-note">
              Only experiences directly tested or observed by this individual. Undiscovered world items remain hidden.
            </p>
            {(() => {
              const items = filterEntries(report.selectedAgent?.entries ?? []);
              if (items.length === 0) {
                return (
                  <div className="discovery-empty">
                    No discoveries recorded in this category yet — this agent must explore and experiment first.
                  </div>
                );
              }
              return <div className="discovery-grid">{items.map(renderEntryCard)}</div>;
            })()}
          </section>
        )}

        {tier === 'others' && (
          <div className="discovery-others-stack">
            {report.otherAgents.length === 0 ? (
              <section className="atlas-section">
                <div className="discovery-empty">No other living agents in the valley.</div>
              </section>
            ) : (
              report.otherAgents.map((prof) => {
                const items = filterEntries(prof.entries);
                return (
                  <section key={prof.agentId} className="atlas-section">
                    <h2 className="atlas-h2">
                      {prof.agentName} · {prof.entries.length} insights · {prof.biomeCount} biomes · {prof.wordCount} words
                    </h2>
                    {items.length === 0 ? (
                      <div className="discovery-empty">No discoveries in this category yet.</div>
                    ) : (
                      <div className="discovery-grid">{items.map(renderEntryCard)}</div>
                    )}
                  </section>
                );
              })
            )}
          </div>
        )}

        {tier === 'shared' && (
          <section className="atlas-section">
            <h2 className="atlas-h2">Shared Group Knowledge (Verified by 2+ Agents or Proto-Words)</h2>
            <p className="discovery-note">
              Knowledge does not teleport globally — items appear here only after multiple agents discover or teach them.
            </p>
            {(() => {
              const items = filterEntries(report.sharedKnowledge);
              if (items.length === 0) {
                return (
                  <div className="discovery-empty">
                    No shared group knowledge yet — discoveries are still isolated to individuals.
                  </div>
                );
              }
              return <div className="discovery-grid">{items.map(renderEntryCard)}</div>;
            })()}
          </section>
        )}
      </div>
    </dialog>
  );
};
