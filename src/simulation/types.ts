import {
  AgentDecision,
  AgentUtterance,
  ProtoDigit,
  ProtoKey,
} from './communication/PrimalLanguage';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type FacialExpression =
  | 'neutral'
  | 'happy'
  | 'curious'
  | 'confused'
  | 'angry'
  | 'afraid'
  | 'surprised'
  | 'sad'
  | 'tired'
  | 'focused';

export type HandGesture =
  | 'none'
  | 'point'
  | 'wave'
  | 'raise_hand'
  | 'reach'
  | 'hold'
  | 'give_receive'
  | 'talk_gesture'
  | 'think_head'
  | 'show_object';

export type BodyPosture =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'sleep'
  | 'crouch'
  | 'bend_pick'
  | 'lean_examine'
  | 'look_around'
  | 'startle'
  | 'interact'
  | 'communicate'
  | 'bond_embrace';

export type CarriedItemType =
  | 'stone'
  | 'flint'
  | 'stone_tool'
  | 'branch'
  | 'leaves'
  | 'mud'
  | 'reeds'
  | 'bone'
  | 'berry'
  | 'fruit'
  | 'root'
  | 'nut'
  | 'mushroom'
  | 'meat'
  | 'body'
  | null;

export type BiomeType =
  | 'horizon'
  | 'dense_forest'
  | 'open_grassland'
  | 'forest_clearing'
  | 'woodland_clearing'
  | 'rocky_terrain'
  | 'rocky_hills'
  | 'river_system'
  | 'lake_pond'
  | 'shallow_crossing'
  | 'muddy_riverbank'
  | 'bushland'
  | 'cave_entrance'
  | 'cave_interior';

export type TileType =
  | 'HORIZON'
  | 'CLIFF_ROOF'
  | 'CAVE_WALL'
  | 'CAVE_FLOOR'
  | 'CAVE_SHADOW_FLOOR'
  | 'DIRT_PATH'
  | 'GRASS'
  | 'DENSE_FOREST'
  | 'GRASSLAND'
  | 'BUSHLAND'
  | 'ROCKY_GROUND'
  | 'ROCKY_HILL'
  | 'MUD_BANK'
  | 'SHORE'
  | 'SHALLOW_WATER'
  | 'WATER';

export type WorldObjectKind =
  | 'campfire'
  | 'sleeping_area'
  | 'leaf_shelter'
  | 'cave_shelter'
  | 'storage_area'
  | 'stone'
  | 'flint_deposit'
  | 'large_rock'
  | 'branch'
  | 'fallen_log'
  | 'dry_leaves'
  | 'mud_patch'
  | 'stone_tools'
  | 'animal_bones'
  | 'cave_painting'
  | 'food_pile'
  | 'berry_bush'
  | 'fruit_tree'
  | 'toxic_plant'
  | 'wild_roots'
  | 'tuber_patch'
  | 'wild_nuts'
  | 'mushroom_patch'
  | 'toxic_mushroom'
  | 'flower_patch'
  | 'reed_clump'
  | 'meat_carcass'
  | 'fallen_body'
  | 'grave_mound'
  | 'water_spot'
  | 'spring_pool'
  | 'tree'
  | 'dead_tree'
  | 'tree_root'
  | 'banyan_tree'
  | 'giant_fern'
  | 'river_rock'
  | 'boulder'
  | 'bush'
  | 'fern';

export type ActivityType =
  | 'idle'
  | 'wander'
  | 'explore'
  | 'reproduce'
  | 'sit_campfire'
  | 'observe_fire'
  | 'tend_fire'
  | 'pick_stone'
  | 'craft_tool'
  | 'inspect_stone'
  | 'place_stone'
  | 'collect_branch'
  | 'store_branch'
  | 'harvest_berries'
  | 'dig_roots'
  | 'forage_nuts'
  | 'hunt_prey'
  | 'scavenge_meat'
  | 'eat_food'
  | 'share_food'
  | 'sleep'
  | 'inspect_object'
  | 'drink_water'
  | 'socialize'
  | 'observe_peer'
  | 'flee_predator'
  | 'deter_predator'
  | 'mourn_abandon'
  | 'offer_scavengers'
  | 'bury_dead'
  | 'visit_grave'
  | 'react_sound'
  | 'touch_examine'
  | 'pick_up'
  | 'consume'
  | 'experiment'
  | 'kindle_fire'
  | 'build_shelter'
  | 'rest_ground'
  | 'retreat'
  | 'confront'
  | 'vocalize'
  | 'yell_call'
  | 'give_item'
  | 'drop_item';

