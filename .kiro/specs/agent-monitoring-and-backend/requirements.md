# Requirements Document — Agent Monitoring & Backend Experiment Reporting

## Introduction

This specification covers per-agent telemetry isolation (`src/simulation/monitoring/`) and headless experiment persistence, checkpointing, and report generation (`backend/PersistentEventStore.ts`, `backend/SimulationBackendServer.ts`, `backend/ReportGenerator.ts`).

## Requirements

### Requirement 1: Strict One-to-One Agent Monitoring
**User Story:** As a simulation researcher, I want each agent (including newborn offspring) to receive an isolated `AgentMonitor` with preserved historical logs after death, so every individual's causal timeline remains auditable.

#### Acceptance Criteria
1.1. **WHEN** an agent initializes or is born, **THE SYSTEM SHALL** register a dedicated `AgentMonitor` in `MonitoringRegistry` with a strict one-to-one mapping in `agentToMonitorMap`.
1.2. **WHEN** telemetry events (`MonitorObservationType`, including `decision_changed`, `activity_changed`, `resource_consumed`, `discovery_made`, `language_learned`, `reproduction_bonded`, `agent_died`) are logged, **THE SYSTEM SHALL** reject cross-agent isolation violations and increment `totalIsolationViolationsRejected`.
1.3. **WHEN** an agent dies or an experiment concludes, **THE SYSTEM SHALL** transition `MonitorLifecycleStatus` to `'preserved_deceased'` or `'finalized_end'` without discarding prior `MonitorObservationRecord` entries.

### Requirement 2: Headless Backend Experiments & Persistent Dossiers
**User Story:** As a benchmark engineer, I want headless runs and HTTP server experiments to save structured checkpoints and generate human- and machine-readable experiment reports.

#### Acceptance Criteria
2.1. **WHEN** `SimulationBackendService.runExperiment(options)` runs, **THE SYSTEM SHALL** load `.env` non-destructively, step `SimulationEngine` for `durationRealSeconds`, record `CheckpointSnapshot` telemetry via `PersistentEventStore`, and invoke `onCheckpoint` callbacks.
2.2. **WHEN** an experiment finishes, **THE SYSTEM SHALL** export Markdown, HTML, and JSON dossier artifacts (`markdownPath`, `htmlPath`, `summaryJsonPath`) via `writeKerovinReports`.
