import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ProceduralTextureSet } from './textures';

export interface GardenEnvironmentController {
  root: THREE.Group;
  bannerMount: THREE.Group;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const flatBlend = THREE.MathUtils.smoothstep(r, 3.8, 9.2);
  const hill =
    Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.1 - 0.25) * 1.35 +
    Math.sin((x + z) * 0.065) * 0.75 +
    Math.max(0, (r - 18) * 0.14);
  return flatBlend * Math.max(-0.12, hill);
}

function seeded(i: number, salt: number): number {
  const n = Math.sin(i * 91.7 + salt * 213.3) * 43758.5453;
  return n - Math.floor(n);
}

export function createGardenEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): GardenEnvironmentController {
  const root = new THREE.Group();
  scene.add(root);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Atmospheric Golden-Morning Sky & Matched Distant Fog + PMREM IBL
  scene.fog = new THREE.FogExp2(0xd2ded8, 0.0112);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.65;
  roomEnv.dispose();
  pmrem.dispose();
  disposables.push(envTarget);

  const skyGeo = new THREE.SphereGeometry(95, 36, 22);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.44, -0.79).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.83, 0.87, 0.85);
        vec3 midSky  = vec3(0.50, 0.69, 0.83);
        vec3 zenith  = vec3(0.22, 0.45, 0.72);
        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.24, h));
        col = mix(col, zenith, smoothstep(0.22, 0.88, h));
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += vec3(1.0, 0.90, 0.70) * pow(sunAmt, 12.0) * 0.28;
        col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9995, sunAmt) * 0.75;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  root.add(new THREE.Mesh(skyGeo, skyMat));
  disposables.push(skyGeo, skyMat);

  // Distant hazy foothill ridge silhouette ring for realistic horizon grounding
  const ridgeGeo = new THREE.CylinderGeometry(64, 72, 11, 64, 1, true);
  const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    if (rPos.getY(i) > 0) {
      const a = Math.atan2(rPos.getZ(i), rPos.getX(i));
      const h = 3.5 + Math.sin(a * 5) * 2.2 + Math.cos(a * 11 + 1.2) * 1.4;
      rPos.setY(i, h);
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x6f847b,
    roughness: 0.95,
    side: THREE.BackSide,
  });
  const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridge.position.y = 1.8;
  root.add(ridge);
  disposables.push(ridgeGeo, ridgeMat);

  // 2. Calibrated Morning Natural Lighting (max 1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(0xcbe2f0, 0x454d38, 0.78);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffeacc, 1.92);
  sunLight.position.set(12, 13, -19);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 48;
    sunLight.shadow.camera.left = -15;
    sunLight.shadow.camera.right = 15;
    sunLight.shadow.camera.top = 15;
    sunLight.shadow.camera.bottom = -15;
    sunLight.shadow.bias = -0.0005;
  }
  root.add(sunLight);

  const courtyardBounce = new THREE.PointLight(0xfff1d6, 0.45, 9);
  courtyardBounce.position.set(0, 1.2, -1.6);
  root.add(courtyardBounce);

  // 3. Natural Meadow Turf Terrain (Photorealistic photographic scan)
  const terrainGeo = new THREE.PlaneGeometry(118, 118, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.meadowAlbedo,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = !isSoftwareGl;
  root.add(terrain);
  disposables.push(terrainGeo, terrainMat);

  // 4. Aged Travertine Flagstone Courtyard Plaza & Stepping Path
  const plazaGeo = new THREE.CylinderGeometry(3.52, 3.68, 0.06, 56);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stonePathAlbedo,
    roughness: 0.86,
    metalness: 0.02,
  });
  const plaza = new THREE.Mesh(plazaGeo, stoneMat);
  plaza.position.set(0, 0.02, 0);
  plaza.receiveShadow = !isSoftwareGl;
  root.add(plaza);

  const pathGeo = new THREE.BoxGeometry(1.55, 0.055, 3.4);
  const path = new THREE.Mesh(pathGeo, stoneMat);
  path.position.set(0, 0.022, -3.55);
  path.receiveShadow = !isSoftwareGl;
  root.add(path);

  // Carved natural limestone perimeter curb
  const curbGeo = new THREE.TorusGeometry(3.58, 0.11, 12, 60);
  const carvedLimestoneMat = new THREE.MeshStandardMaterial({
    map: textures.stonePathAlbedo,
    color: 0xd9d2c5,
    roughness: 0.84,
  });
  const curb = new THREE.Mesh(curbGeo, carvedLimestoneMat);
  curb.rotation.x = Math.PI / 2;
  curb.position.y = 0.05;
  curb.receiveShadow = !isSoftwareGl;
  root.add(curb);
  disposables.push(plazaGeo, pathGeo, curbGeo, stoneMat, carvedLimestoneMat);

  // 5. Architectural Oiled-Teak Pergola Pavilion & Climbing Foliage
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    roughness: 0.78,
    metalness: 0.02,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26292b,
    roughness: 0.52,
    metalness: 0.75,
  });

  const pillarGeo = new THREE.BoxGeometry(0.17, 2.58, 0.17);
  const baseStoneGeo = new THREE.BoxGeometry(0.32, 0.28, 0.32);
  const bracketGeo = new THREE.BoxGeometry(0.06, 0.34, 0.06);

  [-1.78, 1.78].forEach((px) => {
    const base = new THREE.Mesh(baseStoneGeo, carvedLimestoneMat);
    base.position.set(px, 0.14, -1.78);
    base.castShadow = !isSoftwareGl;
    root.add(base);

    const pillar = new THREE.Mesh(pillarGeo, woodMat);
    pillar.position.set(px, 1.42, -1.78);
    pillar.castShadow = !isSoftwareGl;
    root.add(pillar);

    // Wrought-iron diagonal corner brace
    const brace = new THREE.Mesh(bracketGeo, ironMat);
    brace.position.set(px + (px < 0 ? 0.16 : -0.16), 2.48, -1.78);
    brace.rotation.z = px < 0 ? -Math.PI * 0.25 : Math.PI * 0.25;
    root.add(brace);
  });

  const crossBeamGeo = new THREE.BoxGeometry(4.02, 0.18, 0.24);
  const crossBeam = new THREE.Mesh(crossBeamGeo, woodMat);
  crossBeam.position.set(0, 2.72, -1.78);
  crossBeam.castShadow = !isSoftwareGl;
  root.add(crossBeam);

  const rafterGeo = new THREE.BoxGeometry(0.08, 0.1, 0.84);
  for (let i = -3; i <= 3; i++) {
    const rafter = new THREE.Mesh(rafterGeo, woodMat);
    rafter.position.set(i * 0.54, 2.84, -1.78);
    root.add(rafter);
  }

  // Alpha-cutout climbing ivy clusters on pergola pillars & beam
  const foliageCardGeo = new THREE.PlaneGeometry(0.62, 0.62);
  const foliageCardMat = new THREE.MeshStandardMaterial({
    map: textures.foliageClusterTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });

  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = i / 22;
    const lx = side * (1.76 - t * 0.28) + (seeded(i, 1) - 0.5) * 0.22;
    const ly = 0.72 + t * 2.1;
    const lz = -1.78 + (seeded(i, 2) - 0.5) * 0.22;

    const card = new THREE.Mesh(foliageCardGeo, foliageCardMat);
    card.position.set(lx, ly, lz);
    card.rotation.set(
      (seeded(i, 3) - 0.5) * 0.8,
      seeded(i, 4) * Math.PI,
      (seeded(i, 5) - 0.5) * 0.6,
    );
    card.scale.setScalar(0.65 + seeded(i, 6) * 0.45);
    root.add(card);
  }

  disposables.push(
    woodMat,
    ironMat,
    pillarGeo,
    baseStoneGeo,
    bracketGeo,
    crossBeamGeo,
    rafterGeo,
    foliageCardGeo,
    foliageCardMat,
  );

  // Banner mount hanging cleanly from pergola center (above reach space)
  const bannerMount = new THREE.Group();
  bannerMount.position.set(0, 2.38, -1.7);
  root.add(bannerMount);

  // 6. Carved Limestone 3-Tier Courtyard Fountain with Realistic Shader Water (z = -5.2)
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(0, 0, -5.2);
  root.add(fountainGroup);

  const basinPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.26, 0.0),
    new THREE.Vector2(1.32, 0.4),
    new THREE.Vector2(1.18, 0.44),
    new THREE.Vector2(1.12, 0.2),
    new THREE.Vector2(0.28, 0.2),
    new THREE.Vector2(0.24, 0.94),
    new THREE.Vector2(0.7, 1.0),
    new THREE.Vector2(0.66, 1.1),
    new THREE.Vector2(0.14, 1.08),
    new THREE.Vector2(0.11, 1.52),
    new THREE.Vector2(0.0, 1.56),
  ];
  const fountainGeo = new THREE.LatheGeometry(basinPoints, 32);
  const fountainMesh = new THREE.Mesh(fountainGeo, carvedLimestoneMat);
  fountainMesh.castShadow = !isSoftwareGl;
  fountainMesh.receiveShadow = !isSoftwareGl;
  fountainGroup.add(fountainMesh);

  // Custom GLSL Natural Reflective Water Disk (deep slate-teal + concentric ripples + sun glint)
  const waterGeo = new THREE.CircleGeometry(1.14, 40);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float wave = sin(r * 26.0 - uTime * 3.4) * 0.5 + sin(p.x * 18.0 + p.y * 14.0 + uTime * 2.1) * 0.25;
        vec3 deepWater = vec3(0.07, 0.21, 0.22);
        vec3 skyReflect = vec3(0.52, 0.66, 0.72);
        float fresnel = smoothstep(0.15, 1.0, r) * 0.45 + 0.22;
        vec3 col = mix(deepWater, skyReflect, fresnel);
        float glint = smoothstep(0.68, 0.92, wave) * 0.22;
        col += vec3(0.95, 0.92, 0.80) * glint;
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.34;
  fountainGroup.add(waterMesh);

  // Subtle fine water droplet arcs
  const dropCount = 84;
  const dropPositions = new Float32Array(dropCount * 3);
  const dropPhases = new Float32Array(dropCount);
  const dropAngles = new Float32Array(dropCount);
  for (let i = 0; i < dropCount; i++) {
    dropPhases[i] = seeded(i, 7);
    dropAngles[i] = seeded(i, 8) * Math.PI * 2;
  }
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPositions, 3));
  const dropMat = new THREE.PointsMaterial({
    color: 0xe6eff2,
    size: 0.042,
    transparent: true,
    opacity: 0.48,
  });
  fountainGroup.add(new THREE.Points(dropGeo, dropMat));
  disposables.push(fountainGeo, waterGeo, waterMat, dropGeo, dropMat);

  // 7. Carved Stone & Teak Garden Benches
  const benchLegGeo = new THREE.BoxGeometry(0.14, 0.42, 0.46);
  const benchSeatGeo = new THREE.BoxGeometry(1.42, 0.08, 0.5);
  [
    { x: -3.0, z: 0.45, ry: Math.PI * 0.44 },
    { x: 3.0, z: 0.45, ry: -Math.PI * 0.44 },
  ].forEach((b) => {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = b.ry;
    const legL = new THREE.Mesh(benchLegGeo, carvedLimestoneMat);
    legL.position.set(-0.54, 0.21, 0);
    const legR = new THREE.Mesh(benchLegGeo, carvedLimestoneMat);
    legR.position.set(0.54, 0.21, 0);
    const seat = new THREE.Mesh(benchSeatGeo, woodMat);
    seat.position.set(0, 0.44, 0);
    g.add(legL, legR, seat);
    root.add(g);
  });
  disposables.push(benchLegGeo, benchSeatGeo);

  // 8. Instanced Botanical Grass & Wildflower Meadow Tufts (180 crossed alpha-cutout cards)
  const tuftCount = 180;
  const tuftGeo = new THREE.PlaneGeometry(0.68, 0.56);
  tuftGeo.translate(0, 0.26, 0);
  const tuftMat = new THREE.MeshStandardMaterial({
    map: textures.meadowTuftTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  const tuftMeshA = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const tuftMeshB = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);

  const tuftData: Array<{ x: number; y: number; z: number; scale: number; phase: number; rot: number }> = [];
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < tuftCount; i++) {
    const angle = seeded(i, 11) * Math.PI * 2;
    const dist = 3.9 + seeded(i, 12) * 15.5;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = groundHeightAt(x, z);
    const scale = 0.72 + seeded(i, 13) * 0.65;
    const phase = seeded(i, 14) * Math.PI * 2;
    const rot = seeded(i, 15) * Math.PI;
    tuftData.push({ x, y, z, scale, phase, rot });

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    tuftMeshA.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, rot + Math.PI * 0.5, 0);
    dummy.updateMatrix();
    tuftMeshB.setMatrixAt(i, dummy.matrix);
  }
  tuftMeshA.instanceMatrix.needsUpdate = true;
  tuftMeshB.instanceMatrix.needsUpdate = true;
  tuftMeshA.computeBoundingSphere();
  tuftMeshB.computeBoundingSphere();
  root.add(tuftMeshA, tuftMeshB);
  disposables.push(tuftGeo, tuftMat);

  // 9. Multi-Branch Organic Estate Trees & Slender Mediterranean Cypresses (Zero ConeGeometry)
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.barkAlbedo,
    roughness: 0.92,
  });
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 2.5, 10);
  trunkGeo.translate(0, 1.25, 0);
  const branchGeo = new THREE.CylinderGeometry(0.06, 0.12, 1.55, 8);
  branchGeo.translate(0, 0.77, 0);

  const canopyCardGeo = new THREE.PlaneGeometry(2.35, 2.35);
  const canopyCardMat = new THREE.MeshStandardMaterial({
    map: textures.foliageClusterTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.82,
  });

  const estateTreeCount = 34;
  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, estateTreeCount);
  const branches = new THREE.InstancedMesh(branchGeo, barkMat, estateTreeCount * 3);
  const canopyCards = new THREE.InstancedMesh(canopyCardGeo, canopyCardMat, estateTreeCount * 6);
  if (!isSoftwareGl) {
    trunks.castShadow = true;
    canopyCards.castShadow = true;
  }

  const foliageTints = [0x92ad78, 0x7c9c64, 0xa8be88, 0x6b8c58];
  let bIdx = 0;
  let cIdx = 0;

  for (let i = 0; i < estateTreeCount; i++) {
    const angle = (i / estateTreeCount) * Math.PI * 2 + (seeded(i, 21) - 0.5) * 0.16;
    const radius = 11.2 + seeded(i, 22) * 16.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z) - 0.18;
    const sc = 0.85 + seeded(i, 23) * 0.75;
    const yaw = seeded(i, 24) * Math.PI * 2;

    dummy.position.set(x, y, z);
    dummy.rotation.set((seeded(i, 25) - 0.5) * 0.06, yaw, (seeded(i, 26) - 0.5) * 0.06);
    dummy.scale.set(sc, sc * (0.92 + seeded(i, 27) * 0.25), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    // 3 diverging upper limbs
    for (let br = 0; br < 3; br++) {
      const ba = yaw + (br / 3) * Math.PI * 2;
      dummy.position.set(x, y + 2.05 * sc, z);
      dummy.rotation.set(Math.cos(ba) * 0.52, ba, Math.sin(ba) * 0.52);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      branches.setMatrixAt(bIdx++, dummy.matrix);
    }

    // 6 overlapping crossed foliage cards per tree canopy
    for (let cf = 0; cf < 6; cf++) {
      const ca = yaw + (cf / 6) * Math.PI * 2;
      const ox = Math.cos(ca) * 0.68 * sc;
      const oz = Math.sin(ca) * 0.68 * sc;
      const oy = (2.75 + (cf % 3) * 0.52) * sc;
      dummy.position.set(x + ox, y + oy, z + oz);
      dummy.rotation.set(
        (seeded(i * 6 + cf, 41) - 0.5) * 0.7,
        ca + 0.5,
        (seeded(i * 6 + cf, 42) - 0.5) * 0.5,
      );
      dummy.scale.setScalar(sc * (0.85 + seeded(i * 6 + cf, 43) * 0.4));
      dummy.updateMatrix();
      canopyCards.setMatrixAt(cIdx, dummy.matrix);

      tmpColor.setHex(foliageTints[(i + cf) % foliageTints.length]);
      canopyCards.setColorAt(cIdx, tmpColor);
      cIdx++;
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  branches.instanceMatrix.needsUpdate = true;
  canopyCards.instanceMatrix.needsUpdate = true;
  if (canopyCards.instanceColor) canopyCards.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  branches.computeBoundingSphere();
  canopyCards.computeBoundingSphere();
  root.add(trunks, branches, canopyCards);
  disposables.push(trunkGeo, branchGeo, barkMat, canopyCardGeo, canopyCardMat);

  // 10. Drifting Morning Sunlight Pollen / Dust Motes (subtle warm realism)
  const pollenCount = 72;
  const pollenPos = new Float32Array(pollenCount * 3);
  const pollenOrigins = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    const ang = seeded(i, 31) * Math.PI * 2;
    const rad = 0.7 + seeded(i, 32) * 5.8;
    const px = Math.cos(ang) * rad;
    const py = 0.5 + seeded(i, 33) * 2.4;
    const pz = Math.sin(ang) * rad - 0.6;
    pollenPos[i * 3] = px;
    pollenPos[i * 3 + 1] = py;
    pollenPos[i * 3 + 2] = pz;
    pollenOrigins[i * 3] = px;
    pollenOrigins[i * 3 + 1] = py;
    pollenOrigins[i * 3 + 2] = pz;
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
  const pollenMat = new THREE.PointsMaterial({
    map: textures.pollenSprite,
    size: 0.052,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  root.add(new THREE.Points(pollenGeo, pollenMat));
  disposables.push(pollenGeo, pollenMat);

  return {
    root,
    bannerMount,
    update: (elapsed: number, _dt: number) => {
      waterMat.uniforms.uTime.value = elapsed;

      // Animate fountain water spray droplets
      const dp = dropGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dropCount; i++) {
        const life = (elapsed * 0.72 + dropPhases[i]) % 1;
        const ang = dropAngles[i];
        const radius = 0.03 + life * 0.64;
        const y = 1.52 + life * 0.85 - life * life * 2.05;
        dp.setXYZ(i, Math.cos(ang) * radius, Math.max(0.36, y), Math.sin(ang) * radius);
      }
      dp.needsUpdate = true;

      // Gentle breeze sway on meadow grass & wildflower tufts
      for (let i = 0; i < tuftCount; i++) {
        const f = tuftData[i];
        const sway = Math.sin(elapsed * 1.35 + f.phase) * 0.085;
        dummy.position.set(f.x, f.y, f.z);
        dummy.rotation.set(sway, f.rot, sway * 0.5);
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        tuftMeshA.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(sway * 0.5, f.rot + Math.PI * 0.5, -sway);
        dummy.updateMatrix();
        tuftMeshB.setMatrixAt(i, dummy.matrix);
      }
      tuftMeshA.instanceMatrix.needsUpdate = true;
      tuftMeshB.instanceMatrix.needsUpdate = true;

      // Subtle floating sunlit pollen motes
      const pp = pollenGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pollenCount; i++) {
        const ox = pollenOrigins[i * 3];
        const oy = pollenOrigins[i * 3 + 1];
        const oz = pollenOrigins[i * 3 + 2];
        pp.setXYZ(
          i,
          ox + Math.sin(elapsed * 0.35 + i) * 0.24,
          oy + Math.sin(elapsed * 0.52 + i * 1.3) * 0.14,
          oz + Math.cos(elapsed * 0.31 + i * 0.7) * 0.24,
        );
      }
      pp.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(root);
      scene.environment = null;
      disposables.forEach((d) => d.dispose());
    },
  };
}
