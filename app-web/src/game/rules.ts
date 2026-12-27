import type { BranchPlatform, GameMode, GameResult, JunctionNode, Ornament, TeamId, VerletPoint } from './types';

export const WORLD_WIDTH = 1440;
export const WORLD_HEIGHT = 810;
export const FLOOR_Y = 716;
export const TREE_PIVOT_X = 720;
export const TREE_PIVOT_Y = 704;
export const TREE_TOPPLE_RAD = (38 * Math.PI) / 180; // 38 degrees = tree crashes!
export const TREE_WARNING_DEG = 22;
export const MATCH_DURATION_COOP = 90;
export const MATCH_DURATION_VERSUS = 75;
export const SHATTER_SPEED_THRESHOLD = 280;
export const CABLE_MAX_HOLD_DIST = 430;
export const SOCKET_RUBY = { id: 'wall_ruby', x: 162, y: 632 };
export const SOCKET_TEAL = { id: 'wall_teal', x: 1278, y: 632 };

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function isValidRoomCode(raw: string): boolean {
  const clean = normalizeRoomCode(raw);
  return clean.length >= 4 && clean.length <= 6;
}

/** Rotate a point in tree-local space around the trunk base pivot into world coordinates */
export function localToWorld(localX: number, localY: number, treeAngle: number): { x: number; y: number } {
  const c = Math.cos(treeAngle);
  const s = Math.sin(treeAngle);
  return {
    x: TREE_PIVOT_X + localX * c - localY * s,
    y: TREE_PIVOT_Y + localX * s + localY * c,
  };
}

/** Convert world coordinates into tree-local space */
export function worldToLocal(worldX: number, worldY: number, treeAngle: number): { x: number; y: number } {
  const dx = worldX - TREE_PIVOT_X;
  const dy = worldY - TREE_PIVOT_Y;
  const c = Math.cos(-treeAngle);
  const s = Math.sin(-treeAngle);
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  };
}

export function createTreeBranches(): BranchPlatform[] {
  return [
    { id: 'b0', tier: 0, localX: 0, localY: -108, halfWidth: 278, thickness: 18 },
    { id: 'b1', tier: 1, localX: 0, localY: -206, halfWidth: 226, thickness: 17 },
    { id: 'b2', tier: 2, localX: 0, localY: -302, halfWidth: 174, thickness: 16 },
    { id: 'b3', tier: 3, localX: 0, localY: -392, halfWidth: 122, thickness: 15 },
    { id: 'b4', tier: 4, localX: 0, localY: -474, halfWidth: 74, thickness: 14 },
  ];
}

export function createInitialJunctions(): JunctionNode[] {
  return [
    { id: 'j1', tier: 0, localX: -195, localY: -128, powered: false, owner: null, polarity: 'warm', pulse: 0, isStar: false },
    { id: 'j2', tier: 1, localX: 162, localY: -226, powered: false, owner: null, polarity: 'frost', pulse: 0, isStar: false },
    { id: 'j3', tier: 2, localX: -126, localY: -322, powered: false, owner: null, polarity: 'warm', pulse: 0, isStar: false },
    { id: 'j4', tier: 3, localX: 88, localY: -412, powered: false, owner: null, polarity: 'frost', pulse: 0, isStar: false },
    { id: 'star', tier: 5, localX: 0, localY: -556, powered: false, owner: null, polarity: 'warm', pulse: 0, isStar: true },
  ];
}

