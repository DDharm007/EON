import {
  adjustPeerTrust,
  computeOutcomeDeltas,
  getAnimalSpeciesKey,
  learnFromOutcome,
  maybeLearnSharedWord,
} from '../ai/AgentKnowledge';
import {
  broadcastAgentYell,
  deliverAgentSignal,
  recordAgentMemory,
} from '../ai/AgentMemory';
import { mapProtoToLegacyExpression } from '../ai/NeedsSystem';
import {
  AgentDecision,
  FACIAL_EXPRESSIONS,
  PROTO_KEYS,
  ProtoKey,
  resolveDecision,
} from '../communication/PrimalLanguage';
import { EventBus } from '../core/EventBus';
import { SeededRandom } from '../core/SeededRandom';
import { turnToward } from '../navigation/Steering';
import {
  ActionLifecycleEvent,
  ActionStateSnapshot,
  AgentNeeds,
  AgentState,
  CarriedItemType,
  CommunicationRecord,
  HandGesture,
  SimulationClockSnapshot,
  TribeMilestones,
  WeatherKind,
  WorldObject,
} from '../types';
import { WildlifeSystem } from '../wildlife/WildlifeSystem';
import { WorldMap } from '../world/WorldMap';
import {
  applyCombinationPhysics,
  applyConsumptionPhysics,
  applyWildlifeContactPhysics,
  CARRIED_PHYSICAL,
} from '../world/WorldPhysics';

export interface InteractionContext {
  agents: AgentState[];
  objects: WorldObject[];
  wildlife: WildlifeSystem;
  milestones: TribeMilestones;
  map: WorldMap;
  eventBus: EventBus;
  clock: SimulationClockSnapshot;
  rng: SeededRandom;
  weather?: WeatherKind;
  nextDynamicId?: () => number;
  onCommunication?: (record: Omit<CommunicationRecord, 'id'>) => void;
  onActionLifecycle?: (record: ActionLifecycleEvent) => void;
}

const RAW_VOCAL_SOUNDS = ['Ooh!', 'Krr!', 'Haa!', 'Mmn!', 'Taa!', 'Grr!', 'Aah!'] as const;

function captureActionStateSnapshot(agent: AgentState): ActionStateSnapshot {
  return {
    health: agent.health,
    hunger: agent.needs.hunger,
    thirst: agent.needs.thirst,
    energy: agent.needs.energy,
    safety: agent.needs.safety,
    social: agent.needs.social,
    curiosity: agent.needs.curiosity,
    carrying: agent.carrying,
    hasTool: agent.hasTool,
    inCave: agent.inCave,
    x: agent.x,
    y: agent.y,
  };
}

export class InteractionSystem {
  private preActionSnapshots = new Map<
    string,
    {
      needs: AgentNeeds;
      health: number;
      carrying: CarriedItemType;
      hasTool: boolean;
      inCave: boolean;
      x: number;
      y: number;
      speciesKey: string;
      stateSnapshot: ActionStateSnapshot;
    }
  >();

  private setRawVocalization(
    agent: AgentState,
    sound: string,
    expressionKey: ProtoKey,
    duration = 2.6,
    ctx?: InteractionContext,
    listener?: AgentState,
    contextLabel?: string,
  ): void {
    const spec = FACIAL_EXPRESSIONS[expressionKey];
    agent.expressionKey = spec.key;
    agent.expressionState = spec.state;
    agent.expression = mapProtoToLegacyExpression(spec.key);
    agent.speechText = sound;
    agent.speechQuantity = null;
    agent.speechTimer = duration;
    agent.knowledge.vocalCounts[sound] = (agent.knowledge.vocalCounts[sound] ?? 0) + 1;
    ctx?.onCommunication?.({
      simSeconds: ctx.clock.elapsedSimSeconds,
      timeFormatted: ctx.clock.timeFormatted,
      speakerId: agent.id,
      speakerName: agent.name,
      listenerId: listener?.id,
      listenerName: listener?.name,
      rawSound: sound,
      expressionKey: spec.key,
      context: contextLabel,
    });
  }