export type FuneraryStage = 'abandon' | 'scavenger_offering' | 'burial';

export type WildlifeKind =
  | 'prey_boar'
  | 'prey_deer'
  | 'prey_rabbit'
  | 'prey_tapir'
  | 'predator_cat'
  | 'predator_hyena'
  | 'predator_wolf';
export type WildlifeRole = 'prey' | 'predator';
export type WildlifeBehaviorState =
  | 'wandering'
  | 'grazing'
  | 'drinking'
  | 'stalking'
  | 'chasing'
  | 'fleeing'
  | 'scavenging';

export interface WildlifeState {
  id: string;
  kind: WildlifeKind;
  role: WildlifeRole;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Direction;
  state: WildlifeBehaviorState;
  speed: number;
  alive: boolean;
  respawnTimer: number;
  targetId: string | null;
  stateTimer: number;
  hunger: number;
  thirst: number;
  homeX: number;
  homeY: number;
  goalX: number;
  goalY: number;
  sex?: 'male' | 'female';
  lifeStage?: 'juvenile' | 'adult';
  ageScale?: number;
}

export type AmbientCreatureKind = 'bird' | 'insect' | 'firefly' | 'critter';

export interface AmbientCreatureState {
  id: string;
  kind: AmbientCreatureKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  altitude: number;
  phase: number;
  homeX: number;
  homeY: number;
  active: boolean;
}

export interface TrackMark {
  x: number;
  y: number;
  angle: number;
  kind: 'agent' | 'herbivore' | 'predator';
  createdSimTime: number;
}

export type WeatherKind = 'clear' | 'windy' | 'rain' | 'storm';
export type DayPhase = 'Dawn' | 'Morning' | 'Afternoon' | 'Sunset' | 'Night';

export interface WeatherSnapshot {
  kind: WeatherKind;
  label: string;
  intensity: number;
  windStrength: number;
  windAngle: number;
  lightningFlash: number;
  dayPhase: DayPhase;
}

export type SimulationSpeed = 1 | 2 | 5 | 10;
export type SimulationStatus = 'running' | 'paused' | 'completed';

export interface AgentNeeds {
  /** 0 = full, 100 = starving */
  hunger: number;
  /** 0 = hydrated, 100 = dehydrated */
  thirst: number;
  /** 0 = exhausted, 100 = fully rested */
  energy: number;
  /** 0 = terrified, 100 = secure */
  safety: number;
  /** 0 = lonely, 100 = socially fulfilled */
  social: number;
  /** 0 = satisfied, 100 = restless curiosity */
  curiosity: number;
}

export interface PersonalityTraits {
  archetype: string;
  summary: string;
  curiosityWeight: number;
  socialWeight: number;
  laborWeight: number;
  cautionWeight: number;
  experimentWeight: number;
  cooperationWeight: number;
}

export type CharacterBodyBuild = 'medium' | 'athletic' | 'strong' | 'lean';
export type HairStyleType =
  | 'shaggy'
  | 'ponytail'
  | 'rough_beard'
  | 'braided'
  | 'messy'
  | 'cropped_pouch';

export interface CharacterVisualProfile {
  build: CharacterBodyBuild;
  hairStyle: HairStyleType;
  heightOffset: number;
  shoulderExtra: number;
  hasBeard?: boolean;
  hasNecklace?: boolean;
  hasCloak?: boolean;
  hasAnkleWraps?: boolean;
  animSpeedMultiplier: number;
}

