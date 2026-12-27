import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TREE_TOPPLE_3D_RAD,
  TREE_TOPPLE_RAD,
  arePlayersBridging,
  calculateScore,
  computeTreeTorque,
  createInitialJunctions,
  createInitialQuests,
  createVerletChain,
  evaluateCircuit,
  evaluateMatchOutcome,
  evaluateQuests,
  generateRoomCode,
  isValidRoomCode,
  localToWorld,
  normalizeRoomCode,
  resolveCircleCircleXZ,
  resolveCircleOBBXZ,
  shouldOrnamentShatter,
  stepTreeAngle,
  stepTreeTilt3D,
  stepVerletCable,
  worldToLocal,
} from './rules';

test('room code generator produces valid unambiguous 5-char codes', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 5);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(normalizeRoomCode(' ab-9!z '), 'AB9Z');
  assert.equal(isValidRoomCode('12'), false);
});

test('localToWorld and worldToLocal are inverse transforms', () => {
  const angle = 0.28;
  const world = localToWorld(140, -240, angle);
  const back = worldToLocal(world.x, world.y, angle);
  assert.ok(Math.abs(back.x - 140) < 0.001);
  assert.ok(Math.abs(back.y + 240) < 0.001);
});

test('tree torque leans right when heavy mass stands on right branch', () => {
  const rightTorque = computeTreeTorque(0, 0, [{ localX: 220, mass: 3 }]);
  const leftTorque = computeTreeTorque(0, 0, [{ localX: -220, mass: 3 }]);
  assert.ok(rightTorque > 0.5);
  assert.ok(leftTorque < -0.5);
  assert.ok(Math.abs(rightTorque + leftTorque) < 0.0001);
});

test('stepTreeAngle detects topple past threshold angle', () => {
  const res = stepTreeAngle(TREE_TOPPLE_RAD - 0.005, 1.5, [{ localX: 250, mass: 4 }], 0.04);
  assert.equal(res.toppled, true);
});

test('Verlet garland stays pinned to endpoints and obeys tension calculation', () => {
  const { points, segmentLen } = createVerletChain(100, 500, 300, 500, 10);
  const { tension } = stepVerletCable(points, segmentLen, { x: 100, y: 500 }, { x: 300, y: 500 }, 0.016, 0, 8);
  assert.equal(points[0].x, 100);
  assert.equal(points[0].y, 500);
  assert.equal(points[points.length - 1].x, 300);
  assert.equal(points[points.length - 1].y, 500);
  assert.ok(tension >= 0);
});

test('ornament shatters only above impact velocity threshold', () => {
  assert.equal(shouldOrnamentShatter(120), false);
  assert.equal(shouldOrnamentShatter(340), true);
  assert.equal(shouldOrnamentShatter(250, 300), true);
});

test('evaluateCircuit tracks co-op and versus junction power', () => {
  const junctions = createInitialJunctions();
  junctions[0].powered = true;
  junctions[0].owner = 'ruby';
  junctions[1].powered = true;
  junctions[1].owner = 'teal';
  const summary = evaluateCircuit(junctions);
  assert.equal(summary.junctionsLit, 2);
  assert.equal(summary.totalJunctions, 5);
  assert.equal(summary.starCharge, 40);
  assert.equal(summary.rubyCharge, 20);
  assert.equal(summary.tealCharge, 20);
  assert.equal(summary.starLit, false);
});

test('bridging proximity and scoring formulas work accurately', () => {
  assert.equal(arePlayersBridging(100, 100, 160, 100), true);
  assert.equal(arePlayersBridging(100, 100, 300, 100), false);

  const winScore = calculateScore({
    junctionsLit: 5,
    intactOrnaments: 10,
    timeRemaining: 20,
    tangerines: 2,
    victory: true,
  });
  const loseScore = calculateScore({
    junctionsLit: 2,
    intactOrnaments: 5,
    timeRemaining: 0,
    tangerines: 0,
    victory: false,
  });
  assert.ok(winScore > loseScore);
  assert.equal(winScore, 5 * 250 + 10 * 80 + 2 * 120 + 20 * 35);
});

