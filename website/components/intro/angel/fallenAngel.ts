import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ROBE_FRAGMENT, ROBE_VERTEX } from "./shaders";

export interface FallenAngelRig {
  root: THREE.Group;
  feathers: THREE.InstancedMesh;
  robeUniforms: {
    uTime: { value: number };
    uWind: { value: number };
    uRimPower: { value: number };
    uFlash: { value: number };
  };
  setState: (state: AngelAnimState) => void;
  burstFeathers: (strength: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export interface AngelAnimState {
  visibility: number;
  descentY: number;
  wingSpread: number; // 0 = folded, 1 = full majestic span, 1.35 = hyper spread
  wingSweep: number;  // 0 = neutral, 1 = violent sweep forward toward camera
  eyeGlow: number;
  auraIntensity: number;
  wind: number;
  flash: number;
}

/**
 * Curved tapered feather blade geometry with subtle camber and organic tip.
 * Used both for 420+ articulated wing feathers and 900+ falling/bursting feathers.
 */
function createFeatherGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.06, 0.25, 0.085, 0.62, 0.032, 0.92);
  shape.quadraticCurveTo(0.0, 1.0, -0.015, 0.97);
  shape.bezierCurveTo(-0.075, 0.66, -0.06, 0.25, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 7);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Realistic longitudinal arch & slight cup curvature so crimson rim lights catch every blade
    const arch = Math.sin(y * Math.PI * 0.95) * -0.085;
    const cup = -(x * x) * 1.4;
    pos.setZ(i, arch + cup);
  }
  geo.computeVertexNormals();
  return geo;
}

interface WingFeatherMeta {
  side: -1 | 1;
  tier: "primary" | "secondary" | "covert";
  index: number;
  ratio: number;
  baseLen: number;
  baseWidth: number;
  phase: number;
}

interface FallingFeather {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  phase: number;
}

/**
 * Builds an articulated gothic Fallen Angel with:
 * - Sculpted hooded obsidian silhouette & layered armor mantle (NO samurai, NO katana)
 * - Two glowing crimson eyes beneath deep cowl shadow
 * - Hierarchical 3-bone wings carrying 420+ individually fluttering curved 3D feathers
 * - Flowing tattered robes with custom GLSL wind & crimson rim shader
 * - Seamless drop-in override hook: if `public/assets/models/fallen-angel.glb` exists,
 *   it loads and attaches the rigged GLB model automatically.
 */