  private speakLearnedDecision(
    agent: AgentState,
    decision: AgentDecision,
    duration = 3.2,
    recipients?: readonly AgentState[],
    simSeconds = 0,
    ctx?: InteractionContext,
  ): void {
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
      agent.knowledge.vocalCounts[resolved.utterance.raw] =
        (agent.knowledge.vocalCounts[resolved.utterance.raw] ?? 0) + 1;
      const listener = recipients?.[0];
      ctx?.onCommunication?.({
        simSeconds,
        timeFormatted: ctx.clock.timeFormatted,
        speakerId: agent.id,
        speakerName: agent.name,
        listenerId: listener?.id,
        listenerName: listener?.name,
        rawSound: resolved.utterance.raw,
        expressionKey: resolved.expression.key,
        protoAction: decision.action,
        protoResource: decision.resource,
        translation: resolved.utterance.translation,
        context: 'proto-signal',
      });

      if (recipients && recipients.length > 0) {
        for (const peer of recipients) {
          if (peer.id === agent.id) continue;
          deliverAgentSignal(peer, {
            fromId: agent.id,
            fromName: agent.name,
            simSeconds,
            decision,
            translation: resolved.utterance.translation,
          });
        }
      }
    }
  }

  private cancelAction(
    agent: AgentState,
    ctx?: InteractionContext,
    reason = 'Action precondition no longer met',
  ): void {
    const snap = this.preActionSnapshots.get(agent.id);
    this.preActionSnapshots.delete(agent.id);
    const cancelledActivity = agent.activity;
    const cancelledGoal = agent.goalLabel;
    const targetId =
      agent.targetObjectId ?? agent.targetAgentId ?? agent.targetWildlifeId ?? undefined;
    const involvedAgentIds = agent.targetAgentId
      ? Array.from(new Set([agent.id, agent.targetAgentId]))
      : [agent.id];

    agent.actionTimer = agent.actionDuration;
    agent.posture = 'idle';
    agent.gesture = agent.carrying ? 'hold' : 'none';
    agent.activity = 'idle';
    agent.activityLabel = 'Reassessing surroundings';

    if (ctx?.onActionLifecycle && snap) {
      ctx.onActionLifecycle({
        stage: 'cancelled',
        agentId: agent.id,
        agentName: agent.name,
        activity: cancelledActivity,
        goalLabel: cancelledGoal,
        speciesKey: snap.speciesKey,
        targetId,
        involvedAgentIds,
        outcome: 'cancelled',
        description: `${agent.name} cancelled ${cancelledActivity}: ${reason}`,
        beforeState: snap.stateSnapshot,
        afterState: captureActionStateSnapshot(agent),
        simSeconds: ctx.clock.elapsedSimSeconds,
        day: ctx.clock.day,
        timeFormatted: ctx.clock.timeFormatted,
      });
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

    const speciesKey =
      agent.targetSpeciesKey ??
      targetObj?.speciesKey ??
      (targetAnimal ? getAnimalSpeciesKey(targetAnimal) : targetPeer ? 'agent:hominin' : 'env:self');

    this.preActionSnapshots.set(agent.id, {
      needs: { ...agent.needs },
      health: agent.health,
      carrying: agent.carrying,
      hasTool: agent.hasTool,
      inCave: agent.inCave,
      x: agent.x,
      y: agent.y,
      speciesKey,
      stateSnapshot: captureActionStateSnapshot(agent),
    });

    switch (agent.activity) {
      case 'touch_examine':
      case 'inspect_stone':
      case 'inspect_object': {
        agent.posture = 'crouch';
        agent.gesture = 'think_head';
        agent.activityLabel = `Examining ${targetObj?.label ?? 'surroundings'}`;
        break;
      }

      case 'pick_up': {
        if (!targetObj || !targetObj.active || targetObj.quantity <= 0) {
          this.cancelAction(agent, ctx, 'Target object no longer available to pick up');
          break;
        }
        agent.posture = 'bend_pick';
        agent.gesture = 'reach';
        agent.activityLabel = `Reaching for ${targetObj.label}`;
        break;
      }

      case 'consume':
      case 'eat_food':
      case 'drink_water':
      case 'harvest_berries':
      case 'dig_roots':
      case 'forage_nuts':
      case 'scavenge_meat': {
        if (targetObj && (!targetObj.active || targetObj.quantity <= 0)) {
          this.cancelAction(agent, ctx, 'Target food or water source depleted');
          break;
        }
        agent.posture =
          targetObj?.kind === 'water_spot' ||
          targetObj?.kind === 'spring_pool' ||
          targetObj?.kind === 'wild_roots' ||
          targetObj?.kind === 'tuber_patch' ||
          targetObj?.kind === 'mushroom_patch' ||
          targetObj?.kind === 'toxic_mushroom'
            ? 'crouch'
            : 'sit';
        agent.gesture = targetObj ? 'reach' : 'hold';
        agent.activityLabel = targetObj ? `Testing ${targetObj.label}` : `Tasting ${agent.carrying ?? 'item'}`;
        break;
      }

      case 'experiment':
      case 'craft_tool':
      case 'kindle_fire':
      case 'build_shelter': {
        if (!targetObj || !targetObj.active) {
          this.cancelAction(agent, ctx, 'Experiment target no longer active');
          break;
        }
        targetObj.occupiedBy = agent.id;
        agent.posture = 'crouch';
        agent.gesture = 'reach';
        agent.activityLabel = `Experimenting with ${agent.carrying ?? 'hands'} & ${targetObj.label}`;
        break;
      }

      case 'mourn_abandon':
      case 'offer_scavengers':
      case 'bury_dead':
      case 'visit_grave': {
        agent.posture = 'crouch';
        agent.gesture = 'think_head';
        agent.activityLabel = targetObj ? `Tending ${targetObj.label}` : 'Grieving fallen kin';
        break;
      }

      case 'drop_item': {
        agent.posture = 'bend_pick';
        agent.gesture = 'none';
        agent.activityLabel = `Setting down ${agent.carrying ?? 'item'}`;
        break;
      }

      case 'rest_ground':
      case 'sleep': {
        if (targetObj && targetObj.occupiedBy && targetObj.occupiedBy !== agent.id) {
          this.cancelAction(agent, ctx, 'Resting spot occupied by another agent');
          break;
        }
        if (targetObj) {
          targetObj.occupiedBy = agent.id;
          if (targetObj.kind === 'leaf_shelter' || targetObj.kind === 'cave_shelter') {
            agent.x = targetObj.x;
            agent.y = targetObj.y;
          }
        }
        agent.posture = targetObj?.kind === 'campfire' ? 'sit' : 'sleep';
        agent.gesture = 'none';
        agent.activityLabel = targetObj ? `Resting near ${targetObj.label}` : 'Resting on bare ground';
        break;
      }

      case 'retreat':
      case 'flee_predator': {
        agent.posture = 'startle';
        agent.gesture = 'raise_hand';
        agent.activityLabel = 'Backing away to safety';
        this.setRawVocalization(
          agent,
          ctx.rng.pick(RAW_VOCAL_SOUNDS),
          'F',
          2.0,
          ctx,
          undefined,
          'alarm-retreat',
        );
        break;
      }

      case 'confront':
      case 'hunt_prey':
      case 'deter_predator': {
        if (!targetAnimal || !targetAnimal.alive || Math.hypot(targetAnimal.x - agent.x, targetAnimal.y - agent.y) > 54) {
          this.cancelAction(agent, ctx, 'Target creature out of range or no longer alive');
          break;
        }
        agent.posture = 'interact';
        agent.gesture = 'reach';
        agent.activityLabel = `Approaching ${targetAnimal.label}`;
        break;
      }

      case 'observe_peer': {
        agent.posture = 'lean_examine';
        agent.gesture = 'none';
        agent.activityLabel = `Watching ${targetPeer?.name ?? targetAnimal?.label ?? 'surroundings'}`;
        break;
      }

      case 'vocalize':
      case 'socialize': {
        const peerDist = targetPeer ? Math.hypot(targetPeer.x - agent.x, targetPeer.y - agent.y) : Infinity;
        if (!targetPeer || targetPeer.posture === 'sleep' || peerDist > 72) {
          this.cancelAction(agent, ctx, 'Peer unavailable or out of vocal range');
          break;
        }
        const gestures: HandGesture[] = ['wave', 'talk_gesture', 'raise_hand', 'point'];
        agent.posture = 'communicate';
        agent.gesture = agent.carrying ? 'show_object' : ctx.rng.pick(gestures);
        agent.activityLabel = `Signaling ${targetPeer.name}`;

        const knownKeys = Object.values(agent.knowledge.discoveredWords);
        if (knownKeys.length > 0 && ctx.rng.chance(0.75)) {
          const actKey = ctx.rng.pick(knownKeys);
          const resKey = ctx.rng.pick(knownKeys);
          this.speakLearnedDecision(
            agent,
            { action: actKey, resource: resKey, quantity: '1', expression: 'W' },
            3.0,
            [targetPeer],
            ctx.clock.elapsedSimSeconds,
            ctx,
          );
        } else {
          const sound = ctx.rng.pick(RAW_VOCAL_SOUNDS);
          this.setRawVocalization(agent, sound, 'W', 2.4, ctx, targetPeer, 'peer-greeting');
          deliverAgentSignal(targetPeer, {
            fromId: agent.id,
            fromName: agent.name,
            simSeconds: ctx.clock.elapsedSimSeconds,
            decision: { action: 'W', expression: 'W' },
            translation: sound,
          });
        }

        turnToward(targetPeer, agent.x, agent.y);
        if (targetPeer.phase !== 'acting' || targetPeer.activity === 'wander' || targetPeer.activity === 'idle') {
          targetPeer.posture = 'communicate';
          targetPeer.gesture = ctx.rng.pick(['wave', 'talk_gesture', 'raise_hand']);
          this.setRawVocalization(
            targetPeer,
            ctx.rng.pick(RAW_VOCAL_SOUNDS),
            'C',
            2.4,
            ctx,
            agent,
            'peer-reply',
          );
          targetPeer.reactionTimer = 2.6;
        }
        break;
      }

      case 'yell_call': {
        agent.posture = 'communicate';
        agent.gesture = 'raise_hand';
        agent.activityLabel = targetPeer
          ? `Yelling to call ${targetPeer.name}`
          : 'Yelling across the valley';
        const isAlarmYell = agent.needs.safety < 35;
        const intent = isAlarmYell
          ? 'urgent-help'
          : targetPeer
            ? `call-${targetPeer.id}`
            : 'call-gather';
        const expKey: ProtoKey = isAlarmYell ? 'A' : 'W';
        const callText = isAlarmYell
          ? 'HAAA! DUN!'
          : ctx.rng.pick(['HAAA-OOO!', 'TAA-WEN!', 'OOH-HAA!', 'KRR-JEN!']);
        const heardBy = broadcastAgentYell(
          agent,
          ctx.agents,
          ctx.clock.elapsedSimSeconds,
          ctx.weather ?? 'clear',
          intent,
          callText,
          expKey,
        );
        this.setRawVocalization(
          agent,
          callText,
          expKey,
          3.2,
          ctx,
          heardBy[0],
          'yell-call',
        );
        ctx.eventBus.emit(
          ctx.clock,
          'social',
          `${agent.name} yelled to call ${targetPeer ? targetPeer.name : 'anyone nearby'} (${heardBy.length} heard).`,
          agent.id,
          agent.name,
          targetPeer?.id,
        );
        break;
      }

      case 'give_item':
      case 'share_food': {
        const peerDist = targetPeer ? Math.hypot(targetPeer.x - agent.x, targetPeer.y - agent.y) : Infinity;
        if (!agent.carrying || !targetPeer || targetPeer.posture === 'sleep' || peerDist > 64) {
          this.cancelAction(agent, ctx, 'Cannot transfer item to peer');
          break;
        }
        agent.posture = 'communicate';
        agent.gesture = 'show_object';
        agent.activityLabel = `Offering ${agent.carrying} to ${targetPeer.name}`;
        turnToward(targetPeer, agent.x, agent.y);
        targetPeer.gesture = 'give_receive';
        targetPeer.reactionTimer = 2.5;
        break;
      }

      case 'reproduce': {
        const peerDist = targetPeer ? Math.hypot(targetPeer.x - agent.x, targetPeer.y - agent.y) : Infinity;
        const peerBusyWithOther =
          targetPeer?.activity === 'reproduce' &&
          targetPeer.targetAgentId !== null &&
          targetPeer.targetAgentId !== agent.id;
        if (
          !targetPeer ||
          peerDist > 52 ||
          targetPeer.posture === 'sleep' ||
          targetPeer.activity === 'retreat' ||
          peerBusyWithOther
        ) {
          this.cancelAction(agent, ctx, 'Partner unavailable for bonding');
          break;
        }
        agent.posture = 'bond_embrace';
        agent.gesture = 'none';
        agent.activityLabel = `Bonding with ${targetPeer.name}`;
        turnToward(targetPeer, agent.x, agent.y);
        targetPeer.posture = 'bond_embrace';
        targetPeer.gesture = 'none';
        targetPeer.activityLabel = `Bonding with ${agent.name}`;
        targetPeer.reactionTimer = agent.actionDuration + 0.3;
        break;
      }

      case 'explore':
      default: {
        agent.posture = 'look_around';
        agent.gesture = 'none';
        agent.activityLabel = 'Scanning surroundings';
        break;
      }
    }
  }

  tickAction(agent: AgentState, dt: number, ctx: InteractionContext): void {
    agent.actionTimer += dt;

    if (
      (agent.activity === 'vocalize' || agent.activity === 'socialize') &&
      Math.floor(agent.actionTimer * 2) !== Math.floor((agent.actionTimer - dt) * 2)
    ) {
      const cycle: HandGesture[] = ['talk_gesture', 'point', 'raise_hand', 'wave'];
      agent.gesture = agent.carrying
        ? 'show_object'
        : cycle[Math.floor(agent.actionTimer * 2) % cycle.length];
    }

    if (agent.activity === 'sleep' || agent.activity === 'rest_ground') {
      if (agent.needs.energy >= 94) {
        agent.actionTimer = agent.actionDuration;
      }
    }

    if (agent.activity === 'confront' || agent.activity === 'hunt_prey') {
      const animal = agent.targetWildlifeId
        ? ctx.wildlife.getAnimals().find((w) => w.id === agent.targetWildlifeId)
        : undefined;
      if (!animal || !animal.alive) {
        this.cancelAction(agent, ctx, 'Target creature no longer alive');
      } else {
        turnToward(agent, animal.x, animal.y);
      }
    }

    if (agent.activity === 'reproduce') {
      const partner = agent.targetAgentId
        ? ctx.agents.find((a) => a.id === agent.targetAgentId)
        : undefined;
      if (
        !partner ||
        partner.posture === 'sleep' ||
        partner.activity === 'retreat' ||
        Math.hypot(partner.x - agent.x, partner.y - agent.y) > 56
      ) {
        if (partner && partner.posture === 'bond_embrace') {
          partner.posture = 'idle';
        }
        this.cancelAction(agent, ctx, 'Partner moved away or became unavailable');
        return;
      }
      agent.posture = 'bond_embrace';
      turnToward(agent, partner.x, partner.y);
      turnToward(partner, agent.x, agent.y);
      partner.posture = 'bond_embrace';
      partner.gesture = 'none';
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

    const snap = this.preActionSnapshots.get(agent.id) ?? {
      needs: { ...agent.needs },
      health: agent.health,
      carrying: agent.carrying,
      hasTool: agent.hasTool,
      inCave: agent.inCave,
      x: agent.x,
      y: agent.y,
      speciesKey:
        agent.targetSpeciesKey ??
        targetObj?.speciesKey ??
        (targetAnimal ? getAnimalSpeciesKey(targetAnimal) : targetPeer ? 'agent:hominin' : 'env:self'),
      stateSnapshot: captureActionStateSnapshot(agent),
    };
    this.preActionSnapshots.delete(agent.id);

    const completedActivity = agent.activity;
    const completedGoal = agent.goalLabel;
    const targetId = targetObj?.id ?? targetPeer?.id ?? targetAnimal?.id;
    const targetLabel = targetObj?.label ?? targetPeer?.name ?? targetAnimal?.label;
    const involvedAgentSet = new Set<string>([agent.id]);
    if (targetPeer) involvedAgentSet.add(targetPeer.id);

    let discoveredSpecial: string | undefined;
    let actionOutcome = 'completed';
    let actionDescription = `${agent.name} completed ${completedActivity}${targetLabel ? ` (${targetLabel})` : ''}.`;

    switch (agent.activity) {
      case 'touch_examine':
      case 'inspect_stone':
      case 'inspect_object': {
        agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 24);
        actionOutcome = 'examined';
        actionDescription = `${agent.name} examined ${targetObj?.label ?? 'surroundings'}.`;
        break;
      }

      case 'pick_up': {
        if (targetObj && targetObj.active && targetObj.quantity > 0) {
          const item = targetObj.physical.portableItem;
          if (item) {
            if (targetObj.kind === 'stone' || targetObj.kind === 'branch' || targetObj.kind === 'animal_bones') {
              targetObj.active = false;
              targetObj.quantity = 0;
            } else {
              targetObj.quantity -= 1;
              if (targetObj.kind === 'meat_carcass' && targetObj.quantity <= 0) {
                targetObj.active = false;
              }
            }
            agent.carrying = item;
            agent.carriedSpeciesKey = targetObj.speciesKey;
            agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 10);
            actionOutcome = 'picked_up';
            actionDescription = `${agent.name} picked up ${item} from ${targetObj.label}.`;
          } else {
            agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 6);
            actionOutcome = 'not_portable';
            actionDescription = `${agent.name} tried to pick up ${targetObj.label}, but it was not portable.`;
          }
        } else {
          actionOutcome = 'failed_unavailable';
          actionDescription = `${agent.name} failed to pick up ${targetObj?.label ?? 'item'} (depleted or missing).`;
        }
        break;
      }

      case 'consume':
      case 'eat_food':
      case 'drink_water':
      case 'harvest_berries':
      case 'dig_roots':
      case 'forage_nuts':
      case 'scavenge_meat': {
        const res = applyConsumptionPhysics(agent, targetObj, ctx.map);
        actionDescription = res.message;
        if (res.nourished) {
          actionOutcome = 'nourished';
          ctx.milestones.foragedWild = true;
          discoveredSpecial = targetObj ? `edible ${targetObj.label}` : 'carried food';
          const isNewDiscovery = targetObj ? !agent.knowledge.beliefs[`consume::${targetObj.speciesKey}`] : false;
          ctx.eventBus.emit(
            ctx.clock,
            isNewDiscovery ? 'discovery' : 'food',
            res.message,
            agent.id,
            agent.name,
            targetObj?.id,
            isNewDiscovery ? 'major' : 'normal',
          );
        } else if (res.hydrated) {
          actionOutcome = 'hydrated';
          discoveredSpecial = `water at ${targetObj?.label ?? 'shoreline'}`;
          ctx.eventBus.emit(ctx.clock, 'food', res.message, agent.id, agent.name, targetObj?.id);
        } else if (res.sickened) {
          actionOutcome = 'sickened';
          ctx.eventBus.emit(
            ctx.clock,
            'danger',
            res.message,
            agent.id,
            agent.name,
            targetObj?.id,
            'major',
          );
        } else {
          actionOutcome = 'consume_failed';
        }
        break;
      }

      case 'experiment':
      case 'craft_tool':
      case 'kindle_fire':
      case 'build_shelter': {
        const outcome = applyCombinationPhysics(
          agent,
          targetObj,
          ctx.objects,
          ctx.map,
          ctx.nextDynamicId ?? (() => Math.floor(ctx.clock.elapsedSimSeconds * 10 + ctx.objects.length)),
        );
        actionOutcome = outcome.eventType === 'none' ? 'experiment_no_effect' : outcome.eventType;
        actionDescription = outcome.message;
        if (outcome.eventType === 'tool') {
          ctx.milestones.craftedTool = true;
          ctx.milestones.toolsCrafted += 1;
          discoveredSpecial = 'flaked stone tool';
          ctx.eventBus.emit(
            ctx.clock,
            'discovery',
            outcome.message,
            agent.id,
            agent.name,
            targetObj?.id,
            'major',
          );
        } else if (outcome.eventType === 'fire') {
          discoveredSpecial = 'sparking fire';
          ctx.eventBus.emit(
            ctx.clock,
            'discovery',
            outcome.message,
            agent.id,
            agent.name,
            outcome.createdObject?.id,
            'major',
          );
        } else if (outcome.eventType === 'shelter') {
          discoveredSpecial = 'woven shelter';
          ctx.eventBus.emit(
            ctx.clock,
            'discovery',
            outcome.message,
            agent.id,
            agent.name,
            outcome.createdObject?.id,
            'major',
          );
        } else if (outcome.eventType === 'forage') {
          discoveredSpecial = `probing ${targetObj?.label ?? 'fallen log'}`;
          ctx.eventBus.emit(ctx.clock, 'food', outcome.message, agent.id, agent.name, targetObj?.id);
        } else if (outcome.eventType === 'cook' || outcome.eventType === 'fuel' || outcome.eventType === 'craft') {
          ctx.eventBus.emit(ctx.clock, 'discovery', outcome.message, agent.id, agent.name, targetObj?.id);
        } else {
          agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 12);
        }
        break;
      }

      case 'drop_item': {
        if (agent.carrying && agent.carrying !== 'stone_tool') {
          const dropped = agent.carrying;
          agent.carrying = agent.hasTool ? 'stone_tool' : null;
          agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;
          actionOutcome = 'dropped';
          actionDescription = `${agent.name} set down ${dropped}.`;
        }
        break;
      }

      case 'rest_ground':
      case 'sleep': {
        if (targetObj && targetObj.occupiedBy === agent.id) {
          targetObj.occupiedBy = null;
        }
        agent.posture = 'idle';
        actionOutcome = 'rested';
        actionDescription = `${agent.name} finished resting${targetObj ? ` near ${targetObj.label}` : ''}.`;
        break;
      }

      case 'confront':
      case 'hunt_prey':
      case 'deter_predator': {
        if (targetAnimal) {
          const res = applyWildlifeContactPhysics(
            agent,
            targetAnimal,
            ctx.objects,
            ctx.map,
            ctx.wildlife,
            ctx.agents,
            ctx.rng,
          );
          actionOutcome = res.outcome;
          actionDescription = res.message;
          for (const allyId of res.cooperatingPeerIds) {
            involvedAgentSet.add(allyId);
          }
          if (res.outcome === 'hunted' || res.outcome === 'deterred') {
            ctx.milestones.huntedOrSurvived = true;
            discoveredSpecial = res.outcome === 'hunted' ? `hunting ${targetAnimal.label}` : `warding off ${targetAnimal.label}`;
            for (const allyId of res.cooperatingPeerIds) {
              const ally = ctx.agents.find((a) => a.id === allyId);
              if (!ally) continue;
              adjustPeerTrust(agent, ally.id, 0.16);
              adjustPeerTrust(ally, agent.id, 0.16);
              ally.needs.social = Math.min(100, ally.needs.social + 10);
              agent.needs.social = Math.min(100, agent.needs.social + 8);
              learnFromOutcome(
                ally,
                'confront',
                getAnimalSpeciesKey(targetAnimal),
                {
                  hunger: res.outcome === 'hunted' ? -12 : 0,
                  thirst: 0,
                  energy: -3,
                  safety: res.outcome === 'deterred' ? 14 : 6,
                  social: 10,
                  curiosity: -8,
                  health: 0,
                  discoveredSpecial: `group ${res.outcome === 'hunted' ? 'hunting' : 'defense'} with ${agent.name}`,
                },
                ctx.clock.elapsedSimSeconds,
              );
            }
            ctx.eventBus.emit(
              ctx.clock,
              res.outcome === 'hunted' ? 'food' : 'wildlife',
              res.message,
              agent.id,
              agent.name,
              targetAnimal.id,
              'major',
            );
          } else if (res.outcome === 'mauled') {
            ctx.eventBus.emit(
              ctx.clock,
              'danger',
              res.message,
              agent.id,
              agent.name,
              targetAnimal.id,
              'major',
            );
          } else {
            ctx.eventBus.emit(
              ctx.clock,
              'wildlife',
              res.message,
              agent.id,
              agent.name,
              targetAnimal.id,
            );
          }
        } else {
          actionOutcome = 'target_missing';
        }
        break;
      }

      case 'retreat':
      case 'flee_predator': {
        if (agent.inCave) {
          agent.needs.safety = Math.min(100, agent.needs.safety + 12);
        }
        actionOutcome = agent.inCave ? 'sheltered' : 'retreated';
        actionDescription = `${agent.name} retreated${agent.inCave ? ' into cave shelter' : ' to safer distance'}.`;
        break;
      }

      case 'observe_peer': {
        agent.needs.curiosity = Math.max(0, agent.needs.curiosity - 16);
        if (targetPeer) {
          adjustPeerTrust(agent, targetPeer.id, 0.04);
          actionOutcome = 'observed_peer';
          actionDescription = `${agent.name} observed ${targetPeer.name}.`;
        } else {
          actionOutcome = 'observed_creature';
        }
        break;
      }

      case 'vocalize':
      case 'socialize': {
        agent.needs.social = Math.min(100, agent.needs.social + 22);
        if (targetPeer) {
          targetPeer.needs.social = Math.min(100, targetPeer.needs.social + 18);
          adjustPeerTrust(agent, targetPeer.id, 0.14);
          adjustPeerTrust(targetPeer, agent.id, 0.14);

          // Emergent shared proto-word discovery through repeated trusted interaction
          const recentConcept = agent.memory[0]?.targetId;
          if (recentConcept) {
            const protoKey = ctx.rng.pick(PROTO_KEYS);
            maybeLearnSharedWord(agent, targetPeer, recentConcept, protoKey);
            maybeLearnSharedWord(targetPeer, agent, recentConcept, protoKey);
          }
          actionOutcome = 'socialized';
          actionDescription = `${agent.name} interacted vocally with ${targetPeer.name}.`;
        } else {
          actionOutcome = 'vocalized';
        }
        break;
      }

      case 'yell_call': {
        const heardRecently = ctx.agents.filter(
          (other) =>
            other.id !== agent.id &&
            other.inboxSignals.some(
              (s) =>
                s.kind === 'yell' &&
                s.fromId === agent.id &&
                ctx.clock.elapsedSimSeconds - s.simSeconds < 8,
            ),
        );
        agent.needs.social = Math.min(100, agent.needs.social + (heardRecently.length > 0 ? 16 : 8));
        agent.recentTargets.unshift('self:yell');
        if (agent.recentTargets.length > 5) agent.recentTargets.length = 5;
        actionOutcome = heardRecently.length > 0 ? 'yell_heard' : 'yell_unheard';
        actionDescription = `${agent.name} called out across the valley (${heardRecently.length} heard).`;
        break;
      }

      case 'give_item':
      case 'share_food': {
        const peerDist = targetPeer ? Math.hypot(targetPeer.x - agent.x, targetPeer.y - agent.y) : Infinity;
        if (agent.carrying && targetPeer && peerDist <= 68) {
          const item = agent.carrying;
          const itemSpecies = agent.carriedSpeciesKey ?? `item:${item}`;
          const itemPhys = CARRIED_PHYSICAL[item];
          agent.carrying = agent.hasTool ? 'stone_tool' : null;
          agent.carriedSpeciesKey = agent.hasTool ? 'mat:stone_tool' : null;

          if (itemPhys.nutrition > 0 && targetPeer.needs.hunger > 45 && targetPeer.carrying) {
            targetPeer.needs.hunger = Math.max(0, targetPeer.needs.hunger - itemPhys.nutrition);
            targetPeer.needs.energy = Math.min(100, targetPeer.needs.energy + 6);
          } else if (!targetPeer.carrying || targetPeer.carrying === 'stone_tool') {
            targetPeer.carrying = item;
            targetPeer.carriedSpeciesKey = itemSpecies;
          } else if (itemPhys.nutrition > 0) {
            targetPeer.needs.hunger = Math.max(0, targetPeer.needs.hunger - Math.round(itemPhys.nutrition * 0.8));
          }
          // Immediate gift relieves social need and fosters strong trust
          agent.needs.social = Math.min(100, agent.needs.social + 24);
          targetPeer.needs.social = Math.min(100, targetPeer.needs.social + 24);
          adjustPeerTrust(agent, targetPeer.id, 0.25);
          adjustPeerTrust(targetPeer, agent.id, 0.28);
          discoveredSpecial = `sharing with ${targetPeer.name}`;
          actionOutcome = 'shared';
          actionDescription = `${agent.name} offered ${item} to ${targetPeer.name}.`;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            `${agent.name} offered ${item} to ${targetPeer.name}.`,
            agent.id,
            agent.name,
            targetPeer.id,
          );
        } else {
          actionOutcome = 'share_failed';
          actionDescription = `${agent.name} could not complete sharing with ${targetPeer?.name ?? 'peer'}.`;
        }
        break;
      }

      case 'mourn_abandon': {
        if (targetObj && targetObj.kind === 'fallen_body' && targetObj.active) {
          targetObj.abandoned = true;
          targetObj.occupiedBy = null;
          agent.needs.social = Math.max(0, agent.needs.social - 4);
          actionOutcome = 'mourned';
          actionDescription = `${agent.name} stepped back in grief from ${targetObj.deceasedName ?? 'the fallen'}.`;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            actionDescription,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'offer_scavengers': {
        if (targetObj && targetObj.kind === 'fallen_body' && targetObj.active) {
          targetObj.offeredToScavengers = true;
          targetObj.insideCave = false;
          targetObj.occupiedBy = null;
          ctx.milestones.scavengerOfferings += 1;
          actionOutcome = 'scavenger_offering';
          actionDescription = `${agent.name} left ${targetObj.deceasedName ?? 'the fallen'} exposed in the open wilds.`;
          ctx.eventBus.emit(
            ctx.clock,
            'social',
            actionDescription,
            agent.id,
            agent.name,
            targetObj.id,
          );
        }
        break;
      }

      case 'bury_dead': {
        if (targetObj && targetObj.kind === 'fallen_body' && targetObj.active) {
          const deadName = targetObj.deceasedName ?? 'ancestor';
          targetObj.kind = 'grave_mound';
          targetObj.speciesKey = 'obj:grave_mound';
          targetObj.label = `Stone Cairn of ${deadName}`;
          targetObj.occupiedBy = null;
          targetObj.offeredToScavengers = false;
          ctx.milestones.burials += 1;
          discoveredSpecial = 'cairn burial';
          actionOutcome = 'buried';
          actionDescription = `${agent.name} covered ${deadName} beneath a cairn of stones.`;
          ctx.eventBus.emit(
            ctx.clock,
            'discovery',
            actionDescription,
            agent.id,
            agent.name,
            targetObj.id,
            'major',
          );
        }
        break;
      }

      case 'visit_grave': {
        agent.needs.social = Math.min(100, agent.needs.social + 12);
        agent.needs.safety = Math.min(100, agent.needs.safety + 6);
        actionOutcome = 'visited_grave';
        break;
      }

      case 'reproduce': {
        const peerDist = targetPeer ? Math.hypot(targetPeer.x - agent.x, targetPeer.y - agent.y) : Infinity;
        const female =
          agent.sex === 'female' ? agent : targetPeer?.sex === 'female' ? targetPeer : null;
        const male = agent.sex === 'male' ? agent : targetPeer?.sex === 'male' ? targetPeer : null;
        if (
          targetPeer &&
          peerDist <= 56 &&
          female &&
          female.gestationTimer <= 0 &&
          ctx.agents.length < 10
        ) {
          female.gestationTimer = 36;
          female.gestationPartnerId = male?.id ?? null;
          female.reproduceCooldown = 120;
          if (male) male.reproduceCooldown = 120;
          ctx.milestones.reproduced = true;
          actionOutcome = 'gestation_started';
          actionDescription = `${agent.name} and ${targetPeer.name} bonded — gestation started (${female.name}).`;
          recordAgentMemory(agent, {
            simSeconds: ctx.clock.elapsedSimSeconds,
            kind: 'social',
            summary: `Bonded with ${targetPeer.name}`,
            targetId: targetPeer.id,
          });
          ctx.eventBus.emit(
            ctx.clock,
            'reproduction',
            `${agent.name} and ${targetPeer.name} bonded — new life is expected soon.`,
            agent.id,
            agent.name,
            targetPeer.id,
            'major',
          );
        } else {
          actionOutcome = 'reproduce_not_met';
          actionDescription = `${agent.name} could not complete pair-bonding with ${targetPeer?.name ?? 'partner'}.`;
        }
        if (targetPeer && targetPeer.posture === 'bond_embrace') {
          targetPeer.posture = 'idle';
        }
        break;
      }

      default:
        break;
    }

    // Core Experiential Learning Step: record actual outcome deltas into personal beliefs
    const deltas = computeOutcomeDeltas(
      snap.needs,
      snap.health,
      agent.needs,
      agent.health,
      discoveredSpecial,
    );
    learnFromOutcome(agent, agent.activity, snap.speciesKey, deltas, ctx.clock.elapsedSimSeconds);

    ctx.onActionLifecycle?.({
      stage: 'completed',
      agentId: agent.id,
      agentName: agent.name,
      activity: completedActivity,
      goalLabel: completedGoal,
      speciesKey: snap.speciesKey,
      targetId,
      targetLabel,
      involvedAgentIds: Array.from(involvedAgentSet),
      outcome: actionOutcome,
      description: actionDescription,
      beforeState: snap.stateSnapshot,
      afterState: captureActionStateSnapshot(agent),
      simSeconds: ctx.clock.elapsedSimSeconds,
      day: ctx.clock.day,
      timeFormatted: ctx.clock.timeFormatted,
    });

    if (targetObj) {
      agent.recentTargets.unshift(targetObj.id);
      if (agent.recentTargets.length > 5) agent.recentTargets.length = 5;
    }
    if (targetPeer) {
      agent.recentTargets.unshift(targetPeer.id);
      if (agent.recentTargets.length > 5) agent.recentTargets.length = 5;
    }

    this.releaseReservations(agent, ctx.objects);
    agent.posture = 'idle';
    agent.gesture = agent.carrying ? 'hold' : 'none';
    agent.targetObjectId = null;
    agent.targetAgentId = null;
    agent.targetWildlifeId = null;
    agent.targetSpeciesKey = null;
  }

  releaseReservations(agent: AgentState, objects: WorldObject[]): void {
    for (const obj of objects) {
      if (obj.occupiedBy === agent.id) {
        obj.occupiedBy = null;
      }
    }
  }

  releasePeerBond(agent: AgentState, agents: AgentState[]): void {
    if (agent.activity === 'reproduce' && agent.targetAgentId) {
      const partner = agents.find((a) => a.id === agent.targetAgentId);
      if (partner && partner.posture === 'bond_embrace') {
        partner.posture = 'idle';
      }
    }
  }
}
