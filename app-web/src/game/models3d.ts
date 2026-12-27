import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures3d';
import type { CharacterId, TeamId } from './types';

export interface GnomeRefs {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  pomPivot: THREE.Group;
  scarfSegs: THREE.Mesh[];
  holdGlow: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

export interface CatRefs {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tailPivot: THREE.Group;
  pawPivot: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface TreeTier3D {
  tier: number;
  localY: number;
  radius: number;
}

export interface Junction3DDef {
  id: string;
  tier: number;
  localX: number;
  localY: number;
  localZ: number;
  polarity: 'warm' | 'frost';
  isStar: boolean;
}

export interface JunctionVisualRef {
  id: string;
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
}

export interface TreeVisualRefs {
  root: THREE.Group;
  pivot: THREE.Group;
  starGroup: THREE.Group;
  starCoreMat: THREE.MeshStandardMaterial;
  starHaloMat: THREE.MeshBasicMaterial;
  fairyMesh: THREE.InstancedMesh;
  fairyCount: number;
  junctionRefs: Map<string, JunctionVisualRef>;
}

export function createContactShadowDisc(
  radius: number,
  shadowMap: THREE.CanvasTexture
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

/** Articulated 12-part knitted holiday gnome grounded at y = 0 */
export function createGnomeModel(
  coatColor: string,
  team: TeamId,
  textures: ProceduralTextureSet
): GnomeRefs {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.55, metalness: 0.1 });
  const coatMat = new THREE.MeshStandardMaterial({
    color: coatColor,
    roughness: 0.88,
    metalness: 0.0,
    bumpMap: textures.fabricBump,
    bumpScale: 0.02,
  });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.96, metalness: 0.0 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.25, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0c19d, roughness: 0.62, metalness: 0.0 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xdf8872, roughness: 0.52, metalness: 0.0 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1515, roughness: 0.15, metalness: 0.2 });
  const scarfColor = team === 'ruby' ? 0xf2c96c : 0x70e4f0;
  const scarfMat = new THREE.MeshStandardMaterial({
    color: scarfColor,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: textures.fabricBump,
    bumpScale: 0.015,
  });

  // Boots
  const bootGeo = new THREE.CapsuleGeometry(0.095, 0.12, 6, 10);
  const leftLeg = new THREE.Mesh(bootGeo, leatherMat);
  leftLeg.rotation.x = Math.PI / 2;
  leftLeg.position.set(-0.14, 0.095, 0.03);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(bootGeo, leatherMat);
  rightLeg.rotation.x = Math.PI / 2;
  rightLeg.position.set(0.14, 0.095, 0.03);
  rightLeg.castShadow = true;
  body.add(leftLeg, rightLeg);

  // Bell-shaped velvet coat via LatheGeometry
  const coatProfile = [
    new THREE.Vector2(0.02, 0.12),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0.28, 0.42),
    new THREE.Vector2(0.22, 0.66),
    new THREE.Vector2(0.08, 0.72),
  ];
  const coat = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 16), coatMat);
  coat.castShadow = true;
  coat.receiveShadow = true;
  body.add(coat);

  // Fluffy white fur hem + waist belt + brass buckle
  const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.055, 8, 20), furMat);
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.16;
  body.add(furHem);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.035, 8, 20), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.38;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.045), brassMat);
  buckle.position.set(0, 0.38, 0.275);
  body.add(buckle);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.048, 8, 18), furMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.67;
  body.add(collar);

  // Arms + cozy mittens
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.23, 0.59, 0.02);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.22, 6, 10), coatMat);
    sleeve.position.set(side * 0.07, -0.1, 0.05);
    sleeve.rotation.z = side * 0.42;
    sleeve.rotation.x = -0.35;
    sleeve.castShadow = true;
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), furMat);
    mitten.position.set(side * 0.14, -0.22, 0.12);
    arm.add(sleeve, mitten);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Head + wooden nose + beard + eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.85, 0.02);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 12), furMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.16, 0.08);
  headGroup.add(beard);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), noseMat);
  nose.position.set(0, -0.01, 0.205);
  headGroup.add(nose);

  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.075, 0.05, 0.185);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.075, 0.05, 0.185);
  headGroup.add(leftEye, rightEye);

  // Pointy knitted hat + fur brim + pom-pom pivot
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.052, 8, 18), furMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 0.11;
  headGroup.add(hatBrim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.56, 14), coatMat);
  hatCone.position.set(0, 0.36, -0.03);
  hatCone.rotation.x = -0.22;
  hatCone.castShadow = true;
  headGroup.add(hatCone);

  const pomPivot = new THREE.Group();
  pomPivot.position.set(0, 0.62, -0.1);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), furMat);
  pomPivot.add(pom);
  headGroup.add(pomPivot);

  // Trailing 3-segment scarf
  const scarfSegs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 - i * 0.015, 0.055, 0.18),
      scarfMat
    );
    seg.position.set(0, 0.64 - i * 0.04, -0.22 - i * 0.14);
    body.add(seg);
    scarfSegs.push(seg);
  }

  // Subtle floor ring when holding energized garland
  const holdGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 24),
    new THREE.MeshBasicMaterial({
      color: team === 'ruby' ? 0xffc65a : 0x62f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  holdGlow.rotation.x = -Math.PI / 2;
  holdGlow.position.y = 0.03;
  holdGlow.visible = false;
  group.add(holdGlow);

  const contactShadow = createContactShadowDisc(0.42, textures.contactShadowMap);
  group.add(contactShadow);

  return {
    group,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    leftEye,
    rightEye,
    pomPivot,
    scarfSegs,
    holdGlow,
    contactShadow,
  };
}

/** Articulated 3D fairytale character models grounded at y = 0 */
export function createCharacterModel(
  characterId: CharacterId,
  team: TeamId,
  textures: ProceduralTextureSet
): GnomeRefs {
  if (characterId === 'ded_moroz') {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const coatMat = new THREE.MeshStandardMaterial({
      color: 0xb91f2e,
      roughness: 0.85,
      bumpMap: textures.fabricBump,
      bumpScale: 0.02,
    });
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.96 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2b34c, roughness: 0.28, metalness: 0.82 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x241712, roughness: 0.58 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c5a2, roughness: 0.62 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xd96e62, roughness: 0.48 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16161c, roughness: 0.14, metalness: 0.25 });
    const mittenMat = new THREE.MeshStandardMaterial({ color: 0x9b1824, roughness: 0.86 });

    const bootGeo = new THREE.CapsuleGeometry(0.1, 0.14, 6, 10);
    const leftLeg = new THREE.Mesh(bootGeo, bootMat);
    leftLeg.rotation.x = Math.PI / 2;
    leftLeg.position.set(-0.15, 0.1, 0.03);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(bootGeo, bootMat);
    rightLeg.rotation.x = Math.PI / 2;
    rightLeg.position.set(0.15, 0.1, 0.03);
    rightLeg.castShadow = true;
    body.add(leftLeg, rightLeg);

    // Tall royal shuba coat
    const coat = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.02, 0.12),
        new THREE.Vector2(0.37, 0.14),
        new THREE.Vector2(0.34, 0.52),
        new THREE.Vector2(0.26, 0.86),
        new THREE.Vector2(0.1, 0.92),
      ], 18),
      coatMat
    );
    coat.castShadow = true;
    coat.receiveShadow = true;
    body.add(coat);

    // White fur hem + center fur stripe + collar
    const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.06, 8, 22), furMat);
    furHem.rotation.x = Math.PI / 2;
    furHem.position.y = 0.17;
    const furFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.07), furMat);
    furFront.position.set(0, 0.52, 0.28);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.058, 8, 20), furMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.86;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 20), goldMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.48;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.095, 0.05), goldMat);
    buckle.position.set(0, 0.48, 0.33);
    body.add(furHem, furFront, collar, sash, buckle);

    const makeArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.28, 0.77, 0.02);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 10), coatMat);
      sleeve.position.set(side * 0.07, -0.12, 0.05);
      sleeve.rotation.z = side * 0.36;
      sleeve.rotation.x = -0.3;
      sleeve.castShadow = true;
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.028, 6, 12), furMat);
      cuff.position.set(side * 0.12, -0.22, 0.1);
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), mittenMat);
      mitten.position.set(side * 0.14, -0.27, 0.12);
      arm.add(sleeve, cuff, mitten);
      return arm;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    body.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.07, 0.02);
    body.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), skinMat);
    head.castShadow = true;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 14), furMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.24, 0.09);
    const mustacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.11, 5, 8), furMat);
    mustacheL.rotation.z = 1.15;
    mustacheL.position.set(-0.07, -0.05, 0.2);
    const mustacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.11, 5, 8), furMat);
    mustacheR.rotation.z = -1.15;
    mustacheR.position.set(0.07, -0.05, 0.2);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), noseMat);
    nose.position.set(0, -0.01, 0.21);
    const eyeGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.075, 0.06, 0.185);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.075, 0.06, 0.185);

    // Boyar fur hat
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.065, 8, 20), furMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.13;
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.28, 16), coatMat);
    hatCrown.position.y = 0.27;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.02, 6, 18), goldMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.21;
    const pomPivot = new THREE.Group();
    pomPivot.position.set(0, 0.42, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), furMat);
    pomPivot.add(pom);
    headGroup.add(head, beard, mustacheL, mustacheR, nose, leftEye, rightEye, hatBrim, hatCrown, hatBand, pomPivot);

    const scarfSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.12 - i * 0.015, 0.055, 0.18), goldMat);
      seg.position.set(0, 0.8 - i * 0.05, -0.25 - i * 0.14);
      body.add(seg);
      scarfSegs.push(seg);
    }

    const holdGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 24),
      new THREE.MeshBasicMaterial({
        color: team === 'ruby' ? 0xffc65a : 0x62f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    holdGlow.rotation.x = -Math.PI / 2;
    holdGlow.position.y = 0.03;
    holdGlow.visible = false;
    group.add(holdGlow);

    const contactShadow = createContactShadowDisc(0.46, textures.contactShadowMap);
    group.add(contactShadow);
    return { group, body, leftLeg, rightLeg, leftArm, rightArm, headGroup, leftEye, rightEye, pomPivot, scarfSegs, holdGlow, contactShadow };
  }

  if (characterId === 'snegurochka') {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x3f95cf,
      roughness: 0.72,
      metalness: 0.12,
      bumpMap: textures.fabricBump,
      bumpScale: 0.018,
    });
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.94 });
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbeeff, roughness: 0.22, metalness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0xdcebf7, roughness: 0.45 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7d4be, roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0xf0d27a, roughness: 0.68 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x204d78, roughness: 0.15, metalness: 0.2 });

    const bootGeo = new THREE.CapsuleGeometry(0.088, 0.12, 6, 10);
    const leftLeg = new THREE.Mesh(bootGeo, bootMat);
    leftLeg.rotation.x = Math.PI / 2;
    leftLeg.position.set(-0.13, 0.088, 0.03);
    const rightLeg = new THREE.Mesh(bootGeo, bootMat);
    rightLeg.rotation.x = Math.PI / 2;
    rightLeg.position.set(0.13, 0.088, 0.03);
    body.add(leftLeg, rightLeg);

    const coat = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.02, 0.12),
        new THREE.Vector2(0.36, 0.14),
        new THREE.Vector2(0.28, 0.5),
        new THREE.Vector2(0.2, 0.8),
        new THREE.Vector2(0.09, 0.86),
      ], 18),
      coatMat
    );
    coat.castShadow = true;
    coat.receiveShadow = true;
    body.add(coat);

    const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.052, 8, 22), furMat);
    furHem.rotation.x = Math.PI / 2;
    furHem.position.y = 0.16;
    const furFront = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.66, 0.06), furMat);
    furFront.position.set(0, 0.48, 0.24);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.052, 8, 20), furMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.81;
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.026, 8, 20), silverMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.y = 0.5;
    body.add(furHem, furFront, collar, waistBand);

    const makeArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.22, 0.72, 0.02);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 10), coatMat);
      sleeve.position.set(side * 0.07, -0.11, 0.05);
      sleeve.rotation.z = side * 0.36;
      sleeve.rotation.x = -0.3;
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), furMat);
      mitten.position.set(side * 0.13, -0.25, 0.11);
      arm.add(sleeve, mitten);
      return arm;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    body.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.01, 0.02);
    body.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), skinMat);
    head.castShadow = true;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.212, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    hairCap.position.y = 0.02;
    const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 6, 10), hairMat);
    braid.position.set(0.14, -0.2, -0.09);
    braid.rotation.z = 0.12;
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.045), coatMat);
    bow.position.set(0.16, -0.4, -0.08);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), new THREE.MeshStandardMaterial({ color: 0xe69f90, roughness: 0.5 }));
    nose.position.set(0, -0.01, 0.195);
    const eyeGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.072, 0.045, 0.175);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.072, 0.045, 0.175);

    // Radiant silver kokoshnik crown
    const kokoshnik = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.045, 6, 18, Math.PI), silverMat);
    kokoshnik.position.set(0, 0.17, 0.02);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0x72ebff, emissive: 0x38b6ff, emissiveIntensity: 0.7 }));
    gem.position.set(0, 0.36, 0.04);
    const pomPivot = new THREE.Group();
    pomPivot.position.set(0, 0.38, 0.02);
    headGroup.add(head, hairCap, braid, bow, nose, leftEye, rightEye, kokoshnik, gem, pomPivot);

    const scarfSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.1 - i * 0.012, 0.05, 0.16), silverMat);
      seg.position.set(0, 0.76 - i * 0.05, -0.22 - i * 0.13);
      body.add(seg);
      scarfSegs.push(seg);
    }

    const holdGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.44, 0.54, 24),
      new THREE.MeshBasicMaterial({
        color: team === 'ruby' ? 0xffc65a : 0x62f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    holdGlow.rotation.x = -Math.PI / 2;
    holdGlow.position.y = 0.03;
    holdGlow.visible = false;
    group.add(holdGlow);

    const contactShadow = createContactShadowDisc(0.44, textures.contactShadowMap);
    group.add(contactShadow);
    return { group, body, leftLeg, rightLeg, leftArm, rightArm, headGroup, leftEye, rightEye, pomPivot, scarfSegs, holdGlow, contactShadow };
  }

  if (characterId === 'snegovik') {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);

    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fa, roughness: 0.92, bumpMap: textures.fabricBump, bumpScale: 0.018 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xc8323c, roughness: 0.9 });
    const bucketMat = new THREE.MeshStandardMaterial({ color: 0x2f68a8, roughness: 0.36, metalness: 0.45 });
    const twigMat = new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.9 });
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.7 });
    const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf27d24, roughness: 0.65 });

    const leftLeg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), snowMat);
    leftLeg.position.set(-0.14, 0.08, 0.02);
    const rightLeg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), snowMat);
    rightLeg.position.set(0.14, 0.08, 0.02);
    body.add(leftLeg, rightLeg);

    const baseBall = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), snowMat);
    baseBall.scale.set(1, 0.88, 1);
    baseBall.position.y = 0.3;
    baseBall.castShadow = true;
    const midBall = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), snowMat);
    midBall.position.y = 0.7;
    midBall.castShadow = true;
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), coalMat);
    b1.position.set(0, 0.77, 0.245);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), coalMat);
    b2.position.set(0, 0.63, 0.25);
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.052, 8, 18), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 0.9;
    body.add(baseBall, midBall, b1, b2, scarfRing);

    const makeArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.25, 0.76, 0.02);
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.36, 8), twigMat);
      twig.position.set(side * 0.14, -0.05, 0.06);
      twig.rotation.z = side * 1.1;
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), scarfMat);
      mitten.position.set(side * 0.29, -0.1, 0.11);
      arm.add(twig, mitten);
      return arm;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    body.add(leftArm, rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.09, 0.02);
    body.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 14), snowMat);
    head.castShadow = true;
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 10), carrotMat);
    carrot.rotation.x = Math.PI / 2;
    carrot.position.set(0, -0.01, 0.28);
    const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, coalMat);
    leftEye.position.set(-0.07, 0.055, 0.185);
    const rightEye = new THREE.Mesh(eyeGeo, coalMat);
    rightEye.position.set(0.07, 0.055, 0.185);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.195, 0.28, 14), bucketMat);
    bucket.position.set(0.03, 0.24, -0.01);
    bucket.rotation.z = -0.16;
    const pomPivot = new THREE.Group();
    pomPivot.position.set(0.05, 0.38, 0);
    headGroup.add(head, carrot, leftEye, rightEye, bucket, pomPivot);

    const scarfSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.11 - i * 0.015, 0.05, 0.16), scarfMat);
      seg.position.set(0.08, 0.86 - i * 0.05, -0.2 - i * 0.13);
      body.add(seg);
      scarfSegs.push(seg);
    }

    const holdGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.55, 24),
      new THREE.MeshBasicMaterial({
        color: team === 'ruby' ? 0xffc65a : 0x62f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    holdGlow.rotation.x = -Math.PI / 2;
    holdGlow.position.y = 0.03;
    holdGlow.visible = false;
    group.add(holdGlow);

    const contactShadow = createContactShadowDisc(0.45, textures.contactShadowMap);
    group.add(contactShadow);
    return { group, body, leftLeg, rightLeg, leftArm, rightArm, headGroup, leftEye, rightEye, pomPivot, scarfSegs, holdGlow, contactShadow };
  }

  // Default / 'olen' (Reindeer)
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const furMat = new THREE.MeshStandardMaterial({ color: 0x8d5633, roughness: 0.9, bumpMap: textures.fabricBump, bumpScale: 0.02 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xebd4b2, roughness: 0.94 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x2b1b12, roughness: 0.55 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xc29e74, roughness: 0.78 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xc92c34, roughness: 0.7 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf2c85c, roughness: 0.22, metalness: 0.88 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161212, roughness: 0.14 });
  const redNoseMat = new THREE.MeshStandardMaterial({ color: 0xe63232, emissive: 0xd92626, emissiveIntensity: 0.85, roughness: 0.25 });

  const bootGeo = new THREE.CapsuleGeometry(0.088, 0.14, 6, 10);
  const leftLeg = new THREE.Mesh(bootGeo, hoofMat);
  leftLeg.rotation.x = Math.PI / 2;
  leftLeg.position.set(-0.14, 0.095, 0.03);
  const rightLeg = new THREE.Mesh(bootGeo, hoofMat);
  rightLeg.rotation.x = Math.PI / 2;
  rightLeg.position.set(0.14, 0.095, 0.03);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.34, 8, 14), furMat);
  torso.position.y = 0.5;
  torso.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), bellyMat);
  belly.scale.set(0.9, 1.25, 0.55);
  belly.position.set(0, 0.48, 0.19);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.042, 8, 18), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.76;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bellMat);
  bell.position.set(0, 0.71, 0.24);
  body.add(torso, belly, collar, bell);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.68, 0.02);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.22, 6, 10), furMat);
    sleeve.position.set(side * 0.06, -0.1, 0.04);
    sleeve.rotation.z = side * 0.35;
    sleeve.rotation.x = -0.32;
    const hoof = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), hoofMat);
    hoof.position.set(side * 0.12, -0.22, 0.1);
    arm.add(sleeve, hoof);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.04);
  body.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), furMat);
  head.castShadow = true;
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bellyMat);
  snout.scale.set(1, 0.85, 1.35);
  snout.position.set(0, -0.05, 0.18);
  const rudolphNose = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), redNoseMat);
  rudolphNose.position.set(0, -0.02, 0.31);
  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.082, 0.05, 0.175);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.082, 0.05, 0.175);

  const addAntler = (side: -1 | 1) => {
    const main = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.38, 8), antlerMat);
    main.position.set(side * 0.14, 0.28, -0.02);
    main.rotation.z = side * -0.45;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.2, 6), antlerMat);
    branch.position.set(side * 0.24, 0.33, 0.04);
    branch.rotation.z = side * -0.95;
    branch.rotation.x = 0.45;
    headGroup.add(main, branch);
  };
  addAntler(-1);
  addAntler(1);

  const pomPivot = new THREE.Group();
  pomPivot.position.set(0, 0.26, 0);
  headGroup.add(head, snout, rudolphNose, leftEye, rightEye, pomPivot);

  const scarfSegs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.09 - i * 0.012, 0.05, 0.14), collarMat);
    seg.position.set(0, 0.72 - i * 0.04, -0.22 - i * 0.12);
    body.add(seg);
    scarfSegs.push(seg);
  }

  const holdGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.54, 24),
    new THREE.MeshBasicMaterial({
      color: team === 'ruby' ? 0xffc65a : 0x62f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  holdGlow.rotation.x = -Math.PI / 2;
  holdGlow.position.y = 0.03;
  holdGlow.visible = false;
  group.add(holdGlow);

  const contactShadow = createContactShadowDisc(0.44, textures.contactShadowMap);
  group.add(contactShadow);
  return { group, body, leftLeg, rightLeg, leftArm, rightArm, headGroup, leftEye, rightEye, pomPivot, scarfSegs, holdGlow, contactShadow };
}

/** Composite mischievous ginger tabby cat */
export function createCatModel(textures: ProceduralTextureSet): CatRefs {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const furMat = new THREE.MeshStandardMaterial({ color: 0xcf6a20, roughness: 0.85, metalness: 0.0 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x80370e, roughness: 0.88, metalness: 0.0 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf6e6ce, roughness: 0.9, metalness: 0.0 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xe6d34a,
    emissive: 0x775e0c,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 8, 12), furMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.y = 0.36;
  torso.castShadow = true;
  body.add(torso);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.36), stripeMat);
  saddle.position.set(-0.04, 0.44, 0);
  body.add(saddle);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), creamMat);
  chest.position.set(0.26, 0.34, 0);
  body.add(chest);

  const legGeo = new THREE.CylinderGeometry(0.06, 0.052, 0.28, 8);
  for (const [lx, lz] of [
    [-0.22, -0.13],
    [-0.22, 0.13],
    [0.2, -0.13],
  ]) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.14, lz);
    body.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), creamMat);
    paw.position.set(lx + 0.02, 0.04, lz);
    body.add(paw);
  }

  // Swatting right front paw
  const pawPivot = new THREE.Group();
  pawPivot.position.set(0.22, 0.28, 0.14);
  const swatLeg = new THREE.Mesh(legGeo, furMat);
  swatLeg.position.y = -0.14;
  const swatPaw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), creamMat);
  swatPaw.position.set(0.02, -0.24, 0);
  pawPivot.add(swatLeg, swatPaw);
  body.add(pawPivot);

  // Head + ears + amber eyes
  const head = new THREE.Group();
  head.position.set(0.42, 0.52, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), furMat);
  skull.castShadow = true;
  head.add(skull);

  const earGeo = new THREE.ConeGeometry(0.065, 0.15, 6);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.position.set(-0.02, 0.19, -0.1);
  earL.rotation.x = -0.2;
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.position.set(-0.02, 0.19, 0.1);
  earR.rotation.x = 0.2;
  head.add(earL, earR);

  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const eL = new THREE.Mesh(eyeGeo, eyeMat);
  eL.position.set(0.15, 0.04, -0.07);
  const eR = new THREE.Mesh(eyeGeo, eyeMat);
  eR.position.set(0.15, 0.04, 0.07);
  head.add(eL, eR);

  // Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.36, 0.44, 0);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.22, 0.2, 0),
    new THREE.Vector3(-0.3, 0.52, 0.05),
    new THREE.Vector3(-0.18, 0.68, 0.08),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.048, 8, false), stripeMat);
  tailPivot.add(tail);
  body.add(tailPivot);

  const contactShadow = createContactShadowDisc(0.55, textures.contactShadowMap);
  group.add(contactShadow);

  return { group, body, head, tailPivot, pawPivot, contactShadow };
}

