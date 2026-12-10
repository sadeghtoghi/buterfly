import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { BUTTERFLY_COLORS, ButterflyColor } from './types';

export interface HandCatcherModel {
  root: THREE.Group;
  catcherOrb: THREE.Mesh;
  catcherRing: THREE.Mesh;
  rayLine: THREE.Line;
  rayDot: THREE.Mesh;
  tipAnchor: THREE.Object3D;
  setActiveState: (intensity: number, holding: boolean) => void;
}

export function createHandCatcher(hand: 'left' | 'right', isSoftwareGl: boolean): HandCatcherModel {
  const root = new THREE.Group();
  const isLeft = hand === 'left';
  const accentColor = isLeft ? 0x38bdf8 : 0xeab308;

  // Matte architectural Quest 2 Touch shell + dark rubber grip + brushed brass catcher
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xd8d6d0,
    roughness: 0.48,
    metalness: 0.06,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1f2226,
    roughness: 0.78,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb08d57,
    roughness: 0.32,
    metalness: 0.82,
    emissive: accentColor,
    emissiveIntensity: 0.18,
  });

  // Ergonomic handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.115, 16), gripMat);
  handle.rotation.x = Math.PI * 0.34;
  handle.position.set(0, -0.028, 0.032);
  root.add(handle);

  // Thumb rest plate
  const facePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.02, 18), shellMat);
  facePlate.position.set(0, 0.008, -0.002);
  root.add(facePlate);

  // Tracking halo ring
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.0055, 12, 32), shellMat);
  halo.rotation.x = Math.PI * 0.45;
  halo.position.set(0, 0.024, -0.028);
  root.add(halo);

  // Botanical Brass & Smoked Crystal Light-Catcher Tip
  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.set(0, 0.015, -0.082);
  root.add(tipAnchor);

  const catcherRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.033, 0.0036, 12, 32),
    brassMat,
  );
  catcherRing.rotation.x = Math.PI * 0.25;
  tipAnchor.add(catcherRing);

  const orbMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.18,
        metalness: 0.15,
        transparent: true,
        opacity: 0.72,
      })
    : new THREE.MeshPhysicalMaterial({
        color: accentColor,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.65,
        ior: 1.45,
        transparent: true,
        opacity: 0.86,
      });

  const catcherOrb = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 14), orbMat);
  tipAnchor.add(catcherOrb);

  // Hairline translucent aim thread
  const rayGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -2.3),
  ]);
  const rayMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.18,
  });
  const rayLine = new THREE.Line(rayGeo, rayMat);
  tipAnchor.add(rayLine);

  const rayDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 10, 10),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.75 }),
  );
  rayDot.visible = false;
  root.add(rayDot);

  return {
    root,
    catcherOrb,
    catcherRing,
    rayLine,
    rayDot,
    tipAnchor,
    setActiveState: (intensity: number, holding: boolean) => {
      brassMat.emissiveIntensity = holding ? 0.95 : 0.16 + intensity * 0.55;
      const scale = holding ? 1.24 : 1 + intensity * 0.16;
      catcherRing.scale.setScalar(scale);
      catcherOrb.scale.setScalar(holding ? 1.3 : 1 + intensity * 0.15);
      rayMat.opacity = holding ? 0.45 : 0.16 + intensity * 0.24;
    },
  };
}

export interface ButterflyActorModel {
  root: THREE.Group;
  butterflyGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  petalPivots: THREE.Group[];
  focusRing: THREE.Mesh;
  sideIndicatorRing: THREE.Mesh;
  stemGroup: THREE.Group;
  setFocusProgress: (progress: number) => void;
  setBloomProgress: (progress: number) => void;
  setWingAngle: (angleRad: number) => void;
  setSideHighlight: (active: boolean, colorNum?: number) => void;
  dispose: () => void;
}