export function createInitialOrnaments(): Ornament[] {
  const layout: Array<{ kind: Ornament['kind']; localX: number; localY: number; tier: number; mass: number; radius: number }> = [
    { kind: 'red', localX: -230, localY: -86, tier: 0, mass: 1.6, radius: 19 },
    { kind: 'gold', localX: -115, localY: -86, tier: 0, mass: 1.5, radius: 18 },
    { kind: 'gold', localX: 120, localY: -86, tier: 0, mass: 1.5, radius: 18 },
    { kind: 'red', localX: 228, localY: -86, tier: 0, mass: 1.7, radius: 19 },
    { kind: 'gold', localX: -182, localY: -184, tier: 1, mass: 1.4, radius: 17 },
    { kind: 'red', localX: -62, localY: -184, tier: 1, mass: 1.4, radius: 17 },
    { kind: 'red', localX: 68, localY: -184, tier: 1, mass: 1.4, radius: 17 },
    { kind: 'gold', localX: 184, localY: -184, tier: 1, mass: 1.5, radius: 18 },
    { kind: 'red', localX: -136, localY: -280, tier: 2, mass: 1.3, radius: 16 },
    { kind: 'gold', localX: 0, localY: -280, tier: 2, mass: 1.3, radius: 17 },
    { kind: 'red', localX: 138, localY: -280, tier: 2, mass: 1.3, radius: 16 },
    { kind: 'gold', localX: -84, localY: -372, tier: 3, mass: 1.2, radius: 15 },
    { kind: 'red', localX: 84, localY: -372, tier: 3, mass: 1.2, radius: 15 },
    { kind: 'gold', localX: -48, localY: -454, tier: 4, mass: 1.0, radius: 14 },
  ];

  return layout.map((item, idx) => ({
    id: `orn_${idx}`,
    ...item,
    swingAngle: 0,
    swingVel: 0,
    attached: true,
    shattered: false,
    x: TREE_PIVOT_X + item.localX,
    y: TREE_PIVOT_Y + item.localY,
    vx: 0,
    vy: 0,
    rot: 0,
    vRot: 0,
    flash: 0,
  }));
}

export interface TorqueContributor {
  localX: number;
  mass: number;
}

/**
 * Compute net angular torque on the spruce tree from player/ornament weights
 * plus gravity leaning and the cast-iron stand restoring spring.
 */
export function computeTreeTorque(
  treeAngle: number,
  angVel: number,
  contributors: TorqueContributor[],
  springK = 2.85,
  damping = 1.95
): number {
  let weightTorque = 0;
  for (const c of contributors) {
    weightTorque += (c.localX / 240) * c.mass * 0.42;
  }
  // Gravity destabilizes once leaning significantly
  const gravityPull = Math.sin(treeAngle) * 1.48;
  // Brass stand fights back near upright, weakens at extreme lean
  const standResistance = -treeAngle * springK;
  const airAndWoodDamp = -angVel * damping;
  return weightTorque + gravityPull + standResistance + airAndWoodDamp;
}

export function stepTreeAngle(
  treeAngle: number,
  angVel: number,
  contributors: TorqueContributor[],
  dt: number
): { angle: number; angVel: number; toppled: boolean } {
  const torque = computeTreeTorque(treeAngle, angVel, contributors);
  const nextVel = angVel + torque * dt;
  const clampedVel = Math.max(-2.6, Math.min(2.6, nextVel));
  const nextAngle = treeAngle + clampedVel * dt;
  const toppled = Math.abs(nextAngle) >= TREE_TOPPLE_RAD;
  const clampedAngle = Math.max(-TREE_TOPPLE_RAD - 0.14, Math.min(TREE_TOPPLE_RAD + 0.14, nextAngle));
  return {
    angle: clampedAngle,
    angVel: toppled ? clampedVel * 0.35 : clampedVel,
    toppled,
  };
}

/** Create a Verlet chain stretched loosely between two anchor points */
export function createVerletChain(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  segments = 16
): { points: VerletPoint[]; segmentLen: number } {
  const points: VerletPoint[] = [];
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  const segmentLen = Math.max(12, (dist * 1.12) / segments);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const sag = Math.sin(t * Math.PI) * Math.min(48, dist * 0.14);
    const x = ax + dx * t;
    const y = ay + dy * t + sag;
    points.push({ x, y, oldX: x, oldY: y, pinned: false });
  }
  return { points, segmentLen };
}