/** Lush multi-part physics-tilting spruce tree with stand, tiered fronds, tinsel, instanced fairy lights, junction sockets, and Kremlin Star */
export function createSpruceTreeModel(
  tiers: TreeTier3D[],
  junctions: Junction3DDef[],
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): TreeVisualRefs {
  const root = new THREE.Group();

  // Cast-iron & antique brass tripod stand grounded at y = 0
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.45, metalness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a244, roughness: 0.24, metalness: 0.9 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.48, 12), ironMat);
  pot.position.y = 0.24;
  pot.castShadow = !isSoftwareGl;
  pot.receiveShadow = true;
  root.add(pot);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.05, 8, 18), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.46;
  root.add(collar);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 1.35), ironMat);
    leg.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
    leg.rotation.y = -a + Math.PI / 2;
    leg.rotation.x = 0.2;
    root.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), brassMat);
    foot.position.set(Math.cos(a) * 1.25, 0.08, Math.sin(a) * 1.25);
    root.add(foot);
  }

  root.add(createContactShadowDisc(3.2, textures.contactShadowMap));

  // Tilting pivot anchored inside the stand
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.35, 0);
  root.add(pivot);

  // Tapered bark trunk
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b2213, roughness: 0.94, metalness: 0.0 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 7.2, 10), barkMat);
  trunk.position.y = 3.55;
  trunk.castShadow = !isSoftwareGl;
  pivot.add(trunk);

  // Rich deep spruce pine materials (high roughness contrast against glossy glass baubles & brass)
  const pineDeepMat = new THREE.MeshStandardMaterial({ color: 0x092b1b, roughness: 0.92, metalness: 0.0 });
  const pineMidMat = new THREE.MeshStandardMaterial({ color: 0x0f4029, roughness: 0.9, metalness: 0.0 });
  const pineTipMat = new THREE.MeshStandardMaterial({ color: 0x165637, roughness: 0.88, metalness: 0.0 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe6eff6, roughness: 0.82, metalness: 0.02 });

  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };

  for (const t of tiers) {
    // Solid beveled interior cone skirt (gives lush overlapping silhouette between tiers)
    const skirtHeight = 1.68 - t.tier * 0.06;
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(t.radius * 0.98, skirtHeight, 22, 2, false),
      pineDeepMat
    );
    skirt.position.y = t.localY + skirtHeight * 0.34;
    skirt.receiveShadow = true;
    skirt.castShadow = !isSoftwareGl;
    pivot.add(skirt);

    // Slightly flatter walkable evergreen shelf cushion
    const shelf = new THREE.Mesh(
      new THREE.CylinderGeometry(t.radius * 0.84, t.radius * 0.98, 0.24, 22),
      pineMidMat
    );
    shelf.position.y = t.localY - 0.12;
    shelf.receiveShadow = true;
    pivot.add(shelf);

    // Radially outward drooping multi-layered spruce boughs
    const frondCount = 14 + (4 - t.tier) * 2;
    for (let i = 0; i < frondCount; i++) {
      const a = (i / frondCount) * Math.PI * 2 + t.tier * 0.34;
      const boughLen = t.radius * (0.48 + rand(t.tier * 23 + i) * 0.14);
      const boughHolder = new THREE.Group();
      boughHolder.rotation.y = a;
      boughHolder.position.y = t.localY - 0.08 - (i % 2) * 0.08;

      // Rotate so cone tip points strictly OUTWARD along +X and droops softly downward!
      const tipCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.42 + (4 - t.tier) * 0.06, boughLen, 6),
        i % 3 === 0 ? pineTipMat : pineMidMat
      );
      tipCone.rotation.z = -Math.PI / 2 - 0.24; // tip outward (+X) & pitched down
      tipCone.scale.set(0.55, 1.0, 1.25);
      tipCone.position.set(t.radius * 0.84, -0.05, 0);
      boughHolder.add(tipCone);

      // Soft frosted snow tuft along top edge of every third bough
      if (i % 3 === 0) {
        const snow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), snowMat);
        snow.scale.set(1.5, 0.26, 0.95);
        snow.position.set(t.radius * 0.9, 0.06, 0);
        boughHolder.add(snow);
      }

      pivot.add(boughHolder);
    }

    // Secondary higher inner crown ring for dense organic evergreen silhouette
    const subCount = Math.max(8, 12 - t.tier);
    for (let i = 0; i < subCount; i++) {
      const a = (i / subCount) * Math.PI * 2 + t.tier * 0.6 + 0.18;
      const bh = new THREE.Group();
      bh.rotation.y = a;
      bh.position.y = t.localY + 0.42;
      const tc = new THREE.Mesh(
        new THREE.ConeGeometry(0.36 + (4 - t.tier) * 0.04, t.radius * 0.44, 6),
        pineTipMat
      );
      tc.rotation.z = -Math.PI / 2 - 0.34;
      tc.scale.set(0.55, 1.0, 1.2);
      tc.position.set(t.radius * 0.62, -0.04, 0);
      bh.add(tc);
      pivot.add(bh);
    }
  }

  // Spiral golden & crimson tinsel ribbon wrapping OUTSIDE the foliage clearly
  const tinselPts: THREE.Vector3[] = [];
  const turns = 4.2;
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = u * turns * Math.PI * 2;
    const y = 1.48 + u * 5.0;
    const r = (1 - u * 0.72) * 3.92;
    const droop = Math.sin(u * turns * Math.PI * 4) * 0.12;
    tinselPts.push(new THREE.Vector3(Math.cos(angle) * r, y + droop, Math.sin(angle) * r));
  }
  const tinselCurve = new THREE.CatmullRomCurve3(tinselPts);
  const tinselMat = new THREE.MeshStandardMaterial({
    color: 0xf4c85b,
    emissive: 0x6e4708,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88,
  });
  const tinsel = new THREE.Mesh(new THREE.TubeGeometry(tinselCurve, 80, 0.058, 6, false), tinselMat);
  pivot.add(tinsel);

  // Satin crimson ribbon spiral offset by PI
  const ribbonPts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = u * 3.6 * Math.PI * 2 + Math.PI;
    const y = 1.56 + u * 4.85;
    const r = (1 - u * 0.71) * 3.88;
    ribbonPts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb8182b,
    emissive: 0x3b040a,
    emissiveIntensity: 0.22,
    roughness: 0.34,
    metalness: 0.28,
  });
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribbonPts), 72, 0.068, 6, false),
    crimsonMat
  );
  pivot.add(ribbon);

  // Instanced warm glowing fairy light bulbs clearly outside branches
  const fairyCount = 60;
  const fairyGeo = new THREE.SphereGeometry(0.11, 8, 7);
  const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fairyMesh = new THREE.InstancedMesh(fairyGeo, fairyMat, fairyCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fairyCount; i++) {
    const u = i / (fairyCount - 1);
    const angle = u * 5.6 * Math.PI * 2 + 0.35;
    const y = 1.42 + u * 5.2;
    const r = (1 - u * 0.73) * 4.02;
    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(i, dummy.matrix);
    fairyMesh.setColorAt(i, new THREE.Color(0x5a4626));
  }
  fairyMesh.instanceMatrix.needsUpdate = true;
  if (fairyMesh.instanceColor) fairyMesh.instanceColor.needsUpdate = true;
  pivot.add(fairyMesh);

  // Prominent brass junction sockets perched clearly in front of the branches
  const junctionRefs = new Map<string, JunctionVisualRef>();
  for (const j of junctions) {
    if (j.isStar) continue;
    const g = new THREE.Group();
    g.position.set(j.localX, j.localY, j.localZ);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.28, 12), brassMat);
    cup.position.y = -0.02;
    g.add(cup);

    const coreMat = new THREE.MeshStandardMaterial({
      color: j.polarity === 'warm' ? 0xffd270 : 0x5be8ff,
      emissive: j.polarity === 'warm' ? 0xffa020 : 0x20d4f8,
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.1,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), coreMat);
    core.position.y = 0.22;
    g.add(core);

    const ringMat = new THREE.MeshStandardMaterial({
      color: j.polarity === 'warm' ? 0xffde88 : 0x7ef2ff,
      emissive: j.polarity === 'warm' ? 0xffa828 : 0x2cdbff,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.65,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 8, 24), ringMat);
    ring.position.y = 0.22;
    g.add(ring);

    pivot.add(g);
    junctionRefs.set(j.id, { id: j.id, group: g, coreMat, ring, ringMat });
  }

  // Grand radiant Kremlin gold-and-ruby 3D apex Star
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 7.55, 0);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? 0.86 : 0.34;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starCoreMat = new THREE.MeshStandardMaterial({
    color: 0xffd058,
    emissive: 0xd96818,
    emissiveIntensity: 1.15,
    roughness: 0.16,
    metalness: 0.82,
  });
  const starMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.055,
      bevelSegments: 2,
    }),
    starCoreMat
  );
  starMesh.position.z = -0.09;
  starGroup.add(starMesh);

  const gemCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshStandardMaterial({
      color: 0xd9182e,
      emissive: 0xff2842,
      emissiveIntensity: 1.25,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  gemCore.position.z = 0.04;
  starGroup.add(gemCore);

  const starFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.62, 10), brassMat);
  starFinial.position.y = -0.6;
  starGroup.add(starFinial);

  const starHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd76a,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.18, 28), starHaloMat);
  starGroup.add(halo);

  pivot.add(starGroup);

  return {
    root,
    pivot,
    starGroup,
    starCoreMat,
    starHaloMat,
    fairyMesh,
    fairyCount,
    junctionRefs,
  };
}

