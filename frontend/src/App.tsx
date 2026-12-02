import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createEonGame } from './game/createGame';
import { ViewportRect } from './game/scenes/WorldScene';
import { buildThreeTierDiscoveryReport } from '../../src/simulation/ai/DiscoveryAnalyzer';
import { SimulationEngine } from '../../src/simulation/core/SimulationEngine';
import { SimulationSnapshot, SimulationSpeed } from '../../src/simulation/types';
import { BottomControls } from './ui/BottomControls';
import { CharacterInspectorPanel } from './ui/CharacterInspectorPanel';
import { CharacterListPanel } from './ui/CharacterListPanel';
import { EventLogPanel } from './ui/EventLogPanel';
import { MinimapPanel } from './ui/MinimapPanel';
import { PrimalAtlasModal } from './ui/PrimalAtlasModal';
import { TopBar } from './ui/TopBar';
import { WorldDiscoveryModal } from './ui/WorldDiscoveryModal';

function createRandomSeed(): number {
  return ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
}

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine({
      useServerProxy: true,
      seed: createRandomSeed(),
    });
    engineRef.current.pause();
  }

  const cameraControlsRef = useRef<{
    focusCave: () => void;
    resetCamera: () => void;
    followAgent: (agentId: string | null) => void;
    panToWorld: (wx: number, wy: number) => void;
  } | null>(null);

  const audioControlsRef = useRef<{
    toggleMute: () => boolean;
    isMuted: () => boolean;
  } | null>(null);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    engineRef.current!.getSnapshot(),
  );
  const [viewport, setViewport] = useState<ViewportRect>({ x: 0, y: 0, width: 640, height: 420 });
  const [followAgentId, setFollowAgentId] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(true);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [discoveriesOpen, setDiscoveriesOpen] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const engine = engineRef.current;
    if (!host || !engine) return;

    const game = createEonGame(host, {
      engine,
      onSnapshot: (snap, vp) => {
        setSnapshot(snap);
        if (vp) setViewport(vp);
      },
      onFollowChange: (id) => setFollowAgentId(id),
      registerCameraControls: (controls) => {
        cameraControlsRef.current = controls;
      },
      registerAudioControls: (controls) => {
        audioControlsRef.current = controls;
        setAudioMuted(controls.isMuted());
      },
    });

    return () => {
      cameraControlsRef.current = null;
      audioControlsRef.current = null;
      game.destroy(true);
      engine.dispose();
    };
  }, []);

  const selectedAgent = useMemo(
    () => snapshot.agents.find((a) => a.id === snapshot.selectedAgentId) ?? null,
    [snapshot.agents, snapshot.selectedAgentId],
  );

  const discoverySummary = useMemo(
    () =>
      buildThreeTierDiscoveryReport(
        snapshot.agents,
        snapshot.objects,
        snapshot.selectedAgentId,
      ),
    [snapshot.agents, snapshot.objects, snapshot.selectedAgentId],
  );

  const latestMajorEvent = useMemo(
    () => snapshot.events.find((ev) => ev.importance === 'major') ?? snapshot.events[0] ?? null,
    [snapshot.events],
  );

  const handleSelectAgent = useCallback((agentId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.selectAgent(agentId);
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleFocusAgent = useCallback((agentId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.selectAgent(agentId);
    const ag = engine.getAgents().find((a) => a.id === agentId);
    if (ag) {
      cameraControlsRef.current?.panToWorld(ag.x, ag.y);
    }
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

  const handleNavigateMinimap = useCallback((wx: number, wy: number) => {
    cameraControlsRef.current?.panToWorld(wx, wy);
  }, []);

  const handleStartSimulation = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.play();
    setHasStarted(true);
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.togglePlay();
    if (engine.clock.getStatus() === 'running') {
      setHasStarted(true);
    }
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
    engine.reset(undefined, createRandomSeed());
    engine.pause();
    setHasStarted(false);
    cameraControlsRef.current?.resetCamera();
    setSnapshot(engine.getSnapshot());
  }, []);

  const handleToggleAudio = useCallback(() => {
    if (audioControlsRef.current) {
      const muted = audioControlsRef.current.toggleMute();
      setAudioMuted(muted);
    }
  }, []);

  const brainStatus = engineRef.current.getBrainMetrics();

  return (
    <div className="eon-shell">
      <div ref={hostRef} className="eon-canvas-host" />

      <TopBar
        clock={snapshot.clock}
        population={snapshot.population}
        milestones={snapshot.milestones}
        weather={snapshot.weather}
        totalDiscoveries={discoverySummary.totalUniqueDiscoveries}
        latestMajorEvent={latestMajorEvent}
        audioMuted={audioMuted}
        onSelectActor={handleFocusAgent}
        onToggleAudio={handleToggleAudio}
        onOpenDiscoveries={() => setDiscoveriesOpen(true)}
        onOpenAtlas={() => setAtlasOpen(true)}
        onFocusCave={() => cameraControlsRef.current?.focusCave()}
        onResetCamera={() => cameraControlsRef.current?.resetCamera()}
      />

      <CharacterListPanel
        agents={snapshot.agents}
        selectedAgentId={snapshot.selectedAgentId}
        followAgentId={followAgentId}
        brainStatus={brainStatus}
        onSelect={handleSelectAgent}
        onFollow={handleFollowAgent}
        onFocusAgent={handleFocusAgent}
      />

      <MinimapPanel
        map={engineRef.current.map}
        agents={snapshot.agents}
        wildlife={snapshot.wildlife}
        objects={snapshot.objects}
        selectedAgentId={snapshot.selectedAgentId}
        viewport={viewport}
        onNavigate={handleNavigateMinimap}
      />

      <CharacterInspectorPanel
        agent={selectedAgent}
        allAgents={snapshot.agents}
        weather={snapshot.weather}
        brainStatus={brainStatus}
        isFollowing={selectedAgent !== null && followAgentId === selectedAgent.id}
        onToggleFollow={handleFollowAgent}
        onFocusAgent={handleFocusAgent}
      />

      <EventLogPanel events={snapshot.events} onSelectActor={handleFocusAgent} />

      <BottomControls
        clock={snapshot.clock}
        onTogglePlay={handleTogglePlay}
        onSetSpeed={handleSetSpeed}
        onReset={handleReset}
      />

      {!hasStarted && (
        <div className="eon-start-banner pixel-panel" role="dialog" aria-label="Start simulation">
          <div className="eon-start-title">PRIMORDIA READY</div>
          <div className="eon-start-subtitle">
            {snapshot.agents.length} hominins placed across the valley with zero prior knowledge.
          </div>
          <button
            type="button"
            className="pixel-btn eon-start-btn"
            onClick={handleStartSimulation}
          >
            ▶ Start Simulation
          </button>
        </div>
      )}

      <WorldDiscoveryModal
        open={discoveriesOpen}
        agents={snapshot.agents}
        objects={snapshot.objects}
        selectedAgentId={snapshot.selectedAgentId}
        onClose={() => setDiscoveriesOpen(false)}
      />

      <PrimalAtlasModal
        open={atlasOpen}
        agents={snapshot.agents}
        communicationLog={snapshot.communicationLog}
        onClose={() => setAtlasOpen(false)}
      />
    </div>
  );
};

export default App;
