# Design Document — Agent Monitoring & Backend Experiment Reporting

## Overview

`MonitoringRegistry` maintains a verifiable one-to-one boundary between live/deceased agents and their `AgentMonitor` streams, while `SimulationBackendService` coordinates headless simulation execution, `PersistentEventStore` archival, and `ReportGenerator` dossiers.

## Architecture

```mermaid
flowchart TB
  Engine["SimulationEngine"] --> Registry["MonitoringRegistry"]
  Registry --> Mon["AgentMonitor (1 per Agent, preserved_deceased)"]
  Registry --> Store["PersistentEventStore"]
  Service["SimulationBackendService (backend/SimulationBackendServer.ts)"] --> Engine
  Service --> Store
  Store --> Reports["ReportGenerator.ts (Markdown / HTML / Summary JSON)"]
```

## Core Interfaces (`src/simulation/monitoring/types.ts` & `backend/PersistentEventStore.ts`)

```ts
export type MonitorLifecycleStatus = 'active' | 'preserved_deceased' | 'finalized_end';

export interface CheckpointSnapshot {
  checkpointLabel: string;
  checkpointMinute: number;
  simSeconds: number;
  populationAlive: number;
  birthsTotal: number;
  deathsTotal: number;
  toolsCrafted: number;
  monitoringIntegrity: {
    totalAgentsTracked: number;
    totalMonitorsCreated: number;
    activeMonitors: number;
    preservedDeceasedMonitors: number;
    oneToOneMappingsValid: boolean;
    totalRecordsLogged: number;
    totalIsolationViolationsRejected: number;
    agentToMonitorMap: Record<string, string>;
  };
}
```

## Error Handling & Integrity Guarantees

- Any attempt to write another agent's `agentId` into an existing `AgentMonitor` is rejected and counted under `totalIsolationViolationsRejected`.
- `loadDotEnvNonDestructive()` refuses to overwrite pre-existing process environment variables when running backend experiments.

## Testing Strategy

- `src/simulation/__tests__/monitoringAndBackend.test.ts` & `backendIntegration.test.ts`: Assert one-to-one monitor integrity across births and deaths, checkpoint serialization, and generated dossier output paths.