export interface CharacterDefinition {
  id: string;
  code: string;
  name: string;
  sex: 'male' | 'female';
  spawnTile: { x: number; y: number };
  walkSpeed: number;
  runSpeed: number;
  personality: PersonalityTraits;
  visual: CharacterVisualProfile;
  initialNeeds: AgentNeeds;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface WorldObjectPhysical {
  nutrition: number;
  hydration: number;
  toxicity: number;
  restRecovery: number;
  warmth: number;
  portableItem: CarriedItemType;
  hard: boolean;
  flammable: boolean;
}

export interface WorldObject {
  id: string;
  kind: WorldObjectKind;
  speciesKey: string;
  label: string;
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  interactRadius: number;
  collidable: boolean;
  footprintTiles: Array<{ x: number; y: number }>;
  interactive: boolean;
  quantity: number;
  maxQuantity: number;
  regrowTimer: number;
  regrowInterval?: number;
  fuel?: number;
  storedFood?: number;
  storedStones?: number;
  storedBranches?: number;
  occupiedBy: string | null;
  abandoned?: boolean;
  active: boolean;
  insideCave: boolean;
  biome?: BiomeType;
  shade?: number;
  variant?: number;
  hiddenYield?: 'grubs' | 'branch' | 'flint' | 'water' | 'shelter' | null;
  deceasedName?: string;
  offeredToScavengers?: boolean;
  freshness?: number;
  physical: WorldObjectPhysical;
}

export interface AgentMemoryEntry {
  simSeconds: number;
  kind: 'resource' | 'threat' | 'social' | 'milestone' | 'failure';
  summary: string;
  targetId?: string;
  x?: number;
  y?: number;
}

export interface AgentSignal {
  fromId: string;
  fromName: string;
  simSeconds: number;
  decision: AgentDecision;
  translation: string;
  kind?: 'speech' | 'yell';
  originX?: number;
  originY?: number;
  distance?: number;
  bearing?: string;
  callerModel?: string;
  machineCode?: string;
}

export interface SpatialMemoryEntry {
  id: string;
  category: 'object' | 'wildlife' | 'agent';
  speciesKey: string;
  label: string;
  x: number;
  y: number;
  lastSeenSimTime: number;
  alive: boolean;
}

export interface ExperienceBelief {
  action: ActivityType;
  speciesKey: string;
  trials: number;
  avgHungerDelta: number;
  avgThirstDelta: number;
  avgEnergyDelta: number;
  avgSafetyDelta: number;
  avgSocialDelta: number;
  avgCuriosityDelta: number;
  avgHealthDelta: number;
  lastTriedSimTime: number;
}

export interface ObservedPeerAction {
  peerId: string;
  peerName: string;
  activity: ActivityType;
  targetSpeciesKey: string;
  apparentOutcome: 'positive' | 'negative' | 'neutral';
  observedAtSimTime: number;
}

export interface RememberedPlace {
  id: string;
  label: string;
  category: 'cave' | 'water' | 'resource' | 'hazard' | 'landmark';
  biome: BiomeType;
  x: number;
  y: number;
  simTime: number;
}

export interface AgentKnowledgeState {
  perceivedEntityIds: string[];
  spatialMemory: Record<string, SpatialMemoryEntry>;
  beliefs: Record<string, ExperienceBelief>;
  peerTrust: Record<string, number>;
  observedActions: ObservedPeerAction[];
  discoveredWords: Record<string, ProtoKey>;
  exploredCells: Record<string, number>;
  discoveredBiomes: Record<string, number>;
  rememberedPlaces: Record<string, RememberedPlace>;
  learnedBehaviors: string[];
  vocalCounts: Record<string, number>;
  discoveriesCount: number;
}

export interface AgentPlan {
  activity: ActivityType;
  goalLabel: string;
  targetObjectId?: string;
  targetAgentId?: string;
  targetWildlifeId?: string;
  targetSpeciesKey?: string;
  destination?: WorldPoint;
  duration: number;
  run?: boolean;
  preferredPosture?: BodyPosture;
  preferredExpression?: FacialExpression;
  preferredGesture?: HandGesture;
}

export interface AgentState {
  id: string;
  visualTemplateId: string;
  code: string;
  name: string;
  sex: 'male' | 'female';
  generation: number;
  ageScale: number;
  hasTool: boolean;
  health: number;
  sicknessTimer: number;
  ageSeconds: number;
  maxLifespanSeconds: number;
  damageCooldown: number;
  gestationTimer: number;
  reproduceCooldown: number;
  personality: PersonalityTraits;
  visual: CharacterVisualProfile;
  x: number;
  y: number;
  vx: number;
  vy: number;
  walkSpeed: number;
  runSpeed: number;
  facing: Direction;
  posture: BodyPosture;
  expression: FacialExpression;
  expressionKey: ProtoKey;
  expressionState: string;
  gesture: HandGesture;
  carrying: CarriedItemType;
  carriedSpeciesKey: string | null;
  needs: AgentNeeds;
  activity: ActivityType;
  activityLabel: string;
  goalLabel: string;
  phase: 'deciding' | 'moving' | 'acting';
  targetObjectId: string | null;
  targetAgentId: string | null;
  targetWildlifeId: string | null;
  targetSpeciesKey: string | null;
  path: WorldPoint[];
  pathIndex: number;
  actionTimer: number;
  actionDuration: number;
  decisionCooldown: number;
  reactionTimer: number;
  speechText: string | null;
  speechQuantity: ProtoDigit | null;
  speechTimer: number;
  lastUtterance: AgentUtterance | null;
  lastDecision: AgentDecision | null;
  recentTargets: string[];
  unreachableTargets: Record<string, number>;
  memory: AgentMemoryEntry[];
  inboxSignals: AgentSignal[];
  knowledge: AgentKnowledgeState;
  repathCooldown: number;
  lastStepStuckTime: number;
  lastProgressX: number;
  lastProgressY: number;
  inCave: boolean;
  brainAssignment?: AgentBrainAssignment;
  motherId?: string | null;
  fatherId?: string | null;
  gestationPartnerId?: string | null;
  offspringIds?: string[];
  createdAtSimSeconds?: number;
}

export interface ActionStateSnapshot {
  health: number;
  hunger: number;
  thirst: number;
  energy: number;
  safety: number;
  social: number;
  curiosity: number;
  carrying: CarriedItemType;
  hasTool: boolean;
  inCave: boolean;
  x: number;
  y: number;
}

export interface ActionLifecycleEvent {
  stage: 'completed' | 'cancelled';
  agentId: string;
  agentName: string;
  activity: ActivityType;
  goalLabel: string;
  speciesKey: string;
  targetId?: string;
  targetLabel?: string;
  involvedAgentIds: string[];
  outcome: string;
  description: string;
  beforeState: ActionStateSnapshot;
  afterState: ActionStateSnapshot;
  simSeconds: number;
  day: number;
  timeFormatted: string;
}

export type AIProviderKind =
  | 'local-utility'
  | 'server-proxy'
  | 'openai-compatible'
  | 'anthropic'
  | 'gemini';

export type AIUpstreamProvider = 'gemini' | 'groq' | 'openrouter' | 'cloudflare_ai';

export interface AgentBrainAssignment {
  provider: AIProviderKind;
  upstreamProvider?: AIUpstreamProvider;
  model: string;
  label: string;
  endpoint?: string;
}

export interface TribeMilestones {
  reproduced: boolean;
  foragedWild: boolean;
  craftedTool: boolean;
  huntedOrSurvived: boolean;
  births: number;
  toolsCrafted: number;
  funeraryStage: FuneraryStage;
  deaths: number;
  scavengerOfferings: number;
  burials: number;
}

export type SimEventCategory =
  | 'discovery'
  | 'food'
  | 'danger'
  | 'wildlife'
  | 'social'
  | 'reproduction'
  | 'death'
  | 'exploration'
  | 'environment'
  | 'movement'
  | 'interaction'
  | 'resource'
  | 'system';

export interface SimEvent {
  id: number;
  simSeconds: number;
  day: number;
  timeFormatted: string;
  actorId?: string;
  actorName?: string;
  targetId?: string;
  category: SimEventCategory;
  importance?: 'normal' | 'major';
  message: string;
}

export interface CommunicationRecord {
  id: number;
  simSeconds: number;
  timeFormatted: string;
  speakerId: string;
  speakerName: string;
  listenerId?: string;
  listenerName?: string;
  rawSound: string;
  expressionKey: ProtoKey;
  protoAction?: ProtoKey;
  protoResource?: ProtoKey;
  translation?: string;
  context?: string;
}

export interface SimulationConfig {
  maxDurationSeconds: number;
  seed: number;
  initialPopulation?: number;
  agentBrains?: AgentBrainAssignment[];
  useServerProxy?: boolean;
  aiEndpoint?: string;
}

export interface SimulationClockSnapshot {
  day: number;
  hour: number;
  minute: number;
  timeFormatted: string;
  timeOfDayNormalized: number;
  elapsedSimSeconds: number;
  maxDurationSeconds: number;
  remainingSimSeconds: number;
  progressRatio: number;
  speed: SimulationSpeed;
  status: SimulationStatus;
}

export interface WorldObjectSnapshot {
  id: string;
  kind: WorldObjectKind;
  speciesKey: string;
  label: string;
  x: number;
  y: number;
  quantity: number;
  maxQuantity: number;
  fuel?: number;
  storedFood?: number;
  storedStones?: number;
  storedBranches?: number;
  occupiedBy: string | null;
  active: boolean;
  insideCave: boolean;
  biome?: BiomeType;
  variant?: number;
}

export interface SimulationSnapshot {
  clock: SimulationClockSnapshot;
  agents: AgentState[];
  objects: WorldObjectSnapshot[];
  wildlife: WildlifeState[];
  ambientWildlife: AmbientCreatureState[];
  tracks: TrackMark[];
  weather: WeatherSnapshot;
  milestones: TribeMilestones;
  events: SimEvent[];
  communicationLog: CommunicationRecord[];
  selectedAgentId: string | null;
  population: number;
}