/** Multi-part lacquered glass bauble with brass crown cap and hanging wire */
export function createBaubleModel(
  kind: 'red' | 'gold' | 'cone' | 'bell',
  textures: ProceduralTextureSet
): { group: THREE.Group; flashMat: THREE.MeshPhysicalMaterial } {
  const group = new THREE.Group();
  const isRed = kind === 'red' || kind === 'bell';
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: isRed ? textures.baubleRedMap : textures.baubleGoldMap,
    roughness: 0.12,
    metalness: isRed ? 0.22 : 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9aa4c, roughness: 0.24, metalness: 0.9 });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), mat);
  sphere.position.y = -0.32;
  group.add(sphere);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.09, 10), brassMat);
  cap.position.y = -0.02;
  group.add(cap);

  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), brassMat);
  loop.position.y = 0.06;
  group.add(loop);

  return { group, flashMat: mat };
}

/** Beveled gift box with satin cross-ribbons & sculpted bow grounded at y = 0 */
export function createGiftBoxModel(
  w: number,
  h: number,
  d: number,
  wrapTex: THREE.CanvasTexture,
  ribbonHex: number,
  textures: ProceduralTextureSet
): THREE.Group {
  const g = new THREE.Group();
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wrapTex,
    roughness: 0.68,
    metalness: 0.05,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonHex,
    roughness: 0.34,
    metalness: 0.3,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.82, d), wrapMat);
  base.position.y = h * 0.41;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h * 0.22, d + 0.06), wrapMat);
  lid.position.y = h * 0.89;
  lid.castShadow = true;
  lid.receiveShadow = true;
  g.add(lid);

  const rX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h * 0.99, 0.11), ribbonMat);
  rX.position.y = h * 0.5;
  const rZ = new THREE.Mesh(new THREE.BoxGeometry(0.11, h * 0.99, d + 0.08), ribbonMat);
  rZ.position.y = h * 0.5;
  g.add(rX, rZ);

  // 4-loop satin bow on top
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.036, 6, 12), ribbonMat);
    loop.position.set(0, h + 0.09, 0);
    loop.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    loop.rotation.x = 0.65;
    loop.scale.set(1.2, 0.72, 1);
    g.add(loop);
  }

  g.add(createContactShadowDisc(Math.max(w, d) * 0.72, textures.contactShadowMap));
  return g;
}

