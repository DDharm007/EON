import { SeededRandom } from '../core/SeededRandom';
import {
  ActivityType,
  AgentPlan,
  AgentState,
  SpatialMemoryEntry,
  TribeMilestones,
  WeatherKind,
  WildlifeState,
  WorldObject,
  WorldPoint,
} from '../types';
import { TILE_SIZE, WorldMap } from '../world/WorldMap';
import {
  getBelief,
  getHuntingExperience,
  updateAgentPerception,
} from './AgentKnowledge';
import { isTargetUnreachable } from './AgentMemory';

export interface BrainWorldContext {
  agents: readonly AgentState[];
  objects: readonly WorldObject[];
  wildlife: readonly WildlifeState[];
  milestones: TribeMilestones;
  map: WorldMap;
  rng: SeededRandom;
  isNight: boolean;
  weather?: WeatherKind;
  simSeconds?: number;
}

export interface IAgentBrain {
  decideNextAction(agent: AgentState, world: BrainWorldContext): AgentPlan;
  forgetAgent?(agentId: string): void;
}

interface ScoredCandidate {
  score: number;
  plan: AgentPlan;
}

interface DriveUrgencies {
  hunger: number;
  thirst: number;
  energy: number;
  safety: number;
  social: number;
  curiosity: number;
  health: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function computeDriveUrgencies(agent: AgentState): DriveUrgencies {
  const n = agent.needs;
  return {
    hunger: clamp01(n.hunger / 100),
    thirst: clamp01(n.thirst / 100),
    energy: clamp01((100 - n.energy) / 100),
    safety: clamp01((100 - n.safety) / 100),
    social: clamp01((100 - n.social) / 100),
    curiosity: clamp01(n.curiosity / 100),
    health: clamp01((100 - agent.health) / 100),
  };
}

function distancePenalty(ax: number, ay: number, bx: number, by: number): number {
  const d = Math.hypot(bx - ax, by - ay);
  return Math.min(28, d / 26);
}

/**
 * Purely experiential, initially-ignorant agent brain.
 * Agents know ZERO locations, food sources, tools, threats, or recipes at birth.
 * Decisions arise strictly from sensory perception, personal spatial/experiential memory,
 * biological drives, curiosity, observational learning, and personality weights.
 */
export class EmergentAgentBrain implements IAgentBrain {
  decideNextAction(agent: AgentState, world: BrainWorldContext): AgentPlan {
    const now = world.simSeconds ?? 0;
    const rng = world.rng;

    // 1. Update individual sensory perception & observational memory (strictly local vision)
    const weather = world.weather ?? 'clear';
    updateAgentPerception(
      agent,
      world.objects,
      world.wildlife,
      world.agents,
      now,
      world.isNight,
      weather,
      world.map,
    );

    const urg = computeDriveUrgencies(agent);
    const { personality, knowledge } = agent;
    const candidates: ScoredCandidate[] = [];

    const addCandidate = (score: number, plan: AgentPlan) => {
      candidates.push({ score: score + rng.range(0, 4.5), plan });
    };

    // Helper: score an (action, speciesKey) pair using ONLY this agent's learned beliefs + curiosity
    const scoreLearnedAndCuriosity = (
      action: ActivityType,
      speciesKey: string,
      curiosityWeight = 1.0,
      cautionRisk = 0,
    ): number => {
      const belief = getBelief(agent, action, speciesKey);
      const trials = belief?.trials ?? 0;

      let exploit = 0;
      if (belief && trials > 0) {
        // Negative deltas on hunger/thirst are relief (positive utility)
        exploit += urg.hunger * (-belief.avgHungerDelta * 2.1);
        exploit += urg.thirst * (-belief.avgThirstDelta * 2.2);
        // Positive deltas on energy/safety/social/curiosity/health are positive utility
        exploit += urg.energy * (belief.avgEnergyDelta * 1.6);
        exploit += urg.safety * (belief.avgSafetyDelta * 1.4);
        exploit += urg.social * (belief.avgSocialDelta * 1.25);
        exploit += urg.curiosity * (belief.avgCuriosityDelta * 0.2);
        exploit += (1 + urg.health * 1.5) * (belief.avgHealthDelta * 1.8);

        // Learned futility penalty: tried and produced negligible need/health impact
        const impact =
          Math.abs(belief.avgHungerDelta) +
          Math.abs(belief.avgThirstDelta) +
          Math.abs(belief.avgEnergyDelta) +
          Math.abs(belief.avgSafetyDelta) +
          Math.abs(belief.avgSocialDelta) +
          Math.abs(belief.avgHealthDelta);
        if (impact < 3) {
          exploit -= Math.min(28, trials * 10);
        }

        // Recency damping so agent doesn't obsessively spam the exact same action
        if (now - belief.lastTriedSimTime < 5) {
          exploit -= 6;
        }
      }

      // Epistemic curiosity bonus for untried or lightly tested affordances
      const novelty = 1 / (1 + trials * 1.8);
      const physiologicalDrive = Math.max(urg.curiosity, urg.hunger * 0.9, urg.thirst * 0.9);
      const riskPenalty = cautionRisk * personality.cautionWeight * (1 + urg.safety * 1.5);
      const exploreBonus =
        novelty *
        (16 + physiologicalDrive * 24) *
        personality.curiosityWeight *
        curiosityWeight -
        riskPenalty;

      // Observational imitation bonus if a peer was witnessed getting a good outcome
      let imitationBonus = 0;
      for (const obs of knowledge.observedActions) {
        if (obs.activity === action && obs.targetSpeciesKey === speciesKey) {
          const trustFactor = 1 + Math.max(0, knowledge.peerTrust[obs.peerId] ?? 0) * 0.6;
          if (obs.apparentOutcome === 'positive') {
            imitationBonus = Math.max(
              imitationBonus,
              (14 + physiologicalDrive * 16) * personality.socialWeight * trustFactor,
            );
          } else if (obs.apparentOutcome === 'negative') {
            imitationBonus = Math.min(imitationBonus, -18 * personality.cautionWeight * trustFactor);
          }
        }
      }

      return exploit + exploreBonus + imitationBonus;
    };

    // 2. Self-affordance: Consume item currently held in hand
    if (agent.carrying) {
      const carriedKey = agent.carriedSpeciesKey ?? `item:${agent.carrying}`;
      const score =
        scoreLearnedAndCuriosity('consume', carriedKey, 0.9) +
        (urg.hunger + urg.thirst) * 14 -
        (agent.recentTargets.includes(`self:${agent.carrying}`) ? 6 : 0);
      addCandidate(score, {
        activity: 'consume',
        goalLabel: `Test ${agent.carrying} in hand`,
        targetSpeciesKey: carriedKey,
        destination: { x: agent.x, y: agent.y },
        duration: rng.range(2.2, 3.0),
      });

      // Ability to drop an item only after tasting AND testing it, or when desperate for food/water
      const consumeBelief = getBelief(agent, 'consume', carriedKey);
      const seemsInedible = consumeBelief && consumeBelief.avgHungerDelta > -5 && consumeBelief.avgThirstDelta > -5;
      const hasExperimentedWithCarried = Object.values(knowledge.beliefs).some(
        (b) => b.action === 'experiment' && b.speciesKey.includes(carriedKey),
      );
      if (
        seemsInedible &&
        agent.carrying !== 'stone_tool' &&
        (hasExperimentedWithCarried || urg.hunger > 0.5 || urg.thirst > 0.5)
      ) {
        addCandidate(8 + urg.curiosity * 6, {
          activity: 'drop_item',
          goalLabel: `Set down ${agent.carrying}`,
          targetSpeciesKey: carriedKey,
          destination: { x: agent.x, y: agent.y },
          duration: 1.0,
        });
      }
    }

    // 2b. Local river/lake edge affordance if currently standing on wet shore or mudbank
    const curTile = world.map.worldToTile(agent.x, agent.y);
    const curTileType = world.map.getTile(curTile.x, curTile.y);
    if (curTileType === 'SHORE' || curTileType === 'MUD_BANK' || curTileType === 'SHALLOW_WATER') {
      const shoreWaterScore =
        scoreLearnedAndCuriosity('consume', 'env:water', 0.9) +
        (urg.thirst > 0.35 ? urg.thirst * 12 : 0);
      addCandidate(shoreWaterScore, {
        activity: 'consume',
        goalLabel: 'Drink from shoreline',
        targetSpeciesKey: 'env:water',
        destination: { x: agent.x, y: agent.y },
        duration: rng.range(2.2, 3.0),
      });
    }

    // 3. Self-affordance: Rest anywhere on the ground when genuinely tired (no shelter knowledge required)
    if (urg.energy > 0.35) {
      const restScore =
        scoreLearnedAndCuriosity('rest_ground', 'env:ground', 0.1) +
        (urg.energy > 0.55 ? (urg.energy - 0.3) * 95 : (urg.energy - 0.3) * 20);
      addCandidate(restScore, {
        activity: 'rest_ground',
        goalLabel: 'Rest on the ground',
        targetSpeciesKey: 'env:ground',
        destination: { x: agent.x, y: agent.y },
        duration: rng.range(5.0, 8.5),
      });
    }

    // 4. Options derived STRICTLY from this agent's personal spatialMemory (perceived/remembered entities)
    const rememberedEntries = Object.values(knowledge.spatialMemory).filter(
      (m) => m.alive && !isTargetUnreachable(agent, m.id, now),
    );

    for (const mem of rememberedEntries) {
      const dist = Math.hypot(mem.x - agent.x, mem.y - agent.y);
      const isCurrentlyPerceived = knowledge.perceivedEntityIds.includes(mem.id);
      const dPen = distancePenalty(agent.x, agent.y, mem.x, mem.y);
      const recentPen = agent.recentTargets.includes(mem.id) ? 9 : 0;

      if (mem.category === 'object') {
        const liveObj = world.objects.find((o) => o.id === mem.id);
        // Only discover depletion/reservation if currently looking at it or when arriving
        if (isCurrentlyPerceived) {
          if (!liveObj || !liveObj.active || liveObj.quantity <= 0) {
            mem.alive = false;
            continue;
          }
          if (liveObj.occupiedBy && liveObj.occupiedBy !== agent.id) {
            continue;
          }
        }

        const dest: WorldPoint =
          liveObj?.kind === 'berry_bush' ||
          liveObj?.kind === 'fruit_tree' ||
          liveObj?.kind === 'large_rock' ||
          liveObj?.kind === 'dead_tree'
            ? this.approachAtSafeOffset(agent, mem.x, mem.y, 18, world.map)
            : { x: mem.x, y: mem.y };

        // A) Examine / touch unfamiliar object
        const examScore =
          scoreLearnedAndCuriosity('touch_examine', mem.speciesKey, 0.85, 1) - dPen - recentPen;
        addCandidate(examScore, {
          activity: 'touch_examine',
          goalLabel: `Examine ${mem.label}`,
          targetObjectId: mem.id,
          targetSpeciesKey: mem.speciesKey,
          destination: dest,
          duration: rng.range(2.2, 3.2),
        });

        // B) Taste / consume / drink directly from perceived object
        const consumeScore =
          scoreLearnedAndCuriosity('consume', mem.speciesKey, 1.05, 2) +
          (urg.hunger >= 0.45 ? urg.hunger * 30 : 0) +
          (urg.thirst >= 0.45 ? urg.thirst * 32 : 0) -
          dPen -
          recentPen * 0.5;
        addCandidate(consumeScore, {
          activity: 'consume',
          goalLabel: `Taste ${mem.label}`,
          targetObjectId: mem.id,
          targetSpeciesKey: mem.speciesKey,
          destination: dest,
          duration: rng.range(2.4, 3.4),
        });

        const caveHasFire =
          agent.inCave &&
          rememberedEntries.some(
            (r) =>
              r.category === 'object' &&
              r.speciesKey === 'env:fire' &&
              Math.hypot(r.x - agent.x, r.y - agent.y) < 160,
          );
        const needCaveFireWarmth = agent.inCave && !caveHasFire;
        const canPrioritizeCraft =
          urg.hunger < 0.55 && urg.thirst < 0.55 && urg.safety < 0.45 && urg.energy < 0.6;

        // C) Pick up portable objects (if hands empty or holding stone_tool)
        if (!agent.carrying || agent.carrying === 'stone_tool') {
          const toolCuriosityBoost =
            canPrioritizeCraft &&
            !agent.hasTool &&
            (liveObj?.kind === 'stone' || liveObj?.kind === 'flint_deposit' || liveObj?.kind === 'animal_bones')
              ? 5 * personality.experimentWeight
              : 0;
          const caveTinderBoost =
            needCaveFireWarmth &&
            urg.hunger < 0.65 &&
            urg.thirst < 0.65 &&
            (liveObj?.kind === 'branch' ||
              liveObj?.kind === 'dry_leaves' ||
              liveObj?.kind === 'stone' ||
              liveObj?.kind === 'flint_deposit')
              ? 7 + urg.safety * 8
              : 0;
          const pickScore =
            scoreLearnedAndCuriosity('pick_up', mem.speciesKey, 0.8, 0.5) +
            toolCuriosityBoost +
            caveTinderBoost -
            dPen -
            recentPen;
          addCandidate(pickScore, {
            activity: 'pick_up',
            goalLabel: `Pick up ${mem.label}`,
            targetObjectId: mem.id,
            targetSpeciesKey: mem.speciesKey,
            destination: dest,
            duration: rng.range(1.8, 2.6),
          });
        }

        // D) Experiment: combine carried item with this object (or strike stones/pry logs bare-handed)
        const canStrikeOrProbeBareHanded =
          !agent.hasTool &&
          (liveObj?.kind === 'stone' ||
            liveObj?.kind === 'flint_deposit' ||
            liveObj?.kind === 'large_rock');
        if (agent.carrying || liveObj?.kind === 'fallen_log' || canStrikeOrProbeBareHanded) {
          const carriedPart = agent.carriedSpeciesKey ?? agent.carrying ?? 'hands';
          const expKey = `${mem.speciesKey}+${carriedPart}`;
          const toolSeekBonus = canPrioritizeCraft && !agent.hasTool ? 4 * personality.experimentWeight : 0;
          const caveFireNeedBonus =
            needCaveFireWarmth &&
            urg.hunger < 0.65 &&
            urg.thirst < 0.65 &&
            (agent.carrying === 'stone' ||
              agent.carrying === 'flint' ||
              agent.carrying === 'stone_tool' ||
              agent.carrying === 'branch' ||
              agent.carrying === 'leaves' ||
              liveObj?.kind === 'branch' ||
              liveObj?.kind === 'dry_leaves' ||
              liveObj?.kind === 'leaf_shelter' ||
              liveObj?.kind === 'stone' ||
              liveObj?.kind === 'flint_deposit')
              ? (world.isNight || weather === 'storm' || weather === 'rain' ? 14 : 8) + urg.safety * 12
              : 0;
          const expScore =
            scoreLearnedAndCuriosity('experiment', expKey, 1.0 * personality.experimentWeight, 1) +
            toolSeekBonus +
            caveFireNeedBonus -
            dPen -
            recentPen;
          addCandidate(expScore, {
            activity: 'experiment',
            goalLabel: agent.carrying
              ? `Experiment with ${agent.carrying} & ${mem.label}`
              : `Test ${mem.label}`,
            targetObjectId: mem.id,
            targetSpeciesKey: expKey,
            destination: dest,
            duration: rng.range(2.5, 3.6),
          });
        }

        // E) Rest / take shelter near/on object (leaves, cave, campfire warmth)
        const shelterBelief = getBelief(agent, 'sleep', mem.speciesKey);
        const learnedSafeShelter =
          (shelterBelief?.avgSafetyDelta ?? 0) > 1.5 || (shelterBelief?.avgEnergyDelta ?? 0) > 6;
        const stormOrNightShelterDrive =
          (weather === 'rain' || weather === 'storm' || world.isNight) && learnedSafeShelter
            ? (weather === 'storm' ? 22 : 11) + urg.safety * 18
            : 0;
        if (urg.energy > 0.25 || stormOrNightShelterDrive > 8) {
          const sleepScore =
            scoreLearnedAndCuriosity('sleep', mem.speciesKey, 0.45, 0.5) +
            urg.energy * 22 +
            stormOrNightShelterDrive -
            dPen;
          addCandidate(sleepScore, {
            activity: 'sleep',
            goalLabel: `Rest near ${mem.label}`,
            targetObjectId: mem.id,
            targetSpeciesKey: mem.speciesKey,
            destination: dest,
            duration: rng.range(6.5, 10.0),
          });
        }
      } else if (mem.category === 'wildlife') {
        const liveAnimal = world.wildlife.find((w) => w.id === mem.id);
        if (isCurrentlyPerceived && (!liveAnimal || !liveAnimal.alive)) {
          mem.alive = false;
          continue;
        }
        // Refresh position if currently perceived
        const wx = isCurrentlyPerceived && liveAnimal ? liveAnimal.x : mem.x;
        const wy = isCurrentlyPerceived && liveAnimal ? liveAnimal.y : mem.y;

        // Threat beliefs learned from prior injuries/scares with this creature species
        const confrontBelief = getBelief(agent, 'confront', mem.speciesKey);
        const touchBelief = getBelief(agent, 'touch_examine', mem.speciesKey);
        const learnedDanger = Math.max(
          0,
          -(confrontBelief?.avgHealthDelta ?? 0) * 1.6 - (confrontBelief?.avgSafetyDelta ?? 0),
          -(touchBelief?.avgHealthDelta ?? 0) * 1.6 - (touchBelief?.avgSafetyDelta ?? 0),
        );

        // Perceived peers already near this animal enable emergent cooperative hunting or group defense
        let nearbyAllies = 0;
        for (const pid of knowledge.perceivedEntityIds) {
          if (pid === agent.id) continue;
          const peer = world.agents.find((a) => a.id === pid);
          if (!peer || peer.posture === 'sleep') continue;
          if (Math.hypot(peer.x - wx, peer.y - wy) < 105) {
            nearbyAllies +=
              peer.activity === 'confront' || peer.activity === 'hunt_prey' ? 2 : 1;
          }
        }
        const hunExp = getHuntingExperience(agent, mem.speciesKey);

        // A) Retreat away from nearby creature if hurt/afraid or cautious (uses learned refuge/high-ground or away vector!)
        if (isCurrentlyPerceived && dist < 135) {
          const awayVec = this.pickRetreatPoint(agent, wx, wy, world.map, rng);
          const retreatScore =
            scoreLearnedAndCuriosity('retreat', mem.speciesKey, 0.25) +
            learnedDanger * 1.35 +
            (urg.safety * 45 + (dist < 65 ? 18 : 0)) * personality.cautionWeight -
            (agent.hasTool && nearbyAllies >= 2 ? 12 : 0);
          addCandidate(retreatScore, {
            activity: 'retreat',
            goalLabel: `Back away from ${mem.label}`,
            targetWildlifeId: mem.id,
            targetSpeciesKey: mem.speciesKey,
            destination: awayVec,
            duration: 2.2,
            run: learnedDanger > 10 || urg.safety > 0.55,
          });
        }

        // B) Observe creature at medium distance
        const obsScore =
          scoreLearnedAndCuriosity('observe_peer', mem.speciesKey, 0.7, 3) - dPen - recentPen;
        addCandidate(obsScore, {
          activity: 'observe_peer',
          goalLabel: `Watch ${mem.label}`,
          targetWildlifeId: mem.id,
          targetSpeciesKey: mem.speciesKey,
          destination: this.approachAtSafeOffset(agent, wx, wy, 56, world.map),
          duration: rng.range(2.6, 3.8),
        });

        // C) Confront / hunt creature (shaped by tools, cooperative peers nearby, hunger & learned skill)
        const groupHuntBonus =
          nearbyAllies > 0 ? Math.min(20, nearbyAllies * 6 * personality.cooperationWeight) : 0;
        const skillConfidence = Math.min(10, hunExp.combatTrials * 2.5);
        const confrontScore =
          scoreLearnedAndCuriosity(
            'confront',
            mem.speciesKey,
            0.55 * personality.laborWeight,
            6,
          ) +
          (agent.hasTool ? urg.hunger * 16 + 4 : 0) +
          groupHuntBonus +
          skillConfidence -
          dPen -
          recentPen;
        addCandidate(confrontScore, {
          activity: 'confront',
          goalLabel: nearbyAllies > 0 ? `Pursue ${mem.label} together` : `Approach ${mem.label}`,
          targetWildlifeId: mem.id,
          targetSpeciesKey: mem.speciesKey,
          destination: { x: wx, y: wy },
          duration: 0.6,
          run: agent.hasTool || dist < 68 || nearbyAllies > 0,
        });
      } else if (mem.category === 'agent') {
        const peer = world.agents.find((a) => a.id === mem.id);
        if (!peer) {
          mem.alive = false;
          continue;
        }
        if (isCurrentlyPerceived && (peer.posture === 'sleep' || peer.activity === 'retreat')) {
          continue;
        }

        const px = isCurrentlyPerceived ? peer.x : mem.x;
        const py = isCurrentlyPerceived ? peer.y : mem.y;
        const trust = knowledge.peerTrust[peer.id] ?? 0;

        // A) Vocalize / gesture toward peer (emerges naturally as social need drops or trust builds)
        const socialNeedDrive = Math.max(0, urg.social - 0.35) * 32 * personality.socialWeight;
        const vocScore =
          scoreLearnedAndCuriosity('vocalize', mem.speciesKey, 0.55 * personality.socialWeight) +
          socialNeedDrive +
          trust * 8 -
          dPen * 0.8 -
          recentPen * 0.5;
        addCandidate(vocScore, {
          activity: 'vocalize',
          goalLabel: `Signal to ${peer.name}`,
          targetAgentId: peer.id,
          targetSpeciesKey: mem.speciesKey,
          destination: { x: px, y: py },
          duration: rng.range(2.8, 4.0),
        });

        // B) Observe peer to learn from what they are doing
        const watchScore =
          scoreLearnedAndCuriosity('observe_peer', mem.speciesKey, 0.9 * personality.curiosityWeight) +
          urg.curiosity * 18 -
          dPen * 0.7 -
          recentPen;
        addCandidate(watchScore, {
          activity: 'observe_peer',
          goalLabel: `Observe ${peer.name}`,
          targetAgentId: peer.id,
          targetSpeciesKey: mem.speciesKey,
          destination: this.approachAtSafeOffset(agent, px, py, 48, world.map),
          duration: rng.range(2.8, 4.2),
        });

        // C) Offer / give carried item to peer (higher urgency when visibly hungry trusted peer)
        if (agent.carrying && agent.carrying !== 'stone_tool') {
          const peerHungryVisualBonus =
            isCurrentlyPerceived &&
            peer.needs.hunger > 55 &&
            (agent.carrying === 'berry' ||
              agent.carrying === 'fruit' ||
              agent.carrying === 'root' ||
              agent.carrying === 'nut' ||
              agent.carrying === 'mushroom' ||
              agent.carrying === 'meat')
              ? 16 * personality.cooperationWeight
              : 0;
          const giveScore =
            scoreLearnedAndCuriosity('give_item', mem.speciesKey, 0.7 * personality.cooperationWeight) +
            trust * 16 * personality.cooperationWeight +
            peerHungryVisualBonus -
            dPen * 0.8;
          addCandidate(giveScore, {
            activity: 'give_item',
            goalLabel: `Offer ${agent.carrying} to ${peer.name}`,
            targetAgentId: peer.id,
            targetSpeciesKey: mem.speciesKey,
            destination: { x: px, y: py },
            duration: rng.range(2.6, 3.6),
          });
        }

        // D) Emergent pair-bonding / reproduction only after both agents have explored survival,
        // built genuine mutual trust, and are healthy, fed, and safe
        const mutualTrust = Math.min(trust, peer.knowledge.peerTrust[agent.id] ?? 0);
        const selfBeliefCount = Object.keys(knowledge.beliefs).length;
        const peerBeliefCount = Object.keys(peer.knowledge.beliefs).length;
        if (
          agent.ageScale >= 0.85 &&
          peer.ageScale >= 0.85 &&
          agent.sex !== peer.sex &&
          agent.reproduceCooldown <= 0 &&
          peer.reproduceCooldown <= 0 &&
          agent.gestationTimer <= 0 &&
          peer.gestationTimer <= 0 &&
          world.agents.length < 10 &&
          mutualTrust >= 0.38 &&
          selfBeliefCount >= 2 &&
          peerBeliefCount >= 2 &&
          agent.health >= 70 &&
          peer.health >= 70 &&
          urg.safety < 0.5 &&
          urg.hunger < 0.6 &&
          urg.thirst < 0.6 &&
          urg.energy < 0.6
        ) {
          addCandidate(18 + mutualTrust * 26 + urg.social * 14, {
            activity: 'reproduce',
            goalLabel: `Bond with ${peer.name}`,
            targetAgentId: peer.id,
            targetSpeciesKey: mem.speciesKey,
            destination: { x: px, y: py },
            duration: 4.5,
          });
        }
      }
    }

    // 5. Yell across the valley to call anyone (when isolated or alarmed) & locate heard yells
    const nearbyPeerCount = world.agents.filter(
      (other) => other.id !== agent.id && Math.hypot(other.x - agent.x, other.y - agent.y) < 95,
    ).length;
    if (
      nearbyPeerCount === 0 &&
      !agent.recentTargets.includes('self:yell') &&
      urg.hunger < 0.72 &&
      urg.thirst < 0.72 &&
      (urg.social > 0.36 || urg.safety > 0.52)
    ) {
      const yellScore =
        (urg.social > 0.42 ? 11 + urg.social * 20 : 8) * personality.socialWeight +
        (urg.safety > 0.52 ? 10 : 0);
      addCandidate(yellScore, {
        activity: 'yell_call',
        goalLabel: urg.safety > 0.52 ? 'Yell for help!' : 'Yell to call anyone',
        targetSpeciesKey: 'agent:hominin',
        destination: { x: agent.x, y: agent.y },
        duration: 2.2,
      });
    }

    for (const sig of agent.inboxSignals) {
      if (sig.kind !== 'yell' || sig.originX === undefined || sig.originY === undefined) continue;
      if (now - sig.simSeconds > 28) continue;
      if (agent.recentTargets.includes(sig.fromId)) continue;
      const caller = world.agents.find((a) => a.id === sig.fromId);
      if (!caller || caller.posture === 'sleep') continue;
      const sigDist = Math.hypot(sig.originX - agent.x, sig.originY - agent.y);
      if (sigDist < 52) continue;

      const dPen = distancePenalty(agent.x, agent.y, sig.originX, sig.originY);
      const helpBonus = sig.decision.action === 'A' && agent.hasTool ? 12 : 0;
      const respondScore =
        16 + urg.social * 22 * personality.socialWeight + helpBonus - dPen * 0.45;
      addCandidate(respondScore, {
        activity: 'vocalize',
        goalLabel: `Locate yell from ${sig.fromName} (${sig.bearing ?? 'nearby'})`,
        targetAgentId: sig.fromId,
        targetSpeciesKey: 'agent:hominin',
        destination: { x: sig.originX, y: sig.originY },
        duration: rng.range(2.6, 3.6),
      });
    }

    // 6. Explore unfamiliar territory (baseline curiosity drive when no known urgent target dominates)
    const exploreDest = this.pickExploreDestination(agent, world.map, rng, rememberedEntries);
    const exploreScore =
      (9 + urg.curiosity * 11 + (rememberedEntries.length === 0 ? 16 : 0)) *
      Math.min(1.3, personality.curiosityWeight);
    addCandidate(exploreScore, {
      activity: 'explore',
      goalLabel: 'Explore unfamiliar ground',
      targetSpeciesKey: 'env:terrain',
      destination: exploreDest,
      duration: rng.range(2.2, 3.2),
    });

    candidates.sort((a, b) => b.score - a.score);
    return (
      candidates[0]?.plan ?? {
        activity: 'explore',
        goalLabel: 'Roam the wilds',
        targetSpeciesKey: 'env:terrain',
        destination: exploreDest,
        duration: 2.5,
      }
    );
  }