/** Step a Verlet garland cable with gravity, wind sway, and distance relaxation */
export function stepVerletCable(
  points: VerletPoint[],
  segmentLen: number,
  startAnchor: { x: number; y: number },
  endAnchor: { x: number; y: number } | null,
  dt: number,
  windX = 0,
  iterations = 6
): { tension: number } {
  const grav = 980 * dt * dt;
  const damp = 0.985;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i === 0 || (endAnchor && i === points.length - 1)) continue;
    const vx = (p.x - p.oldX) * damp;
    const vy = (p.y - p.oldY) * damp;
    p.oldX = p.x;
    p.oldY = p.y;
    p.x += vx + windX * dt * dt;
    p.y += vy + grav;
    if (p.y > FLOOR_Y - 5) {
      p.y = FLOOR_Y - 5;
      p.oldX = p.x - vx * 0.65;
    }
  }

  for (let iter = 0; iter < iterations; iter++) {
    points[0].x = startAnchor.x;
    points[0].y = startAnchor.y;
    if (endAnchor) {
      const last = points[points.length - 1];
      last.x = endAnchor.x;
      last.y = endAnchor.y;
    }

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - segmentLen) / dist;

      const aFixed = i === 0;
      const bFixed = endAnchor !== null && i + 1 === points.length - 1;

      if (aFixed && bFixed) continue;
      if (aFixed) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (bFixed) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
  }

  // Estimate cable stretch tension
  let actualLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    actualLen += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  const restLen = Math.max(1, segmentLen * (points.length - 1));
  return { tension: Math.max(0, (actualLen - restLen) / restLen) };
}

export function shouldOrnamentShatter(impactVy: number, impactVx = 0): boolean {
  return Math.hypot(impactVx * 0.5, impactVy) >= SHATTER_SPEED_THRESHOLD;
}

export interface CircuitSummary {
  starCharge: number;
  rubyCharge: number;
  tealCharge: number;
  junctionsLit: number;
  totalJunctions: number;
  starLit: boolean;
}

/** Evaluate energized circuit completion for co-op and versus modes */
export function evaluateCircuit(junctions: JunctionNode[]): CircuitSummary {
  const totalJunctions = junctions.length;
  let litCount = 0;
  let rubyLit = 0;
  let tealLit = 0;
  let starLit = false;

  for (const j of junctions) {
    if (j.powered) {
      litCount += 1;
      if (j.owner === 'teal') tealLit += 1;
      else rubyLit += 1;
      if (j.isStar) starLit = true;
    }
  }

  const starCharge = totalJunctions === 0 ? 0 : Math.min(100, Math.round((litCount / totalJunctions) * 100));
  const rubyCharge = totalJunctions === 0 ? 0 : Math.min(100, Math.round((rubyLit / totalJunctions) * 100));
  const tealCharge = totalJunctions === 0 ? 0 : Math.min(100, Math.round((tealLit / totalJunctions) * 100));

  return {
    starCharge,
    rubyCharge,
    tealCharge,
    junctionsLit: litCount,
    totalJunctions,
    starLit,
  };
}

/** Check if players can form a live glowing hand-chain bridge */
export function arePlayersBridging(ax: number, ay: number, bx: number, by: number, maxRange = 94): boolean {
  return Math.hypot(ax - bx, ay - by) <= maxRange;
}

export function calculateScore(params: {
  junctionsLit: number;
  intactOrnaments: number;
  timeRemaining: number;
  tangerines: number;
  victory: boolean;
}): number {
  const base = params.junctionsLit * 250 + params.intactOrnaments * 80 + params.tangerines * 120;
  const timeBonus = params.victory ? Math.round(params.timeRemaining * 35) : 0;
  return Math.max(0, Math.round(base + timeBonus));
}