export function createTangerineModel(): THREE.Group {
  const g = new THREE.Group();
  const peelMat = new THREE.MeshStandardMaterial({
    color: 0xf47a16,
    emissive: 0x5c2200,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.0,
  });
  const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), peelMat);
  fruit.scale.y = 0.82;
  g.add(fruit);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x267a34, roughness: 0.55 });
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
  leaf.scale.set(1.4, 0.2, 0.65);
  leaf.position.set(0.08, 0.21, 0);
  leaf.rotation.z = 0.38;
  g.add(leaf);
  return g;
}

export function createCorkModel(): THREE.Group {
  const g = new THREE.Group();
  const corkMat = new THREE.MeshStandardMaterial({ color: 0xc2935a, roughness: 0.82 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0xdfc06c, roughness: 0.28, metalness: 0.88 });
  const prof = [
    new THREE.Vector2(0.055, -0.14),
    new THREE.Vector2(0.068, -0.02),
    new THREE.Vector2(0.095, 0.05),
    new THREE.Vector2(0.082, 0.14),
    new THREE.Vector2(0.0, 0.15),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 10), corkMat);
  g.add(body);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 6, 12), wireMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.05;
  g.add(band);
  return g;
}

export function createWallSocketModel(
  team: TeamId,
  textures: ProceduralTextureSet
): { group: THREE.Group; glowRing: THREE.Mesh } {
  const g = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.25, metalness: 0.88 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.85), oakMat);
  base.position.y = 0.11;
  g.add(base);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.08, 0.42), oakMat);
  post.position.y = 0.74;
  post.castShadow = true;
  g.add(post);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.56, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: team === 'ruby' ? textures.socketPlateRubyMap : textures.socketPlateTealMap,
      roughness: 0.36,
      metalness: 0.22,
    })
  );
  plate.position.set(0, 1.08, 0.2);
  g.add(plate);

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({
      color: team === 'ruby' ? 0xff7055 : 0x52e5f5,
      emissive: team === 'ruby' ? 0xff5a33 : 0x20d8ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  lamp.position.set(0, 1.46, 0.08);
  g.add(lamp);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.74, 24),
    new THREE.MeshBasicMaterial({
      color: team === 'ruby' ? 0xffbf57 : 0x55e8ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.04;
  g.add(glowRing);

  const brassCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), brassMat);
  brassCap.position.y = 1.32;
  g.add(brassCap);

  g.add(createContactShadowDisc(0.75, textures.contactShadowMap));
  return { group: g, glowRing };
}