  private pickRetreatPoint(
    agent: AgentState,
    threatX: number,
    threatY: number,
    map: WorldMap,
    rng: SeededRandom,
  ): WorldPoint {
    // Consider remembered safe places (caves/shelters/campfires) ONLY if the agent personally learned safety there
    // AND moving toward them increases distance from the current threat
    const curThreatDist = Math.hypot(agent.x - threatX, agent.y - threatY);
    const hasLearnedShelterSafety = Object.values(agent.knowledge.beliefs).some(
      (b) =>
        (b.action === 'sleep' || b.action === 'rest_ground' || b.action === 'experiment') &&
        b.avgSafetyDelta >= 3,
    );
    if (hasLearnedShelterSafety) {
      let bestHaven: WorldPoint | null = null;
      let bestHavenScore = -Infinity;
      for (const place of Object.values(agent.knowledge.rememberedPlaces)) {
        if (place.category !== 'cave' && place.category !== 'landmark') continue;
        const nextDistFromThreat = Math.hypot(place.x - threatX, place.y - threatY);
        if (nextDistFromThreat <= curThreatDist + 16) continue;
        const travel = Math.hypot(place.x - agent.x, place.y - agent.y);
        if (travel > 320) continue;
        const score = (nextDistFromThreat - curThreatDist) - travel * 0.25;
        if (score > bestHavenScore) {
          bestHavenScore = score;
          bestHaven = { x: place.x, y: place.y };
        }
      }
      if (bestHaven) return bestHaven;
    }

    return pickAwayVector(agent, threatX, threatY, map, rng);
  }

