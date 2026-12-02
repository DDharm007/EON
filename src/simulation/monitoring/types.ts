import {
  ActivityType,
  AgentBrainAssignment,
  BiomeType,
  CarriedItemType,
  PersonalityTraits,
} from '../types';

export type MonitorLifecycleStatus = 'active' | 'preserved_deceased' | 'finalized_end';

export type MonitorObservationType =
  | 'monitor_registered'
  | 'agent_initialized'
  | 'agent_born'
  | 'decision_changed'
  | 'activity_changed'
  | 'action_completed'
  | 'action_cancelled'
  | 'resource_consumed'
  | 'resource_failed'
  | 'health_changed'
  | 'condition_changed'
  | 'inventory_changed'
  | 'tool_acquired'
  | 'environment_changed'
  | 'communication_sent'
  | 'communication_received'
  | 'interaction_peer'
  | 'cooperation_event'
  | 'conflict_event'
  | 'relationship_changed'
  | 'reproduction_bonded'
  | 'gestation_started'
  | 'offspring_born'
  | 'discovery_made'
  | 'language_learned'
  | 'failure_observed'
  | 'vital_sample'
  | 'agent_died'
  | 'monitor_finalized';

export interface MonitorStateSnapshot {
  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  safety: number;
  social: number;
  curiosity: number;
  ageSeconds: number;
  ageScale: number;
  x: number;
  y: number;
  inCave: boolean;
  biome: BiomeType;
  activity: ActivityType;
  phase: 'deciding' | 'moving' | 'acting';
  goalLabel: string;
  posture: string;
  expressionState: string;
  hasTool: boolean;
  carrying: CarriedItemType;
  sicknessTimer: number;
  gestationTimer: number;
  discoveriesCount: number;
  beliefCount: number;
  wordCount: number;
  peerTrustCount: number;
}

export interface AgentObservationInput {
  id: string;
  code: string;
  name: string;
  sex: 'male' | 'female';
  generation: number;
  motherId: string | null;
  fatherId: string | null;
  offspringIds: string[];
  personality: PersonalityTraits;
  brainAssignment?: AgentBrainAssignment;
  maxLifespanSeconds: number;
  peerTrust: Record<string, number>;
  unreachableCount: number;
  state: MonitorStateSnapshot;
}

export interface MonitorObservationRecord {
  sequence: number;
  simSeconds: number;
  day: number;
  timeFormatted: string;
  realTimestamp: string;
  agentId: string;
  agentName: string;
  monitorId: string;
  eventType: MonitorObservationType;
  description: string;
  involvedAgentIds: string[];
  beforeState?: Partial<MonitorStateSnapshot> | null;
  afterState?: Partial<MonitorStateSnapshot> | null;
  outcome: string;
}

export interface MonitorVitalSample {
  simSeconds: number;
  day: number;
  timeFormatted: string;
  realTimestamp: string;
  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  safety: number;
  social: number;
  curiosity: number;
  ageSeconds: number;
  x: number;
  y: number;
  inCave: boolean;
  biome: BiomeType;
  activity: ActivityType;
  discoveriesCount: number;
  beliefCount: number;
  wordCount: number;
  peerTrust: Record<string, number>;
}

export interface MonitorCounters {
  decisionsObserved: number;
  actionsCompleted: number;
  actionsCancelled: number;
  consumptionsNourished: number;
  consumptionsHydrated: number;
  consumptionsFailed: number;
  poisonings: number;
  toolsCrafted: number;
  firesIgnited: number;
  sheltersBuilt: number;
  huntsSucceeded: number;
  predatorsDeterred: number;
  maulingsReceived: number;
  communicationsSent: number;
  communicationsReceived: number;
  cooperationEvents: number;
  conflictEvents: number;
  failuresObserved: number;
  reproductionBonds: number;
  offspringBornCount: number;
}

export interface AgentMonitorDossier {
  monitorId: string;
  agentId: string;
  agentCode: string;
  agentName: string;
  sex: 'male' | 'female';
  generation: number;
  motherId: string | null;
  fatherId: string | null;
  offspringIds: string[];
  personality: PersonalityTraits;
  brainAssignment?: AgentBrainAssignment;
  spawnedAtSimSeconds: number;
  spawnedAtRealIso: string;
  initialAgeSeconds: number;
  maxLifespanSeconds: number;
  status: MonitorLifecycleStatus;
  diedAtSimSeconds?: number;
  diedAtRealIso?: string;
  deathCause?: string;
  finalizedAtSimSeconds?: number;
  finalizedAtRealIso?: string;
  isolationViolationsRejected: number;
  initialState: MonitorStateSnapshot;
  latestState: MonitorStateSnapshot;
  finalPeerTrust: Record<string, number>;
  counters: MonitorCounters;
  records: MonitorObservationRecord[];
  samples: MonitorVitalSample[];
}

export interface MonitoringSystemReport {
  totalAgentsTracked: number;
  totalMonitorsCreated: number;
  activeMonitors: number;
  preservedDeceasedMonitors: number;
  finalizedMonitors: number;
  oneToOneMappingsValid: boolean;
  totalRecordsLogged: number;
  totalIsolationViolationsRejected: number;
  agentToMonitorMap: Record<string, string>;
  dossiers: AgentMonitorDossier[];
}