export function createClockModel(textures: ProceduralTextureSet): {
  group: THREE.Group;
  minuteHand: THREE.Object3D;
  hourHand: THREE.Object3D;
  pendulum: THREE.Object3D;
} {
  const g = new THREE.Group();
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.64 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9aa4c, roughness: 0.22, metalness: 0.9 });

  const caseBox = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 0.36), walnutMat);
  g.add(caseBox);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 10, 28), brassMat);
  bezel.position.set(0, 0.42, 0.21);
  g.add(bezel);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 28),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.clockDialMap,
      roughness: 0.52,
      emissive: 0x382814,
      emissiveIntensity: 0.32,
    })
  );
  dial.position.set(0, 0.42, 0.2);
  g.add(dial);

  const handMat = new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.35, metalness: 0.7 });
  const hourHand = new THREE.Group();
  hourHand.position.set(0, 0.42, 0.225);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.02), handMat);
  hh.position.y = 0.16;
  hourHand.add(hh);
  g.add(hourHand);

  const minuteHand = new THREE.Group();
  minuteHand.position.set(0, 0.42, 0.235);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 0.02), handMat);
  mh.position.y = 0.22;
  minuteHand.add(mh);
  g.add(minuteHand);

  const pendulum = new THREE.Group();
  pendulum.position.set(0, -0.1, 0.21);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.02), brassMat);
  rod.position.y = -0.39;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), brassMat);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.78;
  pendulum.add(rod, bob);
  g.add(pendulum);

  return { group: g, minuteHand, hourHand, pendulum };
}