  private approachAtSafeOffset(
    agent: AgentState,
    tx: number,
    ty: number,
    desiredDist: number,
    map: WorldMap,
  ): WorldPoint {
    const dx = agent.x - tx;
    const dy = agent.y - ty;
    const mag = Math.hypot(dx, dy) || 1;
    const px = tx + (dx / mag) * desiredDist;
    const py = ty + (dy / mag) * desiredDist;
    const tile = map.worldToTile(px, py);
    if (map.isWalkable(tile.x, tile.y)) {
      return map.tileToWorldCenter(tile.x, tile.y);
    }
    return { x: tx, y: ty };
  }

  private pickExploreDestination(
    agent: AgentState,
    map: WorldMap,
    rng: SeededRandom,
    memories: readonly SpatialMemoryEntry[],
  ): WorldPoint {
    // Pick a walkable tile biased toward unvisited 64px sectors and away from remembered threats
    let bestPoint: WorldPoint | null = null;
    let bestScore = -Infinity;

    const urgentForageRoam = agent.needs.thirst > 50 || agent.needs.hunger > 50;
    for (let attempt = 0; attempt < 28; attempt++) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = urgentForageRoam ? rng.range(130, 420) : rng.range(90, 320);
      const wx = agent.x + Math.cos(angle) * radius;
      const wy = agent.y + Math.sin(angle) * radius;
      const tile = map.worldToTile(wx, wy);
      if (!map.isWalkable(tile.x, tile.y)) continue;

      const center = map.tileToWorldCenter(tile.x, tile.y);
      const sectorKey = `${Math.floor(center.x / 64)},${Math.floor(center.y / 64)}`;
      const visitedAt = agent.knowledge.exploredCells[sectorKey];
      const biome = map.getBiome(tile.x, tile.y);
      const biomeBonus = agent.knowledge.discoveredBiomes[biome] === undefined ? 10 : 0;
      let score = (visitedAt === undefined ? 25 : -12) + biomeBonus;

      // Avoid wandering straight back onto creatures that previously hurt this agent
      for (const mem of memories) {
        if (mem.category !== 'wildlife') continue;
        const harm = getBelief(agent, 'confront', mem.speciesKey)?.avgHealthDelta ?? 0;
        if (harm < -3 && Math.hypot(center.x - mem.x, center.y - mem.y) < 110) {
          score -= 22;
        }
      }

      score += rng.range(0, 6);
      if (score > bestScore) {
        bestScore = score;
        bestPoint = center;
      }
    }