export function createButterflyActor(
  color: ButterflyColor,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): ButterflyActorModel {
  const meta = BUTTERFLY_COLORS[color];
  const root = new THREE.Group();

  // 1. Anatomically Detailed Butterfly Assembly
  const butterflyGroup = new THREE.Group();
  butterflyGroup.position.set(0, 0.04, 0);
  root.add(butterflyGroup);

  const chitinMat = new THREE.MeshStandardMaterial({
    color: 0x17151a,
    roughness: 0.78,
    metalness: 0.12,
  });

  // Thorax + Tapered Abdomen + Head + Compound Eyes
  const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.03, 8, 12), chitinMat);
  thorax.rotation.x = Math.PI * 0.5;
  butterflyGroup.add(thorax);

  const abdomen = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.068, 10), chitinMat);
  abdomen.rotation.x = -Math.PI * 0.48;
  abdomen.position.set(0, -0.005, 0.048);
  butterflyGroup.add(abdomen);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), chitinMat);
  head.position.set(0, 0.003, -0.023);
  butterflyGroup.add(head);

  // Compound eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.18, metalness: 0.4 });
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 8), eyeMat);
    eye.position.set(side * 0.0085, 0.005, -0.028);
    butterflyGroup.add(eye);

    // Delicate arched antenna with clubbed tip
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.0018, 0.048, 6), chitinMat);
    ant.position.set(side * 0.011, 0.022, -0.042);
    ant.rotation.z = -side * 0.34;
    ant.rotation.x = -0.58;
    butterflyGroup.add(ant);

    const club = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 6, 6), chitinMat);
    club.position.set(side * 0.019, 0.041, -0.057);
    butterflyGroup.add(club);
  });

  // Scientific 512x512 Iridescent Wing Material
  const wingTex = textures.wingTextures[color];
  const wingMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        map: wingTex,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
        roughness: 0.44,
        metalness: 0.1,
      })
    : new THREE.MeshPhysicalMaterial({
        map: wingTex,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
        roughness: 0.36,
        metalness: 0.08,
        iridescence: 0.72,
        iridescenceIOR: 1.42,
        sheen: 0.55,
        sheenRoughness: 0.45,
      });

  const foreGeo = new THREE.PlaneGeometry(0.175, 0.185);
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.007, 0.006, 0);
  butterflyGroup.add(leftWingPivot);

  const leftWingMesh = new THREE.Mesh(foreGeo, wingMat);
  leftWingMesh.rotation.x = -Math.PI * 0.5;
  leftWingMesh.rotation.z = Math.PI;
  leftWingMesh.position.set(-0.086, 0, 0.006);
  leftWingMesh.castShadow = !isSoftwareGl;
  leftWingPivot.add(leftWingMesh);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.007, 0.006, 0);
  butterflyGroup.add(rightWingPivot);

  const rightWingMesh = new THREE.Mesh(foreGeo, wingMat);
  rightWingMesh.rotation.x = -Math.PI * 0.5;
  rightWingMesh.position.set(0.086, 0, 0.006);
  rightWingMesh.castShadow = !isSoftwareGl;
  rightWingPivot.add(rightWingMesh);

  // 2. Photorealistic Botanical Magnolia Blossom Cradle (No plastic neon)
  const stemGroup = new THREE.Group();
  stemGroup.position.set(0, -0.05, 0);
  root.add(stemGroup);

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x3a5f32,
    roughness: 0.76,
  });
  const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.018, 0.048, 14), stemMat);
  calyx.position.y = -0.016;
  stemGroup.add(calyx);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.3, 10), stemMat);
  stem.position.y = -0.175;
  stemGroup.add(stem);

  // Two natural curved botanical leaves on stem
  const leafGeo = new THREE.SphereGeometry(0.058, 10, 8);
  leafGeo.scale(0.55, 0.14, 1.35);
  [-1, 1].forEach((side, idx) => {
    const leaf = new THREE.Mesh(leafGeo, stemMat);
    leaf.position.set(side * 0.048, -0.14 - idx * 0.04, 0.012);
    leaf.rotation.z = -side * 0.45;
    leaf.rotation.y = side * 0.35;
    stemGroup.add(leaf);
  });

  // Real photographic magnolia petal texture on sculpted double-ring petals
  const petalMat = new THREE.MeshStandardMaterial({
    map: textures.petalAlbedo,
    color: 0xfefaf3,
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
  });

  const petalGeo = new THREE.SphereGeometry(0.082, 14, 12, 0, Math.PI * 0.56, 0, Math.PI * 0.88);
  const petalPivots: THREE.Group[] = [];

  // Outer ring (6 petals) + Inner ring (5 petals)
  const addPetalRing = (count: number, radius: number, scale: number, baseTilt: number, phaseOffset: number) => {
    for (let i = 0; i < count; i++) {
      const yawPivot = new THREE.Group();
      yawPivot.rotation.y = (i / count) * Math.PI * 2 + phaseOffset;
      const tiltPivot = new THREE.Group();
      tiltPivot.position.set(0, 0.006, radius);

      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.scale.set(0.76 * scale, 1.32 * scale, 0.38 * scale);
      petal.position.set(0, 0.062 * scale, 0);
      petal.rotation.y = -Math.PI * 0.28;
      petal.castShadow = !isSoftwareGl;
      tiltPivot.add(petal);

      tiltPivot.rotation.x = baseTilt;
      yawPivot.add(tiltPivot);
      stemGroup.add(yawPivot);
      petalPivots.push(tiltPivot);
    }
  };

  addPetalRing(6, 0.042, 1.0, -0.22, 0);
  addPetalRing(5, 0.032, 0.84, -0.44, 0.31);

  // Subtle Focus Ring & Target Side Cue (clean translucent frosted edge)
  const focusRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
  });
  const focusRing = new THREE.Mesh(new THREE.RingGeometry(0.148, 0.162, 42), focusRingMat);
  focusRing.position.set(0, 0.032, 0);
  root.add(focusRing);

  const sideMat = new THREE.MeshBasicMaterial({
    color: meta.colorNum,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
  });
  const sideIndicatorRing = new THREE.Mesh(new THREE.RingGeometry(0.174, 0.184, 42), sideMat);
  sideIndicatorRing.position.set(0, 0.032, 0);
  root.add(sideIndicatorRing);

  return {
    root,
    butterflyGroup,
    leftWingPivot,
    rightWingPivot,
    petalPivots,
    focusRing,
    sideIndicatorRing,
    stemGroup,
    setFocusProgress: (progress: number) => {
      const p = THREE.MathUtils.clamp(progress, 0, 1);
      focusRingMat.opacity = 0.14 + p * 0.78;
      focusRingMat.color.setHex(p > 0.05 ? 0xfde047 : 0xfef3c7);
      focusRing.scale.setScalar(1 + p * 0.14);
    },
    setBloomProgress: (progress: number) => {
      const p = THREE.MathUtils.clamp(progress, 0, 1);
      petalMat.opacity = 0.96 * (1 - p * 0.3);
      petalPivots.forEach((pivot, idx) => {
        const startTilt = idx < 6 ? -0.22 : -0.44;
        const endTilt = idx < 6 ? 1.18 : 0.96;
        pivot.rotation.x = THREE.MathUtils.lerp(startTilt, endTilt, p);
      });
    },
    setWingAngle: (angleRad: number) => {
      leftWingPivot.rotation.z = -angleRad;
      rightWingPivot.rotation.z = angleRad;
    },
    setSideHighlight: (active: boolean, colorNum?: number) => {
      if (colorNum !== undefined) {
        sideMat.color.setHex(colorNum);
      }
      sideMat.opacity = active ? 0.78 : 0.2;
      sideIndicatorRing.scale.setScalar(active ? 1.1 : 1);
    },
    dispose: () => {
      foreGeo.dispose();
      petalGeo.dispose();
      leafGeo.dispose();
      wingMat.dispose();
      petalMat.dispose();
      stemMat.dispose();
      focusRingMat.dispose();
      sideMat.dispose();
    },
  };
}