export function createFireplaceModel(
  textures: ProceduralTextureSet
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const g = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.brickMap,
    bumpMap: textures.brickBump,
    bumpScale: 0.03,
    roughness: 0.88,
  });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2114, roughness: 0.62 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x161211, roughness: 0.96 });
  const logMat = new THREE.MeshStandardMaterial({ color: 0x3d2415, roughness: 0.95 });

  // Hearth base
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 1.85), brickMat);
  hearth.position.y = 0.12;
  hearth.receiveShadow = true;
  g.add(hearth);

  // Side brick pillars & upper chimney
  const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.7, 1.35), brickMat);
  leftP.position.set(-1.35, 1.48, -0.2);
  const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.7, 1.35), brickMat);
  rightP.position.set(1.35, 1.48, -0.2);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.7, 8.6, 1.18), brickMat);
  hood.position.set(0, 7.0, -0.32);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.3), sootMat);
  back.position.set(0, 1.28, -0.68);
  g.add(leftP, rightP, hood, back);

  // Carved walnut mantel shelf
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 1.62), walnutMat);
  mantel.position.set(0, 2.86, -0.15);
  g.add(mantel);

  // Stockings draped on mantel
  const sockColors = [0xa61c2b, 0x1c593e, 0xd4a448];
  sockColors.forEach((c, idx) => {
    const s = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.28, 6, 8),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })
    );
    s.position.set(-0.95 + idx * 0.95, 2.45, 0.65);
    g.add(s);
  });

  // Logs & ember glow
  for (const [lx, lz, rz] of [
    [-0.18, -0.12, 0.25],
    [0.2, -0.05, -0.28],
    [0, -0.25, 0.05],
  ]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.15, 8), logMat);
    log.rotation.z = Math.PI / 2 + rz;
    log.position.set(lx, 0.42, lz);
    g.add(log);
  }

  const embers = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.12, 0.65),
    new THREE.MeshBasicMaterial({ color: 0xff5a18 })
  );
  embers.position.set(0, 0.3, -0.2);
  g.add(embers);

  // Animated 3D flame tongues
  const flames: THREE.Mesh[] = [];
  const flameColors = [0xff5e14, 0xff9a24, 0xffdc5e];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.16 + (i === 2 ? 0.06 : 0), 0.75 + (i % 2) * 0.22, 6),
      new THREE.MeshBasicMaterial({
        color: flameColors[i % flameColors.length],
        transparent: true,
        opacity: 0.88,
      })
    );
    f.position.set(-0.44 + i * 0.22, 0.78, -0.16 + (i % 2) * 0.12);
    g.add(f);
    flames.push(f);
  }

  return { group: g, flames };
}
