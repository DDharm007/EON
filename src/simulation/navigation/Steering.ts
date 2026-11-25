import { AgentState, Direction } from '../types';
import { WORLD_HEIGHT_PX, WORLD_WIDTH_PX, WorldMap } from '../world/WorldMap';

export const AGENT_COLLISION_RADIUS = 5;
export const MIN_AGENT_SPACING = 18;
export const WAYPOINT_REACH_RADIUS = 6;

export function directionFromVector(dx: number, dy: number, fallback: Direction): Direction {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
    return fallback;
  }
  if (Math.abs(dx) > Math.abs(dy) * 1.15) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

export function turnToward(agent: AgentState, targetX: number, targetY: number): void {
  agent.facing = directionFromVector(targetX - agent.x, targetY - agent.y, agent.facing);
}

export function isPositionClear(map: WorldMap, x: number, y: number, radius = AGENT_COLLISION_RADIUS): boolean {
  if (
    x - radius < 2 ||
    y - radius < 2 ||
    x + radius > WORLD_WIDTH_PX - 2 ||
    y + radius > WORLD_HEIGHT_PX - 2
  ) {
    return false;
  }

  const corners = [
    { cx: x - radius, cy: y - radius },
    { cx: x + radius, cy: y - radius },
    { cx: x - radius, cy: y + radius },
    { cx: x + radius, cy: y + radius },
  ];

  for (const c of corners) {
    if (!map.isWorldWalkable(c.cx, c.cy)) {
      return false;
    }
  }
  return true;
}

export function resolveStaticCollision(
  map: WorldMap,
  fromX: number,
  fromY: number,
  nextX: number,
  nextY: number,
): { x: number; y: number } {
  let finalX = fromX;
  let finalY = fromY;

  if (isPositionClear(map, nextX, fromY)) {
    finalX = nextX;
  }
  if (isPositionClear(map, finalX, nextY)) {
    finalY = nextY;
  }

  // Fallback recovery if somehow trapped in an unwalkable corner
  if (!isPositionClear(map, finalX, finalY)) {
    const tile = map.worldToTile(finalX, finalY);
    for (let r = 1; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (map.isWalkable(tile.x + dx, tile.y + dy)) {
            const c = map.tileToWorldCenter(tile.x + dx, tile.y + dy);
            if (isPositionClear(map, c.x, c.y)) {
              return c;
            }
          }
        }
      }
    }
  }

  return { x: finalX, y: finalY };
}

export function stepAgentMovement(
  agent: AgentState,
  allAgents: readonly AgentState[],
  map: WorldMap,
  dt: number,
  isRunning: boolean,
): 'moving' | 'arrived' | 'stuck' {
  if (agent.pathIndex >= agent.path.length) {
    agent.vx = 0;
    agent.vy = 0;
    return 'arrived';
  }

  const target = agent.path[agent.pathIndex];
  let dx = target.x - agent.x;
  let dy = target.y - agent.y;
  let dist = Math.hypot(dx, dy);

  while (dist <= WAYPOINT_REACH_RADIUS && agent.pathIndex < agent.path.length - 1) {
    agent.pathIndex++;
    const next = agent.path[agent.pathIndex];
    dx = next.x - agent.x;
    dy = next.y - agent.y;
    dist = Math.hypot(dx, dy);
  }

  if (dist <= WAYPOINT_REACH_RADIUS && agent.pathIndex >= agent.path.length - 1) {
    agent.vx = 0;
    agent.vy = 0;
    return 'arrived';
  }

  const desiredDirX = dx / dist;
  const desiredDirY = dy / dist;

  // Gentle peer avoidance with tangential slide so agents don't overlap or deadlock
  let sepX = 0;
  let sepY = 0;
  for (const other of allAgents) {
    if (other.id === agent.id) continue;
    // Allow close proximity when one is sleeping/sitting or conversing at target
    const ox = agent.x - other.x;
    const oy = agent.y - other.y;
    const od = Math.hypot(ox, oy);
    if (od > 0.001 && od < MIN_AGENT_SPACING) {
      const strength = ((MIN_AGENT_SPACING - od) / MIN_AGENT_SPACING) * 1.15;
      sepX += (ox / od) * strength;
      sepY += (oy / od) * strength;
      // Add subtle deterministic right-hand slide to break head-on symmetry
      sepX += (-oy / od) * strength * 0.35;
      sepY += (ox / od) * strength * 0.35;
    } else if (od <= 0.001) {
      sepX += agent.id < other.id ? 0.5 : -0.5;
    }
  }

  let steerX = desiredDirX + sepX * 0.75;
  let steerY = desiredDirY + sepY * 0.75;
  const steerMag = Math.hypot(steerX, steerY) || 1;
  steerX /= steerMag;
  steerY /= steerMag;

  const speed = isRunning ? agent.runSpeed : agent.walkSpeed;
  const nextX = agent.x + steerX * speed * dt;
  const nextY = agent.y + steerY * speed * dt;

  const resolved = resolveStaticCollision(map, agent.x, agent.y, nextX, nextY);
  const actualDx = resolved.x - agent.x;
  const actualDy = resolved.y - agent.y;

  agent.x = resolved.x;
  agent.y = resolved.y;
  agent.vx = actualDx / Math.max(dt, 0.0001);
  agent.vy = actualDy / Math.max(dt, 0.0001);
  agent.inCave = map.isInCave(agent.x, agent.y);

  const actualSpeed = Math.hypot(agent.vx, agent.vy);
  if (actualSpeed > 4) {
    agent.facing = directionFromVector(actualDx, actualDy, agent.facing);
    agent.posture = isRunning ? 'run' : 'walk';
  } else {
    agent.facing = directionFromVector(desiredDirX, desiredDirY, agent.facing);
    agent.posture = 'idle';
  }

  // Stuck detection over rolling 1.5s window
  const movedFromCheckpoint = Math.hypot(
    agent.x - agent.lastProgressX,
    agent.y - agent.lastProgressY,
  );
  if (movedFromCheckpoint > 8) {
    agent.lastProgressX = agent.x;
    agent.lastProgressY = agent.y;
    agent.lastStepStuckTime = 0;
  } else {
    agent.lastStepStuckTime += dt;
    if (agent.lastStepStuckTime > 2.4) {
      agent.lastStepStuckTime = 0;
      agent.vx = 0;
      agent.vy = 0;
      return 'stuck';
    }
  }

  return 'moving';
}

export function separateOverlappingAgents(agents: readonly AgentState[], map: WorldMap): void {
  const minDist = 15;
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const a = agents[i];
      const b = agents[j];
      // Do not push sleeping or embracing pairs apart
      if (a.posture === 'sleep' && b.posture === 'sleep') continue;
      if (a.posture === 'bond_embrace' && b.posture === 'bond_embrace') continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        const nx = dist > 0.01 ? dx / dist : 1;
        const ny = dist > 0.01 ? dy / dist : 0;
        const overlap = (minDist - dist) * 0.5;
        if (a.posture !== 'sleep') {
          const resA = resolveStaticCollision(map, a.x, a.y, a.x - nx * overlap, a.y - ny * overlap);
          a.x = resA.x;
          a.y = resA.y;
        }
        if (b.posture !== 'sleep') {
          const resB = resolveStaticCollision(map, b.x, b.y, b.x + nx * overlap, b.y + ny * overlap);
          b.x = resB.x;
          b.y = resB.y;
        }
      }
    }
  }
}