    if (bestPoint) return bestPoint;

    for (let attempt = 0; attempt < 16; attempt++) {
      const tx = rng.int(6, map.width - 7);
      const ty = rng.int(10, map.height - 6);
      if (map.isWalkable(tx, ty)) {
        return map.tileToWorldCenter(tx, ty);
      }
    }
    return { x: agent.x, y: agent.y };
  }
}

export function pickAwayVector(
  agent: AgentState,
  threatX: number,
  threatY: number,
  map: WorldMap,
  rng: SeededRandom,
): WorldPoint {
  const dx = agent.x - threatX;
  const dy = agent.y - threatY;
  const baseAngle = Math.hypot(dx, dy) > 0.1 ? Math.atan2(dy, dx) : rng.range(0, Math.PI * 2);

  let bestPoint: WorldPoint | null = null;
  let bestScore = -Infinity;

  for (const spread of [0, 0.4, -0.4, 0.85, -0.85, 1.3, -1.3]) {
    const a = baseAngle + spread;
    for (const dist of [130, 96, 64]) {
      const tx = Math.floor((agent.x + Math.cos(a) * dist) / TILE_SIZE);
      const ty = Math.floor((agent.y + Math.sin(a) * dist) / TILE_SIZE);
      if (!map.isWalkable(tx, ty)) continue;
      const pt = map.tileToWorldCenter(tx, ty);
      const distGain = Math.hypot(pt.x - threatX, pt.y - threatY) - Math.hypot(agent.x - threatX, agent.y - threatY);
      const elevBonus = map.getElevation(tx, ty) >= 0.55 ? 24 : 0;
      const caveBonus = map.isInCave(pt.x, pt.y) ? 20 : 0;
      const score = distGain + elevBonus + caveBonus - Math.abs(spread) * 14;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = pt;
      }
    }
  }

  return bestPoint ?? { x: agent.x, y: agent.y };
}