export function evaluateMatchOutcome(params: {
  mode: GameMode;
  toppled: boolean;
  timeRemaining: number;
  circuit: CircuitSummary;
  intactOrnaments: number;
  totalOrnaments: number;
  tangerines: number;
  maxTiltDeg: number;
  duration: number;
  bestScore: number;
  starOwner: TeamId | null;
}): GameResult | null {
  const clearTime = Math.max(0, params.duration - params.timeRemaining);

  const buildResult = (victory: boolean, reason: GameResult['reason']): GameResult => {
    const score = calculateScore({
      junctionsLit: params.circuit.junctionsLit,
      intactOrnaments: params.intactOrnaments,
      timeRemaining: params.timeRemaining,
      tangerines: params.tangerines,
      victory,
    });
    return {
      victory,
      reason,
      mode: params.mode,
      score,
      bestScore: Math.max(params.bestScore, score),
      clearTime,
      intactOrnaments: params.intactOrnaments,
      totalOrnaments: params.totalOrnaments,
      junctionsLit: params.circuit.junctionsLit,
      totalJunctions: params.circuit.totalJunctions,
      rubyCharge: params.circuit.rubyCharge,
      tealCharge: params.circuit.tealCharge,
      maxTiltDeg: Math.round(params.maxTiltDeg),
    };
  };

  if (params.toppled) {
    return buildResult(false, 'tree_toppled');
  }

  if (params.mode === 'coop') {
    if (params.circuit.starLit) {
      return buildResult(true, 'star_lit');
    }
    if (params.timeRemaining <= 0) {
      return buildResult(false, 'time_up');
    }
    return null;
  }

  // Versus mode
  if (params.circuit.starLit) {
    if (params.starOwner === 'teal') return buildResult(true, 'versus_teal');
    return buildResult(true, 'versus_ruby');
  }
  if (params.timeRemaining <= 0) {
    if (params.circuit.rubyCharge > params.circuit.tealCharge) return buildResult(true, 'versus_ruby');
    if (params.circuit.tealCharge > params.circuit.rubyCharge) return buildResult(true, 'versus_teal');
    return buildResult(true, 'versus_draw');
  }
  return null;
}

// ==================== 3D TWO-AXIS TORQUE & MINI-QUESTS ====================

export const TREE_TOPPLE_3D_RAD = (34 * Math.PI) / 180;

export interface Torque3DContributor {
  localX: number;
  localZ: number;
  mass: number;
}

/**
 * Compute 2-axis (tiltX pitch around X from Z-offset, tiltZ roll around Z from -X-offset)
 * rigid-body angular simulation for the 3D spruce tree.
 */
export function stepTreeTilt3D(
  tiltX: number,
  tiltZ: number,
  velX: number,
  velZ: number,
  contributors: Torque3DContributor[],
  dt: number,
  springK = 3.2,
  damping = 2.4
): { tiltX: number; tiltZ: number; velX: number; velZ: number; toppled: boolean; magnitudeRad: number } {
  let tx = 0;
  let tz = 0;
  for (const c of contributors) {
    // Standing on +Z pitches tree forward (+tiltX); standing on +X rolls tree right (-tiltZ in right-handed)
    tx += (c.localZ / 3.4) * c.mass * 0.42;
    tz += (-c.localX / 3.4) * c.mass * 0.42;
  }

  const accX = tx + Math.sin(tiltX) * 1.25 - tiltX * springK - velX * damping;
  const accZ = tz + Math.sin(tiltZ) * 1.25 - tiltZ * springK - velZ * damping;

  const nVelX = Math.max(-2.2, Math.min(2.2, velX + accX * dt));
  const nVelZ = Math.max(-2.2, Math.min(2.2, velZ + accZ * dt));

  const nTiltX = tiltX + nVelX * dt;
  const nTiltZ = tiltZ + nVelZ * dt;
  const mag = Math.hypot(nTiltX, nTiltZ);
  const toppled = mag >= TREE_TOPPLE_3D_RAD;

  const maxClamp = TREE_TOPPLE_3D_RAD + 0.14;
  const scale = mag > maxClamp ? maxClamp / mag : 1;

  return {
    tiltX: nTiltX * scale,
    tiltZ: nTiltZ * scale,
    velX: toppled ? nVelX * 0.35 : nVelX,
    velZ: toppled ? nVelZ * 0.35 : nVelZ,
    toppled,
    magnitudeRad: Math.min(maxClamp, mag),
  };
}

export interface QuestSnapshotInput {
  hasGrabbedCable: boolean;
  junctionsLit: number;
  totalNonStarJunctions: number;
  tangerinesGrabbed: number;
  corksFired: number;
  starLit: boolean;
}

export function createInitialQuests() {
  return [
    { id: 'grab', title: 'Возьми гирлянду у розетки', progress: 0, target: 1, reward: 100, completed: false },
    { id: 'first_node', title: 'Подключи первый узел на ёлке', progress: 0, target: 1, reward: 200, completed: false },
    { id: 'tangerine', title: 'Поймай мандаринку для буста', progress: 0, target: 1, reward: 150, completed: false },
    { id: 'cork', title: 'Выстрели пробкой', progress: 0, target: 1, reward: 120, completed: false },
    { id: 'all_nodes', title: 'Замкни все узлы гирлянды', progress: 0, target: 4, reward: 300, completed: false },
    { id: 'star', title: 'Зажги Главную Звезду!', progress: 0, target: 1, reward: 500, completed: false },
  ];
}

