import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import type {ColorThemePalette} from './constants';
import {createSeededRandom} from './utils';

function createProceduralMarbleFloor(
  baseHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rng = createSeededRandom(4207);
  // Subtle checkered marble slabs
  const tiles = 4;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      if ((r + c) % 2 === 1) {
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.42;
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Fine marble veining
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 36; i++) {
    ctx.beginPath();
    let x = rng() * size;
    let y = rng() * size;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rng() - 0.5) * 90;
      y += (rng() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Grout seams
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createBoardCoordFrameTexture(
  frameHex: string,
  trimHex: string,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = frameHex;
  ctx.fillRect(0, 0, size, size);

  // Outer decorative border line
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // Inner metallic border right around the 8x8 playing grid (0.5/9 = 5.55% inset)
  const boardInset = (0.5 / 9.0) * size;
  const boardSpan = (8.0 / 9.0) * size;
  ctx.lineWidth = 6;
  ctx.strokeRect(boardInset - 4, boardInset - 4, boardSpan + 8, boardSpan + 8);

  // Crisp A-H and 1-8 coordinate labels on all four borders
  ctx.fillStyle = trimHex;
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const marginLow = (0.25 / 9.0) * size;
  const marginHigh = (8.75 / 9.0) * size;

  for (let i = 0; i < 8; i++) {
    const center = ((1.0 + i) / 9.0) * size;
    // South & North files (A-H)
    ctx.fillText(files[i], center, marginHigh);
    ctx.fillText(files[i], center, marginLow);
    // West & East ranks (8-1)
    ctx.fillText(ranks[i], marginLow, center);
    ctx.fillText(ranks[i], marginHigh, center);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createHazeTexture(hexColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(c);
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  const gr = ctx.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.55, `rgba(${r},${g},${b},0.35)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 16, 256);
  return new THREE.CanvasTexture(c);
}

const BRAZIER_POSITIONS: [number, number, number][] = [
  [-6.2, -0.8, -6.2],
  [6.2, -0.8, -6.2],
  [-6.2, -0.8, 6.2],
  [6.2, -0.8, 6.2],
];

const PILLAR_POSITIONS: [number, number, number][] = [
  [-11, -0.8, -11],
  [0, -0.8, -12.5],
  [11, -0.8, -11],
  [-12.5, -0.8, 0],
  [12.5, -0.8, 0],
  [-11, -0.8, 11],
  [0, -0.8, 12.5],
  [11, -0.8, 11],
];

function FlickeringBrazier({
  position,
  color,
  trimColor,
  phase,
  paused,
}: {
  position: [number, number, number];
  color: string;
  trimColor: string;
  phase: number;
  paused: boolean;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime() + phase;
    const flicker = 1 + Math.sin(t * 11) * 0.12 + Math.sin(t * 23) * 0.06;
    if (lightRef.current) {
      lightRef.current.intensity = 24 * flicker;
    }
    if (flameRef.current) {
      flameRef.current.scale.set(
        0.92 + Math.sin(t * 9) * 0.1,
        1.05 + Math.sin(t * 14) * 0.22,
        0.92 + Math.cos(t * 10) * 0.1,
      );
    }
  });

  return (
    <group position={position}>
      {/* Pedestal base */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.55, 0.5, 8]} />
        <meshStandardMaterial color="#2a282c" roughness={0.7} metalness={0.45} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.2, 8]} />
        <meshStandardMaterial color="#34323b" roughness={0.65} metalness={0.5} />
      </mesh>
      {/* Bowl */}
      <mesh position={[0, 1.72, 0]} castShadow>
        <cylinderGeometry args={[0.52, 0.26, 0.34, 10]} />
        <meshStandardMaterial color={trimColor} roughness={0.35} metalness={0.75} />
      </mesh>
      {/* Glowing Flame Core */}
      <mesh ref={flameRef} position={[0, 2.02, 0]}>
        <dodecahedronGeometry args={[0.24, 0]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <pointLight
        ref={lightRef}
        position={[0, 2.35, 0]}
        color={color}
        intensity={24}
        distance={14}
        decay={1.4}
        castShadow={false}
      />
    </group>
  );
}

const MOTE_COUNT = 56;
const moteDummy = new THREE.Object3D();

function AmbientDustMotes({
  color,
  paused,
}: {
  color: string;
  paused: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rng = createSeededRandom(9133);
    return Array.from({length: MOTE_COUNT}, () => ({
      x: (rng() - 0.5) * 18,
      y: 0.4 + rng() * 6.5,
      z: (rng() - 0.5) * 18,
      speed: 0.14 + rng() * 0.24,
      phase: rng() * Math.PI * 2,
      scale: 0.028 + rng() * 0.032,
    }));
  }, []);

  useFrame(({clock}) => {
    const mesh = meshRef.current;
    if (!mesh || paused) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < MOTE_COUNT; i++) {
      const s = seeds[i];
      const y = ((s.y + t * s.speed) % 7.2) + 0.3;
      const x = s.x + Math.sin(t * 0.6 + s.phase) * 0.35;
      const z = s.z + Math.cos(t * 0.5 + s.phase) * 0.35;
      moteDummy.position.set(x, y, z);
      moteDummy.scale.setScalar(s.scale);
      moteDummy.updateMatrix();
      mesh.setMatrixAt(i, moteDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MOTE_COUNT]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} transparent opacity={0.65} />
    </instancedMesh>
  );
}

export const GrandHall = React.memo(function GrandHall({
  palette,
  paused,
}: {
  palette: ColorThemePalette;
  paused: boolean;
}) {
  const floorTexture = useMemo(
    () => createProceduralMarbleFloor(palette.floorBase, palette.floorAccent),
    [palette.floorBase, palette.floorAccent],
  );

  const hazeTexture = useMemo(
    () => createHazeTexture(palette.fogColor),
    [palette.fogColor],
  );

  const frameCoordTexture = useMemo(
    () => createBoardCoordFrameTexture(palette.boardFrame, palette.boardTrim),
    [palette.boardFrame, palette.boardTrim],
  );

  useEffect(() => {
    return () => {
      floorTexture.dispose();
    };
  }, [floorTexture]);

  useEffect(() => {
    return () => {
      hazeTexture.dispose();
    };
  }, [hazeTexture]);

  useEffect(() => {
    return () => {
      frameCoordTexture.dispose();
    };
  }, [frameCoordTexture]);

  // Subtle undulating outer stone hall floor (flat center under board plinth)
  const floorGeo = useMemo(() => {
    const geom = new THREE.PlaneGeometry(58, 58, 28, 28);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const d = Math.hypot(x, y);
      if (d > 15) {
        const t = (d - 15) / 14;
        pos.setZ(i, -Math.pow(t, 2) * 1.4 + Math.sin(x * 0.35) * 0.12);
      }
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      floorGeo.dispose();
    };
  }, [floorGeo]);

  return (
    <group>
      {/* Hall Stone Floor with Procedural Marble Texture */}
      <mesh
        geometry={floorGeo}
        position={[0, -0.82, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <meshStandardMaterial
          map={floorTexture}
          roughness={0.78}
          metalness={0.14}
        />
      </mesh>

      {/* Physics Floor Collider under board & hall */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[30, 0.5, 30]} position={[0, -1.32, 0]} />
        <CuboidCollider args={[4.6, 0.4, 4.6]} position={[0, -0.4, 0]} />
      </RigidBody>

      {/* Sculpted Chessboard Pedestal Plinth */}
      <group position={[0, 0, 0]}>
        {/* Lower stone plinth */}
        <mesh position={[0, -0.64, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.7, 0.42, 9.7]} />
          <meshStandardMaterial
            color={palette.boardFrame}
            roughness={0.55}
            metalness={0.25}
          />
        </mesh>
        {/* Upper beveled wood/stone frame sitting cleanly below the Y=0 tile surface */}
        <mesh position={[0, -0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.06, 0.42, 9.06]} />
          <meshStandardMaterial
            color={palette.boardFrame}
            roughness={0.38}
            metalness={0.32}
          />
        </mesh>
        {/* Coordinate Margin Plate (A-H & 1-8) recessed below tiles so 64 squares sit cleanly on top */}
        <mesh
          position={[0, -0.025, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <planeGeometry args={[9.0, 9.0]} />
          <meshStandardMaterial
            map={frameCoordTexture}
            roughness={0.42}
            metalness={0.25}
          />
        </mesh>
        {/* Perimeter Metallic Outer Trim Rails (Never covering the 8x8 tiles) */}
        <mesh position={[0, -0.015, -4.04]} receiveShadow>
          <boxGeometry args={[8.16, 0.03, 0.08]} />
          <meshStandardMaterial
            color={palette.boardTrim}
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[0, -0.015, 4.04]} receiveShadow>
          <boxGeometry args={[8.16, 0.03, 0.08]} />
          <meshStandardMaterial
            color={palette.boardTrim}
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[-4.04, -0.015, 0]} receiveShadow>
          <boxGeometry args={[0.08, 0.03, 8.0]} />
          <meshStandardMaterial
            color={palette.boardTrim}
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[4.04, -0.015, 0]} receiveShadow>
          <boxGeometry args={[0.08, 0.03, 8.0]} />
          <meshStandardMaterial
            color={palette.boardTrim}
            roughness={0.28}
            metalness={0.78}
          />
        </mesh>
      </group>

      {/* 8 Grand Architectural Marble Columns */}
      {PILLAR_POSITIONS.map((pos, idx) => (
        <group key={idx} position={pos}>
          {/* Base plinth */}
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.5, 0.9, 1.5]} />
            <meshStandardMaterial
              color={palette.pillarColor}
              roughness={0.72}
              metalness={0.15}
            />
          </mesh>
          {/* Fluted shaft */}
          <mesh position={[0, 4.9, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.52, 0.6, 8.0, 12]} />
            <meshStandardMaterial
              color={palette.pillarColor}
              roughness={0.68}
              metalness={0.15}
            />
          </mesh>
          {/* Gold collar */}
          <mesh position={[0, 8.75, 0]}>
            <cylinderGeometry args={[0.68, 0.56, 0.25, 12]} />
            <meshStandardMaterial
              color={palette.boardTrim}
              roughness={0.32}
              metalness={0.72}
            />
          </mesh>
          {/* Capital */}
          <mesh position={[0, 9.15, 0]}>
            <boxGeometry args={[1.6, 0.55, 1.6]} />
            <meshStandardMaterial
              color={palette.pillarColor}
              roughness={0.7}
              metalness={0.15}
            />
          </mesh>
        </group>
      ))}

      {/* 4 Flickering Corner Braziers */}
      {BRAZIER_POSITIONS.map((pos, i) => (
        <FlickeringBrazier
          key={i}
          position={pos}
          color={palette.brazierColor}
          trimColor={palette.boardTrim}
          phase={i * 1.9}
          paused={paused}
        />
      ))}

      {/* Atmospheric Dust Motes */}
      <AmbientDustMotes color={palette.boardTrim} paused={paused} />

      {/* Horizon Haze Cylinder seamlessly dissolving outer hall into fog */}
      <mesh position={[0, 5.2, 0]}>
        <cylinderGeometry args={[24, 24, 14, 40, 1, true]} />
        <meshBasicMaterial
          map={hazeTexture}
          transparent
          side={THREE.DoubleSide}
          fog={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});