export function createFallenAngel(isMobile: boolean): FallenAngelRig {
  const root = new THREE.Group();
  root.position.set(0, 7.2, -7.2);

  const featherGeo = createFeatherGeometry();
  const wingFeatherMat = new THREE.MeshStandardMaterial({
    color: 0x09080d,
    roughness: 0.48,
    metalness: 0.62,
    emissive: 0x160205,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });

  const fallingFeatherMat = new THREE.MeshStandardMaterial({
    color: 0x0b090f,
    roughness: 0.55,
    metalness: 0.52,
    emissive: 0x180206,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide,
  });

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x101016,
    roughness: 0.34,
    metalness: 0.88,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x26090e,
    roughness: 0.3,
    metalness: 0.92,
    emissive: 0x3b040b,
    emissiveIntensity: 0.35,
  });

  const robeUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.5 },
    uRimPower: { value: 0.85 },
    uFlash: { value: 0 },
  };
  const robeMat = new THREE.ShaderMaterial({
    vertexShader: ROBE_VERTEX,
    fragmentShader: ROBE_FRAGMENT,
    uniforms: robeUniforms,
    side: THREE.DoubleSide,
  });

  // ── 1. Sculpted Gothic Silhouette Core (hidden/replaced if external GLB loads) ──
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Tapered armored torso (clean dark gothic hourglass)
  const torsoPts = [
    new THREE.Vector2(0.0, -0.8),
    new THREE.Vector2(0.46, -0.55),
    new THREE.Vector2(0.40, 0.2),
    new THREE.Vector2(0.68, 0.92),
    new THREE.Vector2(0.76, 1.32),
    new THREE.Vector2(0.32, 1.62),
    new THREE.Vector2(0.24, 1.88),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 14), armorMat);
  torso.scale.set(1.06, 1.0, 0.62);
  torso.position.y = 0.0;
  bodyGroup.add(torso);

  // Gothic chest crest & sharp pauldrons
  const breastplate = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 6), darkTrimMat);
  breastplate.position.set(0, 0.95, 0.24);
  breastplate.rotation.x = Math.PI;
  breastplate.scale.set(1.0, 1.0, 0.48);
  bodyGroup.add(breastplate);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10, 0, Math.PI * 1.4, 0, Math.PI * 0.62), armorMat);
    pauldron.position.set(side * 0.86, 1.34, 0.02);
    pauldron.rotation.z = side * -0.55;
    bodyGroup.add(pauldron);

    const pauldronSpike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.92, 5), darkTrimMat);
    pauldronSpike.position.set(side * 1.08, 1.66, -0.05);
    pauldronSpike.rotation.z = side * -0.78;
    bodyGroup.add(pauldronSpike);
  }

  // Deep shadowy hood obscuring the face for dark-fantasy mystery
  const hoodGeo = new THREE.ConeGeometry(0.56, 1.18, 12);
  const hood = new THREE.Mesh(hoodGeo, robeMat);
  hood.position.set(0, 2.22, -0.02);
  hood.rotation.x = 0.16;
  hood.scale.set(0.95, 1.0, 1.08);
  bodyGroup.add(hood);

  // Pitch-black face void inside hood
  const voidFace = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x020103 }),
  );
  voidFace.position.set(0, 2.02, 0.11);
  bodyGroup.add(voidFace);

  // Glowing crimson eyes peeking from shadow
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xff1e32,
    transparent: true,
    opacity: 0,
  });
  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.11, 2.04, 0.40);
    eye.scale.set(1.5, 0.58, 0.65);
    eye.rotation.z = side * -0.18;
    bodyGroup.add(eye);
  }

  // Shattered dark halo / crimson aura crown behind head
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xdc143c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.85, 48, 1, 0.25, Math.PI * 1.5), haloMat);
  halo.position.set(0, 2.22, -0.42);
  bodyGroup.add(halo);

  // Flowing tattered cape & lower gothic robes
  const cloakGeo = new THREE.PlaneGeometry(3.4, 5.8, 18, 24);
  const cloak = new THREE.Mesh(cloakGeo, robeMat);
  cloak.position.set(0, -1.2, -0.52);
  bodyGroup.add(cloak);

  const skirtLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.4, 8, 14), robeMat);
  skirtLeft.position.set(-0.55, -1.9, 0.18);
  skirtLeft.rotation.y = 0.28;
  bodyGroup.add(skirtLeft);

  const skirtRight = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.4, 8, 14), robeMat);
  skirtRight.position.set(0.55, -1.9, 0.18);
  skirtRight.rotation.y = -0.28;
  bodyGroup.add(skirtRight);

  // Arms descending in commanding stance
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 1.35, 8), armorMat);
    upperArm.position.set(side * 0.92, 0.52, 0.08);
    upperArm.rotation.z = side * 0.34;
    bodyGroup.add(upperArm);

    const gauntlet = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.1, 6), darkTrimMat);
    gauntlet.position.set(side * 1.24, -0.42, 0.22);
    gauntlet.rotation.z = Math.PI + side * 0.22;
    bodyGroup.add(gauntlet);
  }

  // Optional drop-in hook for a professionally rigged GLB Fallen Angel model
  let externalMixer: THREE.AnimationMixer | null = null;
  const loader = new GLTFLoader();
  loader.load(
    "/assets/models/fallen-angel.glb",
    (gltf) => {
      bodyGroup.visible = false;
      const model = gltf.scene;
      model.scale.setScalar(2.2);
      root.add(model);
      if (gltf.animations.length > 0) {
        externalMixer = new THREE.AnimationMixer(model);
        const action = externalMixer.clipAction(gltf.animations[0]);
        action.play();
      }
    },
    undefined,
    () => {
      // No external GLB present — use the procedural obsidian silhouette + articulated wings.
    },
  );

  // ── 2. Articulated Massive Black Wings (420+ individual curved 3D feathers) ──
  const primaryCount = isMobile ? 42 : 76;
  const secondaryCount = isMobile ? 38 : 68;
  const covertCount = isMobile ? 36 : 66;
  const perWing = primaryCount + secondaryCount + covertCount;
  const totalWingFeathers = perWing * 2;

  const wingFeathers = new THREE.InstancedMesh(featherGeo, wingFeatherMat, totalWingFeathers);
  wingFeathers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wingFeathers.frustumCulled = false;
  root.add(wingFeathers);

  const meta: WingFeatherMeta[] = [];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < primaryCount; i++) {
      const r = i / (primaryCount - 1);
      meta.push({
        side,
        tier: "primary",
        index: i,
        ratio: r,
        baseLen: 2.3 + Math.sin(r * Math.PI * 0.85) * 3.1 + r * 1.15,
        baseWidth: 1.9 + (1 - r) * 0.8,
        phase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < secondaryCount; i++) {
      const r = i / (secondaryCount - 1);
      meta.push({
        side,
        tier: "secondary",
        index: i,
        ratio: r,
        baseLen: 1.8 + Math.sin(r * Math.PI) * 1.65,
        baseWidth: 2.25,
        phase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < covertCount; i++) {
      const r = i / (covertCount - 1);
      meta.push({
        side,
        tier: "covert",
        index: i,
        ratio: r,
        baseLen: 1.15 + Math.sin(r * Math.PI) * 0.85,
        baseWidth: 2.6,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  // Subtle wing-bone silhouettes behind the feathers
  const wingSpineMat = armorMat.clone();
  const spineMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.16), wingSpineMat);
    spine.position.set(side * 2.0, 1.5, -0.42);
    root.add(spine);
    spineMeshes.push(spine);
  }

  // ── 3. Thousands of Tumbling 3D Black Feathers (falling & bursting) ──
  const fallingCount = isMobile ? 320 : 950;
  const feathers = new THREE.InstancedMesh(featherGeo, fallingFeatherMat, fallingCount);
  feathers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  feathers.frustumCulled = false;

  const fallingData: FallingFeather[] = [];
  for (let i = 0; i < fallingCount; i++) {
    fallingData.push({
      pos: new THREE.Vector3(
        (Math.random() - 0.5) * 32,
        -8 + Math.random() * 24,
        -15 + Math.random() * 22,
      ),
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.65,
        -(1.1 + Math.random() * 2.0),
        (Math.random() - 0.5) * 0.45,
      ),
      rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 2.0,
        (Math.random() - 0.5) * 1.8,
      ),
      scale: 0.32 + Math.random() * 0.62,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const state: AngelAnimState = {
    visibility: 0,
    descentY: 7.4,
    wingSpread: 0.14,
    wingSweep: 0,
    eyeGlow: 0,
    auraIntensity: 0,
    wind: 0.4,
    flash: 0,
  };

  const dummy = new THREE.Object3D();

  function setState(next: AngelAnimState): void {
    Object.assign(state, next);
  }

  function burstFeathers(strength: number): void {
    for (let i = 0; i < fallingCount; i++) {
      const f = fallingData[i];
      const angle = Math.random() * Math.PI * 2;
      const radial = (0.4 + Math.random() * 1.4) * strength;
      f.vel.x += Math.cos(angle) * radial * 5.2;
      f.vel.y += Math.sin(angle) * radial * 3.1 + 1.2 * strength;
      f.vel.z += (1.8 + Math.random() * 4.5) * strength;
      f.rotVel.multiplyScalar(1.6);
    }
  }

  function updateWings(elapsed: number): void {
    const spread = THREE.MathUtils.clamp(state.wingSpread, 0.05, 1.4);
    const sweep = THREE.MathUtils.clamp(state.wingSweep, 0, 1);

    for (let i = 0; i < totalWingFeathers; i++) {
      const m = meta[i];
      const s = m.side;
      const r = m.ratio;

      // Hierarchical 3-bone curve: arch upward dramatically as wings unfold
      const span = THREE.MathUtils.lerp(1.4, 9.6, spread);
      const xBase = s * (0.55 + Math.pow(r, 0.92) * span);
      const archLift =
        Math.sin(r * Math.PI * 0.88) * THREE.MathUtils.lerp(0.9, 4.1, spread) +
        (r > 0.55 ? (r - 0.55) * THREE.MathUtils.lerp(-1.2, 2.3, spread) : 0);

      let tierY = 0;
      let tierZ = 0;
      if (m.tier === "secondary") {
        tierY = -0.35 - r * 0.25;
        tierZ = 0.14;
      } else if (m.tier === "covert") {
        tierY = 0.18 + Math.sin(r * Math.PI) * 0.22;
        tierZ = 0.28;
      }

      // Dynamic wing sweep thrusts tips forward aggressively toward the camera lens
      const zSweep = -0.38 - Math.pow(r, 1.4) * THREE.MathUtils.lerp(0.8, 0.1, spread) + Math.pow(r, 1.15) * sweep * 6.8;
      const flutter =
        Math.sin(elapsed * (3.2 + state.wind * 2.5) + r * 6.5 + m.phase) *
        (0.06 + r * 0.14 + state.wind * 0.06);

      dummy.position.set(
        xBase * (1 - sweep * 0.22),
        1.25 + archLift + tierY - r * (1 - spread) * 2.6,
        zSweep + tierZ + flutter * 0.5,
      );

      // Fan feather blades outward along wing arc
      const fanAngle =
        s * (THREE.MathUtils.lerp(-0.18, -1.68, r) * (0.55 + spread * 0.55) - Math.PI * 0.12);
      const yaw = s * (THREE.MathUtils.lerp(0.55, 0.08, spread) - sweep * 0.65);
      dummy.rotation.set(
        Math.PI * 0.5 + flutter + sweep * 0.45,
        yaw,
        fanAngle + flutter * 0.65,
      );

      const scaleFactor = m.baseLen * (0.72 + spread * 0.48);
      dummy.scale.set(m.baseWidth, scaleFactor, 1.0);
      dummy.updateMatrix();
      wingFeathers.setMatrixAt(i, dummy.matrix);
    }

    wingFeathers.instanceMatrix.needsUpdate = true;

    // Wing bone spines follow upper arch
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const spine = spineMeshes[i];
      const len = THREE.MathUtils.lerp(1.5, 7.6, spread);
      spine.scale.set(len, 1, 1);
      spine.position.set(s * (0.55 + len * 0.45), 1.35 + spread * 2.1, -0.45 + sweep * 2.4);
      spine.rotation.z = s * THREE.MathUtils.lerp(-0.62, 0.42, spread);
      spine.rotation.y = s * -sweep * 0.48;
    }
  }

  function update(elapsed: number, dt: number): void {
    root.visible = state.visibility > 0.01;
    root.position.y = state.descentY + Math.sin(elapsed * 1.4) * 0.16;

    robeUniforms.uTime.value = elapsed;
    robeUniforms.uWind.value = state.wind;
    robeUniforms.uFlash.value = state.flash;

    eyeMat.opacity = state.eyeGlow;
    haloMat.opacity = state.auraIntensity * 0.85;
    halo.rotation.z = elapsed * 0.22;

    wingFeatherMat.emissiveIntensity = 0.22 + state.flash * 2.4 + state.auraIntensity * 0.4;
    darkTrimMat.emissiveIntensity = 0.35 + state.flash * 2.2;

    updateWings(elapsed);

    if (externalMixer) {
      externalMixer.update(dt);
    }

    // Update falling / bursting 3D black feathers
    for (let i = 0; i < fallingCount; i++) {
      const f = fallingData[i];
      f.pos.x += (f.vel.x + Math.sin(elapsed * 1.8 + f.phase) * 0.55) * dt;
      f.pos.y += f.vel.y * dt;
      f.pos.z += f.vel.z * dt;

      // Light air drag
      f.vel.x *= Math.pow(0.86, dt);
      f.vel.z *= Math.pow(0.88, dt);

      f.rot.x += f.rotVel.x * dt;
      f.rot.y += f.rotVel.y * dt;
      f.rot.z += f.rotVel.z * dt;

      // Recycle feathers smoothly back above frame
      if (f.pos.y < -9 || f.pos.z > 13 || Math.abs(f.pos.x) > 22) {
        f.pos.set(
          (Math.random() - 0.5) * 30,
          12 + Math.random() * 8,
          -14 + Math.random() * 19,
        );
        f.vel.set(
          (Math.random() - 0.5) * 0.65,
          -(1.1 + Math.random() * 2.1),
          (Math.random() - 0.5) * 0.45,
        );
      }

      dummy.position.copy(f.pos);
      dummy.rotation.copy(f.rot);
      dummy.scale.set(f.scale * 1.35, f.scale * 1.85, f.scale);
      dummy.updateMatrix();
      feathers.setMatrixAt(i, dummy.matrix);
    }
    feathers.instanceMatrix.needsUpdate = true;
  }

  function dispose(): void {
    featherGeo.dispose();
    wingFeatherMat.dispose();
    fallingFeatherMat.dispose();
    armorMat.dispose();
    darkTrimMat.dispose();
    robeMat.dispose();
    eyeMat.dispose();
    haloMat.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
  }

  return {
    root,
    feathers,
    robeUniforms,
    setState,
    burstFeathers,
    update,
    dispose,
  };
}
