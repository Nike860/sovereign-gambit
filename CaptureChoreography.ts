import {
  PIECE_DISPLAY_NAME,
  PIECE_MATERIAL_VALUE,
  PIECE_SETS,
} from './constants';
import type {
  CaptureBannerInfo,
  PieceColor,
  PieceSetId,
  PieceType,
} from './types';
import {gameAudio} from './utils/helper';

export interface MovePose {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  visible: boolean;
}

export interface IdlePose {
  y: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export interface CapturePose {
  attackerX: number;
  attackerY: number;
  attackerZ: number;
  attackerRotX: number;
  attackerRotY: number;
  attackerRotZ: number;
  attackerScaleX: number;
  attackerScaleY: number;
  attackerScaleZ: number;
  victimVisible: boolean;
  victimX: number;
  victimY: number;
  victimZ: number;
  victimRotX: number;
  victimRotY: number;
  victimRotZ: number;
  victimScale: number;
  // VFX channels
  beamActive: boolean;
  beamProgress: number;
  novaActive: boolean;
  novaScale: number;
  novaOpacity: number;
  pillarActive: boolean;
  pillarScale: number;
  pillarOpacity: number;
  ringActive: boolean;
  ringScale: number;
  ringOpacity: number;
  secondaryRingActive: boolean;
  secondaryRingScale: number;
  secondaryRingOpacity: number;
  slashActive: boolean;
  slashScale: number;
  slashOpacity: number;
  slashRotY: number;
  slashRotZ: number;
  clashLightIntensity: number;
  // Cinematic Camera & Pacing channels
  camBlend: number;
  camOrbitSweep: number;
  camFovDelta: number;
  camHeight: number;
  camDist: number;
  shakeAmount: number;
  timeScale: number;
}

export interface DebrisProfile {
  count: number;
  baseSize: number;
  speedMin: number;
  speedMax: number;
  upwardBoost: number;
  gravity: number;
  spinSpeed: number;
  vfxColor: string;
}

export function createEmptyMovePose(): MovePose {
  return {
    x: 0,
    y: 0,
    z: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    visible: true,
  };
}

export function createEmptyIdlePose(): IdlePose {
  return {
    y: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
  };
}

export function createEmptyCapturePose(): CapturePose {
  return {
    attackerX: 0,
    attackerY: 0,
    attackerZ: 0,
    attackerRotX: 0,
    attackerRotY: 0,
    attackerRotZ: 0,
    attackerScaleX: 1,
    attackerScaleY: 1,
    attackerScaleZ: 1,
    victimVisible: true,
    victimX: 0,
    victimY: 0,
    victimZ: 0,
    victimRotX: 0,
    victimRotY: 0,
    victimRotZ: 0,
    victimScale: 1,
    beamActive: false,
    beamProgress: 0,
    novaActive: false,
    novaScale: 0.01,
    novaOpacity: 0,
    pillarActive: false,
    pillarScale: 0.01,
    pillarOpacity: 0,
    ringActive: false,
    ringScale: 0.01,
    ringOpacity: 0,
    secondaryRingActive: false,
    secondaryRingScale: 0.01,
    secondaryRingOpacity: 0,
    slashActive: false,
    slashScale: 0.01,
    slashOpacity: 0,
    slashRotY: 0,
    slashRotZ: 0,
    clashLightIntensity: 0,
    camBlend: 0,
    camOrbitSweep: 0,
    camFovDelta: 0,
    camHeight: 2.2,
    camDist: 3.1,
    shakeAmount: 0,
    timeScale: 1,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeInOutQuad(t: number): number {
  const k = clamp01(t);
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes individual skin-specific idle stance/hover animations (zero-allocation).
 */
export function evaluateSkinIdlePose(
  pieceSet: PieceSetId,
  elapsed: number,
  seed: number,
  baseYaw: number,
  isSelected: boolean,
  out: IdlePose,
): void {
  out.y = 0;
  out.rotX = 0;
  out.rotY = baseYaw;
  out.rotZ = 0;
  out.scaleX = 1;
  out.scaleY = 1;
  out.scaleZ = 1;

  if (pieceSet === 'astral') {
    out.y = 0.07 + Math.sin(elapsed * 2.5 + seed) * 0.04;
    out.rotY = baseYaw + elapsed * 0.45 + seed * 0.2;
  } else if (pieceSet === 'cyber') {
    out.y = 0.06 + Math.sin(elapsed * 6.5 + seed) * 0.022;
    out.rotZ = Math.sin(elapsed * 3.2 + seed) * 0.045;
  } else if (pieceSet === 'eldritch') {
    out.y = 0.04 + Math.sin(elapsed * 1.8 + seed) * 0.045;
    out.rotX = Math.sin(elapsed * 1.4 + seed) * 0.055;
    out.rotZ = Math.cos(elapsed * 1.2 + seed) * 0.055;
  } else if (pieceSet === 'clockwork') {
    // Subtle mechanical 1-Hz escapement tick
    const tick = Math.floor(elapsed * 2.0 + seed);
    const frac = (elapsed * 2.0 + seed) - tick;
    const impulse = frac < 0.14 ? Math.sin((frac / 0.14) * Math.PI) : 0;
    out.rotY = baseYaw + (tick % 2 === 0 ? 0.04 : -0.04) + impulse * 0.06;
    out.scaleY = 1 + impulse * 0.03;
  } else if (pieceSet === 'pharaoh') {
    out.y = 0.02 + Math.max(0, Math.sin(elapsed * 1.6 + seed)) * 0.03;
  } else if (pieceSet === 'shogun') {
    // Poised subtle breathing tension
    out.scaleY = 1 + Math.sin(elapsed * 2.2 + seed) * 0.015;
  } else if (pieceSet === 'crusader') {
    out.rotZ = Math.sin(elapsed * 1.5 + seed) * 0.018;
  }

  if (isSelected) {
    out.y += 0.24 + Math.sin(elapsed * 5.2) * 0.045;
    if (pieceSet === 'shogun') {
      out.rotX -= 0.12; // Battle-ready forward lean
    } else if (pieceSet === 'astral' || pieceSet === 'cyber') {
      out.rotY += Math.sin(elapsed * 4) * 0.35;
    }
  }
}

/**
 * Computes individual skin-specific movement choreography for standard non-capture moves.
 */
export function evaluateSkinMovePose(
  pieceSet: PieceSetId,
  pieceType: PieceType,
  pieceColor: PieceColor,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  tRaw: number,
  out: MovePose,
): void {
  const t = clamp01(tRaw);
  const baseYaw = pieceColor === 'w' ? 0 : Math.PI;
  const dx = endX - startX;
  const dz = endZ - startZ;
  const faceYaw = Math.atan2(-dx, -dz);
  const isKnight = pieceType === 'n';

  out.visible = true;
  out.rotX = 0;
  out.rotY = baseYaw;
  out.rotZ = 0;
  out.scaleX = 1;
  out.scaleY = 1;
  out.scaleZ = 1;

  if (pieceSet === 'crusader') {
    // Heavy armored marching cadence with rhythmic foot-stomps & landing thud
    const steps = isKnight ? 2 : 3;
    const ease = easeInOutQuad(t);
    out.x = lerp(startX, endX, ease);
    out.z = lerp(startZ, endZ, ease);
    const stepWave = Math.abs(Math.sin(t * Math.PI * steps));
    out.y = stepWave * (isKnight ? 1.15 : 0.32);
    out.rotY = lerp(faceYaw, baseYaw, t > 0.78 ? (t - 0.78) / 0.22 : 0);
    out.rotZ = Math.sin(t * Math.PI * steps) * 0.16;
    out.rotX = -0.14 * Math.sin(t * Math.PI);
    if (t > 0.86) {
      const squash = Math.sin(((t - 0.86) / 0.14) * Math.PI);
      out.scaleY = 1 - 0.18 * squash;
      out.scaleX = 1 + 0.12 * squash;
      out.scaleZ = 1 + 0.12 * squash;
    }
  } else if (pieceSet === 'astral') {
    // Phase-blink teleport warp: ascend, compress into singularity, rematerialize at destination!
    if (t < 0.44) {
      const u = easeInOutQuad(t / 0.44);
      out.x = lerp(startX, endX, u * 0.12);
      out.z = lerp(startZ, endZ, u * 0.12);
      out.y = u * 0.85;
      out.rotY = baseYaw + u * Math.PI * 3;
      const shrink = 1 - u * 0.88;
      out.scaleX = shrink;
      out.scaleZ = shrink;
      out.scaleY = 1 + u * 0.65;
    } else if (t < 0.56) {
      // Mid-warp phase flash across board
      const u = (t - 0.44) / 0.12;
      out.x = lerp(startX, endX, u);
      out.z = lerp(startZ, endZ, u);
      out.y = 0.85;
      out.rotY = baseYaw + Math.PI * 3 + u * Math.PI * 2;
      out.scaleX = 0.1;
      out.scaleZ = 0.1;
      out.scaleY = 1.6;
    } else {
      const u = easeOutCubic((t - 0.56) / 0.44);
      out.x = lerp(startX, endX, 0.88 + u * 0.12);
      out.z = lerp(startZ, endZ, 0.88 + u * 0.12);
      out.y = (1 - u) * 0.85;
      out.rotY = baseYaw + (1 - u) * Math.PI * 2;
      const grow = 0.12 + u * 0.88;
      out.scaleX = grow;
      out.scaleZ = grow;
      out.scaleY = 1 + (1 - u) * 0.55;
    }
  } else if (pieceSet === 'clockwork') {
    // Quantized mechanical gear-ratchet stepping!
    const notches = 5;
    const scaled = t * notches;
    const idx = Math.floor(scaled);
    const local = scaled - idx;
    const snap = Math.min(1, local * 2.2);
    const stepped = (idx + easeOutCubic(snap)) / notches;
    out.x = lerp(startX, endX, stepped);
    out.z = lerp(startZ, endZ, stepped);
    out.y =
      (isKnight ? Math.sin(t * Math.PI) * 1.15 : 0) +
      Math.sin(snap * Math.PI) * 0.11;
    out.rotY =
      (t < 0.85 ? faceYaw : lerp(faceYaw, baseYaw, (t - 0.85) / 0.15)) +
      (idx % 2 === 0 ? 0.14 : -0.14) * Math.sin(snap * Math.PI);
    out.scaleY = 1 + Math.sin(snap * Math.PI) * 0.08;
  } else if (pieceSet === 'shogun') {
    // Iaijutsu Flash-Dash: coil low -> explosive speed glide -> crisp halt!
    if (t < 0.26) {
      const u = easeOutCubic(t / 0.26);
      out.x = startX;
      out.z = startZ;
      out.y = 0;
      out.rotY = faceYaw;
      out.rotX = 0.28 * u;
      out.scaleY = 1 - 0.22 * u;
      out.scaleX = 1 + 0.12 * u;
      out.scaleZ = 1 + 0.12 * u;
    } else if (t < 0.72) {
      const u = easeOutCubic((t - 0.26) / 0.46);
      out.x = lerp(startX, endX, u);
      out.z = lerp(startZ, endZ, u);
      out.y = Math.sin(((t - 0.26) / 0.46) * Math.PI) * (isKnight ? 1.35 : 0.22);
      out.rotY = faceYaw;
      out.rotX = -0.34 * Math.sin(((t - 0.26) / 0.46) * Math.PI);
      out.scaleZ = 1 + 0.26 * Math.sin(((t - 0.26) / 0.46) * Math.PI);
      out.scaleX = 1 - 0.12 * Math.sin(((t - 0.26) / 0.46) * Math.PI);
    } else {
      const u = easeOutCubic((t - 0.72) / 0.28);
      out.x = endX;
      out.z = endZ;
      out.y = 0;
      out.rotY = lerp(faceYaw, baseYaw, u);
      out.rotX = lerp(-0.14, 0, u);
    }
  } else if (pieceSet === 'pharaoh') {
    // Majestic Solar Levitation: vertical lift -> serene high glide -> vertical descent
    const hoverH = isKnight ? 1.55 : 0.82;
    if (t < 0.25) {
      const u = easeOutCubic(t / 0.25);
      out.x = startX;
      out.z = startZ;
      out.y = u * hoverH;
      out.rotY = baseYaw + u * Math.PI * 0.5;
    } else if (t < 0.75) {
      const u = easeInOutQuad((t - 0.25) / 0.5);
      out.x = lerp(startX, endX, u);
      out.z = lerp(startZ, endZ, u);
      out.y = hoverH + Math.sin(u * Math.PI) * 0.14;
      out.rotY = baseYaw + Math.PI * 0.5 + u * Math.PI;
    } else {
      const u = easeOutCubic((t - 0.75) / 0.25);
      out.x = endX;
      out.z = endZ;
      out.y = (1 - u) * hoverH;
      out.rotY = baseYaw + Math.PI * 1.5 + u * Math.PI * 0.5;
    }
  } else if (pieceSet === 'cyber') {
    // Hover-Thruster Boost with forward aero pitch & micro-glitch shimmer!
    const ease = easeInOutQuad(t);
    const glitch =
      t > 0.25 && t < 0.75 ? Math.sin(t * 95) * 0.065 : 0;
    out.x = lerp(startX, endX, ease) + glitch;
    out.z = lerp(startZ, endZ, ease);
    out.y = 0.24 + Math.sin(t * Math.PI) * (isKnight ? 1.2 : 0.34);
    out.rotY = lerp(faceYaw, baseYaw, t > 0.75 ? (t - 0.75) / 0.25 : 0);
    out.rotX = -0.35 * Math.sin(t * Math.PI);
    out.scaleZ = 1 + 0.18 * Math.sin(t * Math.PI);
  } else if (pieceSet === 'eldritch') {
    // Abyssal Shadow Submerge: sink into the board plane, travel beneath, erupt at target!
    if (t < 0.38) {
      const u = easeInOutQuad(t / 0.38);
      out.x = startX;
      out.z = startZ;
      out.y = -u * 0.35;
      out.scaleY = Math.max(0.08, 1 - u * 0.92);
      out.scaleX = 1 + u * 0.28;
      out.scaleZ = 1 + u * 0.28;
      out.rotY = baseYaw - u * Math.PI * 1.5;
    } else if (t < 0.62) {
      const u = (t - 0.38) / 0.24;
      out.x = lerp(startX, endX, easeInOutQuad(u));
      out.z = lerp(startZ, endZ, easeInOutQuad(u));
      out.y = -0.32;
      out.scaleY = 0.08;
      out.scaleX = 1.25;
      out.scaleZ = 1.25;
      out.rotY = baseYaw - Math.PI * 1.5;
    } else {
      const u = easeOutCubic((t - 0.62) / 0.38);
      out.x = endX;
      out.z = endZ;
      out.y = lerp(-0.35, 0, u) + Math.sin(u * Math.PI) * 0.28;
      out.scaleY = 0.08 + u * 0.92 + Math.sin(u * Math.PI) * 0.2;
      out.scaleX = lerp(1.28, 1, u);
      out.scaleZ = lerp(1.28, 1, u);
      out.rotY = baseYaw + (1 - u) * Math.PI * 1.5;
    }
  } else {
    // Classic Grandmaster: Smooth dignified parabolic arc
    const ease = easeOutCubic(t);
    out.x = lerp(startX, endX, ease);
    out.z = lerp(startZ, endZ, ease);
    out.y = Math.sin(t * Math.PI) * (isKnight ? 1.18 : 0.28);
    out.rotX = -0.1 * Math.sin(t * Math.PI);
    out.rotY = baseYaw;
  }
}

export function playSkinMoveSfx(
  pieceSet: PieceSetId,
  pieceType: PieceType,
  isCastle?: boolean,
): void {
  if (isCastle) {
    gameAudio.playShieldBlock();
    return;
  }
  switch (pieceSet) {
    case 'astral':
      gameAudio.playPowerupChime();
      break;
    case 'cyber':
      gameAudio.playConfirmSelect();
      break;
    case 'clockwork':
      gameAudio.playCrispClick();
      gameAudio.playFootstepStone();
      break;
    case 'shogun':
      gameAudio.playSwordClash();
      break;
    case 'pharaoh':
      gameAudio.playFootstepStone();
      gameAudio.playConfirmSelect();
      break;
    case 'eldritch':
      gameAudio.playShieldBlock();
      break;
    case 'crusader':
      gameAudio.playJumpLandingThud();
      break;
    default:
      if (pieceType === 'p') gameAudio.playFootstepWood();
      else gameAudio.playFootstepStone();
      break;
  }
}

export function getImpactNormalizedTime(
  attacker: PieceType,
  pieceSet: PieceSetId = 'classic',
): number {
  if (pieceSet === 'shogun') return 0.44;
  if (pieceSet === 'astral') return 0.56;
  if (pieceSet === 'eldritch') return 0.54;
  if (pieceSet === 'pharaoh') return 0.55;
  switch (attacker) {
    case 'p':
      return 0.48;
    case 'n':
      return 0.54;
    case 'b':
      return 0.52;
    case 'r':
      return 0.46;
    case 'q':
      return 0.58;
    case 'k':
      return 0.55;
  }
}

export function buildCaptureBanner(
  attacker: PieceType,
  victim: PieceType,
  attackerColor: PieceColor,
  pieceSet: PieceSetId = 'classic',
): CaptureBannerInfo {
  const attVal = PIECE_MATERIAL_VALUE[attacker];
  const vicVal = PIECE_MATERIAL_VALUE[victim];
  const isGiantSlayer = attacker === 'p' && vicVal >= 5;

  const skinTitleBySet: Record<PieceSetId, Record<PieceType, string>> = {
    classic: {
      p: isGiantSlayer ? 'GIANT SLAYER VAULT' : 'VANGUARD CLASH',
      n: 'CAVALRY SKY-STOMP',
      b: 'ARCANE CONVERGENCE',
      r: 'SIEGE RAM SHATTER',
      q: 'SOVEREIGN NOVA',
      k: 'ROYAL JUDGMENT SLAM',
    },
    crusader: {
      p: isGiantSlayer ? 'IRON GIANT SLAYER' : 'SHIELD-WALL BASH',
      n: 'WARHORSE TRAMPLE',
      b: 'TEMPLAR RADIANCE',
      r: 'BASTION BREAKER',
      q: 'IRONWOOD WRATH',
      k: 'CRUSADER EXECUTION',
    },
    astral: {
      p: 'STARLIGHT BLINK STRIKE',
      n: 'COMET DIVE-WARP',
      b: 'PRISM SINGULARITY',
      r: 'MONOLITH ORBITAL DROP',
      q: 'GALACTIC SUPERNOVA',
      k: 'CELESTIAL COLLAPSE',
    },
    clockwork: {
      p: 'PISTON PUNCH-LOCK',
      n: 'SPRING-COIL VAULT',
      b: 'TESLA ARC DISCHARGE',
      r: 'JUGGERNAUT GRINDER',
      q: 'OVERDRIVE MAELSTROM',
      k: 'GRAND HOROLOGY SLAM',
    },
    shogun: {
      p: isGiantSlayer ? 'RONIN DRAGON SLAY' : 'IAIJUTSU FLASH-CUT',
      n: 'KABUTO LIGHTNING CHARGE',
      b: 'SHRINE WIND CLEAVE',
      r: 'PAGODA THUNDER CRASH',
      q: 'CRIMSON LOTUS SLASH',
      k: 'SHOGUN FINAL CUT',
    },
    pharaoh: {
      p: 'PYRAMID SAND-STRIKE',
      n: 'JACKAL LEAP JUDGMENT',
      b: 'ANKH SOLAR BEAM',
      r: 'OBELISK CRUSH',
      q: 'RA SOLAR CATACLYSM',
      k: 'PHARAOH SKY-PILLAR',
    },
    cyber: {
      p: 'OVERCLOCK BLITZ',
      n: 'HYPER-THRUST DROP',
      b: 'PLASMA RAIL-BEAM',
      r: 'FIREWALL RAM-CRASH',
      q: 'QUANTUM DE-COMPILE',
      k: 'SYSTEM TERMINATION',
    },
    eldritch: {
      p: 'SHADOW FANG ERUPTION',
      n: 'NIGHTMARE ABYSS LEAP',
      b: 'VOID GAZE RUPTURE',
      r: 'OBSIDIAN RIFT CRUSH',
      q: 'ELDRITCH VOID NOVA',
      k: 'ABYSSAL OBLIVION',
    },
  };

  const extraTag =
    !isGiantSlayer && attVal > 0 && vicVal - attVal >= 4
      ? ' · MAJOR UPSET'
      : '';

  return {
    title: skinTitleBySet[pieceSet][attacker],
    subtitle: `${PIECE_SETS[pieceSet].shortName.toUpperCase()} · ${PIECE_DISPLAY_NAME[attacker].toUpperCase()} TAKES ${PIECE_DISPLAY_NAME[victim].toUpperCase()}${extraTag}`,
    attackerColor,
    isGiantSlayer,
  };
}

export function getDebrisProfile(
  attacker: PieceType,
  victim: PieceType,
  accentColor: string,
  pieceSet: PieceSetId = 'classic',
): DebrisProfile {
  const skinColor = PIECE_SETS[pieceSet]?.vfxColor ?? accentColor;
  const vfxColor =
    pieceSet === 'classic'
      ? attacker === 'b'
        ? '#38bdf8'
        : attacker === 'q'
          ? '#e879f9'
          : attacker === 'k'
            ? '#facc15'
            : attacker === 'r'
              ? '#fb923c'
              : accentColor
      : skinColor;

  // Skin-tuned shard physics (Astral/Eldritch floatier, Crusader/Clockwork heavier)
  const gravMult =
    pieceSet === 'astral' || pieceSet === 'eldritch'
      ? 0.72
      : pieceSet === 'crusader' || pieceSet === 'clockwork'
        ? 1.2
        : 1.0;

  switch (victim) {
    case 'p':
      return {
        count: 24,
        baseSize: 0.11,
        speedMin: 2.4,
        speedMax: 5.2,
        upwardBoost: 3.9,
        gravity: 13.0 * gravMult,
        spinSpeed: 11,
        vfxColor,
      };
    case 'n':
      return {
        count: 32,
        baseSize: 0.13,
        speedMin: 3.0,
        speedMax: 6.1,
        upwardBoost: 4.8,
        gravity: 12.8 * gravMult,
        spinSpeed: 13,
        vfxColor,
      };
    case 'b':
      return {
        count: 34,
        baseSize: 0.12,
        speedMin: 2.7,
        speedMax: 5.8,
        upwardBoost: 5.4,
        gravity: 10.2 * gravMult,
        spinSpeed: 15,
        vfxColor,
      };
    case 'r':
      return {
        count: 40,
        baseSize: 0.16,
        speedMin: 2.2,
        speedMax: 5.0,
        upwardBoost: 3.8,
        gravity: 15.2 * gravMult,
        spinSpeed: 8.0,
        vfxColor,
      };
    case 'q':
      return {
        count: 48,
        baseSize: 0.14,
        speedMin: 3.4,
        speedMax: 7.2,
        upwardBoost: 6.0,
        gravity: 10.8 * gravMult,
        spinSpeed: 16,
        vfxColor,
      };
    case 'k':
      return {
        count: 54,
        baseSize: 0.15,
        speedMin: 3.6,
        speedMax: 7.6,
        upwardBoost: 6.4,
        gravity: 11.0 * gravMult,
        spinSpeed: 14,
        vfxColor: '#facc15',
      };
  }
}

export function playCaptureStartSfx(
  attacker: PieceType,
  pieceSet: PieceSetId = 'classic',
): void {
  if (pieceSet === 'shogun') {
    gameAudio.playSwordClash();
    return;
  }
  if (pieceSet === 'cyber') {
    gameAudio.playArcadeLaser();
    return;
  }
  if (pieceSet === 'astral' || pieceSet === 'pharaoh') {
    gameAudio.playPowerupChime();
    return;
  }
  if (pieceSet === 'clockwork') {
    gameAudio.playCrispClick();
    gameAudio.playShieldBlock();
    return;
  }
  if (pieceSet === 'eldritch') {
    gameAudio.playErrorBuzz();
    return;
  }

  switch (attacker) {
    case 'p':
      gameAudio.playFootstepWood();
      gameAudio.playCrispClick();
      break;
    case 'n':
      gameAudio.playJumpLandingThud();
      break;
    case 'b':
      gameAudio.playPowerupChime();
      break;
    case 'r':
      gameAudio.playFootstepStone();
      gameAudio.playShieldBlock();
      break;
    case 'q':
      gameAudio.playPowerupChime();
      break;
    case 'k':
      gameAudio.playShieldBlock();
      gameAudio.playConfirmSelect();
      break;
  }
}

export function playCaptureImpactSfx(
  attacker: PieceType,
  victim: PieceType,
  pieceSet: PieceSetId = 'classic',
): void {
  // Skin-signature impact layer
  if (pieceSet === 'shogun') {
    gameAudio.playSwordClash();
    gameAudio.playSwordClash();
    gameAudio.playChiptuneExplosion();
  } else if (pieceSet === 'cyber') {
    gameAudio.playArcadeLaser();
    gameAudio.playChiptuneExplosion();
  } else if (pieceSet === 'astral') {
    gameAudio.playPowerupChime();
    gameAudio.playArcadeLaser();
    gameAudio.playChiptuneExplosion();
  } else if (pieceSet === 'pharaoh') {
    gameAudio.playShieldBlock();
    gameAudio.playChiptuneExplosion();
    gameAudio.playLevelUpStinger();
  } else if (pieceSet === 'clockwork') {
    gameAudio.playShieldBlock();
    gameAudio.playMeleePunch();
    gameAudio.playChiptuneExplosion();
  } else if (pieceSet === 'eldritch') {
    gameAudio.playErrorBuzz();
    gameAudio.playChiptuneExplosion();
  } else if (pieceSet === 'crusader') {
    gameAudio.playSwordClash();
    gameAudio.playJumpLandingThud();
    gameAudio.playMeleePunch();
  } else {
    switch (attacker) {
      case 'p':
        gameAudio.playSwordClash();
        gameAudio.playMeleePunch();
        break;
      case 'n':
        gameAudio.playJumpLandingThud();
        gameAudio.playSwordClash();
        gameAudio.playChiptuneExplosion();
        break;
      case 'b':
        gameAudio.playArcadeLaser();
        gameAudio.playChiptuneExplosion();
        break;
      case 'r':
        gameAudio.playMeleePunch();
        gameAudio.playChiptuneExplosion();
        break;
      case 'q':
        gameAudio.playChiptuneExplosion();
        gameAudio.playPowerupChime();
        gameAudio.playArcadeLaser();
        break;
      case 'k':
        gameAudio.playShieldBlock();
        gameAudio.playChiptuneExplosion();
        gameAudio.playSwordClash();
        break;
    }
  }

  if (victim === 'q' || victim === 'r') {
    gameAudio.playChiptuneExplosion();
  } else if (victim === 'b') {
    gameAudio.playConfirmSelect();
  }
}

/**
 * Evaluates the exact cinematic capture pose for any attacker x victim x skin pairing.
 * Pure, zero-allocation: writes directly into `out`.
 */
export function evaluateCapturePose(
  attacker: PieceType,
  victim: PieceType,
  attackerColor: PieceColor,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  tRaw: number,
  out: CapturePose,
  pieceSet: PieceSetId = 'classic',
): void {
  const t = clamp01(tRaw);
  const impactT = getImpactNormalizedTime(attacker, pieceSet);
  const baseYaw = attackerColor === 'w' ? 0 : Math.PI;
  const victimBaseYaw = attackerColor === 'w' ? Math.PI : 0;

  const dx = endX - startX;
  const dz = endZ - startZ;
  const dist = Math.max(0.001, Math.hypot(dx, dz));
  const nx = dx / dist;
  const nz = dz / dist;
  const faceTargetYaw = Math.atan2(-dx, -dz);

  // Reset defaults
  out.attackerX = startX;
  out.attackerY = 0;
  out.attackerZ = startZ;
  out.attackerRotX = 0;
  out.attackerRotY = faceTargetYaw;
  out.attackerRotZ = 0;
  out.attackerScaleX = 1;
  out.attackerScaleY = 1;
  out.attackerScaleZ = 1;

  out.victimVisible = t < impactT;
  out.victimX = endX;
  out.victimY = 0;
  out.victimZ = endZ;
  out.victimRotX = 0;
  out.victimRotY = victimBaseYaw;
  out.victimRotZ = 0;
  out.victimScale = 1;

  out.beamActive = false;
  out.beamProgress = 0;
  out.novaActive = false;
  out.novaScale = 0.01;
  out.novaOpacity = 0;
  out.pillarActive = false;
  out.pillarScale = 0.01;
  out.pillarOpacity = 0;
  out.ringActive = false;
  out.ringScale = 0.01;
  out.ringOpacity = 0;
  out.secondaryRingActive = false;
  out.secondaryRingScale = 0.01;
  out.secondaryRingOpacity = 0;
  out.slashActive = false;
  out.slashScale = 0.01;
  out.slashOpacity = 0;
  out.slashRotY = faceTargetYaw;
  out.slashRotZ = 0.35;
  out.clashLightIntensity = 0;

  if (t < 0.14) {
    out.camBlend = easeOutCubic(t / 0.14);
  } else if (t < 0.82) {
    out.camBlend = 1;
  } else {
    out.camBlend = 1 - easeInOutQuad((t - 0.82) / 0.18);
  }

  out.camOrbitSweep = lerp(-0.44, 0.5, easeInOutQuad(t));
  out.camHeight =
    pieceSet === 'shogun'
      ? 1.65
      : pieceSet === 'pharaoh' || pieceSet === 'astral'
        ? 2.6
        : attacker === 'n' || attacker === 'q'
          ? 2.45
          : 2.0;
  out.camDist =
    pieceSet === 'shogun' ? 2.75 : attacker === 'q' || attacker === 'b' ? 3.45 : 2.95;

  const distFromImpact = Math.abs(t - impactT);
  if (distFromImpact < 0.18) {
    const punch = 1 - distFromImpact / 0.18;
    out.camFovDelta = -11.0 * punch * punch;
  } else {
    out.camFovDelta = -3.0 * out.camBlend;
  }

  out.timeScale = t >= impactT - 0.04 && t <= impactT + 0.07 ? 0.28 : 1.0;

  if (t < impactT) {
    const charge = clamp01((t - 0.14) / Math.max(0.05, impactT - 0.14));
    out.clashLightIntensity = 9 + charge * 20;
  } else {
    const decay = clamp01(1 - (t - impactT) / 0.36);
    out.clashLightIntensity = 56 * decay * decay;
  }

  if (t >= impactT && t < impactT + 0.32) {
    const k = 1 - (t - impactT) / 0.32;
    const victimWeight =
      victim === 'q' ? 1.65 : victim === 'r' ? 1.5 : victim === 'n' ? 1.25 : 1.05;
    out.shakeAmount = k * k * victimWeight;
  } else {
    out.shakeAmount = 0;
  }

  const stopDist = Math.min(0.68, dist * 0.45);
  const standX = endX - nx * stopDist;
  const standZ = endZ - nz * stopDist;

  // =========================================================================
  // SKIN-SPECIFIC SIGNATURE CAPTURE CHOREOGRAPHY
  // =========================================================================
  if (pieceSet === 'shogun') {
    // SHOGUN: Low Iaijutsu Stance -> Blinding Flash-Cut PASS-THROUGH -> Dramatic Sheathe Hold!
    const overshootX = endX + nx * 0.55;
    const overshootZ = endZ + nz * 0.55;
    const jumpBoost = attacker === 'n' ? 1.85 : attacker === 'q' ? 0.65 : 0.15;
    if (t < 0.28) {
      // Deep coiled sword-draw crouch
      const u = easeOutCubic(t / 0.28);
      out.attackerX = startX - nx * 0.18 * u;
      out.attackerZ = startZ - nz * 0.18 * u;
      out.attackerRotX = 0.42 * u;
      out.attackerScaleY = 1 - 0.28 * u;
      out.attackerScaleX = 1 + 0.16 * u;
      out.attackerScaleZ = 1 + 0.16 * u;
    } else if (t < impactT) {
      // Lightning flash-dash straight through target!
      const u = easeInOutQuad((t - 0.28) / (impactT - 0.28));
      out.attackerX = lerp(startX - nx * 0.18, overshootX, u);
      out.attackerZ = lerp(startZ - nz * 0.18, overshootZ, u);
      out.attackerY = Math.sin(u * Math.PI) * jumpBoost;
      out.attackerRotX = -0.52;
      out.attackerScaleZ = 1.42;
      out.attackerScaleX = 0.78;
    } else {
      const u = (t - impactT) / (1 - impactT);
      // Holds dramatic pass-through stance while twin crimson crescent slashes explode, then steps back onto square
      const settle = u < 0.42 ? 0 : easeOutCubic((u - 0.42) / 0.58);
      out.attackerX = lerp(overshootX, endX, settle);
      out.attackerZ = lerp(overshootZ, endZ, settle);
      out.attackerRotX = lerp(-0.35, 0, Math.min(1, u * 2.2));
      out.attackerRotY = lerp(faceTargetYaw, baseYaw, settle);
      out.slashActive = u < 0.52;
      out.slashScale = 0.9 + u * 5.2;
      out.slashOpacity = Math.max(0, 1 - u / 0.52);
      out.slashRotY = faceTargetYaw + u * 3.8;
      out.slashRotZ = attacker === 'q' ? 0.75 : 0.22;
      out.ringActive = u < 0.72;
      out.ringScale = 0.4 + u * 3.5;
      out.ringOpacity = Math.max(0, 1 - u / 0.72);
      out.secondaryRingActive = u > 0.08 && u < 0.88;
      out.secondaryRingScale = 0.3 + Math.max(0, u - 0.08) * 4.4;
      out.secondaryRingOpacity = Math.max(0, 0.85 - (u - 0.08) / 0.8);
    }
  } else if (pieceSet === 'astral') {
    // ASTRAL: Phase-Blink into High Orbit -> Converging Star-Beam & Orbital Meteor Descent!
    const orbitHeight = attacker === 'q' || attacker === 'b' ? 2.55 : 2.1;
    if (t < 0.26) {
      // Spiral phase-vanish upward
      const u = easeInOutQuad(t / 0.26);
      out.attackerY = u * orbitHeight;
      out.attackerRotY = faceTargetYaw + u * Math.PI * 4;
      out.attackerScaleX = 1 - u * 0.72;
      out.attackerScaleZ = 1 - u * 0.72;
      out.attackerScaleY = 1 + u * 0.55;
    } else if (t < impactT) {
      // Rematerialize hovering above target and fire converging star-beam!
      const u = (t - 0.26) / (impactT - 0.26);
      const e = easeOutCubic(u);
      out.attackerX = lerp(standX, endX, e * 0.65);
      out.attackerZ = lerp(standZ, endZ, e * 0.65);
      out.attackerY = orbitHeight + Math.sin(u * Math.PI * 4) * 0.1;
      out.attackerRotY = faceTargetYaw + u * Math.PI * 6;
      out.attackerScaleX = 0.28 + e * 0.72;
      out.attackerScaleZ = 0.28 + e * 0.72;
      out.attackerScaleY = 1.55 - e * 0.55;
      out.beamActive = true;
      out.beamProgress = clamp01(u * 1.4);
      out.novaActive = true;
      out.novaScale = 0.2 + u * 0.95;
      out.novaOpacity = 0.35 + u * 0.6;
    } else {
      // Star-nova detonation + majestic hover touchdown
      const u = (t - impactT) / (1 - impactT);
      const e = easeInOutQuad(u);
      out.attackerX = lerp(standX, endX, 0.65 + e * 0.35);
      out.attackerZ = lerp(standZ, endZ, 0.65 + e * 0.35);
      out.attackerY = (1 - e) * orbitHeight;
      out.attackerRotY = lerp(faceTargetYaw + Math.PI * 2, baseYaw, e);
      out.beamActive = u < 0.2;
      out.beamProgress = Math.max(0, 1 - u / 0.2);
      out.novaActive = u < 0.62;
      out.novaScale = 1.15 + u * 4.4;
      out.novaOpacity = Math.max(0, 0.95 * (1 - u / 0.62));
      out.ringActive = u < 0.76;
      out.ringScale = 0.5 + u * 4.0;
      out.ringOpacity = Math.max(0, 1 - u / 0.76);
      out.secondaryRingActive = u > 0.08 && u < 0.9;
      out.secondaryRingScale = 0.35 + Math.max(0, u - 0.08) * 4.8;
      out.secondaryRingOpacity = Math.max(0, 0.9 - (u - 0.08) / 0.82);
    }
  } else if (pieceSet === 'pharaoh') {
    // PHARAOH: Majestic Solar Ascension -> Summon Blazing Golden Sky-Pillar Execution!
    const floatH = attacker === 'k' || attacker === 'q' ? 1.9 : 1.35;
    if (t < 0.28) {
      const u = easeOutCubic(t / 0.28);
      out.attackerX = lerp(startX, standX, u * 0.65);
      out.attackerZ = lerp(startZ, standZ, u * 0.65);
      out.attackerY = u * floatH;
      out.attackerRotY = faceTargetYaw + u * Math.PI * 2;
      out.pillarActive = u > 0.45;
      out.pillarScale = 0.2 + (u - 0.45) * 0.6;
      out.pillarOpacity = 0.35;
    } else if (t < impactT) {
      const u = (t - 0.28) / (impactT - 0.28);
      out.attackerX = lerp(startX, standX, 0.65 + u * 0.35);
      out.attackerZ = lerp(startZ, standZ, 0.65 + u * 0.35);
      out.attackerY = floatH + Math.sin(u * Math.PI) * 0.35;
      out.pillarActive = true;
      out.pillarScale = 0.5 + u * 1.15;
      out.pillarOpacity = 0.45 + u * 0.55;
      out.beamActive = attacker === 'b' || attacker === 'q';
      out.beamProgress = 1;
    } else {
      const u = (t - impactT) / (1 - impactT);
      const e = easeInOutQuad(u);
      out.attackerX = lerp(standX, endX, e);
      out.attackerZ = lerp(standZ, endZ, e);
      out.attackerY = (1 - e) * floatH;
      out.attackerRotY = lerp(faceTargetYaw, baseYaw, e);
      out.pillarActive = u < 0.62;
      out.pillarScale = 1.65 + u * 2.2;
      out.pillarOpacity = Math.max(0, 0.98 * (1 - u / 0.62));
      out.ringActive = u < 0.78;
      out.ringScale = 0.55 + u * 4.1;
      out.ringOpacity = Math.max(0, 1 - u / 0.78);
      out.secondaryRingActive = u > 0.08 && u < 0.92;
      out.secondaryRingScale = 0.4 + Math.max(0, u - 0.08) * 4.8;
      out.secondaryRingOpacity = Math.max(0, 0.9 - (u - 0.08) / 0.84);
    }
  } else if (pieceSet === 'cyber') {
    // CYBER: Overclock Glitch-Hover -> Twin Plasma Laser Lock -> Hyper-Thrust Slam!
    if (t < 0.24) {
      const u = easeOutCubic(t / 0.24);
      out.attackerY = 0.35 + u * 0.9;
      out.attackerX = startX + Math.sin(u * 65) * 0.07;
      out.attackerZ = startZ;
      out.attackerRotX = -0.25 * u;
    } else if (t < impactT) {
      const u = (t - 0.24) / (impactT - 0.24);
      const e = u * u;
      out.attackerX = lerp(startX, endX - nx * 0.22, e) + Math.sin(u * 80) * 0.05;
      out.attackerZ = lerp(startZ, endZ - nz * 0.22, e);
      out.attackerY = 1.25 - e * 0.85 + (attacker === 'n' ? Math.sin(u * Math.PI) * 1.4 : 0);
      out.attackerRotX = -0.5 * e;
      out.attackerScaleZ = 1 + 0.32 * e;
      out.beamActive = true;
      out.beamProgress = clamp01(u * 1.6);
    } else {
      const u = (t - impactT) / (1 - impactT);
      const e = easeOutCubic(u);
      out.attackerX = lerp(endX - nx * 0.22, endX, e);
      out.attackerZ = lerp(endZ - nz * 0.22, endZ, e);
      out.attackerY = (1 - e) * 0.4;
      out.attackerRotX = lerp(-0.5, 0, Math.min(1, u * 2.5));
      out.attackerRotY = lerp(faceTargetYaw, baseYaw, e);
      out.beamActive = u < 0.16;
      out.beamProgress = Math.max(0, 1 - u / 0.16);
      out.slashActive = u < 0.36;
      out.slashScale = 0.8 + u * 4.5;
      out.slashOpacity = Math.max(0, 1 - u / 0.36);
      out.slashRotY = faceTargetYaw + u * 3.5;
      out.slashRotZ = 0.12;
      out.novaActive = u < 0.42;
      out.novaScale = 0.6 + u * 3.2;
      out.novaOpacity = Math.max(0, 0.85 * (1 - u / 0.42));
      out.ringActive = u < 0.72;
      out.ringScale = 0.45 + u * 3.6;
      out.ringOpacity = Math.max(0, 1 - u / 0.72);
    }
  } else if (pieceSet === 'clockwork') {
    // CLOCKWORK: Stepped Ratchet Wind-Up Spin -> Piston-Overdrive Battering Slam!
    if (t < 0.28) {
      const steps = 4;
      const idx = Math.floor((t / 0.28) * steps);
      const u = t / 0.28;
      out.attackerX = startX - nx * 0.26 * u;
      out.attackerZ = startZ - nz * 0.26 * u;
      out.attackerRotY = faceTargetYaw + (idx * Math.PI) / 2;
      out.attackerScaleY = 1 - 0.22 * u;
      out.attackerScaleX = 1 + 0.18 * u;
      out.attackerScaleZ = 1 + 0.18 * u;
    } else if (t < impactT) {
      const u = (t - 0.28) / (impactT - 0.28);
      const accel = u * u * u;
      out.attackerX = lerp(startX - nx * 0.26, endX, accel);
      out.attackerZ = lerp(startZ - nz * 0.26, endZ, accel);
      out.attackerY =
        Math.sin(u * Math.PI) * (attacker === 'n' ? 2.4 : 0.42);
      out.attackerRotY = faceTargetYaw + u * Math.PI * 6;
      out.attackerRotX = -0.35 * accel;
    } else {
      const u = (t - impactT) / (1 - impactT);
      const recoil = Math.sin(Math.min(1, u * 3) * Math.PI) * 0.22;
      out.attackerX = endX + nx * recoil;
      out.attackerZ = endZ + nz * recoil;
      out.attackerScaleY = 1 - recoil * 0.9;
      out.attackerScaleX = 1 + recoil * 0.8;
      out.attackerScaleZ = 1 + recoil * 0.8;
      out.attackerRotY = lerp(faceTargetYaw, baseYaw, easeOutCubic(u));
      out.slashActive = u < 0.38;
      out.slashScale = 0.8 + u * 4.4;
      out.slashOpacity = Math.max(0, 1 - u / 0.38);
      out.slashRotY = faceTargetYaw + u * 6.0;
      out.slashRotZ = 0.08;
      out.ringActive = u < 0.76;
      out.ringScale = 0.45 + u * 3.8;
      out.ringOpacity = Math.max(0, 1 - u / 0.76);
      out.secondaryRingActive = u > 0.08 && u < 0.88;
      out.secondaryRingScale = 0.3 + Math.max(0, u - 0.08) * 4.4;
      out.secondaryRingOpacity = Math.max(0, 0.85 - (u - 0.08) / 0.8);
    }
  } else if (pieceSet === 'eldritch') {
    // ELDRITCH: Sink into Shadow Plane -> Erupt Directly Under/Beside Target in Abyssal Void Nova!
    if (t < 0.28) {
      const u = easeInOutQuad(t / 0.28);
      out.attackerY = -u * 0.45;
      out.attackerScaleY = Math.max(0.08, 1 - u * 0.92);
      out.attackerScaleX = 1 + u * 0.35;
      out.attackerScaleZ = 1 + u * 0.35;
      out.attackerRotY = faceTargetYaw - u * Math.PI * 2;
      out.novaActive = u > 0.4;
      out.novaScale = 0.2 + (u - 0.4) * 0.8;
      out.novaOpacity = 0.4;
    } else if (t < impactT) {
      const u = (t - 0.28) / (impactT - 0.28);
      const e = easeOutCubic(u);
      out.attackerX = lerp(startX, endX, Math.min(1, u * 1.4));
      out.attackerZ = lerp(startZ, endZ, Math.min(1, u * 1.4));
      out.attackerY = lerp(-0.45, 0.95, e);
      out.attackerScaleY = 0.1 + e * 1.15;
      out.attackerScaleX = 1.25 - e * 0.25;
      out.attackerScaleZ = 1.25 - e * 0.25;
      out.attackerRotY = faceTargetYaw + u * Math.PI * 3;
      out.novaActive = true;
      out.novaScale = 0.5 + u * 0.9;
      out.novaOpacity = 0.45 + u * 0.5;
      out.pillarActive = true;
      out.pillarScale = 0.35 + u * 0.85;
      out.pillarOpacity = 0.4 + u * 0.5;
    } else {
      const u = (t - impactT) / (1 - impactT);
      const e = easeInOutQuad(u);
      out.attackerX = endX;
      out.attackerZ = endZ;
      out.attackerY = (1 - e) * 0.95;
      out.attackerScaleY = lerp(1.25, 1, e);
      out.attackerRotY = lerp(faceTargetYaw, baseYaw, e);
      out.novaActive = u < 0.62;
      out.novaScale = 1.3 + u * 4.5;
      out.novaOpacity = Math.max(0, 0.95 * (1 - u / 0.62));
      out.pillarActive = u < 0.45;
      out.pillarScale = 1.2 + u * 1.8;
      out.pillarOpacity = Math.max(0, 0.85 * (1 - u / 0.45));
      out.ringActive = u < 0.78;
      out.ringScale = 0.5 + u * 4.1;
      out.ringOpacity = Math.max(0, 1 - u / 0.78);
    }
  } else {
    // CLASSIC & CRUSADER: Bespoke per-piece choreography (Crusader amplifies slam height, roll & heavy crunch!)
    const isCrusader = pieceSet === 'crusader';
    const powerMult = isCrusader ? 1.28 : 1.0;

    if (attacker === 'p') {
      const isGiantSlayer = PIECE_MATERIAL_VALUE[victim] >= 5;
      if (t < 0.22) {
        const u = easeOutCubic(t / 0.22);
        out.attackerX = startX - nx * 0.18 * u * powerMult;
        out.attackerZ = startZ - nz * 0.18 * u * powerMult;
        out.attackerRotX = 0.32 * u * powerMult;
        out.attackerScaleY = 1 - 0.2 * u;
        out.attackerScaleX = 1 + 0.14 * u;
        out.attackerScaleZ = 1 + 0.14 * u;
      } else if (t < impactT) {
        const u = (t - 0.22) / (impactT - 0.22);
        const e = easeInOutQuad(u);
        out.attackerX = lerp(startX - nx * 0.18, endX - nx * 0.14, e);
        out.attackerZ = lerp(startZ - nz * 0.18, endZ - nz * 0.14, e);
        out.attackerY =
          Math.sin(u * Math.PI) * (isGiantSlayer ? 1.95 : 0.62) * powerMult;
        out.attackerRotX = isGiantSlayer ? -u * Math.PI * 2 : -0.52 * u;
        out.attackerRotY =
          faceTargetYaw + (isGiantSlayer || isCrusader ? 0 : u * Math.PI * 2);
      } else {
        const u = (t - impactT) / (1 - impactT);
        const e = easeOutCubic(u);
        out.attackerX = lerp(endX - nx * 0.14, endX, e);
        out.attackerZ = lerp(endZ - nz * 0.14, endZ, e);
        out.attackerY = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) * 0.34 : 0;
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, easeInOutQuad(u));
        out.slashActive = u < 0.36;
        out.slashScale = 0.55 + u * (isGiantSlayer ? 4.4 : 3.2) * powerMult;
        out.slashOpacity = Math.max(0, 1 - u / 0.36);
        out.slashRotY = faceTargetYaw + u * 2.4;
        out.slashRotZ = isGiantSlayer ? 0.85 : 0.3;
        out.ringActive = u < 0.68;
        out.ringScale = 0.3 + u * (isGiantSlayer ? 3.2 : 2.2) * powerMult;
        out.ringOpacity = Math.max(0, 1 - u / 0.68);
        out.secondaryRingActive =
          (isGiantSlayer || isCrusader) && u > 0.08 && u < 0.82;
        out.secondaryRingScale = 0.2 + Math.max(0, u - 0.08) * 3.8;
        out.secondaryRingOpacity = Math.max(0, 0.8 - (u - 0.08) / 0.74);
      }
    } else if (attacker === 'n') {
      if (t < 0.22) {
        const u = easeOutCubic(t / 0.22);
        out.attackerRotX = 0.62 * Math.sin(u * Math.PI * 0.5) * powerMult;
        out.attackerY = 0.28 * u;
      } else if (t < impactT) {
        const u = (t - 0.22) / (impactT - 0.22);
        const e = easeInOutQuad(u);
        out.attackerX = lerp(startX, endX, e);
        out.attackerZ = lerp(startZ, endZ, e);
        out.attackerY = Math.sin(u * Math.PI) * 3.05 * powerMult;
        out.attackerRotX = lerp(0.62, -0.78, u);
        out.attackerRotY = faceTargetYaw + Math.sin(u * Math.PI) * 0.55;
        out.attackerRotZ = Math.sin(u * Math.PI * 2) * 0.24;
      } else {
        const u = (t - impactT) / (1 - impactT);
        out.attackerX = endX;
        out.attackerZ = endZ;
        const bounce = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) : 0;
        out.attackerScaleY = 1 - 0.3 * bounce * powerMult;
        out.attackerScaleX = 1 + 0.24 * bounce;
        out.attackerScaleZ = 1 + 0.24 * bounce;
        out.attackerRotX = lerp(-0.78, 0, easeOutCubic(Math.min(1, u * 2.1)));
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, easeInOutQuad(u));
        out.slashActive = u < 0.34;
        out.slashScale = 0.7 + u * 4.2;
        out.slashOpacity = Math.max(0, 1 - u / 0.34);
        out.slashRotY = faceTargetYaw + u * 3.1;
        out.slashRotZ = -0.45;
        out.ringActive = u < 0.72;
        out.ringScale = 0.35 + u * 3.5;
        out.ringOpacity = Math.max(0, 1 - u / 0.72);
        out.secondaryRingActive = u > 0.08 && u < 0.88;
        out.secondaryRingScale = 0.25 + Math.max(0, u - 0.08) * 4.1;
        out.secondaryRingOpacity = Math.max(0, 0.85 - (u - 0.08) / 0.8);
      }
    } else if (attacker === 'b') {
      if (t < 0.24) {
        const u = easeOutCubic(t / 0.24);
        out.attackerY = u * 0.95;
        out.attackerRotY = faceTargetYaw + u * Math.PI * 2;
        out.beamActive = u > 0.35;
        out.beamProgress = (u - 0.35) / 0.65;
        out.novaActive = u > 0.5;
        out.novaScale = 0.15 + (u - 0.5) * 0.8;
        out.novaOpacity = 0.45;
      } else if (t < impactT) {
        const u = (t - 0.24) / (impactT - 0.24);
        out.attackerY = 0.95 + Math.sin(u * Math.PI * 5) * 0.09;
        out.attackerRotY = faceTargetYaw + Math.PI * 2 + u * Math.PI * 4;
        out.beamActive = true;
        out.beamProgress = 1;
        out.pillarActive = true;
        out.pillarScale = 0.3 + u * 0.95;
        out.pillarOpacity = 0.35 + u * 0.65;
        out.novaActive = true;
        out.novaScale = 0.55 + u * 0.5;
        out.novaOpacity = 0.5 + u * 0.4;
      } else {
        const u = (t - impactT) / (1 - impactT);
        const e = easeInOutQuad(u);
        out.attackerX = lerp(startX, endX, e);
        out.attackerZ = lerp(startZ, endZ, e);
        out.attackerY = (1 - e) * 0.95 + Math.sin(u * Math.PI) * 0.32;
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, e);
        out.beamActive = u < 0.22;
        out.beamProgress = Math.max(0, 1 - u / 0.22);
        out.pillarActive = u < 0.52;
        out.pillarScale = 1.2 + u * 1.9;
        out.pillarOpacity = Math.max(0, 0.95 - u / 0.52);
        out.novaActive = u < 0.45;
        out.novaScale = 1.05 + u * 3.1;
        out.novaOpacity = Math.max(0, 0.9 - u / 0.45);
        out.ringActive = u < 0.72;
        out.ringScale = 0.4 + u * 2.9;
        out.ringOpacity = Math.max(0, 1 - u / 0.72);
      }
    } else if (attacker === 'r') {
      if (t < 0.22) {
        const u = easeOutCubic(t / 0.22);
        out.attackerX =
          startX - nx * 0.32 * u * powerMult + Math.sin(u * 50) * 0.03 * u;
        out.attackerZ =
          startZ - nz * 0.32 * u * powerMult + Math.cos(u * 50) * 0.03 * u;
        out.attackerScaleY = 1 - 0.22 * u;
        out.attackerScaleX = 1 + 0.18 * u;
        out.attackerScaleZ = 1 + 0.18 * u;
      } else if (t < impactT) {
        const u = (t - 0.22) / (impactT - 0.22);
        const accel = u * u * u;
        out.attackerX = lerp(startX - nx * 0.32, endX, accel);
        out.attackerZ = lerp(startZ - nz * 0.32, endZ, accel);
        out.attackerY = Math.sin(u * Math.PI) * (isCrusader ? 0.45 : 0.16);
        out.attackerRotX = -0.32 * accel;
        out.attackerScaleZ = 1 + 0.24 * accel;
        out.attackerScaleX = 1 - 0.1 * accel;
      } else {
        const u = (t - impactT) / (1 - impactT);
        const overshoot = Math.sin(Math.min(1, u * 2.4) * Math.PI) * 0.24;
        out.attackerX = endX + nx * overshoot;
        out.attackerZ = endZ + nz * overshoot;
        out.attackerRotX = lerp(-0.32, 0, easeOutCubic(Math.min(1, u * 2)));
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, easeInOutQuad(u));
        out.slashActive = u < 0.32;
        out.slashScale = 0.9 + u * 4.5;
        out.slashOpacity = Math.max(0, 1 - u / 0.32);
        out.slashRotY = faceTargetYaw;
        out.slashRotZ = 0.05;
        out.ringActive = u < 0.76;
        out.ringScale = 0.45 + u * 3.8 * powerMult;
        out.ringOpacity = Math.max(0, 1 - u / 0.76);
        out.secondaryRingActive = u > 0.07 && u < 0.9;
        out.secondaryRingScale = 0.3 + Math.max(0, u - 0.07) * 4.5;
        out.secondaryRingOpacity = Math.max(0, 0.9 - (u - 0.07) / 0.83);
      }
    } else if (attacker === 'q') {
      if (t < 0.26) {
        const u = easeOutCubic(t / 0.26);
        out.attackerX = lerp(startX, standX, u);
        out.attackerZ = lerp(startZ, standZ, u);
        out.attackerY = 0.72 * u;
        out.attackerRotY = faceTargetYaw + u * Math.PI * 2;
      } else if (t < impactT) {
        const u = (t - 0.26) / (impactT - 0.26);
        out.attackerX = standX;
        out.attackerZ = standZ;
        out.attackerY = 0.72 + Math.sin(u * Math.PI) * 0.38;
        out.attackerRotY = faceTargetYaw + Math.sin(u * Math.PI * 3) * 0.35;
        out.novaActive = true;
        out.novaScale = 0.2 + u * 0.85;
        out.novaOpacity = 0.3 + u * 0.65;
        out.beamActive = u > 0.25;
        out.beamProgress = clamp01((u - 0.25) / 0.5);
      } else {
        const u = (t - impactT) / (1 - impactT);
        const e = easeInOutQuad(u);
        out.attackerX = lerp(standX, endX, e);
        out.attackerZ = lerp(standZ, endZ, e);
        out.attackerY = (1 - e) * 0.72;
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, e);
        out.novaActive = u < 0.62;
        out.novaScale = 1.05 + u * 4.2;
        out.novaOpacity = Math.max(0, 0.95 * (1 - u / 0.62));
        out.pillarActive = u < 0.42;
        out.pillarScale = 0.9 + u * 2.1;
        out.pillarOpacity = Math.max(0, 0.85 * (1 - u / 0.42));
        out.ringActive = u < 0.78;
        out.ringScale = 0.55 + u * 4.2;
        out.ringOpacity = Math.max(0, 1 - u / 0.78);
        out.secondaryRingActive = u > 0.08 && u < 0.92;
        out.secondaryRingScale = 0.4 + Math.max(0, u - 0.08) * 5.0;
        out.secondaryRingOpacity = Math.max(0, 0.9 - (u - 0.08) / 0.84);
      }
    } else {
      if (t < 0.26) {
        const u = easeOutCubic(t / 0.26);
        out.attackerX = lerp(startX, standX, u);
        out.attackerZ = lerp(startZ, standZ, u);
        out.attackerY = Math.sin(u * Math.PI) * 0.26;
        out.pillarActive = u > 0.45;
        out.pillarScale = 0.25 + (u - 0.45) * 0.6;
        out.pillarOpacity = 0.4;
      } else if (t < impactT) {
        const u = (t - 0.26) / (impactT - 0.26);
        out.attackerX = lerp(standX, endX, easeInOutQuad(u));
        out.attackerZ = lerp(standZ, endZ, easeInOutQuad(u));
        out.attackerY = Math.sin(u * Math.PI) * 1.65 * powerMult;
        out.attackerRotX = -0.45 * Math.sin(u * Math.PI);
        out.pillarActive = true;
        out.pillarScale = 0.55 + u * 0.95;
        out.pillarOpacity = 0.5 + u * 0.5;
      } else {
        const u = (t - impactT) / (1 - impactT);
        out.attackerX = endX;
        out.attackerZ = endZ;
        out.attackerY = 0;
        out.attackerRotY = lerp(faceTargetYaw, baseYaw, easeInOutQuad(u));
        out.slashActive = u < 0.38;
        out.slashScale = 0.85 + u * 4.3;
        out.slashOpacity = Math.max(0, 1 - u / 0.38);
        out.slashRotY = faceTargetYaw + u * 2.8;
        out.slashRotZ = 0.6;
        out.pillarActive = u < 0.55;
        out.pillarScale = 1.45 + u * 2.0;
        out.pillarOpacity = Math.max(0, 0.98 * (1 - u / 0.55));
        out.ringActive = u < 0.76;
        out.ringScale = 0.5 + u * 3.6;
        out.ringOpacity = Math.max(0, 1 - u / 0.76);
        out.secondaryRingActive = u > 0.08 && u < 0.88;
        out.secondaryRingScale = 0.35 + Math.max(0, u - 0.08) * 4.4;
        out.secondaryRingOpacity = Math.max(0, 0.85 - (u - 0.08) / 0.8);
      }
    }
  }

  // --- VICTIM-SPECIFIC PRE-SHATTER REACTION ---
  if (out.victimVisible) {
    const prep = clamp01((t - 0.16) / Math.max(0.05, impactT - 0.16));

    if (
      attacker === 'q' ||
      pieceSet === 'astral' ||
      pieceSet === 'eldritch'
    ) {
      // Telekinetic / Astral / Abyssal levitation & frantic spin!
      out.victimY = easeOutCubic(prep) * 1.85;
      out.victimRotY = victimBaseYaw + prep * Math.PI * 6.0;
      out.victimRotX = Math.sin(prep * Math.PI * 4) * 0.55;
      out.victimRotZ = Math.cos(prep * Math.PI * 3) * 0.35;
      out.victimScale = 1 - prep * 0.14;
    } else if (pieceSet === 'cyber') {
      // Holographic glitch jitter lock-on
      out.victimX = endX + Math.sin(prep * 90) * 0.09 * prep;
      out.victimZ = endZ + Math.cos(prep * 78) * 0.07 * prep;
      out.victimY = prep * 0.45;
      out.victimScale = 1 + Math.sin(prep * 60) * 0.08;
    } else {
      switch (victim) {
        case 'p':
          out.victimRotX = prep * 0.36;
          out.victimX = endX + Math.sin(prep * 46) * 0.055 * prep;
          break;
        case 'n':
          out.victimY = Math.sin(prep * Math.PI) * 0.45;
          out.victimRotX = -prep * 0.68;
          break;
        case 'b':
          out.victimY = prep * 0.35;
          out.victimRotY = victimBaseYaw + prep * Math.PI * 3.5;
          break;
        case 'r':
          out.victimX = endX + Math.sin(prep * 52) * 0.075 * prep;
          out.victimZ = endZ + Math.cos(prep * 52) * 0.075 * prep;
          out.victimRotZ = prep * 0.24;
          break;
        case 'q':
          out.victimY = prep * 0.52;
          out.victimRotY = victimBaseYaw + prep * Math.PI * 4.0;
          out.victimScale = 1 + Math.sin(prep * 34) * 0.07;
          break;
        case 'k':
          out.victimRotZ = prep * 0.55;
          out.victimY = prep * 0.25;
          break;
      }
    }
  }
}
