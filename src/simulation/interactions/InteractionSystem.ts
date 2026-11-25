import { mapProtoToLegacyExpression } from '../ai/NeedsSystem';
import {
  AgentDecision,
  ProtoDigit,
  ProtoKey,
  resolveDecision,
} from '../communication/PrimalLanguage';
import { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/SeededRandom';
import { turnToward } from '../navigation/Steering';
import {
  AgentState,
  HandGesture,
  SimulationClockSnapshot,
  TribeMilestones,
  WorldObject,
} from '../types';
import { WildlifeSystem } from '../wildlife/WildlifeSystem';
import { WorldMap } from '../world/WorldMap';

export interface InteractionContext {
  agents: AgentState[];
  objects: WorldObject[];
  wildlife: WildlifeSystem;
  milestones: TribeMilestones;
  map: WorldMap;
  eventBus: EventBus;
  clock: SimulationClockSnapshot;
  rng: SeededRandom;
}

function clampDigit(n: number): ProtoDigit {
  const v = Math.max(0, Math.min(9, Math.round(n)));
  return String(v) as ProtoDigit;
}

export class InteractionSystem {
  private speakDecision(agent: AgentState, decision: AgentDecision, duration = 3.6): void {
    const resolved = resolveDecision(decision);
    agent.expressionKey = resolved.expression.key;
    agent.expressionState = resolved.expression.state;
    agent.expression = mapProtoToLegacyExpression(resolved.expression.key);
    agent.lastDecision = decision;

    if (resolved.utterance) {
      agent.lastUtterance = resolved.utterance;
      agent.speechText = resolved.utterance.raw;
      agent.speechQuantity = decision.quantity ?? null;
      agent.speechTimer = duration;
    }
  }

  beginAction(agent: AgentState, ctx: InteractionContext): void {
    const targetObj = agent.targetObjectId
      ? ctx.objects.find((o) => o.id === agent.targetObjectId)
      : undefined;
    const targetPeer = agent.targetAgentId
      ? ctx.agents.find((a) => a.id === agent.targetAgentId)
      : undefined;
    const targetAnimal = agent.targetWildlifeId
      ? ctx.wildlife.getAnimals().find((w) => w.id === agent.targetWildlifeId)
      : undefined;

    if (targetObj) {
      turnToward(agent, targetObj.x, targetObj.y);
    } else if (targetPeer) {
      turnToward(agent, targetPeer.x, targetPeer.y);
    } else if (targetAnimal) {
      turnToward(agent, targetAnimal.x, targetAnimal.y);
    }

    switch (agent.activity) {
      case 'mourn_abandon': {
        agent.posture = 'crouch';
        agent.gesture = 'think_head';
        agent.activityLabel = `Mourning ${targetObj?.deceasedName ?? 'fallen'}`;
        this.speakDecision(agent, {
          action: 'N',
          resource: 'Z',
          quantity: '0',
          addressing: 'J',
          expression: 'G',
        });
        break;
      }

      case 'offer_scavengers': {
        agent.posture = 'bend_pick';
        agent.gesture = 'reach';
        agent.activityLabel = `Offering ${targetObj?.deceasedName ?? 'fallen'} to scavengers`;
        this.speakDecision(agent, {
          action: 'R',
          resource: 'O',
          quantity: '1',
          addressing: 'J',
          expression: 'G',
        });
        break;
      }

      case 'bury_dead': {
        agent.posture = 'crouch';
        agent.gesture = 'reach';
        agent.activityLabel = `Burying ${targetObj?.deceasedName ?? 'fallen'}`;
        this.speakDecision(agent, {
          action: 'R',
          resource: 'H',
          quantity: '1',
          addressing: 'J',
          expression: 'G',
        });
        break;
      }

      case 'visit_grave': {
        agent.posture = 'crouch';
        agent.gesture = 'think_head';
        agent.activityLabel = `Remembering at ${targetObj?.label ?? 'cairn'}`;
        this.speakDecision(agent, {
          action: 'J',
          resource: 'M',
          quantity: '1',
          expression: 'G',
        });
        break;
      }

      case 'reproduce': {
        agent.posture = 'bond_embrace';
        agent.gesture = 'none';
        agent.activityLabel = `Bonding with ${targetPeer?.name ?? 'mate'}`;
        this.speakDecision(agent, {
          action: 'G',
          resource: 'J',
          quantity: '2',
          addressing: 'J',
          expression: 'B',
        });
        if (targetPeer && targetPeer.posture !== 'sleep') {
          turnToward(targetPeer, agent.x, agent.y);
          targetPeer.posture = 'bond_embrace';
          targetPeer.gesture = 'none';
          targetPeer.activityLabel = `Bonding with ${agent.name}`;
          this.speakDecision(targetPeer, {
            action: 'Y',
            resource: 'G',
            quantity: '1',
            addressing: 'J',
            expression: 'W',
          });
          targetPeer.reactionTimer = agent.actionDuration + 0.3;
        }
        break;
      }

      case 'flee_predator': {
        agent.posture = 'startle';
        agent.gesture = 'raise_hand';
        agent.activityLabel = 'Escaping predator in cave';
        ctx.milestones.huntedOrSurvived = true;
        this.speakDecision(agent, {
          action: 'D',
          resource: 'V',
          quantity: '1',
          expression: 'F',
        });
        ctx.eventBus.emit(
          ctx.clock,
          'environment',
          `${agent.name} fled into the cave from ${targetAnimal?.label ?? 'a predator'}: "${agent.speechText}"`,
          agent.id,
          agent.name,
        );
        break;
      }

      case 'deter_predator': {
        agent.posture = 'communicate';
        agent.gesture = 'raise_hand';
        agent.activityLabel = `Warding off ${targetAnimal?.label ?? 'predator'}`;
        ctx.milestones.huntedOrSurvived = true;
        if (targetAnimal) {
          ctx.wildlife.scarePredator(targetAnimal.id, agent.x, agent.y);
        }
        this.speakDecision(agent, {
          action: 'D',
          resource: 'N',
          quantity: '1',
          expression: 'P',
        });
        ctx.eventBus.emit(
          ctx.clock,
          'interaction',
          `${agent.name} raised a chipped flint stone and drove off ${targetAnimal?.label ?? 'the predator'}!`,
          agent.id,
          agent.name,
        );
        break;
      }

      case 'craft_tool': {
        agent.posture = 'crouch';
        agent.gesture = 'interact' as unknown as HandGesture;
        agent.gesture = 'reach';
        agent.activityLabel = 'Knapping first stone tool';
        this.speakDecision(agent, {
          action: 'K',
          resource: 'C',
          quantity: '1',
          expression: 'K',
        });
        break;
      }

      case 'hunt_prey': {
        agent.posture = 'interact';
        agent.gesture = 'reach';
        agent.activityLabel = `Hunting ${targetAnimal?.label ?? 'prey'}`;
        this.speakDecision(agent, {
          action: 'Z',
          resource: 'C',
          quantity: '1',
          expression: 'K',
        });
        break;
      }

      case 'scavenge_meat': {
        agent.posture = 'bend_pick';
        agent.gesture = 'reach';
        agent.activityLabel = 'Scavenging meat';
        this.speakDecision(agent, {
          action: 'K',
          resource: 'E',
          quantity: '2',
          expression: 'E',
        });
        break;
      }

      case 'harvest_berries': {
        agent.posture = 'interact';
        agent.gesture = 'reach';
        agent.activityLabel = 'Gathering wild fruit';
        const qty = clampDigit(targetObj?.quantity ?? 3);
        this.speakDecision(agent, {
          action: 'K',
          resource: 'F',
          quantity: qty,
          expression: 'E',
        });
        break;
      }

      case 'dig_roots': {
        agent.posture = 'crouch';
        agent.gesture = 'reach';
        agent.activityLabel = 'Digging wild roots & greens';
        this.speakDecision(agent, {
          action: 'K',
          resource: 'F',
          quantity: clampDigit(targetObj?.quantity ?? 2),
          expression: 'K',
        });
        break;
      }

      case 'forage_nuts': {
        agent.posture = 'bend_pick';
        agent.gesture = 'reach';
        agent.activityLabel = 'Foraging wild nuts & grubs';
        this.speakDecision(agent, {
          action: 'K',
          resource: 'F',
          quantity: clampDigit(targetObj?.quantity ?? 2),
          expression: 'C',
        });
        break;
      }

      case 'eat_food': {
        agent.posture = 'sit';
        agent.gesture = 'hold';
        agent.activityLabel = `Eating wild ${agent.carrying ?? 'food'}`;
        this.speakDecision(agent, {
          action: 'E',
          resource: 'F',
          quantity: '1',
          expression: 'J',
        });
        break;
      }

      case 'share_food': {
        agent.posture = 'communicate';
        agent.gesture = 'show_object';
        agent.activityLabel = `Sharing food with ${targetPeer?.name ?? 'kin'}`;
        this.speakDecision(agent, {
          action: 'E',
          resource: 'F',
          quantity: '2',
          addressing: 'J',
          expression: 'B',
        });
        if (targetPeer && targetPeer.posture !== 'sleep') {
          turnToward(targetPeer, agent.x, agent.y);
          targetPeer.gesture = 'give_receive';
          this.speakDecision(targetPeer, {
            action: 'Y',
            resource: 'F',
            quantity: '2',
            addressing: 'J',
            expression: 'W',
          });
          targetPeer.reactionTimer = 3.0;
        }
        break;
      }

      case 'sleep': {
        if (targetObj && (!targetObj.occupiedBy || targetObj.occupiedBy === agent.id)) {
          targetObj.occupiedBy = agent.id;
          agent.x = targetObj.x;
          agent.y = targetObj.y;
        }
        agent.posture = 'sleep';
        agent.gesture = 'none';
        agent.activityLabel = 'Resting on dry leaves';
        this.speakDecision(
          agent,
          {
            action: 'R',
            resource: 'H',
            quantity: '1',
            expression: 'Q',
          },
          2.2,
        );
        ctx.eventBus.emit(
          ctx.clock,
          'interaction',
          `${agent.name} curled up on dry cave leaves.`,
          agent.id,
          agent.name,
          targetObj?.id,
        );
        break;
      }

      case 'inspect_stone':
      case 'inspect_object': {
        agent.posture = 'crouch';
        agent.gesture = 'think_head';
        agent.activityLabel = `Examining ${targetObj?.label ?? 'stone'}`;
        this.speakDecision(agent, {
          action: 'K',
          resource: 'C',
          quantity: '1',
          expression: 'C',
        });
        ctx.eventBus.emit(
          ctx.clock,
          'interaction',
          `${agent.name} examined ${targetObj?.label.toLowerCase() ?? 'a stone'}: "${agent.speechText}" (${agent.lastUtterance?.translation})`,
          agent.id,
          agent.name,
          targetObj?.id,
        );
        break;
      }

      case 'drink_water': {
        agent.posture = 'crouch';
        agent.gesture = 'reach';
        agent.activityLabel = 'Drinking from river';
        this.speakDecision(agent, {
          action: 'K',
          resource: 'B',
          quantity: '2',
          expression: 'O',
        });
        ctx.eventBus.emit(
          ctx.clock,
          'interaction',
          `${agent.name} drank from the river: "${agent.speechText}"`,
          agent.id,
          agent.name,
          targetObj?.id,
        );
        break;
      }

      case 'socialize': {
        const gestures: HandGesture[] = ['wave', 'talk_gesture', 'raise_hand', 'point'];
        agent.posture = 'communicate';
        agent.gesture = agent.carrying ? 'show_object' : ctx.rng.pick(gestures);
        agent.activityLabel = `Communicating with ${targetPeer?.name ?? 'kin'}`;

        const topicRes: ProtoKey =
          agent.carrying === 'berry' || agent.carrying === 'root' || agent.carrying === 'nut'
            ? 'F'
            : agent.hasTool
              ? 'C'
              : ctx.rng.pick(['F', 'B', 'C', 'P', 'G']);
        const topicQty = clampDigit(ctx.rng.int(1, 4));
        const exprKey: ProtoKey = ctx.rng.pick(['E', 'J', 'W', 'C']);

        this.speakDecision(agent, {
          action: agent.carrying ? 'K' : ctx.rng.pick(['K', 'W', 'Y', 'P']),
          resource: topicRes,
          quantity: topicQty,
          addressing: 'J',
          expression: exprKey,
        });

        if (targetPeer && targetPeer.posture !== 'sleep') {
          turnToward(targetPeer, agent.x, agent.y);
          if (targetPeer.phase !== 'acting' || targetPeer.activity === 'wander') {
            targetPeer.posture = 'communicate';
            targetPeer.gesture = ctx.rng.pick(['wave', 'talk_gesture', 'raise_hand']);
            this.speakDecision(targetPeer, {
              action: ctx.rng.pick(['Y', 'K', 'W']),
              resource: topicRes,
              quantity: topicQty,
              addressing: 'J',
              expression: ctx.rng.pick(['C', 'W', 'B', 'M']),
            });
            targetPeer.reactionTimer = 3.0;
          }
        }

        ctx.eventBus.emit(
          ctx.clock,
          'social',
          `${agent.name} signaled ${targetPeer?.name ?? 'companion'}: "${agent.speechText}" (${agent.lastUtterance?.translation})`,
          agent.id,
          agent.name,
          targetPeer?.id,
        );
        break;
      }

      case 'explore': {
        agent.posture = 'look_around';
        agent.gesture = ctx.rng.chance(0.45) ? 'point' : 'none';
        agent.activityLabel = 'Scanning the wilds';
        this.speakDecision(agent, {
          action: 'P',
          resource: 'O',
          quantity: '1',
          expression: 'Z',
        });
        break;
      }

      default: {
        agent.posture = 'idle';
        agent.gesture = 'none';
        agent.activityLabel = 'Alert';
        break;
      }
    }
  }

  tickAction(agent: AgentState, dt: number, _ctx: InteractionContext): void {
    agent.actionTimer += dt;

    if (
      agent.activity === 'socialize' &&
      Math.floor(agent.actionTimer * 2) !== Math.floor((agent.actionTimer - dt) * 2)
    ) {
      const cycle: HandGesture[] = ['talk_gesture', 'point', 'raise_hand', 'wave'];
      agent.gesture = agent.carrying ? 'show_object' : cycle[Math.floor(agent.actionTimer) % cycle.length];
    }

    if (agent.activity === 'sleep') {
      agent.posture = 'sleep';
      if (agent.needs.energy >= 94) {
        agent.actionTimer = agent.actionDuration;
      }
    }

    if (agent.activity === 'reproduce') {
      agent.posture = 'bond_embrace';
      const partner = agent.targetAgentId
        ? _ctx.agents.find((a) => a.id === agent.targetAgentId)
        : undefined;
      if (partner && partner.posture !== 'sleep') {
        turnToward(agent, partner.x, partner.y);
        turnToward(partner, agent.x, agent.y);
        partner.posture = 'bond_embrace';
        partner.gesture = 'none';
      }
    }
  }

  completeAction(agent: AgentState, ctx: InteractionContext): void {
    const targetObj = agent.targetObjectId
      ? ctx.objects.find((o) => o.id === agent.targetObjectId)
      : undefined;
    const targetPeer = agent.targetAgentId
      ? ctx.agents.find((a) => a.id === agent.targetAgentId)
      : undefined;
    const targetAnimal = agent.targetWildlifeId
      ? ctx.wildlife.getAnimals().find((w) => w.id === agent.targetWildlifeId)
      : undefined;

    switch (agent.activity) {
      case 'mourn_abandon': {
        if (targetObj && targetObj.kind === 'fallen_body') {
          targetObj.occupiedBy = 'abandoned';
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} grieved briefly and left ${targetObj.deceasedName ?? 'the fallen'} behind.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
          if (ctx.milestones.funeraryStage === 'abandon' && ctx.milestones.births >= 1) {
            ctx.milestones.funeraryStage = 'scavenger_offering';
            ctx.eventBus.emit(
              ctx.clock,
              'system',
              'Cultural evolution: the tribe begins carrying their dead to wild scavengers away from shelter.',
            );
          }
        }
        break;
      }

      case 'offer_scavengers': {
        if (targetObj && targetObj.kind === 'fallen_body' && targetObj.active) {
          targetObj.tileX = 47;
          targetObj.tileY = 34;
          targetObj.x = 47 * 16 + 8;
          targetObj.y = 34 * 16 + 8;
          targetObj.insideCave = false;
          targetObj.offeredToScavengers = true;
          targetObj.occupiedBy = null;
          ctx.milestones.scavengerOfferings += 1;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} carried ${targetObj.deceasedName ?? 'the fallen'} to the open glade for scavengers.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
          if (ctx.milestones.toolsCrafted >= 1) {
            ctx.milestones.funeraryStage = 'burial';
            ctx.eventBus.emit(
              ctx.clock,
              'system',
              'Cultural evolution: armed with stone tools, the tribe learns to bury their dead beneath stone cairns.',
            );
          }
        }
        break;
      }

      case 'bury_dead': {
        if (targetObj && targetObj.kind === 'fallen_body' && targetObj.active) {
          const deadName = targetObj.deceasedName ?? 'ancestor';
          targetObj.kind = 'grave_mound';
          targetObj.label = `Grave of ${deadName}`;
          targetObj.occupiedBy = null;
          targetObj.offeredToScavengers = false;
          ctx.milestones.burials += 1;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} buried ${deadName} beneath a stone cairn.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'visit_grave': {
        agent.needs.social = Math.min(100, agent.needs.social + 14);
        break;
      }

      case 'reproduce': {
        const female =
          agent.sex === 'female' ? agent : targetPeer?.sex === 'female' ? targetPeer : null;
        const male = agent.sex === 'male' ? agent : targetPeer?.sex === 'male' ? targetPeer : null;
        if (female && female.gestationTimer <= 0 && ctx.agents.length < 6) {
          female.gestationTimer = 36;
          female.reproduceCooldown = 120;
          if (male) male.reproduceCooldown = 120;
          ctx.milestones.reproduced = true;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} and ${targetPeer?.name ?? 'mate'} bonded — new life is expected soon.`,
            agent.id,
            agent.name,
            targetPeer?.id,
          );
        }
        if (targetPeer && targetPeer.posture === 'bond_embrace') {
          targetPeer.posture = 'idle';
        }
        break;
      }

      case 'craft_tool': {
        if (targetObj && targetObj.kind === 'stone' && targetObj.active) {
          targetObj.active = false;
          targetObj.quantity = 0;
        }
        agent.hasTool = true;
        agent.carrying = 'stone_tool';
        ctx.milestones.craftedTool = true;
        ctx.milestones.toolsCrafted += 1;
        this.speakDecision(agent, {
          action: 'K',
          resource: 'C',
          quantity: '1',
          expression: 'E',
        });
        agent.reactionTimer = 2.8;
        ctx.eventBus.emit(
          ctx.clock,
          'resource',
          `${agent.name} knapped a raw flint stone into a sharp stone tool!`,
          agent.id,
          agent.name,
          targetObj?.id,
        );
        break;
      }

      case 'hunt_prey': {
        if (targetAnimal && targetAnimal.alive) {
          const dist = Math.hypot(targetAnimal.x - agent.x, targetAnimal.y - agent.y);
          if (dist < 42 || agent.hasTool) {
            ctx.wildlife.killPreyAndSpawnCarcass(targetAnimal.id, ctx.objects, ctx.map);
            agent.carrying = 'meat';
            ctx.milestones.huntedOrSurvived = true;
            this.speakDecision(agent, {
              action: 'K',
              resource: 'E',
              quantity: '2',
              expression: 'E',
            });
            ctx.eventBus.emit(
              ctx.clock,
              'resource',
              `${agent.name} hunted a ${targetAnimal.label.toLowerCase()} with a stone tool!`,
              agent.id,
              agent.name,
              targetAnimal.id,
            );
          }
        }
        break;
      }

      case 'scavenge_meat': {
        if (targetObj && targetObj.kind === 'meat_carcass' && targetObj.quantity > 0) {
          targetObj.quantity -= 1;
          if (targetObj.quantity <= 0) targetObj.active = false;
          agent.carrying = 'meat';
          ctx.milestones.huntedOrSurvived = true;
          ctx.eventBus.emit(
            ctx.clock,
            'resource',
            `${agent.name} scavenged meat from ${targetObj.label.toLowerCase()}.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'harvest_berries': {
        if (targetObj && targetObj.kind === 'berry_bush' && targetObj.quantity > 0) {
          targetObj.quantity -= 1;
          agent.carrying = 'berry';
          ctx.milestones.foragedWild = true;
          ctx.eventBus.emit(
            ctx.clock,
            'resource',
            `${agent.name} gathered wild fruit: "${agent.speechText}" (${agent.lastUtterance?.translation})`,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'dig_roots': {
        if (targetObj && targetObj.kind === 'wild_roots' && targetObj.quantity > 0) {
          targetObj.quantity -= 1;
          agent.carrying = 'root';
          ctx.milestones.foragedWild = true;
          ctx.eventBus.emit(
            ctx.clock,
            'resource',
            `${agent.name} unearthed wild roots & greens.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'forage_nuts': {
        if (targetObj && targetObj.kind === 'wild_nuts' && targetObj.quantity > 0) {
          targetObj.quantity -= 1;
          agent.carrying = 'nut';
          ctx.milestones.foragedWild = true;
          ctx.eventBus.emit(
            ctx.clock,
            'resource',
            `${agent.name} gathered wild nuts and bark insects.`,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'eat_food': {
        if (agent.carrying && ['berry', 'root', 'nut', 'meat'].includes(agent.carrying)) {
          const restore = agent.carrying === 'meat' ? 62 : 42;
          const foodName = agent.carrying;
          agent.carrying = agent.hasTool ? 'stone_tool' : null;
          agent.needs.hunger = Math.max(0, agent.needs.hunger - restore);
          agent.needs.energy = Math.min(100, agent.needs.energy + 8);
          this.speakDecision(agent, {
            action: 'Y',
            resource: 'E',
            quantity: '1',
            expression: 'J',
          });
          agent.reactionTimer = 2.0;
          ctx.eventBus.emit(
            ctx.clock,
            'resource',
            `${agent.name} ate wild ${foodName}.`,
            agent.id,
            agent.name,
          );
        }
        break;
      }

      case 'share_food': {
        if (agent.carrying && targetPeer) {
          agent.carrying = agent.hasTool ? 'stone_tool' : null;
          targetPeer.needs.hunger = Math.max(0, targetPeer.needs.hunger - 40);
          targetPeer.needs.social = Math.min(100, targetPeer.needs.social + 24);
          this.speakDecision(targetPeer, {
            action: 'Y',
            resource: 'F',
            quantity: '1',
            addressing: 'J',
            expression: 'B',
          });
          targetPeer.reactionTimer = 2.4;
          agent.needs.social = Math.min(100, agent.needs.social + 25);
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} shared wild food with ${targetPeer.name}: "${agent.speechText}"`,
            agent.id,
            agent.name,
            targetPeer.id,
          );
        }
        break;
      }

      case 'sleep': {
        if (targetObj && targetObj.occupiedBy === agent.id) {
          targetObj.occupiedBy = null;
        }
        agent.posture = 'idle';
        agent.expression = 'neutral';
        agent.expressionKey = 'I';
        agent.expressionState = 'Idle';
        ctx.eventBus.emit(
          ctx.clock,
          'interaction',
          `${agent.name} woke up rested.`,
          agent.id,
          agent.name,
          targetObj?.id,
        );
        break;
      }

      case 'inspect_stone':
      case 'inspect_object': {
        agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 28);
        break;
      }

      case 'drink_water': {
        agent.needs.hunger = Math.max(0, agent.needs.hunger - 8);
        agent.needs.energy = Math.min(100, agent.needs.energy + 6);
        break;
      }

      case 'socialize': {
        agent.needs.social = Math.min(100, agent.needs.social + 26);
        if (targetPeer) {
          targetPeer.needs.social = Math.min(100, targetPeer.needs.social + 20);
        }
        break;
      }

      default:
        break;
    }

    if (targetObj) {
      agent.recentTargets.unshift(targetObj.id);
      if (agent.recentTargets.length > 5) agent.recentTargets.length = 5;
    }
    if (targetPeer) {
      agent.recentTargets.unshift(targetPeer.id);
      if (agent.recentTargets.length > 5) agent.recentTargets.length = 5;
    }

    agent.posture = 'idle';
    agent.gesture = agent.carrying ? 'hold' : 'none';
    agent.targetObjectId = null;
    agent.targetAgentId = null;
    agent.targetWildlifeId = null;
  }

  releaseReservations(agent: AgentState, objects: WorldObject[]): void {
    for (const obj of objects) {
      if (obj.occupiedBy === agent.id) {
        obj.occupiedBy = null;
      }
    }
  }
}
