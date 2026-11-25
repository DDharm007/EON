import { SeededRandom } from '../core/SeededRandom';
import {
  AgentPlan,
  AgentState,
  TribeMilestones,
  WildlifeState,
  WorldObject,
  WorldPoint,
} from '../types';
import { CAVE_CENTER_PX, TILE_SIZE, WorldMap } from '../world/WorldMap';

export interface BrainWorldContext {
  agents: readonly AgentState[];
  objects: readonly WorldObject[];
  wildlife: readonly WildlifeState[];
  milestones: TribeMilestones;
  map: WorldMap;
  rng: SeededRandom;
  isNight: boolean;
}

export interface IAgentBrain {
  decideNextAction(agent: AgentState, world: BrainWorldContext): AgentPlan;
}

interface ScoredCandidate {
  score: number;
  plan: AgentPlan;
}

const EDIBLE_CARRIED = new Set(['berry', 'root', 'nut', 'meat']);

export class UtilityPersonalityBrain implements IAgentBrain {
  decideNextAction(agent: AgentState, world: BrainWorldContext): AgentPlan {
    const candidates: ScoredCandidate[] = [];
    const { needs, personality } = agent;
    const rng = world.rng;

    const addCandidate = (score: number, plan: AgentPlan) => {
      candidates.push({ score: score + rng.range(0, 5), plan });
    };

    const recentlyVisited = (id: string) => (agent.recentTargets.includes(id) ? 0.55 : 1.0);

    // 0. PREDATOR SURVIVAL: flee to cave or deter with stone tool!
    if (!agent.inCave) {
      const nearbyPred = world.wildlife.find(
        (w) =>
          w.alive &&
          w.role === 'predator' &&
          w.state !== 'fleeing' &&
          Math.hypot(w.x - agent.x, w.y - agent.y) < 105,
      );
      if (nearbyPred) {
        if (agent.hasTool && agent.generation === 1 && personality.cautionWeight < 1.1) {
          return {
            activity: 'deter_predator',
            goalLabel: `Drive away ${nearbyPred.label}`,
            targetWildlifeId: nearbyPred.id,
            destination: { x: agent.x, y: agent.y },
            duration: 3.0,
          };
        }
        return {
          activity: 'flee_predator',
          goalLabel: 'Flee predator into rocky cave',
          targetWildlifeId: nearbyPred.id,
          destination: { x: 45 * TILE_SIZE, y: 19 * TILE_SIZE },
          duration: 3.2,
          run: true,
        };
      }
    }

    // 0b. FUNERARY RITE: Evolving treatment of the dead (abandon -> scavengers -> burial)
    const unhandledBody = world.objects.find(
      (o) =>
        o.kind === 'fallen_body' &&
        o.active &&
        !o.offeredToScavengers &&
        o.occupiedBy !== 'abandoned',
    );
    if (unhandledBody && agent.ageScale >= 0.8) {
      if (world.milestones.funeraryStage === 'abandon') {
        addCandidate(132, {
          activity: 'mourn_abandon',
          goalLabel: `Leave ${unhandledBody.deceasedName ?? 'fallen'} behind`,
          targetObjectId: unhandledBody.id,
          destination: { x: unhandledBody.x, y: unhandledBody.y },
          duration: 3.2,
        });
      } else if (world.milestones.funeraryStage === 'scavenger_offering') {
        addCandidate(136, {
          activity: 'offer_scavengers',
          goalLabel: `Carry ${unhandledBody.deceasedName ?? 'fallen'} to scavengers`,
          targetObjectId: unhandledBody.id,
          destination: { x: unhandledBody.x, y: unhandledBody.y },
          duration: 3.4,
        });
      } else {
        addCandidate(138, {
          activity: 'bury_dead',
          goalLabel: `Bury ${unhandledBody.deceasedName ?? 'fallen'}`,
          targetObjectId: unhandledBody.id,
          destination: { x: unhandledBody.x, y: unhandledBody.y },
          duration: 4.8,
        });
      }
    }

    // 1. REPRODUCTION: Adult hominins bond & reproduce when safe and fed
    if (
      agent.ageScale >= 0.85 &&
      agent.reproduceCooldown <= 0 &&
      world.agents.length < 6 &&
      needs.hunger < 74 &&
      needs.energy > 35
    ) {
      const partner = world.agents.find(
        (a) =>
          a.id !== agent.id &&
          a.ageScale >= 0.85 &&
          a.sex !== agent.sex &&
          a.gestationTimer <= 0 &&
          a.reproduceCooldown <= 0 &&
          a.posture !== 'sleep',
      );
      if (partner) {
        const urgency = !world.milestones.reproduced ? 125 : 52;
        addCandidate(urgency, {
          activity: 'reproduce',
          goalLabel: `Bond & reproduce with ${partner.name}`,
          targetAgentId: partner.id,
          destination: { x: partner.x, y: partner.y },
          duration: 4.5,
        });
      }
    }

    // 2. EAT CARRIED WILD FOOD (fruit, root, nut, meat)
    if (agent.carrying && EDIBLE_CARRIED.has(agent.carrying) && needs.hunger > 34) {
      addCandidate(needs.hunger * 1.65 + 20, {
        activity: 'eat_food',
        goalLabel: `Eat wild ${agent.carrying}`,
        destination: { x: agent.x, y: agent.y },
        duration: rng.range(3.2, 4.5),
      });
    }

    // 3. SHARE WILD FOOD WITH HUNGRY MATE OR OFFSPRING
    if (agent.carrying && EDIBLE_CARRIED.has(agent.carrying)) {
      const hungryPeer = world.agents
        .filter((a) => a.id !== agent.id && a.posture !== 'sleep' && a.needs.hunger > 36)
        .sort((a, b) => b.needs.hunger - a.needs.hunger)[0];
      if (hungryPeer) {
        addCandidate(44 * personality.cooperationWeight + hungryPeer.needs.hunger * 0.55, {
          activity: 'share_food',
          goalLabel: `Share food with ${hungryPeer.name}`,
          targetAgentId: hungryPeer.id,
          destination: { x: hungryPeer.x, y: hungryPeer.y },
          duration: rng.range(3.2, 4.4),
        });
      }
    }

    // 4. FIRST TOOL DISCOVERY: Knap raw flint stone into a chipped stone tool
    if (!agent.hasTool && agent.ageScale >= 0.85) {
      if (agent.carrying === 'stone') {
        addCandidate(115, {
          activity: 'craft_tool',
          goalLabel: 'Knap flint into stone tool',
          destination: { x: agent.x, y: agent.y },
          duration: 4.0,
        });
      } else if (!agent.carrying) {
        const stone = world.objects.find((o) => o.kind === 'stone' && o.active);
        if (stone) {
          const toolPriority =
            world.milestones.foragedWild && !world.milestones.craftedTool
              ? 102
              : world.milestones.foragedWild
                ? 68 * personality.experimentWeight
                : 30;
          addCandidate(toolPriority * recentlyVisited(stone.id), {
            activity: 'craft_tool',
            goalLabel: 'Shape first flint stone tool',
            targetObjectId: stone.id,
            destination: { x: stone.x, y: stone.y },
            duration: 4.5,
          });
        }
      }
    }

    // 5. WILD FORAGING: Fruits, Wild Roots/Vegetables, Wild Nuts & Insects
    if (!agent.carrying || agent.carrying === 'stone_tool') {
      const fruitTrees = world.objects.filter((o) => o.kind === 'berry_bush' && o.quantity > 0);
      if (fruitTrees.length > 0 && (!world.isNight || needs.hunger > 60)) {
        const tree = rng.pick(fruitTrees);
        const forageBoost = !world.milestones.foragedWild ? 34 : 0;
        addCandidate(
          (needs.hunger * 1.05 + 28 + forageBoost) * recentlyVisited(tree.id),
          {
            activity: 'harvest_berries',
            goalLabel: `Gather wild fruit at ${tree.label}`,
            targetObjectId: tree.id,
            destination: { x: tree.x, y: tree.y + 18 },
            duration: rng.range(3.6, 5.0),
          },
        );
      }

      const rootPatches = world.objects.filter((o) => o.kind === 'wild_roots' && o.quantity > 0);
      if (rootPatches.length > 0 && (!world.isNight || needs.hunger > 60)) {
        const roots = rng.pick(rootPatches);
        addCandidate(
          (needs.hunger * 1.0 + 26 + (!world.milestones.foragedWild ? 28 : 0)) *
            recentlyVisited(roots.id),
          {
            activity: 'dig_roots',
            goalLabel: `Dig ${roots.label}`,
            targetObjectId: roots.id,
            destination: { x: roots.x, y: roots.y },
            duration: rng.range(3.8, 5.2),
          },
        );
      }

      const nutLogs = world.objects.filter((o) => o.kind === 'wild_nuts' && o.quantity > 0);
      if (nutLogs.length > 0 && (!world.isNight || needs.hunger > 60)) {
        const nuts = rng.pick(nutLogs);
        addCandidate(
          (needs.hunger * 0.92 + 24) * recentlyVisited(nuts.id),
          {
            activity: 'forage_nuts',
            goalLabel: `Forage ${nuts.label}`,
            targetObjectId: nuts.id,
            destination: { x: nuts.x, y: nuts.y },
            duration: rng.range(3.5, 4.8),
          },
        );
      }

      // Scavenge meat carcass
      const carcass = world.objects.find((o) => o.kind === 'meat_carcass' && o.active && o.quantity > 0);
      if (carcass) {
        addCandidate(needs.hunger * 1.25 + 32, {
          activity: 'scavenge_meat',
          goalLabel: `Scavenge ${carcass.label}`,
          targetObjectId: carcass.id,
          destination: { x: carcass.x, y: carcass.y },
          duration: 3.6,
        });
      }
    }

    // 6. HUNT FOOD ANIMALS (Prey Boar / Gazelle) once armed with stone tool
    if (agent.hasTool && (!world.isNight || needs.hunger > 65)) {
      const prey = world.wildlife
        .filter((w) => w.alive && w.role === 'prey')
        .sort((a, b) => Math.hypot(a.x - agent.x, a.y - agent.y) - Math.hypot(b.x - agent.x, b.y - agent.y))[0];
      if (prey) {
        const huntUrgency =
          (needs.hunger * 0.95 + 36) * personality.laborWeight * (!world.milestones.huntedOrSurvived ? 1.45 : 1.0);
        addCandidate(huntUrgency, {
          activity: 'hunt_prey',
          goalLabel: `Hunt ${prey.label}`,
          targetWildlifeId: prey.id,
          destination: { x: prey.x, y: prey.y },
          duration: 3.4,
          run: true,
        });
      }
    }

    // 7. REST IN NATURAL CAVE LEAF HOLLOW
    if (needs.energy < 42 || (world.isNight && needs.energy < 68)) {
      const shelter = world.objects.find(
        (o) => o.kind === 'leaf_shelter' && (!o.occupiedBy || o.occupiedBy === agent.id),
      );
      if (shelter) {
        const sleepUrgency = (100 - needs.energy) * 1.5 + (world.isNight ? 24 : 0);
        addCandidate(sleepUrgency, {
          activity: 'sleep',
          goalLabel: 'Rest on dry cave leaves',
          targetObjectId: shelter.id,
          destination: { x: shelter.x, y: shelter.y },
          duration: rng.range(8, 12),
        });
      }
    }

    // 8. DRINK RIVER WATER, VISIT GRAVES & INSPECT STONES / BONES
    const inspectables = world.objects.filter(
      (o) =>
        (o.kind === 'water_spot' ||
          o.kind === 'animal_bones' ||
          o.kind === 'grave_mound' ||
          (o.kind === 'stone' && o.active)) &&
        (!world.isNight || o.insideCave),
    );
    if (inspectables.length > 0) {
      const obj = rng.pick(inspectables);
      const isWater = obj.kind === 'water_spot';
      const isGrave = obj.kind === 'grave_mound';
      addCandidate(
        (needs.curiosity * 0.72 + (isGrave ? 22 : 16)) *
          (isWater ? 0.95 : personality.curiosityWeight * 0.75) *
          recentlyVisited(obj.id),
        {
          activity: isWater
            ? 'drink_water'
            : isGrave
              ? 'visit_grave'
              : obj.kind === 'stone'
                ? 'inspect_stone'
                : 'inspect_object',
          goalLabel: isWater
            ? 'Drink at the river'
            : isGrave
              ? `Pay respects at ${obj.label}`
              : `Examine ${obj.label}`,
          targetObjectId: obj.id,
          destination: { x: obj.x, y: obj.y },
          duration: rng.range(3.6, 5.2),
        },
      );
    }

    // 9. SOCIALIZE / COMMUNICATE IN PRIMAL TONGUE
    const awakePeers = world.agents.filter((a) => a.id !== agent.id && a.posture !== 'sleep');
    if (awakePeers.length > 0) {
      const peer = rng.pick(awakePeers);
      const socialUrgency = ((100 - needs.social) * 1.15 + 22) * personality.socialWeight;
      addCandidate(socialUrgency * recentlyVisited(peer.id), {
        activity: 'socialize',
        goalLabel: `Communicate with ${peer.name}`,
        targetAgentId: peer.id,
        destination: { x: peer.x, y: peer.y },
        duration: rng.range(3.8, 5.5),
      });
    }

    // 10. EXPLORE CLEARING OR TAKE SHELTER IN CAVE
    addCandidate((needs.curiosity * 0.6 + 14) * personality.curiosityWeight, {
      activity: 'explore',
      goalLabel: agent.inCave ? 'Venture into clearing' : 'Scout near the cave',
      destination: this.pickExplorePoint(agent, world.map, rng, world.isNight),
      duration: rng.range(3.0, 4.4),
    });

    candidates.sort((a, b) => b.score - a.score);
    return (
      candidates[0]?.plan ?? {
        activity: 'wander',
        goalLabel: 'Stay near rocky shelter',
        destination: CAVE_CENTER_PX,
        duration: 3.0,
      }
    );
  }

  private pickExplorePoint(
    agent: AgentState,
    map: WorldMap,
    rng: SeededRandom,
    isNight: boolean,
  ): WorldPoint {
    const cautious = agent.personality.cautionWeight > 1.2 || isNight || agent.ageScale < 0.85;
    for (let attempt = 0; attempt < 18; attempt++) {
      const tx = cautious ? rng.int(34, 52) : rng.int(8, 54);
      const ty = cautious ? rng.int(14, 26) : rng.int(12, 41);
      if (map.isWalkable(tx, ty)) {
        return {
          x: tx * TILE_SIZE + TILE_SIZE / 2,
          y: ty * TILE_SIZE + TILE_SIZE / 2,
        };
      }
    }
    return CAVE_CENTER_PX;
  }
}
