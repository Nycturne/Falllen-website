import * as THREE from "three";
import {
  BLOOD_MOON_FRAGMENT,
  BLOOD_MOON_VERTEX,
  MOON_CORONA_FRAGMENT,
  MOON_CORONA_VERTEX,
  SKY_STORM_FRAGMENT,
  SKY_STORM_VERTEX,
} from "./shaders";

export interface GothicEnvironment {
  group: THREE.Group;
  moonUniforms: { uTime: { value: number }; uOpacity: { value: number }; uPulse: { value: number } };
  coronaUniforms: { uTime: { value: number }; uOpacity: { value: number }; uPulse: { value: number } };
  skyUniforms: { uTime: { value: number }; uOpacity: { value: number }; uFlash: { value: number } };
  triggerLightning: (intensity?: number) => void;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255, 190, 170, 1)");
  grad.addColorStop(0.28, "rgba(235, 35, 55, 0.78)");
  grad.addColorStop(1, "rgba(180, 10, 25, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFogTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(105, 18, 28, 0.28)");
  grad.addColorStop(0.45, "rgba(38, 12, 18, 0.16)");
  grad.addColorStop(1, "rgba(8, 4, 8, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildGothicPillar(height: number, broken: boolean): THREE.Group {
  const pillar = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a10,
    roughness: 0.92,
    metalness: 0.08,
  });

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, height, 8),
    stoneMat,
  );
  shaft.position.y = height / 2;
  pillar.add(shaft);

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.15), stoneMat);
  base.position.y = 0.25;
  pillar.add(base);

  if (broken) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.2, 6), stoneMat);
    shard.position.set(0.05, height + 0.32, 0);
    shard.rotation.z = 0.24;
    pillar.add(shard);
  } else {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.05), stoneMat);
    cap.position.y = height + 0.1;
    pillar.add(cap);
  }

  return pillar;
}

