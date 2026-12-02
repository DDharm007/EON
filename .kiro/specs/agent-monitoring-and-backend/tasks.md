# Implementation Plan — Agent Monitoring & Backend Experiment Reporting

- [x] 1. Build One-to-One Agent Monitoring System
  - [x] 1.1 Define `MonitorLifecycleStatus`, `MonitorObservationType`, `MonitorStateSnapshot`, `AgentObservationInput`, and `MonitorObservationRecord` in `src/simulation/monitoring/types.ts`. _Requirements: 1.1, 1.2, 1.3_
  - [x] 1.2 Implement isolated `AgentMonitor` and `MonitoringRegistry` with `oneToOneMappingsValid` and `totalIsolationViolationsRejected` checks. _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Implement Backend Persistence, Runner & Dossier Reports
  - [x] 2.1 Implement `PersistentEventStore`, `PersistedCivilizationEvent`, `ResourceSummarySnapshot`, `CheckpointSnapshot`, and `FinalExperimentDossier` in `backend/PersistentEventStore.ts`. _Requirements: 2.1_
  - [x] 2.2 Implement `SimulationBackendService` (`backend/SimulationBackendServer.ts`), `backend/server.ts`, `backend/runExperiment.ts`, and `writeKerovinReports` (`backend/ReportGenerator.ts`). _Requirements: 2.1, 2.2_

- [x] 3. Verify Monitoring & Backend Test Suites
  - [x] 3.1 Run `npx vitest run src/simulation/__tests__/monitoringAndBackend.test.ts src/simulation/__tests__/backendIntegration.test.ts`. _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2_
