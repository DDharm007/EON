import fs from 'node:fs';
import path from 'node:path';
import type { SimulationSpeed } from '../src/simulation/types';
import type { FinalExperimentDossier } from './PersistentEventStore';
import { writeKerovinReports } from './ReportGenerator';
import { SimulationBackendService } from './SimulationBackendServer';

function readArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const reportDir = readArg(args, '--report-dir') ?? 'reports';
  const fromDossier = readArg(args, '--from-dossier');

  if (fromDossier) {
    const resolvedDossier = path.resolve(fromDossier);
    const raw = fs.readFileSync(resolvedDossier, 'utf8');
    const dossier = JSON.parse(raw) as FinalExperimentDossier;
    const written = writeKerovinReports(dossier, reportDir);
    console.log(`[EON Backend] Regenerated Kerovin reports from persisted dossier: ${resolvedDossier}`);
    console.log(`[EON Backend] Kerovin Markdown Report: ${written.markdownPath}`);
    console.log(`[EON Backend] Kerovin HTML Report: ${written.htmlPath}`);
    console.log(`[EON Backend] Summary JSON: ${written.summaryJsonPath}`);
    return;
  }

  const durationRealSeconds = Number(readArg(args, '--duration') ?? '1800');
  const speedRaw = Number(readArg(args, '--speed') ?? '1');
  const speed: SimulationSpeed =
    speedRaw === 2 || speedRaw === 5 || speedRaw === 10 ? speedRaw : 1;
  const seed = Number(readArg(args, '--seed') ?? '4021');
  const initialPopulation = Number(readArg(args, '--population') ?? '2');
  const runDir = readArg(args, '--run-dir');
  const port = Number(readArg(args, '--port') ?? '0');

  const service = new SimulationBackendService();
  console.log(
    `[EON Backend] Starting autonomous simulation: duration=${durationRealSeconds}s speed=${speed}x seed=${seed} initialPop=${initialPopulation}`,
  );

  const result = await service.runExperiment({
    durationRealSeconds,
    speed,
    seed,
    initialPopulation,
    runDir,
    reportDir,
    port,
    onCheckpoint: (cp) => {
      console.log(
        `[Checkpoint ${cp.checkpointLabel}] real=${cp.realElapsedSeconds}s sim=${cp.simSeconds}s (Day ${cp.day} ${cp.timeFormatted}) pop=${cp.populationAlive} births=${cp.birthsTotal} deaths=${cp.deathsTotal} monitors=${cp.monitoringIntegrity.totalMonitorsCreated} 1:1=${cp.monitoringIntegrity.oneToOneMappingsValid} records=${cp.monitoringIntegrity.totalRecordsLogged}`,
      );
    },
  });

  console.log(`[EON Backend] Experiment completed cleanly.`);
  console.log(`[EON Backend] Run directory: ${result.runDir}`);
  console.log(`[EON Backend] Kerovin Markdown Report: ${result.markdownPath}`);
  console.log(`[EON Backend] Kerovin HTML Report: ${result.htmlPath}`);
  console.log(`[EON Backend] Summary JSON: ${result.summaryJsonPath}`);
}

main().catch((err: unknown) => {
  console.error('[EON Backend] Fatal error:', err);
  process.exit(1);
});
