import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createEonGame } from './game/createGame';
import { SimulationEngine } from './simulation/core/SimulationEngine';
import { SimulationSnapshot, SimulationSpeed } from './simulation/types';
import { BottomControls } from './ui/BottomControls';
import { CharacterInspectorPanel } from './ui/CharacterInspectorPanel';
import { CharacterListPanel } from './ui/CharacterListPanel';
import { EventLogPanel } from './ui/EventLogPanel';
import { PrimalAtlasModal } from './ui/PrimalAtlasModal';
import { TopBar } from './ui/TopBar';

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine();
  }

  const cameraControlsRef = useRef<{
    focusCave: () => void;
    resetCamera: () => void;
    followAgent: (agentId: string | null) => void;
  } | null>(null);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    engineRef.current!.getSnapshot(),
  );
  const [followAgentId, setFollowAgentId] = useState<string | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const engine = engineRef.current;
    if (!host || !engine) return;

    const game = createEonGame(host, {
      engine,
      onSnapshot: (snap) => setSnapshot(snap),
      onFollowChange: (id) => setFollowAgentId(id),
      registerCameraControls: (controls) => {
        cameraControlsRef.current = controls;
      },
    });

    return () => {
      cameraControlsRef.current = null;
      game.destroy(true);
    };
  }, []);

  const selectedAgent = useMemo(
    () => snapshot.agents.find((a) => a.id === snapshot.selectedAgentId) ?? null,
    [snapshot.agents, snapshot.selectedAgentId],
  );

  const handleSelectAgent = useCallback((agentId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.selectAgent(agentId);
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleFollowAgent = useCallback(
    (agentId: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.selectAgent(agentId);
      const nextFollow = followAgentId === agentId ? null : agentId;
      cameraControlsRef.current?.followAgent(nextFollow);
      setSnapshot(engine.getSnapshot());
    },
    [followAgentId],
  );

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.togglePlay();
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleSetSpeed = useCallback((speed: SimulationSpeed) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSpeed(speed);
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleReset = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.reset();
    cameraControlsRef.current?.resetCamera();
    setSnapshot(engine.getSnapshot());
  }, []);

  return (
    <div className="eon-shell">
      <div ref={hostRef} className="eon-canvas-host" />

      <TopBar
        clock={snapshot.clock}
        population={snapshot.population}
        milestones={snapshot.milestones}
        onFocusCave={() => cameraControlsRef.current?.focusCave()}
        onResetCamera={() => cameraControlsRef.current?.resetCamera()}
        onOpenAtlas={() => setAtlasOpen(true)}
      />

      <CharacterListPanel
        agents={snapshot.agents}
        selectedAgentId={snapshot.selectedAgentId}
        onSelect={handleSelectAgent}
        onFollow={handleFollowAgent}
      />

      <CharacterInspectorPanel
        agent={selectedAgent}
        isFollowing={selectedAgent !== null && followAgentId === selectedAgent.id}
        onToggleFollow={handleFollowAgent}
      />

      <EventLogPanel events={snapshot.events} onSelectActor={handleSelectAgent} />

      <BottomControls
        clock={snapshot.clock}
        onTogglePlay={handleTogglePlay}
        onSetSpeed={handleSetSpeed}
        onReset={handleReset}
      />

      <PrimalAtlasModal open={atlasOpen} onClose={() => setAtlasOpen(false)} />
    </div>
  );
};

export default App;
