import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import brainHandler from './api/brain';
import { probeServerBrainCapabilities, type ServerBrainCapabilities } from '../src/simulation/ai/AIProvider';
import { FIXED_DT, SimulationEngine } from '../src/simulation/core/SimulationEngine';
import type { SimulationSpeed } from '../src/simulation/types';
import {
  PersistentEventStore,
  type CheckpointSnapshot,
  type ExperimentRunMetadata,
  type FinalExperimentDossier,
} from './PersistentEventStore';
import { writeKerovinReports } from './ReportGenerator';

export interface BackendSimulationOptions {
  durationRealSeconds?: number;
  speed?: SimulationSpeed;
  seed?: number;
  initialPopulation?: number;
  runDir?: string;
  reportDir?: string;
  port?: number;
  useServerProxy?: boolean;
  onCheckpoint?: (checkpoint: CheckpointSnapshot) => void;
}

function loadDotEnvNonDestructive(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    const value = m[2].trim().replace(/^['"]|['"]$/g, '');
    if (value && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export class SimulationBackendService {
  private server: http.Server | null = null;
  private engine: SimulationEngine | null = null;
  private store: PersistentEventStore | null = null;
  private port = 0;

  getPort(): number {
    return this.port;
  }

  getEngine(): SimulationEngine | null {
    return this.engine;
  }

  getStore(): PersistentEventStore | null {
    return this.store;
  }

  async runExperiment(options: BackendSimulationOptions = {}): Promise<{
    dossier: FinalExperimentDossier;
    markdownPath: string;
    htmlPath: string;
    summaryJsonPath: string;
    runDir: string;
  }> {
    loadDotEnvNonDestructive();

    const durationRealSeconds = Math.max(1, options.durationRealSeconds ?? 1800);
    const speed: SimulationSpeed = options.speed ?? 1;
    const seed = options.seed ?? 4021;
    const initialPopulation = options.initialPopulation ?? 2;
    const maxSimDuration = Math.max(10, Math.round(durationRealSeconds * speed));
    const runId = `eon-run-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    const runDir = path.resolve(options.runDir ?? path.join('runs', runId));
    const reportDir = path.resolve(options.reportDir ?? 'reports');

    const store = new PersistentEventStore(runDir, Date.now());
    this.store = store;

    await this.startHttpServer(options.port ?? 0);
    const brainEndpoint = `http://127.0.0.1:${this.port}/api/brain`;
    const brainCapabilities: ServerBrainCapabilities | null =
      await probeServerBrainCapabilities(brainEndpoint, 2500);

    const engine = new SimulationEngine({
      maxDurationSeconds: maxSimDuration,
      seed,
      initialPopulation,
      useServerProxy: options.useServerProxy ?? true,
      aiEndpoint: brainEndpoint,
    });
    engine.setSpeed(speed);
    this.engine = engine;

    const metadata: ExperimentRunMetadata = {
      runId,
      startedAtIso: new Date().toISOString(),
      plannedDurationRealSeconds: durationRealSeconds,
      speed,
      seed,
      initialPopulation,
      endpointUrl: brainEndpoint,
      brainCapabilities,
    };

    // Persist initial monitor records already emitted at 00:00
    const initialReport = engine.getMonitoringReport();
    for (const d of initialReport.dossiers) {
      for (const rec of d.records) {
        store.appendMonitorRecord(rec);
      }
    }
    for (const ev of [...engine.eventBus.getEvents()].reverse()) {
      const monitorId = ev.actorId ? engine.monitors.getMonitorIdForAgent(ev.actorId) ?? null : null;
      const actor = ev.actorId ? engine.getAgents().find((a) => a.id === ev.actorId) : undefined;
      store.appendSimEvent(ev, monitorId, actor);
    }

    const unsubMonitor = engine.monitors.subscribeRecords((rec) => {
      store.appendMonitorRecord(rec);
    });
    const unsubEvents = engine.eventBus.subscribe((ev) => {
      const monitorId = ev.actorId ? engine.monitors.getMonitorIdForAgent(ev.actorId) ?? null : null;
      const actor = ev.actorId ? engine.getAgents().find((a) => a.id === ev.actorId) : undefined;
      store.appendSimEvent(ev, monitorId, actor);
    });
    const unsubComms = engine.subscribeCommunications((comm) => {
      store.appendCommunication(comm, engine.monitors.getMonitorIdForAgent(comm.speakerId) ?? null);
    });

    // Save initial 00:00 checkpoint
    const cp0 = store.saveCheckpoint(0, 0, engine.getSnapshot(), engine.getMonitoringReport());
    options.onCheckpoint?.(cp0);

    const checkpointMinutes = [5, 10, 15, 20, 25, 30];
    let nextCpIdx = 0;

    const startWallMs = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const elapsedRealSec = (performance.now() - startWallMs) / 1000;
        const targetSimSec = Math.min(maxSimDuration, elapsedRealSec * speed);
        const curSimSec = engine.clock.getElapsedSeconds();
        const deltaSim = targetSimSec - curSimSec;

        if (deltaSim >= FIXED_DT && engine.clock.getStatus() === 'running') {
          engine.stepSimSeconds(deltaSim);
        }

        while (
          nextCpIdx < checkpointMinutes.length &&
          elapsedRealSec >= (checkpointMinutes[nextCpIdx] * 60 * durationRealSeconds) / 1800
        ) {
          const cpMinute = checkpointMinutes[nextCpIdx];
          if (cpMinute === 30 && engine.clock.getStatus() === 'running') {
            const rem = maxSimDuration - engine.clock.getElapsedSeconds();
            if (rem > 0) engine.stepSimSeconds(rem + FIXED_DT);
          }
          const cp = store.saveCheckpoint(
            cpMinute,
            elapsedRealSec,
            engine.getSnapshot(),
            engine.getMonitoringReport(),
          );
          options.onCheckpoint?.(cp);
          nextCpIdx += 1;
        }

        if (elapsedRealSec >= durationRealSeconds && engine.clock.getStatus() === 'running') {
          const rem = maxSimDuration - engine.clock.getElapsedSeconds();
          if (rem > 0) engine.stepSimSeconds(rem + FIXED_DT);
        }

        if (elapsedRealSec >= durationRealSeconds && engine.clock.getStatus() !== 'running') {
          clearInterval(timer);
          resolve();
        }
      };

      const timer = setInterval(tick, 50);
    });

    const actualDurationRealSeconds = Number(((performance.now() - startWallMs) / 1000).toFixed(2));
    metadata.endedAtIso = new Date().toISOString();
    metadata.actualDurationRealSeconds = actualDurationRealSeconds;
    metadata.brainMetrics = engine.getBrainMetrics() as unknown as Record<string, unknown>;

    const finalSnap = engine.getSnapshot();
    const finalMonitoringReport = engine.monitors.finalizeAll(
      engine.getAgents(),
      finalSnap.clock,
      (x, y) => engine.map.getBiomeAtWorld(x, y),
    );

    unsubMonitor();
    unsubEvents();
    unsubComms();

    const dossier = store.writeFinalDossier(metadata, finalSnap, finalMonitoringReport);
    const reports = writeKerovinReports(dossier, reportDir);

    engine.dispose();
    await this.stopHttpServer();

    return {
      dossier,
      markdownPath: reports.markdownPath,
      htmlPath: reports.htmlPath,
      summaryJsonPath: reports.summaryJsonPath,
      runDir,
    };
  }

  private async startHttpServer(port: number): Promise<void> {
    if (this.server) return;
    this.server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
      try {
        const reqPath = (req.url ?? '/').split('?')[0];
        if (reqPath === '/api/brain') {
          const method = req.method ?? 'GET';
          const bodyText =
            method === 'POST' || method === 'PUT' || method === 'PATCH'
              ? await readRequestBody(req)
              : undefined;
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
          }
          const webReq = new Request(`http://127.0.0.1:${this.port}${req.url ?? '/api/brain'}`, {
            method,
            headers,
            body: bodyText,
          });
          const webRes = await brainHandler(webReq);
          res.statusCode = webRes.status;
          webRes.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await webRes.text());
          return;
        }

        res.setHeader('Content-Type', 'application/json');

        if (reqPath === '/api/health') {
          res.end(
            JSON.stringify({
              ok: true,
              status: this.engine?.clock.getStatus() ?? 'idle',
              elapsedSimSeconds: this.engine?.clock.getElapsedSeconds() ?? 0,
            }),
          );
          return;
        }

        if (reqPath === '/api/simulation/status' && this.engine) {
          const snap = this.engine.getSnapshot();
          const mon = this.engine.getMonitoringReport();
          res.end(
            JSON.stringify({
              clock: snap.clock,
              population: snap.population,
              milestones: snap.milestones,
              weather: snap.weather,
              brainMetrics: this.engine.getBrainMetrics(),
              monitoring: {
                totalAgentsTracked: mon.totalAgentsTracked,
                totalMonitorsCreated: mon.totalMonitorsCreated,
                oneToOneMappingsValid: mon.oneToOneMappingsValid,
                totalRecordsLogged: mon.totalRecordsLogged,
                agentToMonitorMap: mon.agentToMonitorMap,
              },
            }),
          );
          return;
        }

        if (reqPath === '/api/simulation/monitors' && this.engine) {
          res.end(JSON.stringify(this.engine.getMonitoringReport()));
          return;
        }

        if (reqPath.startsWith('/api/simulation/monitors/') && this.engine) {
          const agentId = decodeURIComponent(reqPath.slice('/api/simulation/monitors/'.length));
          const mon = this.engine.monitors.getMonitorForAgent(agentId);
          if (!mon) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: `No monitor found for agent ${agentId}` }));
            return;
          }
          res.end(JSON.stringify(mon.exportDossier()));
          return;
        }

        if (reqPath === '/api/simulation/events' && this.store) {
          const url = new URL(`http://127.0.0.1${req.url ?? '/'}`);
          const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined;
          const agentId = url.searchParams.get('agentId') ?? undefined;
          res.end(JSON.stringify({ events: this.store.getEvents(limit, agentId) }));
          return;
        }

        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Not Found' }));
      } catch (err: unknown) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Backend error' }));
      }
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(port, '127.0.0.1', () => {
        const addr = this.server!.address() as AddressInfo | null;
        this.port = addr?.port ?? port;
        resolve();
      });
    });
  }

  private async stopHttpServer(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server!.close(() => resolve());
    });
    this.server = null;
  }
}