export interface FreeButterflyModel {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
  baseY: number;
  flapPhase: number;
  dispose: () => void;
}

export function createFreeButterfly(
  color: ButterflyColor,
  textures: ProceduralTextureSet,
): FreeButterflyModel {
  const root = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.007, 0.036, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x161418, roughness: 0.72 }),
  );
  body.rotation.x = Math.PI * 0.5;
  root.add(body);

  const wingGeo = new THREE.PlaneGeometry(0.128, 0.138);
  const wingMat = new THREE.MeshStandardMaterial({
    map: textures.wingTextures[color],
    transparent: true,
    alphaTest: 0.18,
    side: THREE.DoubleSide,
    roughness: 0.36,
    metalness: 0.08,
  });

  const leftWing = new THREE.Group();
  const lMesh = new THREE.Mesh(wingGeo, wingMat);
  lMesh.rotation.x = -Math.PI * 0.5;
  lMesh.rotation.z = Math.PI;
  lMesh.position.x = -0.064;
  leftWing.add(lMesh);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  const rMesh = new THREE.Mesh(wingGeo, wingMat);
  rMesh.rotation.x = -Math.PI * 0.5;
  rMesh.position.x = 0.064;
  rightWing.add(rMesh);
  root.add(rightWing);

  return {
    root,
    leftWing,
    rightWing,
    orbitAngle: Math.random() * Math.PI * 2,
    orbitRadius: 1.9 + Math.random() * 3.1,
    orbitSpeed: 0.32 + Math.random() * 0.32,
    baseY: 1.45 + Math.random() * 1.45,
    flapPhase: Math.random() * Math.PI * 2,
    dispose: () => {
      wingGeo.dispose();
      wingMat.dispose();
    },
  };
}
