import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  type CatRefs,
  type GnomeRefs,
  type Junction3DDef,
  type TreeTier3D,
  type TreeVisualRefs,
  createBaubleModel,
  createCatModel,
  createCharacterModel,
  createClockModel,
  createCorkModel,
  createFireplaceModel,
  createGiftBoxModel,
  createSpruceTreeModel,
  createTangerineModel,
  createWallSocketModel,
} from './models3d';
import {
  MATCH_DURATION_COOP,
  MATCH_DURATION_VERSUS,
  createInitialQuests,
  evaluateMatchOutcome,
  evaluateQuests,
  resolveCircleCircleXZ,
  resolveCircleOBBXZ,
  stepTreeTilt3D,
} from './rules';
import { type ProceduralTextureSet, createProceduralTextures } from './textures3d';
import {
  CHARACTER_CATALOG,
  type AppScreen,
  type CameraPreset,
  type CharacterId,
  type ContextActionKind,
  type GameMode,
  type GameResult,
  type HudSnapshot,
  type PlayerInput,
  type QuestState,
  type RemoteSyncPayload,
  type RoomMember,
  type TeamId,
} from './types';

export interface GameCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (result: GameResult) => void;
  onSyncSend?: (payload: RemoteSyncPayload) => void;
  onCameraPresetChange?: (preset: CameraPreset) => void;
}

interface GiftBoxBody {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  topY: number;
  rotY: number;
}

const PLAYER_RADIUS = 0.44;
const FIREPLACE_POS = { x: 8.6, z: -4.4, ry: -0.58, halfW: 1.68, halfD: 0.96 };

interface Player3D {
  id: string;
  name: string;
  color: string;
  team: TeamId;
  characterId: CharacterId;
  isLocal: boolean;
  isBot: boolean;
  botCooldown: number;
  botPauseTimer: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  facing: 1 | -1;
  onGround: boolean;
  onTreeTier: number; // -1 if not on tree
  coyoteTimer: number;
  jumpBufferTimer: number;
  corkCooldown: number;
  surgeTimer: number;
  stunTimer: number;
  holdingCableId: string | null;
  gaitPhase: number;
  blinkTimer: number;
  squash: number;
  score: number;
  plugsConnected: number;
  tangerinesGrabbed: number;
  corksFired: number;
  refs: GnomeRefs;
}

interface Junction3DRuntime extends Junction3DDef {
  powered: boolean;
  owner: TeamId | null;
  pulse: number;
}

interface VerletPt3 {
  x: number;
  y: number;
  z: number;
  oldX: number;
  oldY: number;
  oldZ: number;
}

interface Cable3D {
  id: string;
  team: TeamId;
  fromSocketId: string;
  toNodeId: string | null;
  heldByPlayerId: string | null;
  points: VerletPt3[];
  segmentLen: number;
  tension: number;
  energized: boolean;
  segMesh: THREE.InstancedMesh;
  bulbMesh: THREE.InstancedMesh;
  plugMesh: THREE.Mesh;
}

interface Ornament3D {
  id: string;
  kind: 'red' | 'gold' | 'cone' | 'bell';
  localX: number;
  localY: number;
  localZ: number;
  tier: number;
  mass: number;
  swingX: number;
  swingZ: number;
  velX: number;
  velZ: number;
  attached: boolean;
  shattered: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  flash: number;
  group: THREE.Group;
  flashMat: THREE.MeshPhysicalMaterial;
}

interface Tangerine3D {
  id: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  bobPhase: number;
  group: THREE.Group;
}

interface Cork3D {
  id: string;
  ownerId: string;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  group: THREE.Group;
}

interface Particle3D {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const TREE_PIVOT = new THREE.Vector3(0, 0.35, 0);
const SOCKET_RUBY_POS = new THREE.Vector3(-5.9, 1.05, 1.15);
const SOCKET_TEAL_POS = new THREE.Vector3(5.9, 1.05, 1.15);
const ROOM_HALF_W = 11.4;
const ROOM_MIN_Z = -6.8;
const ROOM_MAX_Z = 9.1;
const GRAVITY = -22.5;
const MOVE_SPEED = 5.4;
const JUMP_VEL = 10.8;
const MAX_PARTICLES = 180;
const BEST_SCORE_KEY = 'elka-na-grani-best-score';

const TREE_TIERS: TreeTier3D[] = [
  { tier: 0, localY: 1.65, radius: 3.85 },
  { tier: 1, localY: 2.95, radius: 3.18 },
  { tier: 2, localY: 4.15, radius: 2.48 },
  { tier: 3, localY: 5.25, radius: 1.78 },
  { tier: 4, localY: 6.25, radius: 1.12 },
];

const BASE_JUNCTIONS: Junction3DDef[] = [
  { id: 'j1', tier: 0, localX: -2.45, localY: 1.72, localZ: 3.12, polarity: 'warm', isStar: false },
  { id: 'j2', tier: 1, localX: 2.02, localY: 3.0, localZ: 2.68, polarity: 'frost', isStar: false },
  { id: 'j3', tier: 2, localX: -1.58, localY: 4.2, localZ: 2.08, polarity: 'warm', isStar: false },
  { id: 'j4', tier: 3, localX: 1.05, localY: 5.3, localZ: 1.56, polarity: 'frost', isStar: false },
  { id: 'star', tier: 5, localX: 0, localY: 7.55, localZ: 0, polarity: 'warm', isStar: true },
];

function createEmptyInput(): PlayerInput {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    jumpHeld: false,
    interactPressed: false,
    corkPressed: false,
  };
}

export class GameEngine3D {
  private container: HTMLElement;
  private callbacks: GameCallbacks;
  public audio = new GameAudio();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private textures: ProceduralTextureSet;
  private isSoftwareGl = false;

  private treeRefs: TreeVisualRefs;
  private fireplaceFlames: THREE.Mesh[] = [];
  private fireLight: THREE.PointLight;
  private starLight: THREE.PointLight;
  private clockRefs: {
    group: THREE.Group;
    minuteHand: THREE.Object3D;
    hourHand: THREE.Object3D;
    pendulum: THREE.Object3D;
  };
  private socketRuby: { group: THREE.Group; glowRing: THREE.Mesh };
  private socketTeal: { group: THREE.Group; glowRing: THREE.Mesh };
  private catRefs: CatRefs;

  private gifts: GiftBoxBody[] = [];
  private players: Player3D[] = [];
  private junctions: Junction3DRuntime[] = [];
  private cables: Cable3D[] = [];
  private ornaments: Ornament3D[] = [];
  private tangerines: Tangerine3D[] = [];
  private corks: Cork3D[] = [];
  private quests: QuestState[] = [];

  private particleMesh: THREE.InstancedMesh;
  private particles: Particle3D[] = [];
  private snowPoints: THREE.Points;
  private snowGeo: THREE.BufferGeometry;
  private dustPoints: THREE.Points;

  private screen: AppScreen = 'title';
  private mode: GameMode = 'coop';
  private isHost = true;
  private localPlayerId = 'local';
  private matchDuration = MATCH_DURATION_COOP;
  private timeRemaining = MATCH_DURATION_COOP;
  private treeTiltX = 0;
  private treeTiltZ = 0;
  private treeVelX = 0;
  private treeVelZ = 0;
  private maxTiltDeg = 0;
  private starCharge = 0;
  private rubyCharge = 0;
  private tealCharge = 0;
  private starOwner: TeamId | null = null;
  private bestScore = 0;
  private hasGrabbedCable = false;
  private cameraPreset: CameraPreset = 'firstPerson';
  private selectedCharacterId: CharacterId = 'ded_moroz';
  private withBot = false;
  private matchElapsed = 0;
  private lookYaw = 0.36;
  private lookPitch = 0.14;
  private fpRigGroup: THREE.Group;
  private fpLeftHandGroup: THREE.Group;
  private fpRightHandGroup: THREE.Group;
  private fpHeldPlugGroup: THREE.Group;
  private fpBodyMesh: THREE.Mesh;
  private fpSleeveMat: THREE.MeshStandardMaterial;
  private fpCuffMat: THREE.MeshStandardMaterial;
  private fpMittenMat: THREE.MeshStandardMaterial;
  private fpActionPulse = 0;
  private catBumpCooldown = 0;
  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private headBobPhase = 0;
  private lastCallout: string | null = null;
  private calloutTimer = 0;
  private shakeTrauma = 0;
  private elapsed = 0;
  private catX = -2.4;
  private catZ = 3.9;
  private catFacing: 1 | -1 = 1;
  private catState: 'sleepy' | 'stalk' | 'swat' = 'stalk';
  private catTimer = 2.0;
  private catPawExtend = 0;
  private catTailPhase = 0;
  private catStunTimer = 0;

  private localInput: PlayerInput = createEmptyInput();
  private touchInput: PlayerInput = createEmptyInput();
  private remoteInputs = new Map<string, PlayerInput>();
  private keyDownState = new Set<string>();
  private hudTimer = 0;
  private syncTimer = 0;
  private transportLabel: string | null = null;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private destroyed = false;
  private lastFrameTs = 0;
  private contextLost = false;

  // Scratch math objects (zero allocations per tick)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _qTree = new THREE.Quaternion();
  private _qInvTree = new THREE.Quaternion();
  private _eulerTree = new THREE.Euler(0, 0, 0, 'XYZ');
  private _camTarget = new THREE.Vector3(0, 3.3, 0);
  private _camGoalPos = new THREE.Vector3(0, 5.1, 13.8);
  private _camGoalLook = new THREE.Vector3(0, 3.3, 0);
  private _dummy = new THREE.Object3D();
  private _up = new THREE.Vector3(0, 1, 0);
  private _qSeg = new THREE.Quaternion();
  private _cTmp = new THREE.Color();

  constructor(container: HTMLElement, callbacks: GameCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    } catch {
      this.bestScore = 0;
    }