export function evaluateQuests(
  quests: ReturnType<typeof createInitialQuests>,
  inp: QuestSnapshotInput
): { newlyCompleted: Array<{ id: string; title: string; reward: number }> } {
  const newlyCompleted: Array<{ id: string; title: string; reward: number }> = [];

  for (const q of quests) {
    if (q.completed) continue;
    let cur = 0;
    if (q.id === 'grab') cur = inp.hasGrabbedCable || inp.junctionsLit > 0 ? 1 : 0;
    else if (q.id === 'first_node') cur = Math.min(1, inp.junctionsLit);
    else if (q.id === 'tangerine') cur = Math.min(q.target, inp.tangerinesGrabbed);
    else if (q.id === 'cork') cur = Math.min(q.target, inp.corksFired);
    else if (q.id === 'all_nodes') cur = Math.min(inp.totalNonStarJunctions, inp.junctionsLit);
    else if (q.id === 'star') cur = inp.starLit ? 1 : 0;

    q.progress = cur;
    if (cur >= q.target) {
      q.completed = true;
      newlyCompleted.push({ id: q.id, title: q.title, reward: q.reward });
    }
  }

  return { newlyCompleted };
}

/** Pure horizontal circle-vs-circle push-out resolver for solid cylindrical/spherical props */
export function resolveCircleCircleXZ(
  px: number,
  pz: number,
  pRadius: number,
  cx: number,
  cz: number,
  cRadius: number
): { hit: boolean; x: number; z: number; nx: number; nz: number } {
  const dx = px - cx;
  const dz = pz - cz;
  const distSq = dx * dx + dz * dz;
  const minDist = pRadius + cRadius;
  if (distSq >= minDist * minDist) {
    return { hit: false, x: px, z: pz, nx: 0, nz: 0 };
  }
  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-5 ? dx / dist : 1;
  const nz = dist > 1e-5 ? dz / dist : 0;
  return {
    hit: true,
    x: cx + nx * minDist,
    z: cz + nz * minDist,
    nx,
    nz,
  };
}

/**
 * Pure horizontal circle-vs-oriented-box push-out resolver in the XZ plane.
 * Handles rotated gift boxes and the brick fireplace accurately.
 */
export function resolveCircleOBBXZ(
  px: number,
  pz: number,
  pRadius: number,
  bx: number,
  bz: number,
  halfW: number,
  halfD: number,
  rotY: number
): { hit: boolean; x: number; z: number; nx: number; nz: number } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  // World -> box local (Three.js rotation.y: x' = x*cos - z*sin, z' = x*sin + z*cos)
  const dx = px - bx;
  const dz = pz - bz;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const clampedX = Math.max(-halfW, Math.min(halfW, lx));
  const clampedZ = Math.max(-halfD, Math.min(halfD, lz));
  let diffX = lx - clampedX;
  let diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= pRadius * pRadius) {
    return { hit: false, x: px, z: pz, nx: 0, nz: 0 };
  }

  let lnx = 0;
  let lnz = 0;
  let newLx = lx;
  let newLz = lz;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    lnx = diffX / dist;
    lnz = diffZ / dist;
    newLx = clampedX + lnx * pRadius;
    newLz = clampedZ + lnz * pRadius;
  } else {
    // Player center is strictly inside the box: push out along nearest face
    const penX = halfW - Math.abs(lx);
    const penZ = halfD - Math.abs(lz);
    if (penX < penZ) {
      lnx = lx >= 0 ? 1 : -1;
      newLx = lnx * (halfW + pRadius);
    } else {
      lnz = lz >= 0 ? 1 : -1;
      newLz = lnz * (halfD + pRadius);
    }
  }

  // Local -> world (inverse rotation)
  const wx = bx + newLx * cos + newLz * sin;
  const wz = bz - newLx * sin + newLz * cos;
  const wnx = lnx * cos + lnz * sin;
  const wnz = -lnx * sin + lnz * cos;
  return { hit: true, x: wx, z: wz, nx: wnx, nz: wnz };
}