export function createGothicEnvironment(isMobile: boolean): GothicEnvironment {
  const group = new THREE.Group();

  // 1. Stormy dark-fantasy sky dome plane
  const skyUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uFlash: { value: 0 },
  };
  const skyGeo = new THREE.PlaneGeometry(110, 62);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_STORM_VERTEX,
    fragmentShader: SKY_STORM_FRAGMENT,
    uniforms: skyUniforms,
    transparent: true,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 3, -38);
  group.add(skyMesh);

  // 2. Gigantic Blood-Red Moon & Corona
  const moonUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPulse: { value: 0 },
  };
  const moonGeo = new THREE.CircleGeometry(10.8, 96);
  const moonMat = new THREE.ShaderMaterial({
    vertexShader: BLOOD_MOON_VERTEX,
    fragmentShader: BLOOD_MOON_FRAGMENT,
    uniforms: moonUniforms,
    transparent: true,
    depthWrite: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(0, 4.4, -30);
  group.add(moonMesh);

  const coronaUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPulse: { value: 0 },
  };
  const coronaGeo = new THREE.PlaneGeometry(34, 34);
  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: MOON_CORONA_VERTEX,
    fragmentShader: MOON_CORONA_FRAGMENT,
    uniforms: coronaUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.position.set(0, 4.4, -31);
  group.add(coronaMesh);

  // 3. Distant jagged mountain ridges
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x07060a,
    roughness: 0.96,
    metalness: 0.04,
  });
  const ridgeConfigs = [
    { z: -24, y: -5.8, scaleX: 1.0, heightBase: 5.5, count: 14 },
    { z: -17, y: -6.8, scaleX: 0.85, heightBase: 4.4, count: 16 },
  ];
  for (const cfg of ridgeConfigs) {
    for (let i = 0; i < cfg.count; i++) {
      const x = (i - cfg.count / 2) * 3.8 * cfg.scaleX + Math.sin(i * 4.3) * 1.1;
      const distCenter = Math.abs(x);
      // Dip slightly in the center so the blood moon & angel stand clear
      const h = cfg.heightBase + Math.min(5.2, distCenter * 0.28) + Math.abs(Math.cos(i * 2.1)) * 2.6;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6 + (i % 3) * 0.9, h, 5), mountainMat);
      cone.position.set(x, cfg.y + h / 2 - 2.6, cfg.z - (i % 2) * 1.4);
      cone.rotation.y = i * 0.9;
      group.add(cone);
    }
  }

  // 4. Ruined gothic arches & shattered cathedral pillars
  const ruinsGroup = new THREE.Group();
  const pillarPositions = [
    { x: -10.5, z: -8, h: 9.2, broken: false },
    { x: -7.4, z: -9.5, h: 6.4, broken: true },
    { x: -5.2, z: -6.8, h: 5.0, broken: true },
    { x: 10.6, z: -8.2, h: 9.5, broken: false },
    { x: 7.5, z: -9.6, h: 6.1, broken: true },
    { x: 5.4, z: -6.6, h: 4.8, broken: true },
    { x: -14.2, z: -13, h: 12.2, broken: false },
    { x: 14.0, z: -13.2, h: 11.8, broken: true },
  ];
  for (const p of pillarPositions) {
    const pillar = buildGothicPillar(p.h, p.broken);
    pillar.position.set(p.x, -7.2, p.z);
    ruinsGroup.add(pillar);
  }

  // Broken gothic arches spanning outer ruins
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x09080e,
    roughness: 0.9,
    metalness: 0.1,
  });
  for (const side of [-1, 1]) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.35, 8, 24, Math.PI * 0.78),
      archMat,
    );
    arch.position.set(side * 10.8, 1.4, -10.5);
    arch.rotation.z = side > 0 ? Math.PI * 0.22 : 0.1;
    ruinsGroup.add(arch);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6.2, 4), archMat);
    spire.position.set(side * 14.1, 6.8, -13.2);
    ruinsGroup.add(spire);
  }
  group.add(ruinsGroup);

  // Dark ruined ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 42),
    new THREE.MeshStandardMaterial({ color: 0x060508, roughness: 0.95, metalness: 0.08 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -6.9, -12);
  group.add(ground);

  // 5. Drifting volumetric ground fog sprites
  const fogTex = createFogTexture();
  const fogPlanes: Array<{ mesh: THREE.Mesh; speed: number; baseX: number }> = [];
  const fogCount = isMobile ? 8 : 16;
  for (let i = 0; i < fogCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: fogTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const w = 14 + (i % 4) * 5;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.45), mat);
    const baseX = (i - fogCount / 2) * 3.1;
    mesh.position.set(baseX, -4.6 + (i % 3) * 1.15, -13 + (i % 5) * 2.1);
    fogPlanes.push({ mesh, speed: 0.25 + (i % 4) * 0.12, baseX });
    group.add(mesh);
  }

  // 6. Rising crimson embers / glowing ash particles
  const emberCount = isMobile ? 110 : 280;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSpeeds = new Float32Array(emberCount);
  const emberPhases = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberPositions[i * 3] = (Math.random() - 0.5) * 34;
    emberPositions[i * 3 + 1] = -7 + Math.random() * 19;
    emberPositions[i * 3 + 2] = -18 + Math.random() * 20;
    emberSpeeds[i] = 0.5 + Math.random() * 1.8;
    emberPhases[i] = Math.random() * Math.PI * 2;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPositions, 3));
  const glowTex = createSoftGlowTexture();
  const emberMat = new THREE.PointsMaterial({
    map: glowTex,
    size: isMobile ? 0.28 : 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xff3b42,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // 7. Procedural branching Crimson Lightning bolts
  const lightningGroup = new THREE.Group();
  group.add(lightningGroup);
  let activeBolts: Array<{ lines: THREE.Line[]; life: number; maxLife: number }> = [];
  let flashLevel = 0;
  let nextBoltTimer = 1.1;

  function makeBoltPoints(start: THREE.Vector3, end: THREE.Vector3, segments: number, jitter: number): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [start.clone()];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      p.x += (Math.random() - 0.5) * jitter;
      p.y += (Math.random() - 0.5) * jitter * 0.4;
      pts.push(p);
    }
    pts.push(end.clone());
    return pts;
  }

  function triggerLightning(intensity = 1.0): void {
    const side = Math.random() > 0.5 ? 1 : -1;
    const startX = side * (4 + Math.random() * 11);
    const start = new THREE.Vector3(startX, 16, -18 - Math.random() * 8);
    const end = new THREE.Vector3(startX + (Math.random() - 0.5) * 6, -5, -18 - Math.random() * 5);

    const lines: THREE.Line[] = [];
    const mainPts = makeBoltPoints(start, end, 12, 2.2);
    const mainMat = new THREE.LineBasicMaterial({
      color: 0xff2b45,
      transparent: true,
      opacity: Math.min(1, 0.95 * intensity),
      blending: THREE.AdditiveBlending,
    });
    const mainLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(mainPts), mainMat);
    lightningGroup.add(mainLine);
    lines.push(mainLine);

    // Secondary forks
    for (let b = 0; b < 2; b++) {
      const forkStart = mainPts[3 + b * 3];
      if (!forkStart) continue;
      const forkEnd = forkStart.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, -4 - Math.random() * 3, 0));
      const forkMat = new THREE.LineBasicMaterial({
        color: 0xdc143c,
        transparent: true,
        opacity: Math.min(1, 0.72 * intensity),
        blending: THREE.AdditiveBlending,
      });
      const forkLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(makeBoltPoints(forkStart, forkEnd, 6, 1.3)),
        forkMat,
      );
      lightningGroup.add(forkLine);
      lines.push(forkLine);
    }

    activeBolts.push({ lines, life: 0, maxLife: 0.24 });
    flashLevel = Math.max(flashLevel, 0.95 * intensity);
  }

  function update(elapsed: number, dt: number): void {
    moonUniforms.uTime.value = elapsed;
    coronaUniforms.uTime.value = elapsed;
    skyUniforms.uTime.value = elapsed;

    // Gentle fog drift
    for (const f of fogPlanes) {
      f.mesh.position.x = f.baseX + Math.sin(elapsed * 0.22 * f.speed + f.baseX) * 2.4;
    }

    // Rising embers
    const pos = emberGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < emberCount; i++) {
      let y = pos.getY(i) + emberSpeeds[i] * dt;
      const x = pos.getX(i) + Math.sin(elapsed * 1.4 + emberPhases[i]) * dt * 0.4;
      if (y > 13) y = -7;
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;

    // Lightning lifecycle
    nextBoltTimer -= dt;
    if (nextBoltTimer <= 0 && skyUniforms.uOpacity.value > 0.35) {
      triggerLightning(0.65 + Math.random() * 0.45);
      nextBoltTimer = 1.6 + Math.random() * 2.8;
    }

    flashLevel = Math.max(0, flashLevel - dt * 3.8);
    skyUniforms.uFlash.value = flashLevel;

    const kept: typeof activeBolts = [];
    for (const bolt of activeBolts) {
      bolt.life += dt;
      const remain = 1 - bolt.life / bolt.maxLife;
      if (remain <= 0) {
        for (const l of bolt.lines) {
          lightningGroup.remove(l);
          l.geometry.dispose();
          (l.material as THREE.Material).dispose();
        }
      } else {
        for (const l of bolt.lines) {
          (l.material as THREE.LineBasicMaterial).opacity = remain;
        }
        kept.push(bolt);
      }
    }
    activeBolts = kept;
  }

  function dispose(): void {
    fogTex.dispose();
    glowTex.dispose();
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }

  return {
    group,
    moonUniforms,
    coronaUniforms,
    skyUniforms,
    triggerLightning,
    update,
    dispose,
  };
}