    // Detect software WebGL (SwiftShader / llvmpipe) to adapt quality safely
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeGl) {
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const str = String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
      }
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('aria-label', '3D сцена игры Ёлка на грани');
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x091311);
    this.scene.fog = new THREE.FogExp2(0x0c1714, 0.022);

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.08, 100);
    this.camera.position.set(1.2, 5.2, 13.8);
    this.camera.lookAt(0.4, 3.2, 0);
    this.scene.add(this.camera);

    // Embodied First-Person character rig: BOTH arms/sleeves/mittens + torso + held plug!
    this.fpSleeveMat = new THREE.MeshStandardMaterial({ color: 0xb91f2e, roughness: 0.85 });
    this.fpCuffMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.96 });
    this.fpMittenMat = new THREE.MeshStandardMaterial({ color: 0x9f1a27, roughness: 0.88 });

    this.fpRigGroup = new THREE.Group();
    const makeFpHand = (side: -1 | 1) => {
      const hg = new THREE.Group();
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.082, 0.28, 12),
        this.fpSleeveMat
      );
      sleeve.rotation.x = Math.PI / 2 - 0.16;
      sleeve.rotation.z = side * -0.18;
      sleeve.position.set(side * 0.02, -0.1, 0.18);
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.066, 0.024, 8, 16),
        this.fpCuffMat
      );
      cuff.position.set(0, -0.062, 0.065);
      const mitten = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 12, 10),
        this.fpMittenMat
      );
      mitten.scale.set(0.95, 0.85, 1.15);
      mitten.position.set(0, -0.045, 0.01);
      hg.add(sleeve, cuff, mitten);
      return hg;
    };

    this.fpLeftHandGroup = makeFpHand(-1);
    this.fpLeftHandGroup.position.set(-0.27, -0.21, -0.45);

    this.fpRightHandGroup = makeFpHand(1);
    this.fpRightHandGroup.position.set(0.27, -0.21, -0.45);

    // Held brass plug + chrome prongs inside right hand when carrying cable
    this.fpHeldPlugGroup = new THREE.Group();
    const fpPlug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.044, 0.145, 12),
      new THREE.MeshStandardMaterial({
        color: 0xe6b856,
        emissive: 0xde8d22,
        emissiveIntensity: 0.65,
        roughness: 0.28,
        metalness: 0.82,
      })
    );
    fpPlug.rotation.x = Math.PI / 2 - 0.18;
    fpPlug.position.set(-0.01, 0.005, -0.075);
    const prongGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.065, 8);
    const prongMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.9, roughness: 0.2 });
    const prongL = new THREE.Mesh(prongGeo, prongMat);
    prongL.rotation.x = Math.PI / 2 - 0.18;
    prongL.position.set(-0.024, 0.018, -0.155);
    const prongR = new THREE.Mesh(prongGeo, prongMat);
    prongR.rotation.x = Math.PI / 2 - 0.18;
    prongR.position.set(0.006, 0.018, -0.155);
    const fpBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe48a })
    );
    fpBulb.position.set(-0.01, 0.045, -0.055);
    this.fpHeldPlugGroup.add(fpPlug, prongL, prongR, fpBulb);
    this.fpHeldPlugGroup.visible = false;
    this.fpRightHandGroup.add(this.fpHeldPlugGroup);

    // Lower torso/coat hem visible when looking down so you feel embodied inside your character!
    this.fpBodyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 10),
      this.fpSleeveMat
    );
    this.fpBodyMesh.scale.set(1.15, 0.72, 0.75);
    this.fpBodyMesh.position.set(0, -0.62, -0.22);

    this.fpRigGroup.add(this.fpLeftHandGroup, this.fpRightHandGroup, this.fpBodyMesh);
    this.fpRigGroup.visible = false;
    this.camera.add(this.fpRigGroup);

    // Environment lighting (PMREM RoomEnvironment)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Base lighting rig
    const hemi = new THREE.HemisphereLight(0x88b4e6, 0x52311e, 0.92);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.05);
    keyLight.position.set(-7, 13, 10);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -11;
      keyLight.shadow.camera.right = 11;
      keyLight.shadow.camera.top = 11;
      keyLight.shadow.camera.bottom = -11;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7caae6, 0.85);
    rimLight.position.set(6, 7, -9);
    this.scene.add(rimLight);

    this.fireLight = new THREE.PointLight(0xff7f2e, 4.2, 14, 1.4);
    this.fireLight.position.set(7.4, 1.6, -3.4);
    this.scene.add(this.fireLight);

    this.starLight = new THREE.PointLight(0xffd778, 1.8, 11, 1.4);
    this.starLight.position.set(0, 7.9, 0);
    this.scene.add(this.starLight);

    // Build 3D living room architecture
    this.buildLivingRoom();

    // Build tree & actors
    this.treeRefs = createSpruceTreeModel(TREE_TIERS, BASE_JUNCTIONS, this.textures, this.isSoftwareGl);
    this.scene.add(this.treeRefs.root);

    this.clockRefs = createClockModel(this.textures);
    this.clockRefs.group.position.set(5.5, 4.8, -7.32);
    this.scene.add(this.clockRefs.group);

    this.socketRuby = createWallSocketModel('ruby', this.textures);
    this.socketRuby.group.position.set(SOCKET_RUBY_POS.x, 0, SOCKET_RUBY_POS.z);
    this.socketRuby.group.rotation.y = 0.45;
    this.scene.add(this.socketRuby.group);

    this.socketTeal = createWallSocketModel('teal', this.textures);
    this.socketTeal.group.position.set(SOCKET_TEAL_POS.x, 0, SOCKET_TEAL_POS.z);
    this.socketTeal.group.rotation.y = -0.45;
    this.socketTeal.group.visible = false;
    this.scene.add(this.socketTeal.group);

    this.catRefs = createCatModel(this.textures);
    this.catRefs.group.position.set(this.catX, 0, this.catZ);
    this.scene.add(this.catRefs.group);

    // Pre-allocated particle pool
    const partGeo = new THREE.OctahedronGeometry(0.095, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 1,
        color: new THREE.Color(0xffffff),
      });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }

    // Falling snow outside back windows
    const snowCount = 120;
    const snowArr = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowArr[i * 3] = -9.2 + Math.random() * 14;
      snowArr[i * 3 + 1] = Math.random() * 8.5 + 0.5;
      snowArr[i * 3 + 2] = -7.9 - Math.random() * 0.6;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(snowArr, 3));
    this.snowPoints = new THREE.Points(
      this.snowGeo,
      new THREE.PointsMaterial({ color: 0xeef6ff, size: 0.14, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.snowPoints);

    // Subtle warm indoor floating dust motes
    const dustCount = 55;
    const dustArr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustArr[i * 3] = (Math.random() - 0.5) * 18;
      dustArr[i * 3 + 1] = 0.8 + Math.random() * 7.2;
      dustArr[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0xffdf99, size: 0.08, transparent: true, opacity: 0.45 })
    );
    this.scene.add(this.dustPoints);

    // Setup initial showcase showing the chosen fairytale character standing near the tree (NO bots!)
    this.applyFpCharacterMaterials(this.selectedCharacterId);
    this.setupMatchEntities(
      [
        {
          id: 'local',
          name: 'Вы',
          color: '#b91f2e',
          team: 'ruby',
          characterId: this.selectedCharacterId,
          ready: true,
          isHost: true,
        },
      ],
      'coop',
      'local',
      true,
      false
    );

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);

    // Start loop
    this.lastFrameTs = performance.now();
    this.scheduleNextFrame();
    this.emitHud();
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
  };

  private buildLivingRoom() {
    // Oak herringbone floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 20),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.woodFloorMap,
        bumpMap: this.textures.woodFloorBump,
        bumpScale: 0.02,
        roughnessMap: this.textures.woodFloorRough,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Woven crimson/gold Persian rug (offset Y = 0.025 to prevent Z-fighting)
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(12.8, 9.6),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.persianRugMap,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.025;
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Closed 4-wall cozy living room + ceiling (front wall single-sided so 3rd-person cameras see straight in!)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.wallPanelMap,
      bumpMap: this.textures.wallPanelBump,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.FrontSide,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(25, 11), wallMat);
    backWall.position.set(0, 5.5, -7.6);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    const sideWallL = new THREE.Mesh(new THREE.PlaneGeometry(18, 11), wallMat);
    sideWallL.position.set(-12.2, 5.5, 1.2);
    sideWallL.rotation.y = Math.PI / 2;
    this.scene.add(sideWallL);

    const sideWallR = new THREE.Mesh(new THREE.PlaneGeometry(18, 11), wallMat);
    sideWallR.position.set(12.2, 5.5, 1.2);
    sideWallR.rotation.y = -Math.PI / 2;
    this.scene.add(sideWallR);

    // Front wall visible strictly from inside (First-Person 360° turn); back-face culled for title/3rd-person camera
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(25, 11), wallMat);
    frontWall.position.set(0, 5.5, 10.0);
    frontWall.rotation.y = Math.PI;
    this.scene.add(frontWall);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(25, 18),
      new THREE.MeshStandardMaterial({ color: 0x16241e, roughness: 0.96, side: THREE.FrontSide })
    );
    ceiling.position.set(0, 10.9, 1.2);
    ceiling.rotation.x = Math.PI / 2;
    this.scene.add(ceiling);

    // Walnut baseboard moldings on all 4 walls
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c1a10, roughness: 0.65, side: THREE.FrontSide });
    const baseboardBack = new THREE.Mesh(new THREE.PlaneGeometry(24.6, 0.36), trimMat);
    baseboardBack.position.set(0, 0.18, -7.52);
    this.scene.add(baseboardBack);

    const baseboardL = new THREE.Mesh(new THREE.PlaneGeometry(17.8, 0.36), trimMat);
    baseboardL.position.set(-12.12, 0.18, 1.2);
    baseboardL.rotation.y = Math.PI / 2;
    this.scene.add(baseboardL);

    const baseboardR = new THREE.Mesh(new THREE.PlaneGeometry(17.8, 0.36), trimMat);
    baseboardR.position.set(12.12, 0.18, 1.2);
    baseboardR.rotation.y = -Math.PI / 2;
    this.scene.add(baseboardR);

    const baseboardFront = new THREE.Mesh(new THREE.PlaneGeometry(24.6, 0.36), trimMat);
    baseboardFront.position.set(0, 0.18, 9.92);
    baseboardFront.rotation.y = Math.PI;
    this.scene.add(baseboardFront);

    // Two tall arched winter windows on back wall
    const buildWindow = (wx: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 4.4, -7.5);
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 4.8),
        new THREE.MeshBasicMaterial({ map: this.textures.windowSkyMap })
      );
      pane.position.z = -0.02;
      wg.add(pane);

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.58 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.24, 0.24), frameMat);
      top.position.y = 2.45;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.22, 0.42), frameMat);
      sill.position.y = -2.45;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.0, 0.24), frameMat);
      left.position.x = -1.46;
      const right = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.0, 0.24), frameMat);
      right.position.x = 1.46;
      const midV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.8, 0.16), frameMat);
      const midH1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.16), frameMat);
      midH1.position.y = 0.8;
      const midH2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.16), frameMat);
      midH2.position.y = -0.8;
      wg.add(top, sill, left, right, midV, midH1, midH2);

      // Frosted snow drift resting on outer windowsill
      const snowLedge = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.18, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.85 })
      );
      snowLedge.position.set(0, -2.26, 0.12);
      wg.add(snowLedge);
      this.scene.add(wg);
    };
    buildWindow(-5.4);
    buildWindow(1.4);

    // Brick fireplace on right side
    const fp = createFireplaceModel(this.textures);
    fp.group.position.set(8.6, 0, -4.4);
    fp.group.rotation.y = -0.58;
    this.fireplaceFlames = fp.flames;
    this.scene.add(fp.group);

    // Stepping gift boxes around the tree (kept clear of the left 220V socket & Player 1 spawn!)
    const giftSpecs = [
      { x: -3.9, z: 0.45, w: 1.35, h: 0.88, d: 1.25, map: this.textures.giftPlaidRedMap, rib: 0xe5be62, ry: 0.22 },
      { x: -2.55, z: 3.45, w: 1.35, h: 0.96, d: 1.25, map: this.textures.giftStarGoldMap, rib: 0xc22234, ry: -0.2 },
      { x: 4.05, z: 0.95, w: 1.4, h: 0.92, d: 1.3, map: this.textures.giftStripeGreenMap, rib: 0xf2c968, ry: -0.15 },
      { x: 2.75, z: 3.35, w: 1.3, h: 0.96, d: 1.2, map: this.textures.giftPlaidRedMap, rib: 0xe5be62, ry: 0.24 },
      { x: -3.75, z: -2.65, w: 1.5, h: 1.2, d: 1.45, map: this.textures.giftStripeGreenMap, rib: 0xd93844, ry: 0.35 },
      { x: 3.7, z: -2.6, w: 1.55, h: 1.32, d: 1.4, map: this.textures.giftStarGoldMap, rib: 0xecd078, ry: -0.3 },
    ];
    for (const g of giftSpecs) {
      const box = createGiftBoxModel(g.w, g.h, g.d, g.map, g.rib, this.textures);
      box.position.set(g.x, 0, g.z);
      box.rotation.y = g.ry;
      this.scene.add(box);
      this.gifts.push({ x: g.x, z: g.z, halfW: g.w * 0.51, halfD: g.d * 0.51, topY: g.h + 0.04, rotY: g.ry });
    }
  }

  private clearDynamicEntities() {
    for (const p of this.players) this.scene.remove(p.refs.group);
    this.players = [];

    for (const c of this.cables) {
      this.scene.remove(c.segMesh);
      this.scene.remove(c.bulbMesh);
      this.scene.remove(c.plugMesh);
      c.segMesh.geometry.dispose();
      (c.segMesh.material as THREE.Material).dispose();
      c.bulbMesh.geometry.dispose();
      (c.bulbMesh.material as THREE.Material).dispose();
      c.plugMesh.geometry.dispose();
      (c.plugMesh.material as THREE.Material).dispose();
    }
    this.cables = [];

    for (const o of this.ornaments) {
      this.scene.remove(o.group);
      this.treeRefs.pivot.remove(o.group);
    }
    this.ornaments = [];

    for (const t of this.tangerines) this.scene.remove(t.group);
    this.tangerines = [];

    for (const k of this.corks) this.scene.remove(k.group);
    this.corks = [];
  }

  private createCable3D(
    id: string,
    team: TeamId,
    fromSocketId: string,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    segments = 14
  ): Cable3D {
    const points: VerletPt3[] = [];
    const dist = Math.hypot(bx - ax, by - ay, bz - az);
    const segmentLen = Math.max(0.28, (dist * 1.12) / segments);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const sag = Math.sin(t * Math.PI) * Math.min(0.65, dist * 0.14);
      const px = ax + (bx - ax) * t;
      const py = Math.max(0.12, ay + (by - ay) * t - sag);
      const pz = az + (bz - az) * t;
      points.push({ x: px, y: py, z: pz, oldX: px, oldY: py, oldZ: pz });
    }

    const segGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 6);
    const segMat = new THREE.MeshStandardMaterial({
      color: team === 'ruby' ? 0x26382f : 0x1e353f,
      roughness: 0.72,
      metalness: 0.1,
    });
    const segMesh = new THREE.InstancedMesh(segGeo, segMat, segments);
    segMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(segMesh);

    const bulbGeo = new THREE.SphereGeometry(0.088, 7, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, segments - 1);
    bulbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(bulbMesh);

    const plugMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.28, 10),
      new THREE.MeshStandardMaterial({
        color: team === 'ruby' ? 0xeab44c : 0x52dfed,
        emissive: team === 'ruby' ? 0xff9e2c : 0x1dc8e6,
        emissiveIntensity: 0.9,
        roughness: 0.24,
        metalness: 0.8,
      })
    );
    plugMesh.position.set(bx, by, bz);
    this.scene.add(plugMesh);

    return {
      id,
      team,
      fromSocketId,
      toNodeId: null,
      heldByPlayerId: null,
      points,
      segmentLen,
      tension: 0,
      energized: true,
      segMesh,
      bulbMesh,
      plugMesh,
    };
  }

  private setupMatchEntities(
    members: RoomMember[],
    mode: GameMode,
    localId: string,
    isHost: boolean,
    withAiBuddy: boolean
  ) {
    this.clearDynamicEntities();
    this.mode = mode;
    this.localPlayerId = localId;
    this.isHost = isHost;
    this.matchDuration = mode === 'coop' ? MATCH_DURATION_COOP : MATCH_DURATION_VERSUS;
    this.timeRemaining = this.matchDuration;
    this.treeTiltX = 0;
    this.treeTiltZ = 0;
    this.treeVelX = 0;
    this.treeVelZ = 0;
    this.maxTiltDeg = 0;
    this.starCharge = 0;
    this.rubyCharge = 0;
    this.tealCharge = 0;
    this.starOwner = null;
    this.hasGrabbedCable = false;
    this.lastCallout = null;
    this.calloutTimer = 0;
    this.quests = createInitialQuests();
    this.socketTeal.group.visible = mode === 'versus';

    // Junctions
    this.junctions = BASE_JUNCTIONS.map((j) => ({
      ...j,
      powered: false,
      owner: null,
      pulse: 0,
    }));

    this.withBot = withAiBuddy;
    this.matchElapsed = 0;
    this.catBumpCooldown = 0;
    this.fpActionPulse = 0;

    // Players
    const roster = [...members];
    if (roster.length === 1 && withAiBuddy) {
      const playerChar = roster[0].characterId || this.selectedCharacterId;
      const botChar: CharacterId = playerChar === 'snegurochka' ? 'ded_moroz' : 'snegurochka';
      const botMeta = CHARACTER_CATALOG.find((c) => c.id === botChar) || CHARACTER_CATALOG[1];
      roster.push({
        id: 'bot_1',
        name: botMeta.name,
        color: botMeta.coatColor,
        team: mode === 'coop' ? 'ruby' : 'teal',
        characterId: botChar,
        ready: true,
        isHost: false,
      });
    }

    roster.forEach((m, idx) => {
      const charId: CharacterId = m.characterId || this.selectedCharacterId;
      const refs = createCharacterModel(charId, m.team, this.textures);
      const isRight = m.team === 'teal' || idx % 2 === 1;
      const sx = this.screen === 'title' && idx === 0
        ? -1.85
        : isRight
          ? 4.85 - (idx > 1 ? 0.9 : 0)
          : -5.25 + (idx > 1 ? 0.9 : 0);
      const sz = this.screen === 'title' && idx === 0
        ? 5.65
        : isRight
          ? 2.65 + (idx % 2) * 0.45
          : 4.35 + (idx % 2) * 0.35;
      refs.group.position.set(sx, 0, sz);
      if (this.screen === 'title' && idx === 0) {
        refs.group.rotation.y = 0.25;
      }
      this.scene.add(refs.group);

      this.players.push({
        id: m.id,
        name: m.name,
        color: m.color || '#c42336',
        team: m.team,
        characterId: charId,
        isLocal: m.id === localId,
        isBot: m.id.startsWith('bot_'),
        botCooldown: 5.5,
        botPauseTimer: 2.0,
        x: sx,
        y: 0,
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: isRight ? -Math.PI / 2 : Math.PI / 2,
        facing: isRight ? -1 : 1,
        onGround: true,
        onTreeTier: -1,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        corkCooldown: 0,
        surgeTimer: 0,
        stunTimer: 0,
        holdingCableId: null,
        gaitPhase: 0,
        blinkTimer: 2 + Math.random() * 2,
        squash: 1,
        score: 0,
        plugsConnected: 0,
        tangerinesGrabbed: 0,
        corksFired: 0,
        refs,
      });
    });

    // Cables from wall sockets
    this.cables.push(
      this.createCable3D(
        'cable_ruby_0',
        'ruby',
        'wall_ruby',
        SOCKET_RUBY_POS.x,
        SOCKET_RUBY_POS.y,
        SOCKET_RUBY_POS.z,
        SOCKET_RUBY_POS.x + 1.05,
        0.4,
        SOCKET_RUBY_POS.z + 1.25
      )
    );
    if (mode === 'versus') {
      this.cables.push(
        this.createCable3D(
          'cable_teal_0',
          'teal',
          'wall_teal',
          SOCKET_TEAL_POS.x,
          SOCKET_TEAL_POS.y,
          SOCKET_TEAL_POS.z,
          SOCKET_TEAL_POS.x - 1.05,
          0.4,
          SOCKET_TEAL_POS.z + 1.25
        )
      );
    }

    // 14 blown-glass baubles hanging cleanly outside the spruce boughs!
    const ornLayout: Array<{ tier: number; angle: number; rMul: number; kind: 'red' | 'gold' }> = [
      { tier: 0, angle: 0.45, rMul: 1.04, kind: 'red' },
      { tier: 0, angle: 1.15, rMul: 1.05, kind: 'gold' },
      { tier: 0, angle: 1.85, rMul: 1.04, kind: 'red' },
      { tier: 0, angle: 2.55, rMul: 1.05, kind: 'gold' },
      { tier: 0, angle: -0.35, rMul: 1.04, kind: 'red' },
      { tier: 1, angle: 0.3, rMul: 1.05, kind: 'gold' },
      { tier: 1, angle: 1.15, rMul: 1.06, kind: 'red' },
      { tier: 1, angle: 2.0, rMul: 1.05, kind: 'gold' },
      { tier: 1, angle: 2.75, rMul: 1.05, kind: 'red' },
      { tier: 2, angle: 0.65, rMul: 1.06, kind: 'red' },
      { tier: 2, angle: 1.65, rMul: 1.06, kind: 'gold' },
      { tier: 2, angle: 2.55, rMul: 1.06, kind: 'red' },
      { tier: 3, angle: 0.85, rMul: 1.08, kind: 'gold' },
      { tier: 3, angle: 2.15, rMul: 1.08, kind: 'red' },
    ];
    ornLayout.forEach((o, idx) => {
      const t = TREE_TIERS[o.tier];
      const lx = Math.cos(o.angle) * t.radius * o.rMul;
      const lz = Math.sin(o.angle) * t.radius * o.rMul;
      const ly = t.localY - 0.16;
      const { group, flashMat } = createBaubleModel(o.kind, this.textures);
      group.position.set(lx, ly, lz);
      this.treeRefs.pivot.add(group);
      this.ornaments.push({
        id: `orn_${idx}`,
        kind: o.kind,
        localX: lx,
        localY: ly,
        localZ: lz,
        tier: o.tier,
        mass: 0.3,
        swingX: 0,
        swingZ: 0,
        velX: 0,
        velZ: 0,
        attached: true,
        shattered: false,
        x: lx,
        y: ly + TREE_PIVOT.y,
        z: lz,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        flash: 0,
        group,
        flashMat,
      });
    });

    // Golden collectible tangerines
    const tangSpots: Array<[number, number, number]> = [
      [-1.3, 0.55, 3.85],
      [1.4, 0.55, 3.85],
      [-0.4, 2.35, 3.1],
      [0.6, 3.65, 2.35],
    ];
    tangSpots.forEach(([x, y, z], idx) => {
      const group = createTangerineModel();
      group.position.set(x, y, z);
      this.scene.add(group);
      this.tangerines.push({
        id: `tang_${idx}`,
        x,
        y,
        z,
        collected: false,
        bobPhase: idx * 1.4,
        group,
      });
    });

    this.catX = -2.0;
    this.catZ = 4.2;
    this.catState = 'stalk';
    this.catFacing = 1;
    this.catTimer = 2.0;
    this.catStunTimer = 0;

    this.refreshTreeVisuals(0);
    this.refreshCablesVisuals();
  }

  private applyFpCharacterMaterials(characterId: CharacterId) {
    const meta = CHARACTER_CATALOG.find((c) => c.id === characterId) || CHARACTER_CATALOG[0];
    this.fpSleeveMat.color.setHex(meta.sleeveHex);
    this.fpCuffMat.color.setHex(meta.cuffHex);
    this.fpMittenMat.color.setHex(meta.mittenHex);
  }

  public setShowcaseCharacter(characterId: CharacterId) {
    this.selectedCharacterId = characterId;
    this.applyFpCharacterMaterials(characterId);
    if (this.screen === 'title' || this.screen === 'lobby') {
      const meta = CHARACTER_CATALOG.find((c) => c.id === characterId) || CHARACTER_CATALOG[0];
      this.setupMatchEntities(
        [
          {
            id: 'local',
            name: 'Вы',
            color: meta.coatColor,
            team: 'ruby',
            characterId,
            ready: true,
            isHost: true,
          },
        ],
        this.mode,
        'local',
        true,
        false
      );
    }
    this.emitHud();
  }

  public startMatch(params: {
    mode: GameMode;
    members: RoomMember[];
    localPlayerId: string;
    isHost: boolean;
    withAiBuddy: boolean;
    characterId?: CharacterId;
    transportLabel?: string | null;
  }) {
    this.audio.unlock();
    if (params.characterId) {
      this.selectedCharacterId = params.characterId;
    }
    this.applyFpCharacterMaterials(this.selectedCharacterId);
    this.transportLabel = params.transportLabel ?? null;
    this.screen = 'playing';
    this.setupMatchEntities(
      params.members,
      params.mode,
      params.localPlayerId,
      params.isHost,
      params.withAiBuddy
    );
    this.lookYaw = 0.36;
    this.lookPitch = 0.14;
    this.pushCallout(
      params.withAiBuddy
        ? 'Игра с ботом — помощник не спешит, играй сам!'
        : params.mode === 'coop'
          ? 'Одиночный режим (без ботов). Возьми вилку у розетки!'
          : 'Дуэль! Кто первым зажжёт Звезду?'
    );
    this.emitHud();
  }

  public setPhase(screen: AppScreen) {
    this.screen = screen;
    this.emitHud();
  }

  public setTransportLabel(label: string | null) {
    this.transportLabel = label;
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.callbacks.onCameraPresetChange?.(preset);
    this.emitHud();
  }

  public cycleCameraPreset() {
    const order: CameraPreset[] = ['firstPerson', 'classic', 'panoramic', 'close'];
    const next = order[(order.indexOf(this.cameraPreset) + 1) % order.length];
    this.setCameraPreset(next);
  }

  public turnLook(deltaYawRad: number) {
    this.audio.markGesture();
    this.lookYaw += deltaYawRad;
  }

  public triggerInteract() {
    this.audio.markGesture();
    if (this.screen !== 'playing') return;
    if (!this.isHost) {
      this.localInput.interactPressed = true;
      return;
    }
    const localP = this.players.find((p) => p.isLocal);
    if (localP && localP.stunTimer <= 0) {
      this.handleInteract(localP);
      this.emitHud();
    }
  }

  public triggerCork() {
    this.audio.markGesture();
    if (this.screen !== 'playing') return;
    if (!this.isHost) {
      this.localInput.corkPressed = true;
      return;
    }
    const localP = this.players.find((p) => p.isLocal);
    if (localP && localP.stunTimer <= 0) {
      this.fireCork(localP);
      this.emitHud();
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    this.audio.markGesture();
    if (this.screen !== 'playing') return;
    if (this.lookPointerId !== null) return;
    this.lookPointerId = e.pointerId;
    this.lookLastX = e.clientX;
    this.lookLastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.lookPointerId !== e.pointerId || this.screen !== 'playing') return;
    const dx = e.clientX - this.lookLastX;
    const dy = e.clientY - this.lookLastY;
    this.lookLastX = e.clientX;
    this.lookLastY = e.clientY;
    const sens = 0.0055;
    this.lookYaw += dx * sens;
    this.lookPitch = Math.max(-0.85, Math.min(1.12, this.lookPitch - dy * sens));
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.lookPointerId === e.pointerId) {
      this.lookPointerId = null;
    }
  };

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public setTouchControl(control: keyof PlayerInput, active: boolean) {
    this.audio.markGesture();
    this.touchInput[control] = active;
  }

  public handleRemotePayload(payload: RemoteSyncPayload) {
    if (payload.kind === 'input' && this.isHost && payload.fromId && payload.input) {
      this.remoteInputs.set(payload.fromId, payload.input);
    } else if (payload.kind === 'event' && payload.event) {
      if (payload.event.name === 'callout' && payload.event.text) {
        this.pushCallout(payload.event.text);
      } else if (payload.event.name === 'gameover' && payload.event.result) {
        this.screen = 'gameover';
        this.callbacks.onGameOver(payload.event.result);
      }
    } else if (payload.kind === 'snapshot' && !this.isHost && payload.snapshot) {
      const s = payload.snapshot;
      this.timeRemaining = s.timeRemaining;
      this.treeTiltX = s.treeTiltX ?? 0;
      this.treeTiltZ = s.treeTiltZ ?? -s.treeAngle;
      this.starCharge = s.starCharge;
      this.rubyCharge = s.rubyCharge;
      this.tealCharge = s.tealCharge;

      for (const rp of s.players) {
        const lp = this.players.find((p) => p.id === rp.id);
        if (lp) {
          lp.x = THREE.MathUtils.lerp(lp.x, rp.x, 0.45);
          lp.y = THREE.MathUtils.lerp(lp.y, rp.y, 0.45);
          lp.z = THREE.MathUtils.lerp(lp.z, rp.z ?? 0, 0.45);
          lp.vx = rp.vx;
          lp.vy = rp.vy;
          lp.vz = rp.vz ?? 0;
          lp.facing = rp.facing;
          lp.onGround = rp.onGround;
          lp.holdingCableId = rp.holdingCableId;
          lp.stunTimer = rp.stunTimer;
          lp.surgeTimer = rp.surgeTimer;
          lp.score = rp.score;
        }
      }
      for (const rj of s.junctions) {
        const lj = this.junctions.find((j) => j.id === rj.id);
        if (lj) {
          lj.powered = rj.powered;
          lj.owner = rj.owner;
        }
      }
      for (const ro of s.ornaments) {
        const lo = this.ornaments.find((o) => o.id === ro.id);
        if (lo) {
          if (lo.attached && !ro.attached) {
            this.detachOrnament(lo, 0, 0, 0);
          }
          if (!lo.shattered && ro.shattered) {
            lo.shattered = true;
            lo.group.visible = false;
          }
          if (!lo.attached && !lo.shattered) {
            lo.x = ro.x;
            lo.y = ro.y;
            lo.z = ro.z ?? 0;
          }
        }
      }
      for (const rt of s.tangerines) {
        const lt = this.tangerines.find((t) => t.id === rt.id);
        if (lt && rt.collected && !lt.collected) {
          lt.collected = true;
          lt.group.visible = false;
        }
      }
      this.catX = s.cat.x;
      this.catZ = s.cat.z ?? 4.2;
      this.catState = s.cat.state;
      this.catFacing = s.cat.facing;
      this.catPawExtend = s.cat.pawExtend;
    }
  }

  private handleResize = () => {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    this.audio.markGesture();
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }
    const wasDown = this.keyDownState.has(e.code);
    this.keyDownState.add(e.code);

    if (!wasDown) {
      if (e.code === 'Space') {
        this.localInput.jumpPressed = true;
      }
      if (e.code === 'KeyE' || e.code === 'Enter') {
        this.localInput.interactPressed = true;
      }
      if (e.code === 'KeyQ' || e.code === 'KeyF') {
        this.localInput.corkPressed = true;
      }
      if (e.code === 'KeyC' && this.screen === 'playing') {
        this.cycleCameraPreset();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keyDownState.delete(e.code);
  };

  private getCombinedLocalInput(): PlayerInput {
    const inp: PlayerInput = {
      left:
        this.keyDownState.has('KeyA') ||
        this.keyDownState.has('ArrowLeft') ||
        this.touchInput.left,
      right:
        this.keyDownState.has('KeyD') ||
        this.keyDownState.has('ArrowRight') ||
        this.touchInput.right,
      up:
        this.keyDownState.has('KeyW') ||
        this.keyDownState.has('ArrowUp') ||
        this.touchInput.up,
      down:
        this.keyDownState.has('KeyS') ||
        this.keyDownState.has('ArrowDown') ||
        this.touchInput.down,
      jumpPressed: this.localInput.jumpPressed || this.touchInput.jumpPressed,
      jumpHeld: this.keyDownState.has('Space') || this.touchInput.jumpHeld,
      interactPressed:
        this.localInput.interactPressed || this.touchInput.interactPressed,
      corkPressed: this.localInput.corkPressed || this.touchInput.corkPressed,
    };
    this.localInput.jumpPressed = false;
    this.localInput.interactPressed = false;
    this.localInput.corkPressed = false;
    this.touchInput.jumpPressed = false;
    this.touchInput.interactPressed = false;
    this.touchInput.corkPressed = false;
    return inp;
  }

  private getSocketWorldPos(socketId: string): THREE.Vector3 {
    if (socketId === 'wall_ruby') {
      return this._v3.set(SOCKET_RUBY_POS.x, SOCKET_RUBY_POS.y, SOCKET_RUBY_POS.z + 0.35);
    }
    if (socketId === 'wall_teal') {
      return this._v3.set(SOCKET_TEAL_POS.x, SOCKET_TEAL_POS.y, SOCKET_TEAL_POS.z + 0.35);
    }
    const j = this.junctions.find((n) => n.id === socketId);
    if (j) {
      return this.treeLocalToWorld(j.localX, j.localY + 0.16, j.localZ, this._v3);
    }
    return this._v3.set(SOCKET_RUBY_POS.x, SOCKET_RUBY_POS.y, SOCKET_RUBY_POS.z);
  }

  private treeLocalToWorld(lx: number, ly: number, lz: number, target: THREE.Vector3): THREE.Vector3 {
    this._eulerTree.set(this.treeTiltX, 0, this.treeTiltZ);
    this._qTree.setFromEuler(this._eulerTree);
    return target.set(lx, ly, lz).applyQuaternion(this._qTree).add(TREE_PIVOT);
  }

  private worldToTreeLocal(wx: number, wy: number, wz: number, target: THREE.Vector3): THREE.Vector3 {
    this._eulerTree.set(this.treeTiltX, 0, this.treeTiltZ);
    this._qTree.setFromEuler(this._eulerTree);
    this._qInvTree.copy(this._qTree).invert();
    return target.set(wx, wy, wz).sub(TREE_PIVOT).applyQuaternion(this._qInvTree);
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 4.2) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * speed;
      p.vx = Math.cos(a) * sp;
      p.vy = 1.5 + Math.random() * speed * 0.9;
      p.vz = Math.sin(a) * sp;
      p.maxLife = 0.45 + Math.random() * 0.55;
      p.life = p.maxLife;
      p.scale = 0.7 + Math.random() * 0.9;
      p.color.setHex(colorHex);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private pushCallout(text: string) {
    this.lastCallout = text;
    this.calloutTimer = 3.2;
  }

  private detachOrnament(o: Ornament3D, vx: number, vy: number, vz: number) {
    if (!o.attached) return;
    const wp = this.treeLocalToWorld(o.localX, o.localY, o.localZ, this._v2);
    o.attached = false;
    o.x = wp.x;
    o.y = wp.y;
    o.z = wp.z;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    this.treeRefs.pivot.remove(o.group);
    this.scene.add(o.group);
    o.group.position.set(o.x, o.y, o.z);
  }

  private getBotInput(bot: Player3D, dt: number): PlayerInput {
    const inp = createEmptyInput();
    bot.botCooldown = Math.max(0, bot.botCooldown - dt);
    bot.botPauseTimer -= dt;

    // Gentle fairytale helper: waits 5.5s at match start & rests regularly so the player is always the hero!
    if (this.matchElapsed < 5.5) return inp;
    if (bot.botPauseTimer <= 0) {
      bot.botPauseTimer = 3.2 + Math.random() * 2.5;
      return inp;
    }
    if (bot.botPauseTimer < 1.2) {
      // Admiring the tree pause
      return inp;
    }

    const myCable = bot.holdingCableId
      ? this.cables.find((c) => c.id === bot.holdingCableId)
      : this.cables.find((c) => c.team === bot.team && !c.toNodeId && !c.heldByPlayerId);

    // Don't snipe a free plug if the human player is close to it
    const human = this.players.find((p) => p.isLocal);
    if (!bot.holdingCableId && myCable && human && this.mode === 'coop') {
      const tip = myCable.points[myCable.points.length - 1];
      if (Math.hypot(human.x - tip.x, human.z - tip.z) < 4.5) {
        return inp;
      }
    }

    let tx = 2.8;
    let ty = 0;
    let tz = 3.6;
    let wantInteract = false;

    if (!bot.holdingCableId && myCable) {
      const tip = myCable.points[myCable.points.length - 1];
      tx = tip.x;
      ty = tip.y;
      tz = tip.z;
      if (bot.botCooldown <= 0 && Math.hypot(bot.x - tx, bot.y - ty, bot.z - tz) < 1.55) {
        wantInteract = true;
      }
    } else if (myCable) {
      // Never steal the final Kremlin Star in co-op — leave it for the human player!
      const nextNode = this.junctions.find(
        (j) => !j.powered && (this.mode === 'versus' || !j.isStar)
      );
      if (nextNode) {
        const wp = this.treeLocalToWorld(nextNode.localX, nextNode.localY, nextNode.localZ, this._v2);
        tx = wp.x;
        ty = wp.y;
        tz = wp.z;
        if (bot.botCooldown <= 0 && Math.hypot(bot.x - tx, bot.y - ty, bot.z - tz) < 1.75) {
          wantInteract = true;
        }
      }
    }

    const dx = tx - bot.x;
    const dz = tz - bot.z;
    if (dx < -0.5) inp.left = true;
    if (dx > 0.5) inp.right = true;
    if (dz < -0.5) inp.up = true;
    if (dz > 0.5) inp.down = true;
    if (ty > bot.y + 0.7 && bot.onGround && bot.botCooldown <= 0 && Math.random() < 0.025) {
      inp.jumpPressed = true;
      inp.jumpHeld = true;
    }
    if (wantInteract) {
      inp.interactPressed = true;
      bot.botCooldown = 4.2;
    }
    return inp;
  }

  private fireCork(p: Player3D) {
    if (p.corkCooldown > 0) return;
    p.corkCooldown = 1.6;
    p.corksFired += 1;
    if (p.isLocal) this.fpActionPulse = 1.0;
    let dirX = Math.sin(p.yaw);
    let dirY = 0.36;
    let dirZ = Math.cos(p.yaw);
    if (p.isLocal && this.cameraPreset === 'firstPerson') {
      const cp = Math.cos(this.lookPitch);
      dirX = Math.sin(this.lookYaw) * cp;
      dirZ = -Math.cos(this.lookYaw) * cp;
      dirY = Math.sin(this.lookPitch) + 0.14;
    }
    const group = createCorkModel();
    const sx = p.x + dirX * 0.45;
    const sy = p.y + (this.cameraPreset === 'firstPerson' && p.isLocal ? 1.05 : 0.72);
    const sz = p.z + dirZ * 0.45;
    group.position.set(sx, sy, sz);
    this.scene.add(group);
    this.corks.push({
      id: `cork_${Date.now()}_${Math.random()}`,
      ownerId: p.id,
      team: p.team,
      x: sx,
      y: sy,
      z: sz,
      vx: dirX * 11.2,
      vy: dirY * 11.2,
      vz: dirZ * 11.2,
      life: 2.2,
      group,
    });
    this.audio.playCorkPop();
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
    this.spawnParticles(sx, sy, sz, 10, 0xfff5dc, 3.2);
  }

  private handleInteract(p: Player3D) {
    if (p.isLocal) this.fpActionPulse = 0.85;
    if (p.holdingCableId) {
      const cable = this.cables.find((c) => c.id === p.holdingCableId);
      if (cable) {
        // Check nearest unpowered junction socket
        let bestNode: Junction3DRuntime | null = null;
        let bestDist = 2.35;
        for (const j of this.junctions) {
          if (j.powered) continue;
          const wp = this.treeLocalToWorld(j.localX, j.localY, j.localZ, this._v2);
          const d = Math.hypot(p.x - wp.x, p.y + 0.6 - wp.y, p.z - wp.z);
          if (d < bestDist) {
            bestDist = d;
            bestNode = j;
          }
        }

        if (bestNode) {
          bestNode.powered = true;
          bestNode.owner = p.team;
          bestNode.pulse = 1;
          cable.heldByPlayerId = null;
          cable.toNodeId = bestNode.id;
          p.holdingCableId = null;
          p.plugsConnected += 1;
          p.score += bestNode.isStar ? 500 : 250;
          this.audio.playPlugSnap(bestNode.tier);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + (bestNode.isStar ? 0.65 : 0.25));
          const wp = this.treeLocalToWorld(bestNode.localX, bestNode.localY, bestNode.localZ, this._v2);
          this.spawnParticles(wp.x, wp.y + 0.2, wp.z, bestNode.isStar ? 42 : 20, bestNode.polarity === 'warm' ? 0xffcb5e : 0x5aeaff, 5.2);
          this.pushCallout(
            bestNode.isStar ? 'ЗВЕЗДА ЗАЖЖЕНА!' : `Узел ${bestNode.tier + 1} замкнут! +250`
          );

          // Spawn next free cable extending from this energized node if star not yet lit
          if (!bestNode.isStar) {
            const nextId = `cable_${p.team}_${this.cables.length}`;
            const nextCord = this.createCable3D(
              nextId,
              p.team,
              bestNode.id,
              wp.x,
              wp.y + 0.16,
              wp.z,
              wp.x + (p.team === 'ruby' ? 0.55 : -0.55),
              wp.y - 0.1,
              wp.z + 0.75,
              12
            );
            this.cables.push(nextCord);
            // Automatically place new plug into player's hands for silky vertical flow!
            nextCord.heldByPlayerId = p.id;
            p.holdingCableId = nextCord.id;
          }
          return;
        }
        // Otherwise drop cable
        cable.heldByPlayerId = null;
        p.holdingCableId = null;
      }
      return;
    }

    // Grab nearest unattached cable plug
    let bestCable: Cable3D | null = null;
    let bestDist = 2.3;
    for (const c of this.cables) {
      if (c.toNodeId || c.heldByPlayerId) continue;
      if (this.mode === 'versus' && c.team !== p.team) continue;
      const tip = c.points[c.points.length - 1];
      const d = Math.hypot(p.x - tip.x, p.y + 0.5 - tip.y, p.z - tip.z);
      if (d < bestDist) {
        bestDist = d;
        bestCable = c;
      }
    }
    if (bestCable) {
      bestCable.heldByPlayerId = p.id;
      p.holdingCableId = bestCable.id;
      this.hasGrabbedCable = true;
      this.audio.playPlugGrab();
      this.pushCallout('Неси вилку к светящемуся узлу на ёлке!');
    }
  }

  private stepSimulation(dt: number) {
    this.elapsed += dt;
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.lastCallout = null;
    }
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);

    // Subtle ambient living room life even on title screen
    this.updateAtmosphere(dt);

    if (this.screen === 'title' || this.screen === 'lobby') {
      // Gentle living spruce sway on title showcase
      this.treeTiltX = Math.sin(this.elapsed * 0.65) * 0.032;
      this.treeTiltZ = Math.cos(this.elapsed * 0.48) * 0.036;
      this.refreshTreeVisuals(dt);
      this.updateOrnaments(dt);
      this.updateCat(dt, true);
      this.updatePlayersVisuals(dt);
      this.refreshCablesVisuals();
      this.updateParticles(dt);
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    // Active gameplay
    const localInp = this.getCombinedLocalInput();
    if (!this.isHost) {
      this.callbacks.onSyncSend?.({
        kind: 'input',
        fromId: this.localPlayerId,
        input: localInp,
      });
      this.refreshTreeVisuals(dt);
      this.updatePlayersVisuals(dt);
      this.refreshCablesVisuals();
      this.updateParticles(dt);
      return;
    }

    const prevSec = Math.ceil(this.timeRemaining);
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const nextSec = Math.ceil(this.timeRemaining);
    if (nextSec !== prevSec && nextSec <= 10 && nextSec > 0) {
      this.audio.playChimeTick();
    }

    this.matchElapsed += dt;
    this.catBumpCooldown = Math.max(0, this.catBumpCooldown - dt);
    this.fpActionPulse = Math.max(0, this.fpActionPulse - dt * 3.8);

    // Step players
    const contributors: Array<{ localX: number; localZ: number; mass: number }> = [];
    for (const p of this.players) {
      const inp = p.isLocal
        ? localInp
        : p.isBot
          ? this.getBotInput(p, dt)
          : this.remoteInputs.get(p.id) || createEmptyInput();

      p.corkCooldown = Math.max(0, p.corkCooldown - dt);
      p.surgeTimer = Math.max(0, p.surgeTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      const moveMul = (p.surgeTimer > 0 ? 1.38 : 1.0) * (p.isBot ? 0.52 : 1.0);
      let moveX = 0;
      let moveZ = 0;
      if (p.stunTimer <= 0) {
        const rawRight = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const rawFwd = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
        if (p.isLocal && this.cameraPreset === 'firstPerson') {
          const fx = Math.sin(this.lookYaw);
          const fz = -Math.cos(this.lookYaw);
          const rx = Math.cos(this.lookYaw);
          const rz = Math.sin(this.lookYaw);
          moveX = fx * rawFwd + rx * rawRight;
          moveZ = fz * rawFwd + rz * rawRight;
        } else {
          moveX = rawRight;
          moveZ = -rawFwd;
        }
      }
      const len = Math.hypot(moveX, moveZ) || 1;
      const targetVx = moveX !== 0 || moveZ !== 0 ? (moveX / len) * MOVE_SPEED * moveMul : 0;
      const targetVz = moveX !== 0 || moveZ !== 0 ? (moveZ / len) * MOVE_SPEED * moveMul : 0;

      const accel = p.onGround ? 14 : 7.5;
      p.vx = THREE.MathUtils.lerp(p.vx, targetVx, Math.min(1, accel * dt));
      p.vz = THREE.MathUtils.lerp(p.vz, targetVz, Math.min(1, accel * dt));

      if (Math.hypot(moveX, moveZ) > 0.1) {
        const desiredYaw = p.isLocal && this.cameraPreset === 'firstPerson'
          ? Math.atan2(Math.sin(this.lookYaw), -Math.cos(this.lookYaw))
          : Math.atan2(moveX, moveZ);
        let diff = desiredYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, 14 * dt);
        p.facing = moveX >= 0 ? 1 : -1;
        p.gaitPhase += dt * (p.surgeTimer > 0 ? 15 : 11);
        if (p.isLocal && p.onGround) {
          this.headBobPhase += dt * (p.surgeTimer > 0 ? 12 : 9.5);
        }
      }

      if (p.onGround) p.coyoteTimer = 0.12;
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      if (inp.jumpPressed) p.jumpBufferTimer = 0.14;
      else p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && p.stunTimer <= 0) {
        p.vy = JUMP_VEL * (p.surgeTimer > 0 ? 1.12 : 1.0);
        p.onGround = false;
        p.onTreeTier = -1;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.squash = 1.24;
        this.audio.playJump();
      }
      if (!inp.jumpHeld && p.vy > 4.2) {
        p.vy *= 0.86;
      }

      if (inp.interactPressed && p.stunTimer <= 0) this.handleInteract(p);
      if (inp.corkPressed && p.stunTimer <= 0) this.fireCork(p);

      const prevY = p.y;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const wasGround = p.onGround;
      p.onGround = false;
      p.onTreeTier = -1;

      // Floor collision
      if (p.y <= 0.02) {
        p.y = 0.02;
        if (p.vy < -5) p.squash = 0.78;
        p.vy = 0;
        p.onGround = true;
      }

      // ==================== SOLID MATERIAL COLLISIONS ====================
      // 1. Gift boxes: solid oriented walls (no walking through!) + solid top deck
      let landedGiftY = -1;
      for (const g of this.gifts) {
        // Vertical landing check in gift box's rotated local frame
        const cos = Math.cos(g.rotY);
        const sin = Math.sin(g.rotY);
        const dx = p.x - g.x;
        const dz = p.z - g.z;
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const onFootprint =
          Math.abs(lx) <= g.halfW + PLAYER_RADIUS * 0.6 &&
          Math.abs(lz) <= g.halfD + PLAYER_RADIUS * 0.6;

        if (onFootprint && p.vy <= 0 && prevY >= g.topY - 0.28 && p.y <= g.topY + 0.08) {
          landedGiftY = Math.max(landedGiftY, g.topY);
        } else if (p.y < g.topY - 0.14) {
          // Solid horizontal push-out against rotated box sides
          const hit = resolveCircleOBBXZ(p.x, p.z, PLAYER_RADIUS, g.x, g.z, g.halfW, g.halfD, g.rotY);
          if (hit.hit) {
            p.x = hit.x;
            p.z = hit.z;
            const vn = p.vx * hit.nx + p.vz * hit.nz;
            if (vn < 0) {
              p.vx -= vn * hit.nx * 1.1;
              p.vz -= vn * hit.nz * 1.1;
            }
          }
        }
      }
      if (landedGiftY >= 0) {
        p.y = landedGiftY;
        p.vy = 0;
        p.onGround = true;
      }

      // 2. Solid spruce tree trunk & base stand cylinder (cannot walk inside trunk!)
      if (p.y < 6.4) {
        const trunkR = p.y < 1.85 ? 0.56 : 0.36;
        const hitTrunk = resolveCircleCircleXZ(p.x, p.z, PLAYER_RADIUS, 0, 0, trunkR);
        if (hitTrunk.hit) {
          p.x = hitTrunk.x;
          p.z = hitTrunk.z;
          const vn = p.vx * hitTrunk.nx + p.vz * hitTrunk.nz;
          if (vn < 0) {
            p.vx -= vn * hitTrunk.nx * 1.15;
            p.vz -= vn * hitTrunk.nz * 1.15;
          }
        }
      }

      // 3. Solid 220V wall socket pedestals
      if (p.y < 1.6) {
        const hitRuby = resolveCircleCircleXZ(p.x, p.z, PLAYER_RADIUS, SOCKET_RUBY_POS.x, SOCKET_RUBY_POS.z, 0.56);
        if (hitRuby.hit) {
          p.x = hitRuby.x;
          p.z = hitRuby.z;
          const vn = p.vx * hitRuby.nx + p.vz * hitRuby.nz;
          if (vn < 0) {
            p.vx -= vn * hitRuby.nx;
            p.vz -= vn * hitRuby.nz;
          }
        }
        if (this.mode === 'versus') {
          const hitTeal = resolveCircleCircleXZ(p.x, p.z, PLAYER_RADIUS, SOCKET_TEAL_POS.x, SOCKET_TEAL_POS.z, 0.56);
          if (hitTeal.hit) {
            p.x = hitTeal.x;
            p.z = hitTeal.z;
            const vn = p.vx * hitTeal.nx + p.vz * hitTeal.nz;
            if (vn < 0) {
              p.vx -= vn * hitTeal.nx;
              p.vz -= vn * hitTeal.nz;
            }
          }
        }
      }

      // 4. Solid brick fireplace hearth
      if (p.y < 4.0) {
        const hitFp = resolveCircleOBBXZ(
          p.x,
          p.z,
          PLAYER_RADIUS,
          FIREPLACE_POS.x,
          FIREPLACE_POS.z,
          FIREPLACE_POS.halfW,
          FIREPLACE_POS.halfD,
          FIREPLACE_POS.ry
        );
        if (hitFp.hit) {
          p.x = hitFp.x;
          p.z = hitFp.z;
          const vn = p.vx * hitFp.nx + p.vz * hitFp.nz;
          if (vn < 0) {
            p.vx -= vn * hitFp.nx * 1.1;
            p.vz -= vn * hitFp.nz * 1.1;
          }
        }
      }

      // 5. Solid glass baubles (attached low baubles & detached resting baubles!)
      for (const o of this.ornaments) {
        if (o.shattered) continue;
        const baubleR = 0.34;
        if (Math.abs(p.y + 0.55 - o.y) < baubleR + 0.55) {
          const hitOrn = resolveCircleCircleXZ(p.x, p.z, PLAYER_RADIUS * 0.72, o.x, o.z, baubleR + 0.04);
          if (hitOrn.hit) {
            p.x = hitOrn.x;
            p.z = hitOrn.z;
            const impactSpeed = Math.hypot(p.vx, p.vz);
            if (o.attached) {
              o.velX += -hitOrn.nx * Math.max(1.2, impactSpeed * 0.9);
              o.velZ += -hitOrn.nz * Math.max(1.2, impactSpeed * 0.9);
            } else {
              o.vx -= hitOrn.nx * Math.max(1.8, impactSpeed * 0.9);
              o.vz -= hitOrn.nz * Math.max(1.8, impactSpeed * 0.9);
            }
          }
        }
      }

      // 6. Solid ginger cat
      if (p.y < 0.95) {
        const hitCat = resolveCircleCircleXZ(p.x, p.z, PLAYER_RADIUS, this.catX, this.catZ, 0.44);
        if (hitCat.hit) {
          p.x = hitCat.x;
          p.z = hitCat.z;
          if (p.isLocal && this.catBumpCooldown <= 0) {
            this.catBumpCooldown = 1.6;
            this.audio.playCatMeow();
          }
        }
      }

      // Room bounds (strictly inside closed 4 walls!)
      p.x = Math.max(-ROOM_HALF_W, Math.min(ROOM_HALF_W, p.x));
      p.z = Math.max(ROOM_MIN_Z, Math.min(ROOM_MAX_Z, p.z));

      // Circular walkable spruce tree tiers (transformed into tree-local space!)
      if (p.vy <= 0) {
        const localP = this.worldToTreeLocal(p.x, p.y, p.z, this._v1);
        const localPrev = this.worldToTreeLocal(p.x, prevY, p.z, this._v2);
        const radial = Math.hypot(localP.x, localP.z);
        for (const t of TREE_TIERS) {
          if (
            radial <= t.radius + 0.22 &&
            localPrev.y >= t.localY - 0.42 &&
            localP.y <= t.localY + 0.14
          ) {
            const worldTop = this.treeLocalToWorld(localP.x, t.localY, localP.z, this._v3);
            p.x = worldTop.x;
            p.y = worldTop.y;
            p.z = worldTop.z;
            p.vy = 0;
            p.onGround = true;
            p.onTreeTier = t.tier;
            contributors.push({ localX: localP.x, localZ: localP.z, mass: 1.55 });
            break;
          }
        }
      }

      if (!wasGround && p.onGround && p.vy === 0) {
        this.audio.playLand(0.55);
      }

      // Tangerine pickups
      for (const tg of this.tangerines) {
        if (tg.collected) continue;
        if (Math.hypot(p.x - tg.x, p.y + 0.55 - tg.y, p.z - tg.z) < 0.95) {
          tg.collected = true;
          tg.group.visible = false;
          p.surgeTimer = 5.5;
          p.tangerinesGrabbed += 1;
          p.score += 120;
          this.audio.playTangerine();
          this.spawnParticles(tg.x, tg.y, tg.z, 16, 0xff9224, 3.8);
          this.pushCallout('Мандаринка! Ускорение и прыжок!');
        }
      }
    }

    // Solid player-vs-player / player-vs-bot separation (no passing through each other!)
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (Math.abs(a.y - b.y) > 1.2) continue;
        const hit = resolveCircleCircleXZ(a.x, a.z, PLAYER_RADIUS, b.x, b.z, PLAYER_RADIUS);
        if (hit.hit) {
          const pushX = (hit.x - a.x) * 0.5;
          const pushZ = (hit.z - a.z) * 0.5;
          a.x += pushX;
          a.z += pushZ;
          b.x -= pushX;
          b.z -= pushZ;
        }
      }
    }

    // Add attached ornament weights to torque
    for (const o of this.ornaments) {
      if (o.attached) contributors.push({ localX: o.localX, localZ: o.localZ, mass: o.mass * 0.28 });
    }

    // 2-Axis Physics Tree Torque
    const treeStep = stepTreeTilt3D(
      this.treeTiltX,
      this.treeTiltZ,
      this.treeVelX,
      this.treeVelZ,
      contributors,
      dt
    );
    this.treeTiltX = treeStep.tiltX;
    this.treeTiltZ = treeStep.tiltZ;
    this.treeVelX = treeStep.velX;
    this.treeVelZ = treeStep.velZ;
    const tiltDeg = (treeStep.magnitudeRad * 180) / Math.PI;
    this.maxTiltDeg = Math.max(this.maxTiltDeg, tiltDeg);

    // Update cables (3D Verlet relaxation)
    for (const c of this.cables) {
      const start = this.getSocketWorldPos(c.fromSocketId);
      let end: THREE.Vector3 | null = null;
      if (c.toNodeId) {
        const j = this.junctions.find((n) => n.id === c.toNodeId);
        if (j) end = this.treeLocalToWorld(j.localX, j.localY + 0.16, j.localZ, this._v2);
      } else if (c.heldByPlayerId) {
        const hp = this.players.find((p) => p.id === c.heldByPlayerId);
        if (hp) end = this._v2.set(hp.x, hp.y + 0.72, hp.z);
      }

      const grav = -12.5 * dt * dt;
      for (let i = 0; i < c.points.length; i++) {
        if (i === 0 || (end && i === c.points.length - 1)) continue;
        const pt = c.points[i];
        const vx = (pt.x - pt.oldX) * 0.96;
        const vy = (pt.y - pt.oldY) * 0.96;
        const vz = (pt.z - pt.oldZ) * 0.96;
        pt.oldX = pt.x;
        pt.oldY = pt.y;
        pt.oldZ = pt.z;
        pt.x += vx;
        pt.y += vy + grav;
        pt.z += vz;
        if (pt.y < 0.1) pt.y = 0.1;
      }

      for (let it = 0; it < 5; it++) {
        c.points[0].x = start.x;
        c.points[0].y = start.y;
        c.points[0].z = start.z;
        if (end) {
          const last = c.points[c.points.length - 1];
          last.x = end.x;
          last.y = end.y;
          last.z = end.z;
        }
        for (let i = 0; i < c.points.length - 1; i++) {
          const a = c.points[i];
          const b = c.points[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dy, dz) || 0.0001;
          const diff = (d - c.segmentLen) / d;
          const aFix = i === 0;
          const bFix = end !== null && i + 1 === c.points.length - 1;
          if (aFix && bFix) continue;
          if (aFix) {
            b.x -= dx * diff;
            b.y -= dy * diff;
            b.z -= dz * diff;
          } else if (bFix) {
            a.x += dx * diff;
            a.y += dy * diff;
            a.z += dz * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            a.z += dz * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
            b.z -= dz * diff * 0.5;
          }
        }
      }
    }

    // Update champagne corks
    for (let i = this.corks.length - 1; i >= 0; i--) {
      const k = this.corks[i];
      k.life -= dt;
      k.vy += GRAVITY * 0.55 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.z += k.vz * dt;
      k.group.position.set(k.x, k.y, k.z);
      k.group.rotation.x += dt * 10;
      k.group.rotation.z += dt * 8;

      if (k.y < 0.1) {
        k.y = 0.1;
        k.vy = Math.abs(k.vy) * 0.45;
      }

      // Cork knocks ornaments & cat!
      for (const o of this.ornaments) {
        if (!o.attached) continue;
        const wp = this.treeLocalToWorld(o.localX, o.localY, o.localZ, this._v2);
        if (Math.hypot(k.x - wp.x, k.y - wp.y, k.z - wp.z) < 0.65) {
          this.detachOrnament(o, k.vx * 0.25, 2.2, k.vz * 0.25);
          k.life = 0;
          break;
        }
      }
      if (Math.hypot(k.x - this.catX, k.y - 0.5, k.z - this.catZ) < 0.85) {
        this.catStunTimer = 3.2;
        this.audio.playCatMeow();
        this.spawnParticles(this.catX, 0.7, this.catZ, 12, 0xf2b155, 3.0);
        k.life = 0;
      }

      if (k.life <= 0) {
        this.scene.remove(k.group);
        this.corks.splice(i, 1);
      }
    }

    this.updateOrnaments(dt);
    this.updateCat(dt, false);

    // Evaluate circuit & mini-quests
    let lit = 0;
    let rLit = 0;
    let tLit = 0;
    let starLit = false;
    for (const j of this.junctions) {
      if (j.powered) {
        lit++;
        if (j.owner === 'teal') tLit++;
        else rLit++;
        if (j.isStar) {
          starLit = true;
          this.starOwner = j.owner;
        }
      }
    }
    this.starCharge = Math.round((lit / this.junctions.length) * 100);
    this.rubyCharge = Math.round((rLit / this.junctions.length) * 100);
    this.tealCharge = Math.round((tLit / this.junctions.length) * 100);

    const localP = this.players.find((p) => p.isLocal) || this.players[0];
    if (localP) {
      const qRes = evaluateQuests(this.quests, {
        hasGrabbedCable: this.hasGrabbedCable,
        junctionsLit: lit - (starLit ? 1 : 0),
        totalNonStarJunctions: this.junctions.length - 1,
        tangerinesGrabbed: localP.tangerinesGrabbed,
        corksFired: localP.corksFired,
        starLit,
      });
      for (const done of qRes.newlyCompleted) {
        localP.score += done.reward;
        this.pushCallout(`Квест выполнен: +${done.reward}!`);
      }
    }

    this.refreshTreeVisuals(dt);
    this.updatePlayersVisuals(dt);
    this.refreshCablesVisuals();
    this.updateParticles(dt);

    // Outcome check
    const intact = this.ornaments.filter((o) => !o.shattered).length;
    const outcome = evaluateMatchOutcome({
      mode: this.mode,
      toppled: treeStep.toppled,
      timeRemaining: this.timeRemaining,
      circuit: {
        starCharge: this.starCharge,
        rubyCharge: this.rubyCharge,
        tealCharge: this.tealCharge,
        junctionsLit: lit,
        totalJunctions: this.junctions.length,
        starLit,
      },
      intactOrnaments: intact,
      totalOrnaments: this.ornaments.length,
      tangerines: localP ? localP.tangerinesGrabbed : 0,
      maxTiltDeg: this.maxTiltDeg,
      duration: this.matchDuration,
      bestScore: this.bestScore,
      starOwner: this.starOwner,
    });

    if (outcome) {
      if (outcome.score > this.bestScore) {
        this.bestScore = outcome.score;
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
        } catch {
          // ignore
        }
      }
      if (outcome.victory) this.audio.playVictory();
      else this.audio.playDefeat();
      this.screen = 'gameover';
      this.callbacks.onSyncSend?.({ kind: 'event', event: { name: 'gameover', result: outcome } });
      this.callbacks.onGameOver(outcome);
    }

    // Network sync snapshot (15 Hz)
    this.syncTimer += dt;
    if (this.syncTimer >= 0.066 && this.callbacks.onSyncSend) {
      this.syncTimer = 0;
      this.callbacks.onSyncSend({
        kind: 'snapshot',
        snapshot: {
          timeRemaining: this.timeRemaining,
          treeAngle: -this.treeTiltZ,
          treeAngVel: -this.treeVelZ,
          treeTiltX: this.treeTiltX,
          treeTiltZ: this.treeTiltZ,
          starCharge: this.starCharge,
          rubyCharge: this.rubyCharge,
          tealCharge: this.tealCharge,
          players: this.players.map((p) => ({
            id: p.id,
            x: p.x,
            y: p.y,
            z: p.z,
            vx: p.vx,
            vy: p.vy,
            vz: p.vz,
            facing: p.facing,
            onGround: p.onGround,
            holdingCableId: p.holdingCableId,
            stunTimer: p.stunTimer,
            surgeTimer: p.surgeTimer,
            score: p.score,
          })),
          junctions: this.junctions.map((j) => ({ id: j.id, powered: j.powered, owner: j.owner })),
          ornaments: this.ornaments.map((o) => ({
            id: o.id,
            attached: o.attached,
            shattered: o.shattered,
            x: o.x,
            y: o.y,
            z: o.z,
            rot: o.rotZ,
          })),
          cables: this.cables.map((c) => ({
            id: c.id,
            team: c.team,
            fromSocketId: c.fromSocketId,
            toNodeId: c.toNodeId,
            heldByPlayerId: c.heldByPlayerId,
            points: c.points.map((pt) => [pt.x, pt.y, pt.z]),
          })),
          cat: { x: this.catX, z: this.catZ, state: this.catState, facing: this.catFacing, pawExtend: this.catPawExtend },
          tangerines: this.tangerines.map((t) => ({ id: t.id, x: t.x, y: t.y, z: t.z, collected: t.collected })),
        },
      });
    }
  }

  private updateOrnaments(dt: number) {
    const tiltDeg = (Math.hypot(this.treeTiltX, this.treeTiltZ) * 180) / Math.PI;
    for (const o of this.ornaments) {
      if (o.shattered) continue;
      if (o.attached) {
        o.velX += (-this.treeTiltX * 8.5 - o.swingX * 14 - o.velX * 3.8) * dt;
        o.velZ += (-this.treeTiltZ * 8.5 - o.swingZ * 14 - o.velZ * 3.8) * dt;
        o.swingX += o.velX * dt;
        o.swingZ += o.velZ * dt;
        o.group.rotation.set(o.swingX, 0, o.swingZ);

        // Detach fragile glass ornaments at steep lean
        if (this.screen === 'playing' && tiltDeg > 25 && o.tier <= 2 && Math.random() < dt * 0.65) {
          this.detachOrnament(o, this.treeVelZ * -2.2, 0.4, this.treeVelX * 2.2);
          this.pushCallout('Ой! Стеклянный шар сорвался!');
        }
      } else {
        o.vy += GRAVITY * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        o.rotX += o.vz * dt * 2.4;
        o.rotZ -= o.vx * dt * 2.4;
        o.group.position.set(o.x, o.y, o.z);
        o.group.rotation.set(o.rotX, 0, o.rotZ);
        if (o.y <= 0.3) {
          o.shattered = true;
          o.group.visible = false;
          this.audio.playGlassShatter();
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.32);
          this.spawnParticles(o.x, 0.25, o.z, 22, o.kind === 'red' ? 0xd82038 : 0xf2c860, 4.8);
        }
      }
    }
  }

  private updateCat(dt: number, idleShowcase: boolean) {
    this.catTailPhase += dt * 4.2;
    this.catStunTimer = Math.max(0, this.catStunTimer - dt);
    this.catTimer -= dt;

    if (this.catStunTimer <= 0) {
      this.catX += this.catFacing * dt * (idleShowcase ? 0.55 : 1.05);
      if (this.catX > 2.8) this.catFacing = -1;
      if (this.catX < -2.8) this.catFacing = 1;
      this.catZ = 3.9 + Math.sin(this.elapsed * 0.7) * 0.45;
    }

    const tiltDeg = (Math.hypot(this.treeTiltX, this.treeTiltZ) * 180) / Math.PI;
    if (!idleShowcase && this.catStunTimer <= 0 && tiltDeg > 18 && this.catTimer <= 0) {
      this.catTimer = 3.5;
      this.catPawExtend = 1;
      const lowOrn = this.ornaments.find((o) => o.attached && o.tier === 0);
      if (lowOrn) {
        this.detachOrnament(lowOrn, this.catFacing * 1.4, 2.2, 2.5);
        this.audio.playCatMeow();
        this.pushCallout('Рыжий кот сбил шарик!');
      }
    }
    this.catPawExtend = Math.max(0, this.catPawExtend - dt * 2.5);

    this.catRefs.group.position.set(this.catX, 0, this.catZ);
    this.catRefs.group.rotation.y = this.catFacing > 0 ? 0 : Math.PI;
    this.catRefs.tailPivot.rotation.z = Math.sin(this.catTailPhase) * 0.35;
    this.catRefs.pawPivot.rotation.z = this.catPawExtend * 1.1;
  }

  private updateAtmosphere(dt: number) {
    // Flickering fireplace flames & light
    for (let i = 0; i < this.fireplaceFlames.length; i++) {
      const f = this.fireplaceFlames[i];
      const wave = 0.85 + Math.sin(this.elapsed * (8 + i * 2.1) + i) * 0.25;
      f.scale.set(1, wave, 1);
    }
    this.fireLight.intensity = 3.9 + Math.sin(this.elapsed * 9.5) * 0.55;

    // Antique wall clock hands racing gently toward 00:00
    const progress = 1 - this.timeRemaining / Math.max(1, this.matchDuration);
    this.clockRefs.minuteHand.rotation.z = -(progress * Math.PI * 2 - Math.PI * 2);
    this.clockRefs.hourHand.rotation.z = -((11 + progress) / 12) * Math.PI * 2;
    this.clockRefs.pendulum.rotation.z = Math.sin(this.elapsed * 3.14) * 0.22;

    // Socket beacon ring pulse
    const sScale = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
    this.socketRuby.glowRing.scale.setScalar(sScale);
    this.socketTeal.glowRing.scale.setScalar(sScale);

    // Floating tangerines bobbing
    for (const t of this.tangerines) {
      if (!t.collected) {
        t.bobPhase += dt * 3.2;
        t.group.position.set(t.x, t.y + Math.sin(t.bobPhase) * 0.12, t.z);
        t.group.rotation.y += dt * 1.1;
      }
    }

    // Drifting outdoor snow behind windows
    const pos = this.snowGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 1.25;
      let x = pos.getX(i) + Math.sin(this.elapsed * 1.5 + i) * dt * 0.25;
      if (y < 0.5) {
        y = 8.8;
        x = -9.2 + Math.random() * 14;
      }
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;
    this.dustPoints.rotation.y += dt * 0.015;
  }

  private refreshTreeVisuals(dt: number) {
    this.treeRefs.pivot.rotation.set(this.treeTiltX, 0, this.treeTiltZ);
    this.treeRefs.starGroup.rotation.y += dt * (this.starCharge >= 100 ? 2.2 : 0.45);
    this.treeRefs.starCoreMat.emissiveIntensity = 0.55 + (this.starCharge / 100) * 1.9;
    this.treeRefs.starHaloMat.opacity = 0.18 + (this.starCharge / 100) * 0.52;
    this.starLight.intensity = 1.1 + (this.starCharge / 100) * 3.6;

    // Progressive glowing fairy lights on tree
    const litCount = Math.max(
      this.screen === 'title' ? 52 : 10,
      Math.round((this.starCharge / 100) * this.treeRefs.fairyCount)
    );
    for (let i = 0; i < this.treeRefs.fairyCount; i++) {
      const tw = 0.72 + Math.sin(this.elapsed * 3.8 + i * 0.9) * 0.28;
      if (i < litCount) {
        if (i % 3 === 0) this._cTmp.setRGB(1.0 * tw, 0.78 * tw, 0.34 * tw);
        else if (i % 3 === 1) this._cTmp.setRGB(1.0 * tw, 0.38 * tw, 0.28 * tw);
        else this._cTmp.setRGB(0.45 * tw, 0.92 * tw, 1.0 * tw);
      } else {
        this._cTmp.setRGB(0.16, 0.14, 0.12);
      }
      this.treeRefs.fairyMesh.setColorAt(i, this._cTmp);
    }
    if (this.treeRefs.fairyMesh.instanceColor) {
      this.treeRefs.fairyMesh.instanceColor.needsUpdate = true;
    }

    // Junction sockets pulsing
    for (const j of this.junctions) {
      if (j.isStar) continue;
      const ref = this.treeRefs.junctionRefs.get(j.id);
      if (!ref) continue;
      ref.ring.rotation.x = Math.sin(this.elapsed * 2.2 + j.tier) * 0.5;
      ref.ring.rotation.y += dt * (j.powered ? 2.4 : 1.1);
      ref.coreMat.emissiveIntensity = j.powered ? 2.1 : 0.45 + Math.sin(this.elapsed * 4.5) * 0.2;
      ref.ringMat.emissiveIntensity = j.powered ? 1.8 : 0.65;
    }
  }

  private updatePlayersVisuals(dt: number) {
    const isFP = this.screen === 'playing' && this.cameraPreset === 'firstPerson';
    for (const p of this.players) {
      p.refs.group.visible = !(isFP && p.isLocal);
      p.squash = THREE.MathUtils.lerp(p.squash, 1, Math.min(1, dt * 10));
      p.refs.group.position.set(p.x, p.y, p.z);
      p.refs.group.rotation.y = p.yaw;
      p.refs.body.scale.set(1 / Math.sqrt(p.squash), p.squash, 1 / Math.sqrt(p.squash));

      if (p.isLocal) {
        this.fpRigGroup.visible = isFP;
        if (isFP) {
          const movingNow = Math.hypot(p.vx, p.vz) > 0.25 && p.onGround;
          const swayX = movingNow ? Math.sin(this.headBobPhase) * 0.018 : Math.sin(this.elapsed * 1.8) * 0.004;
          const swayY = movingNow ? Math.abs(Math.cos(this.headBobPhase)) * 0.022 : Math.sin(this.elapsed * 1.8) * 0.005;
          const lunge = Math.sin(this.fpActionPulse * Math.PI) * 0.12;
          this.fpLeftHandGroup.position.set(-0.27 + swayX * 0.7, -0.21 + swayY, -0.45 + (movingNow ? Math.sin(this.headBobPhase) * 0.025 : 0));
          this.fpRightHandGroup.position.set(0.27 - swayX * 0.7, -0.21 + swayY + lunge * 0.45, -0.45 - lunge);
          this.fpHeldPlugGroup.visible = p.holdingCableId !== null;
        }
      }

      const moving = Math.hypot(p.vx, p.vz) > 0.25 && p.onGround;
      const swing = moving ? Math.sin(p.gaitPhase) * 0.55 : 0;
      p.refs.leftLeg.rotation.x = Math.PI / 2 + swing * 0.5;
      p.refs.rightLeg.rotation.x = Math.PI / 2 - swing * 0.5;
      p.refs.leftArm.rotation.x = p.holdingCableId ? -0.9 : -swing * 0.7;
      p.refs.rightArm.rotation.x = p.holdingCableId ? -0.9 : swing * 0.7;
      p.refs.pomPivot.rotation.x = Math.sin(this.elapsed * 6 + p.gaitPhase) * 0.22 - (p.vy * 0.04);
      p.refs.holdGlow.visible = p.holdingCableId !== null;
      p.refs.contactShadow.visible = p.y < 1.2 || p.onTreeTier >= 0;

      // Occasional cute blink
      p.blinkTimer -= dt;
      const blink = p.blinkTimer < 0.12;
      if (p.blinkTimer <= 0) p.blinkTimer = 2.6 + Math.random() * 2.5;
      p.refs.leftEye.scale.y = blink ? 0.12 : 1;
      p.refs.rightEye.scale.y = blink ? 0.12 : 1;
    }
  }

  private refreshCablesVisuals() {
    for (const c of this.cables) {
      const n = c.points.length - 1;
      for (let i = 0; i < n; i++) {
        const a = c.points[i];
        const b = c.points[i + 1];
        this._v1.set(a.x, a.y, a.z);
        this._v2.set(b.x, b.y, b.z);
        const dir = this._v3.subVectors(this._v2, this._v1);
        const len = dir.length() || 0.001;
        this._dummy.position.copy(this._v1).addScaledVector(dir, 0.5);
        this._qSeg.setFromUnitVectors(this._up, dir.normalize());
        this._dummy.quaternion.copy(this._qSeg);
        this._dummy.scale.set(1, len, 1);
        this._dummy.updateMatrix();
        c.segMesh.setMatrixAt(i, this._dummy.matrix);

        if (i < n - 1) {
          this._dummy.position.set(b.x, b.y, b.z);
          this._dummy.quaternion.identity();
          this._dummy.scale.setScalar(1);
          this._dummy.updateMatrix();
          c.bulbMesh.setMatrixAt(i, this._dummy.matrix);
          const pulse = 0.78 + Math.sin(this.elapsed * 5.2 + i * 0.7) * 0.22;
          if (c.team === 'ruby') this._cTmp.setRGB(1.0 * pulse, 0.76 * pulse, 0.32 * pulse);
          else this._cTmp.setRGB(0.32 * pulse, 0.94 * pulse, 1.0 * pulse);
          c.bulbMesh.setColorAt(i, this._cTmp);
        }
      }
      c.segMesh.instanceMatrix.needsUpdate = true;
      c.bulbMesh.instanceMatrix.needsUpdate = true;
      if (c.bulbMesh.instanceColor) c.bulbMesh.instanceColor.needsUpdate = true;

      const tip = c.points[c.points.length - 1];
      c.plugMesh.position.set(tip.x, tip.y, tip.z);
      c.plugMesh.rotation.y += 0.05;
    }
  }

  private updateParticles(dt: number) {
    let any = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const frac = p.life / p.maxLife;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this._dummy.scale.setScalar(p.scale * frac);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (any) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number) {
    if (this.screen === 'title' || this.screen === 'lobby') {
      this.fpRigGroup.visible = false;
      const orbit = Math.sin(this.elapsed * 0.22) * 0.9;
      this._camGoalPos.set(orbit - 1.9, 4.9, 14.8);
      this._camGoalLook.set(-1.6, 3.3, 0.5);
    } else if (this.cameraPreset === 'firstPerson') {
      const lp = this.players.find((p) => p.isLocal) || this.players[0];
      if (lp) {
        const moving = Math.hypot(lp.vx, lp.vz) > 0.25 && lp.onGround;
        const bobY = moving ? Math.sin(this.headBobPhase * 2) * 0.045 : 0;
        const eyeY = lp.y + 1.18 + bobY;
        const cp = Math.cos(this.lookPitch);
        const dirX = Math.sin(this.lookYaw) * cp;
        const dirY = Math.sin(this.lookPitch);
        const dirZ = -Math.cos(this.lookYaw) * cp;

        this.camera.position.set(lp.x, eyeY, lp.z);
        if (this.shakeTrauma > 0.01) {
          const mag = this.shakeTrauma * this.shakeTrauma * 0.22;
          this.camera.position.x += (Math.random() - 0.5) * mag;
          this.camera.position.y += (Math.random() - 0.5) * mag;
        }
        this._camTarget.set(lp.x + dirX * 6, eyeY + dirY * 6, lp.z + dirZ * 6);
        this.camera.lookAt(this._camTarget);
        return;
      }
    } else if (this.cameraPreset === 'panoramic') {
      this.fpRigGroup.visible = false;
      this._camGoalPos.set(-0.6, 6.4, 17.6);
      this._camGoalLook.set(0.2, 3.35, -0.4);
    } else if (this.cameraPreset === 'close') {
      this.fpRigGroup.visible = false;
      const lp = this.players.find((p) => p.isLocal) || this.players[0];
      if (lp) {
        this._camGoalPos.set(lp.x * 0.55, Math.max(3.4, lp.y + 3.1), lp.z * 0.4 + 9.2);
        this._camGoalLook.set(lp.x * 0.4, Math.max(2.0, lp.y + 1.35), lp.z * 0.25);
      }
    } else {
      // 'classic' -> true over-the-shoulder 3rd-person chase camera showing chosen fairytale character!
      this.fpRigGroup.visible = false;
      const lp = this.players.find((p) => p.isLocal) || this.players[0];
      if (lp) {
        const backX = -Math.sin(this.lookYaw) * 5.6;
        const backZ = Math.cos(this.lookYaw) * 5.6;
        const camX = Math.max(-11.1, Math.min(11.1, lp.x + backX));
        const camZ = Math.max(-6.6, Math.min(9.2, lp.z + backZ));
        this._camGoalPos.set(camX, Math.max(2.35, lp.y + 2.55), camZ);
        this._camGoalLook.set(lp.x + Math.sin(this.lookYaw) * 0.9, lp.y + 0.72, lp.z - Math.cos(this.lookYaw) * 0.9);
      } else {
        this._camGoalPos.set(0, 5.35, 15.6);
        this._camGoalLook.set(0, 3.65, 0);
      }
    }

    const damp = 1 - Math.exp(-5.0 * dt);
    this.camera.position.lerp(this._camGoalPos, damp);
    this._camTarget.lerp(this._camGoalLook, damp);

    // Subtle trauma² impact shake
    if (this.shakeTrauma > 0.01) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * mag;
      this.camera.position.y += (Math.random() - 0.5) * mag;
    }
    this.camera.lookAt(this._camTarget);
  }

  private emitHud() {
    const localP = this.players.find((p) => p.isLocal) || this.players[0];
    const lit = this.junctions.filter((j) => j.powered).length;
    const intact = this.ornaments.filter((o) => !o.shattered).length;
    const tiltXDeg = (this.treeTiltX * 180) / Math.PI;
    const tiltZDeg = (-this.treeTiltZ * 180) / Math.PI;
    const magDeg = Math.hypot(tiltXDeg, tiltZDeg);

    let contextHint: string | null = null;
    let contextAction: ContextActionKind = 'none';
    if (this.screen === 'playing' && localP) {
      if (localP.holdingCableId) {
        const nearNode = this.junctions.find((j) => {
          if (j.powered) return false;
          const wp = this.treeLocalToWorld(j.localX, j.localY, j.localZ, this._v2);
          return Math.hypot(localP.x - wp.x, localP.y + 0.5 - wp.y, localP.z - wp.z) < 2.6;
        });
        if (nearNode) {
          contextAction = 'connect';
          contextHint = nearNode.isStar ? 'Жми «Зажечь Звезду»!' : 'Жми «Подключить»!';
        } else {
          contextAction = 'drop';
        }
      } else {
        const nearPlug = this.cables.find((c) => {
          if (c.toNodeId || c.heldByPlayerId) return false;
          const tip = c.points[c.points.length - 1];
          return Math.hypot(localP.x - tip.x, localP.y + 0.5 - tip.y, localP.z - tip.z) < 2.6;
        });
        if (nearPlug) {
          contextAction = 'grab';
          contextHint = 'Рядом вилка — нажми «Взять вилку»';
        }
      }
    }

    const activeQuest = this.quests.find((q) => !q.completed) || null;
    const questsCompleted = this.quests.filter((q) => q.completed).length;

    this.callbacks.onHudUpdate({
      mode: this.mode,
      timeRemaining: this.timeRemaining,
      starCharge: this.starCharge,
      rubyCharge: this.rubyCharge,
      tealCharge: this.tealCharge,
      treeAngleDeg: magDeg,
      tiltXDeg,
      tiltZDeg,
      intactOrnaments: intact,
      totalOrnaments: this.ornaments.length,
      junctionsLit: lit,
      totalJunctions: this.junctions.length,
      score: localP ? localP.score : 0,
      bestScore: this.bestScore,
      holdingCable: Boolean(localP && localP.holdingCableId),
      contextHint,
      contextAction,
      corkCooldown: localP ? localP.corkCooldown : 0,
      surgeActive: Boolean(localP && localP.surgeTimer > 0),
      muted: this.audio.isMuted(),
      playersCount: this.players.length,
      transportLabel: this.transportLabel,
      lastCallout: this.lastCallout,
      activeQuest,
      questsCompleted,
      totalQuests: this.quests.length,
      cameraPreset: this.cameraPreset,
      withBot: this.withBot,
      characterId: this.selectedCharacterId,
    });
  }

  private tick = () => {
    if (this.destroyed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
    this.lastFrameTs = now;

    this.stepSimulation(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.destroyed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          if (sync) {
            const st = gl.clientWaitSync(sync, 0, 0);
            if (st === gl.TIMEOUT_EXPIRED) {
              this.timeoutId = window.setTimeout(poll, 5);
              return;
            }
            gl.deleteSync(sync);
          }
          this.timeoutId = window.setTimeout(this.tick, 80);
        };
        this.timeoutId = window.setTimeout(poll, 5);
        return;
      }
      this.timeoutId = window.setTimeout(this.tick, 90);
      return;
    }
    this.rafId = requestAnimationFrame(this.tick);
  }

  public destroy() {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timeoutId !== null) clearTimeout(this.timeoutId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearDynamicEntities();
    this.textures.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
