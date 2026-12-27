export type AppScreen = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';
export type GameMode = 'coop' | 'versus';
export type TeamId = 'ruby' | 'teal';
export type TransportKind = 'p2p' | 'relay' | 'connecting';
export type CharacterId = 'ded_moroz' | 'snegurochka' | 'snegovik' | 'olen';

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  coatColor: string;
  sleeveHex: number;
  cuffHex: number;
  mittenHex: number;
  accentHex: string;
}

export const CHARACTER_CATALOG: CharacterMeta[] = [
  {
    id: 'ded_moroz',
    name: 'Дед Мороз',
    coatColor: '#b91f2e',
    sleeveHex: 0xb91f2e,
    cuffHex: 0xf4eee2,
    mittenHex: 0x9f1a27,
    accentHex: '#e6b856',
  },
  {
    id: 'snegurochka',
    name: 'Снегурочка',
    coatColor: '#3f95cf',
    sleeveHex: 0x3f95cf,
    cuffHex: 0xf4f9ff,
    mittenHex: 0xe6f2fa,
    accentHex: '#92e2ff',
  },
  {
    id: 'snegovik',
    name: 'Снеговик',
    coatColor: '#e8eff5',
    sleeveHex: 0x6b472d,
    cuffHex: 0xc8323c,
    mittenHex: 0xc8323c,
    accentHex: '#ff8a38',
  },
  {
    id: 'olen',
    name: 'Оленёнок',
    coatColor: '#8d5633',
    sleeveHex: 0x8d5633,
    cuffHex: 0xe6b856,
    mittenHex: 0x3b2416,
    accentHex: '#e84c3d',
  },
];

export interface Vec2 {
  x: number;
  y: number;
}

export interface RoomMember {
  id: string;
  name: string;
  color: string;
  team: TeamId;
  characterId?: CharacterId;
  ready: boolean;
  isHost: boolean;
  transport?: TransportKind;
}

export interface RoomSnapshot {
  code: string;
  mode: GameMode;
  started: boolean;
  hostId: string;
  members: RoomMember[];
}

export interface BranchPlatform {
  id: string;
  tier: number;
  localX: number; // center relative to trunk
  localY: number; // negative upward from pivot
  halfWidth: number;
  thickness: number;
}

export interface JunctionNode {
  id: string;
  tier: number;
  localX: number;
  localY: number;
  powered: boolean;
  owner: TeamId | null;
  polarity: 'warm' | 'frost';
  pulse: number;
  isStar: boolean;
}

export interface VerletPoint {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  pinned: boolean;
}

export interface GarlandCable {
  id: string;
  team: TeamId;
  points: VerletPoint[];
  segmentLen: number;
  fromSocketId: string; // 'wall_ruby' | 'wall_teal' | junction id
  toNodeId: string | null; // null if dangling or held
  heldByPlayerId: string | null;
  tension: number; // 0..1+ stretch warning
  energized: boolean;
}

export interface Ornament {
  id: string;
  kind: 'red' | 'gold' | 'cone' | 'bell';
  localX: number;
  localY: number;
  tier: number;
  mass: number;
  radius: number;
  swingAngle: number;
  swingVel: number;
  attached: boolean;
  shattered: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  flash: number;
}

export interface Tangerine {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  collected: boolean;
  bobPhase: number;
  life: number;
}

export interface ChampagneCork {
  id: string;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  life: number;
}

export interface CatActor {
  x: number;
  y: number;
  facing: 1 | -1;
  state: 'sleepy' | 'stalk' | 'swat';
  stateTimer: number;
  pawExtend: number;
  tailPhase: number;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  team: TeamId;
  isLocal: boolean;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  onTree: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  corkCooldown: number;
  surgeTimer: number;
  stunTimer: number;
  holdingCableId: string | null;
  scaleX: number;
  scaleY: number;
  gaitPhase: number;
  blinkTimer: number;
  pomX: number;
  pomY: number;
  pomVx: number;
  pomVy: number;
  scarf: ScarfNode[];
  score: number;
  plugsConnected: number;
  tangerinesGrabbed: number;
  corksFired: number;
  flash: number;
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  interactPressed: boolean;
  corkPressed: boolean;
}

export type CameraPreset = 'firstPerson' | 'classic' | 'panoramic' | 'close';
export type ContextActionKind = 'none' | 'grab' | 'connect' | 'drop';

export interface QuestState {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  completed: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  timeRemaining: number; // seconds
  starCharge: number; // 0..100
  rubyCharge: number; // 0..100 (versus)
  tealCharge: number; // 0..100 (versus)
  treeAngleDeg: number; // combined magnitude or signed X lean
  tiltXDeg: number;
  tiltZDeg: number;
  intactOrnaments: number;
  totalOrnaments: number;
  junctionsLit: number;
  totalJunctions: number;
  score: number;
  bestScore: number;
  holdingCable: boolean;
  contextHint: string | null;
  contextAction: ContextActionKind;
  corkCooldown: number;
  surgeActive: boolean;
  muted: boolean;
  playersCount: number;
  transportLabel: string | null;
  lastCallout: string | null;
  activeQuest: QuestState | null;
  questsCompleted: number;
  totalQuests: number;
  cameraPreset: CameraPreset;
  withBot: boolean;
  characterId: CharacterId;
}

export interface GameResult {
  victory: boolean;
  reason: 'star_lit' | 'tree_toppled' | 'time_up' | 'versus_ruby' | 'versus_teal' | 'versus_draw';
  mode: GameMode;
  score: number;
  bestScore: number;
  clearTime: number;
  intactOrnaments: number;
  totalOrnaments: number;
  junctionsLit: number;
  totalJunctions: number;
  rubyCharge: number;
  tealCharge: number;
  maxTiltDeg: number;
}

export interface RemoteSyncPayload {
  kind: 'input' | 'snapshot' | 'event';
  fromId?: string;
  input?: PlayerInput;
  snapshot?: {
    timeRemaining: number;
    treeAngle: number;
    treeAngVel: number;
    treeTiltX?: number;
    treeTiltZ?: number;
    starCharge: number;
    rubyCharge: number;
    tealCharge: number;
    players: Array<{
      id: string;
      x: number;
      y: number;
      z?: number;
      vx: number;
      vy: number;
      vz?: number;
      facing: 1 | -1;
      onGround: boolean;
      holdingCableId: string | null;
      stunTimer: number;
      surgeTimer: number;
      score: number;
    }>;
    junctions: Array<{ id: string; powered: boolean; owner: TeamId | null }>;
    ornaments: Array<{ id: string; attached: boolean; shattered: boolean; x: number; y: number; z?: number; rot: number }>;
    cables: Array<{
      id: string;
      team: TeamId;
      fromSocketId: string;
      toNodeId: string | null;
      heldByPlayerId: string | null;
      points: Array<[number, number, number?]>;
    }>;
    cat: { x: number; z?: number; state: 'sleepy' | 'stalk' | 'swat'; facing: 1 | -1; pawExtend: number };
    tangerines: Array<{ id: string; x: number; y: number; z?: number; collected: boolean }>;
  };
  event?: {
    name: string;
    x?: number;
    y?: number;
    z?: number;
    text?: string;
    result?: GameResult;
  };
}
