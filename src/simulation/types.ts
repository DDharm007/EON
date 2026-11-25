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
  | 'stone_tool'
  | 'branch'
  | 'berry'
  | 'root'
  | 'nut'
  | 'meat'
  | 'body'
  | null;

export type TileType =
  | 'HORIZON'
  | 'CLIFF_ROOF'
  | 'CAVE_WALL'
  | 'CAVE_FLOOR'
  | 'CAVE_SHADOW_FLOOR'
  | 'DIRT_PATH'
  | 'GRASS'
  | 'SHORE'
  | 'WATER';

export type WorldObjectKind =
  | 'campfire'
  | 'sleeping_area'
  | 'leaf_shelter'
  | 'storage_area'
  | 'stone'
  | 'branch'
  | 'stone_tools'
  | 'animal_bones'
  | 'cave_painting'
  | 'food_pile'
  | 'berry_bush'
  | 'wild_roots'
  | 'wild_nuts'
  | 'meat_carcass'
  | 'fallen_body'
  | 'grave_mound'
  | 'water_spot'
  | 'tree'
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
  | 'react_sound';

export type FuneraryStage = 'abandon' | 'scavenger_offering' | 'burial';

export type WildlifeKind = 'prey_boar' | 'prey_deer' | 'predator_cat' | 'predator_hyena';
export type WildlifeRole = 'prey' | 'predator';
export type WildlifeBehaviorState = 'wandering' | 'grazing' | 'stalking' | 'chasing' | 'fleeing';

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
  homeX: number;
  homeY: number;
  goalX: number;
  goalY: number;
}

export type SimulationSpeed = 1 | 2 | 5 | 10;
export type SimulationStatus = 'running' | 'paused' | 'completed';

export interface AgentNeeds {
  /** 0 = full, 100 = starving */
  hunger: number;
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

export interface WorldObject {
  id: string;
  kind: WorldObjectKind;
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
  fuel?: number;
  storedFood?: number;
  storedStones?: number;
  storedBranches?: number;
  occupiedBy: string | null;
  active: boolean;
  insideCave: boolean;
  deceasedName?: string;
  offeredToScavengers?: boolean;
}

export interface AgentPlan {
  activity: ActivityType;
  goalLabel: string;
  targetObjectId?: string;
  targetAgentId?: string;
  targetWildlifeId?: string;
  destination?: WorldPoint;
  duration: number;
  run?: boolean;
  preferredPosture?: BodyPosture;
  preferredExpression?: FacialExpression;
  preferredGesture?: HandGesture;
}

export interface AgentState {
  id: string;
  code: string;
  name: string;
  sex: 'male' | 'female';
  generation: number;
  ageScale: number;
  hasTool: boolean;
  health: number;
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
  needs: AgentNeeds;
  activity: ActivityType;
  activityLabel: string;
  goalLabel: string;
  phase: 'deciding' | 'moving' | 'acting';
  targetObjectId: string | null;
  targetAgentId: string | null;
  targetWildlifeId: string | null;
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
  lastStepStuckTime: number;
  lastProgressX: number;
  lastProgressY: number;
  inCave: boolean;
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

export interface SimEvent {
  id: number;
  simSeconds: number;
  day: number;
  timeFormatted: string;
  actorId?: string;
  actorName?: string;
  targetId?: string;
  category: 'movement' | 'interaction' | 'social' | 'resource' | 'environment' | 'system';
  message: string;
}

export interface SimulationConfig {
  maxDurationSeconds: number;
  seed: number;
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
}

export interface SimulationSnapshot {
  clock: SimulationClockSnapshot;
  agents: AgentState[];
  objects: WorldObjectSnapshot[];
  wildlife: WildlifeState[];
  milestones: TribeMilestones;
  events: SimEvent[];
  selectedAgentId: string | null;
  population: number;
}