test('evaluateMatchOutcome handles co-op victory, topple defeat, and versus tie', () => {
  const junctions = createInitialJunctions();
  for (const j of junctions) {
    j.powered = true;
    j.owner = 'ruby';
  }
  const win = evaluateMatchOutcome({
    mode: 'coop',
    toppled: false,
    timeRemaining: 25,
    circuit: evaluateCircuit(junctions),
    intactOrnaments: 12,
    totalOrnaments: 14,
    tangerines: 3,
    maxTiltDeg: 19,
    duration: 90,
    bestScore: 100,
    starOwner: 'ruby',
  });
  assert.ok(win);
  assert.equal(win.victory, true);
  assert.equal(win.reason, 'star_lit');

  const defeat = evaluateMatchOutcome({
    mode: 'coop',
    toppled: true,
    timeRemaining: 40,
    circuit: evaluateCircuit(createInitialJunctions()),
    intactOrnaments: 8,
    totalOrnaments: 14,
    tangerines: 0,
    maxTiltDeg: 38,
    duration: 90,
    bestScore: 500,
    starOwner: null,
  });
  assert.ok(defeat);
  assert.equal(defeat.victory, false);
  assert.equal(defeat.reason, 'tree_toppled');
});

test('stepTreeTilt3D applies two-axis torque and detects topple magnitude', () => {
  const step = stepTreeTilt3D(0, 0, 0, 0, [{ localX: 2.5, localZ: 1.5, mass: 3.0 }], 0.1);
  assert.ok(step.tiltX > 0); // +Z pitches forward
  assert.ok(step.tiltZ < 0); // +X rolls right (-Z)
  assert.equal(step.toppled, false);

  const over = stepTreeTilt3D(TREE_TOPPLE_3D_RAD - 0.01, 0.1, 1.0, 0, [{ localX: 0, localZ: 3.0, mass: 4.0 }], 0.05);
  assert.equal(over.toppled, true);
});

test('evaluateQuests advances progress and reports newly completed quests once', () => {
  const quests = createInitialQuests();
  const first = evaluateQuests(quests, {
    hasGrabbedCable: true,
    junctionsLit: 1,
    totalNonStarJunctions: 4,
    tangerinesGrabbed: 0,
    corksFired: 0,
    starLit: false,
  });
  assert.equal(first.newlyCompleted.length, 2); // grab + first_node
  assert.equal(first.newlyCompleted[0].id, 'grab');
  assert.equal(first.newlyCompleted[1].id, 'first_node');

  // Re-evaluating same state does not double-award
  const second = evaluateQuests(quests, {
    hasGrabbedCable: true,
    junctionsLit: 1,
    totalNonStarJunctions: 4,
    tangerinesGrabbed: 0,
    corksFired: 0,
    starLit: false,
  });
  assert.equal(second.newlyCompleted.length, 0);
});

test('resolveCircleCircleXZ pushes penetrating actors cleanly outside solid props', () => {
  const clear = resolveCircleCircleXZ(2.0, 0.0, 0.44, 0.0, 0.0, 0.56);
  assert.equal(clear.hit, false);

  const hit = resolveCircleCircleXZ(0.5, 0.0, 0.44, 0.0, 0.0, 0.56);
  assert.equal(hit.hit, true);
  assert.ok(Math.abs(hit.x - 1.0) < 1e-6);
  assert.ok(Math.abs(hit.z) < 1e-6);
});

test('resolveCircleOBBXZ handles rotated gift boxes accurately and never lets player clip inside', () => {
  const outside = resolveCircleOBBXZ(3.0, 0.0, 0.44, 0.0, 0.0, 0.8, 0.7, 0.45);
  assert.equal(outside.hit, false);

  // Inside rotated box -> pushed out cleanly to >= distance
  const inside = resolveCircleOBBXZ(0.1, 0.1, 0.44, 0.0, 0.0, 0.8, 0.7, 0.35);
  assert.equal(inside.hit, true);
  const stillHit = resolveCircleOBBXZ(inside.x + inside.nx * 0.001, inside.z + inside.nz * 0.001, 0.44, 0.0, 0.0, 0.8, 0.7, 0.35);
  assert.equal(stillHit.hit, false);
});
