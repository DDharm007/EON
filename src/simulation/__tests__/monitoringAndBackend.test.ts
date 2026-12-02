import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FinalExperimentDossier } from '../../../backend/PersistentEventStore';
import { computeExperimentStats, selectSignificantEvents } from '../../../backend/ReportGenerator';
import { SimulationBackendService } from '../../../backend/SimulationBackendServer';
import type { MonitorObservationType } from '../monitoring/types';
import { ResilientAIProvider } from '../ai/AIProvider';
import { HybridAgentBrain } from '../ai/HybridAgentBrain';
import { SimulationEngine } from '../core/SimulationEngine';
import { InteractionSystem } from '../interactions/InteractionSystem';
import { buildAgentObservationInput } from '../monitoring/MonitoringRegistry';
import { TILE_SIZE } from '../world/WorldMap';

describe('EON 1-to-1 Individual Monitoring, Lineage & Persistent Backend Integration', () => {
  it('assigns exactly one dedicated isolated monitor per initial agent and per dynamically born offspring without ID reuse', () => {
    const engine = new SimulationEngine({ maxDurationSeconds: 1800, seed: 4021, initialPopulation: 2 });
    const [kai, ara] = engine.getAgents();

    // 1. Initial 1-to-1 mapping
    const initReport = engine.getMonitoringReport();
    expect(initReport.totalAgentsTracked).toBe(2);
    expect(initReport.totalMonitorsCreated).toBe(2);
    expect(initReport.oneToOneMappingsValid).toBe(true);
    expect(initReport.agentToMonitorMap).toEqual({
      kai: 'mon-kai',
      ara: 'mon-ara',
    });

    // 2. Reproduction creates unique persistent offspring ID & automatic 1:1 monitor without restarting
    const interactions = new InteractionSystem();
    kai.x = 24 * TILE_SIZE;
    kai.y = 22 * TILE_SIZE;
    ara.x = kai.x + 18;
    ara.y = kai.y;
    kai.activity = 'reproduce';
    kai.targetAgentId = ara.id;
    kai.actionDuration = 4.5;
    kai.phase = 'acting';
    const ctx = {
      agents: [...engine.getAgents()],
      objects: [...engine.getObjects()],
      wildlife: engine.wildlife,
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      eventBus: engine.eventBus,
      clock: engine.clock.getSnapshot(),
      rng: (engine as unknown as { rng: never }).rng,
    };
    interactions.beginAction(kai, ctx);
    interactions.completeAction(kai, ctx);
    expect(ara.gestationTimer).toBe(36);
    expect(ara.gestationPartnerId).toBe('kai');

    // Step past gestation -> child 1 born automatically
    engine.stepSimSeconds(37);
    const afterBirth1 = engine.getAgents();
    expect(afterBirth1.length).toBe(3);
    const child1 = afterBirth1.find((a) => a.id !== 'kai' && a.id !== 'ara')!;
    expect(child1.motherId).toBe('ara');
    expect(child1.fatherId).toBe('kai');

    const reportAfterBirth1 = engine.getMonitoringReport();
    expect(reportAfterBirth1.totalAgentsTracked).toBe(3);
    expect(reportAfterBirth1.totalMonitorsCreated).toBe(3);
    expect(reportAfterBirth1.oneToOneMappingsValid).toBe(true);
    expect(reportAfterBirth1.agentToMonitorMap[child1.id]).toBe(`mon-${child1.id}`);

    // 3. Even if child1 dies, its monitor preserves history and a later newborn NEVER reuses child1.id
    child1.needs.hunger = 100;
    child1.health = 0.5;
    engine.stepSimSeconds(1.0);
    expect(engine.getAgents().some((a) => a.id === child1.id)).toBe(false);

    const preservedDossier = engine.monitors.getMonitorForAgent(child1.id)!.exportDossier();
    expect(preservedDossier.status).toBe('preserved_deceased');
    expect(preservedDossier.deathCause).toBe('starvation');
    expect(preservedDossier.records.length).toBeGreaterThanOrEqual(2);

    // Trigger second birth
    ara.reproduceCooldown = 0;
    kai.reproduceCooldown = 0;
    kai.x = 24 * TILE_SIZE;
    kai.y = 22 * TILE_SIZE;
    ara.x = kai.x + 18;
    ara.y = kai.y;
    kai.activity = 'reproduce';
    kai.targetAgentId = ara.id;
    interactions.beginAction(kai, { ...ctx, agents: [...engine.getAgents()], clock: engine.clock.getSnapshot() });
    interactions.completeAction(kai, { ...ctx, agents: [...engine.getAgents()], clock: engine.clock.getSnapshot() });
    engine.stepSimSeconds(37);

    const child2 = engine.getAgents().find((a) => a.id !== 'kai' && a.id !== 'ara')!;
    expect(child2.id).not.toBe(child1.id);
    const reportAfterBirth2 = engine.getMonitoringReport();
    expect(reportAfterBirth2.totalMonitorsCreated).toBe(4);
    expect(reportAfterBirth2.preservedDeceasedMonitors).toBe(1);
    expect(reportAfterBirth2.activeMonitors).toBe(3);
    expect(reportAfterBirth2.oneToOneMappingsValid).toBe(true);
  });

  it('enforces strict isolation on each AgentMonitor and never alters deterministic simulation state', () => {
    const engineA = new SimulationEngine({ maxDurationSeconds: 300, seed: 5511, initialPopulation: 2 });
    const engineB = new SimulationEngine({ maxDurationSeconds: 300, seed: 5511, initialPopulation: 2 });

    const kaiMonitor = engineA.monitors.getMonitorForAgent('kai')!;
    const araState = engineA.getAgents().find((a) => a.id === 'ara')!;
    const araObs = buildAgentObservationInput(araState, 'forest_clearing');

    // Cross-agent state injection MUST be rejected
    expect(() =>
      kaiMonitor.observeTick(araObs, 5, 1, '06:05', new Date().toISOString()),
    ).toThrow(/Monitor isolation violation/);

    // Cross-agent unrelated event MUST be rejected
    expect(() =>
      kaiMonitor.observeEvent(
        {
          id: 999,
          simSeconds: 5,
          day: 1,
          timeFormatted: '06:05',
          actorId: 'ara',
          actorName: 'Ara',
          targetId: 'berry-1',
          category: 'food',
          message: 'Ara ate fruit',
        },
        new Date().toISOString(),
      ),
    ).toThrow(/Monitor isolation violation/);

    expect(kaiMonitor.exportDossier().isolationViolationsRejected).toBe(2);

    // Determinism & non-interference check: identical seeds produce identical simulation state
    engineA.setSpeed(5);
    engineB.setSpeed(5);
    for (let i = 0; i < 200; i++) {
      engineA.stepFrame(0.1);
      engineB.stepFrame(0.1);
    }

    const snapA = engineA.getSnapshot();
    const snapB = engineB.getSnapshot();
    expect(snapA.agents.map((a) => ({ id: a.id, x: a.x, y: a.y, health: a.health, needs: a.needs }))).toEqual(
      snapB.agents.map((a) => ({ id: a.id, x: a.x, y: a.y, health: a.health, needs: a.needs })),
    );
    expect(snapA.milestones).toEqual(snapB.milestones);
  });

  it('keeps src/simulation free of Phaser, React, and Node fs/http imports', () => {
    const simDir = path.resolve(process.cwd(), 'src/simulation');
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const out: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== '__tests__') out.push(...walk(full));
        } else if (e.name.endsWith('.ts')) {
          out.push(full);
        }
      }
      return out;
    };

    for (const file of walk(simDir)) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src).not.toMatch(/from\s+['"](phaser|react|node:fs|node:http|fs|http)['"]/);
    }
  });

  it('stops futile LLM calls cleanly when /api/brain capabilities report no external keys', async () => {
    let postCalls = 0;
    const provider = new ResilientAIProvider(
      {
        provider: 'server-proxy',
        upstreamProvider: 'gemini',
        model: 'gemini-2.5-flash-lite',
        endpoint: '/api/brain',
        maxRetries: 0,
      },
      async () => {
        postCalls += 1;
        return { status: 400, bodyText: JSON.stringify({ error: 'Provider not configured' }) };
      },
    );

    const hybrid = new HybridAgentBrain(provider);
    (hybrid as unknown as { capabilitiesProbed: boolean; capabilities: Record<string, unknown> }).capabilitiesProbed = true;
    (hybrid as unknown as { capabilities: Record<string, unknown> }).capabilities = {
      hasGemini: false,
      hasCloudflareAi: false,
      hasGroq: false,
      hasOpenRouter: false,
      geminiModels: [],
    };

    const engine = new SimulationEngine({ maxDurationSeconds: 120, seed: 101, useServerProxy: true }, hybrid);
    const [kai] = engine.getAgents();
    const plan = hybrid.decideNextAction(kai, {
      agents: engine.getAgents(),
      objects: engine.getObjects(),
      wildlife: engine.wildlife.getAnimals(),
      milestones: engine.getSnapshot().milestones,
      map: engine.map,
      rng: (engine as unknown as { rng: never }).rng,
      isNight: false,
      simSeconds: 1,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(plan.activity).toBeDefined();
    expect(postCalls).toBe(0);
    hybrid.dispose();
  });

  it('persists events, per-agent monitor logs, checkpoints, and Kerovin reports end-to-end via SimulationBackendService', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'eon-backend-test-'));
    const runDir = path.join(tmpRoot, 'run');
    const reportDir = path.join(tmpRoot, 'reports');
    const service = new SimulationBackendService();

    try {
      const result = await service.runExperiment({
        durationRealSeconds: 2,
        speed: 10,
        seed: 4021,
        initialPopulation: 2,
        runDir,
        reportDir,
      });

      expect(fs.existsSync(path.join(runDir, 'events.jsonl'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'monitor-records.jsonl'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'final-dossier.json'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'monitors', 'mon-kai.jsonl'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'monitors', 'mon-ara.jsonl'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'checkpoints', 'checkpoint-00m.json'))).toBe(true);
      expect(fs.existsSync(path.join(runDir, 'checkpoints', 'checkpoint-30m.json'))).toBe(true);
      expect(fs.existsSync(result.markdownPath)).toBe(true);
      expect(fs.existsSync(result.htmlPath)).toBe(true);
      expect(fs.existsSync(result.summaryJsonPath)).toBe(true);

      const md = fs.readFileSync(result.markdownPath, 'utf8');
      expect(md).toContain('## A. Experiment Overview');
      expect(md).toContain('## F. Monitoring System Performance');
      expect(md).toContain('## J. Limitations');
      expect(md).toContain('Not measured');
      expect(result.dossier.monitoringReport.oneToOneMappingsValid).toBe(true);

      // Verify wildlife maulings + full-timeline milestone selection without double counting
      const baseStats = computeExperimentStats(result.dossier);
      const patched = JSON.parse(JSON.stringify(result.dossier)) as FinalExperimentDossier;
      const firstMonitor = patched.monitoringReport.dossiers[0];
      firstMonitor.counters.maulingsReceived += 1;

      const makeRecord = (
        sequence: number,
        simSeconds: number,
        eventType: MonitorObservationType,
        description: string,
        outcome: string,
      ) => ({
        sequence,
        simSeconds,
        day: 1,
        timeFormatted: '06:02',
        realTimestamp: '2026-12-02T00:00:00.000Z',
        agentId: firstMonitor.agentId,
        agentName: firstMonitor.agentName,
        monitorId: firstMonitor.monitorId,
        eventType,
        description,
        involvedAgentIds: [firstMonitor.agentId],
        beforeState: null,
        afterState: null,
        outcome,
      });

      firstMonitor.records.push(
        makeRecord(9001, 120, 'conflict_event', `${firstMonitor.agentName} suffered predator mauling.`, 'mauled'),
        makeRecord(9002, 240, 'conflict_event', `${firstMonitor.agentName} was mauled by a cave hyena!`, 'danger'),
      );
      for (let i = 0; i < 95; i += 1) {
        firstMonitor.records.push(
          makeRecord(9100 + i, 5 + i * 0.5, 'discovery_made', `Discovery sample #${i}`, 'discovered'),
        );
      }
      firstMonitor.records.push(
        makeRecord(9999, 1750, 'agent_born', 'Late newborn appeared without truncation.', 'born'),
      );
      patched.finalSnapshot.clock.elapsedSimSeconds = 1800;

      const recomputed = computeExperimentStats(patched);
      expect(recomputed.totalMaulingsReceived).toBe(baseStats.totalMaulingsReceived + 2);
      const timeline = selectSignificantEvents(patched);
      expect(timeline.some((e) => e.sequence === 9999)).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 15000);
});
