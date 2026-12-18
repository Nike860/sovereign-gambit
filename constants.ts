import {MusicTrack} from './utils/helper';
import type {ColorThemeId, MusicTrackId, PieceSetId, PieceType} from './types';

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Sovereign Gambit',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'Game',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'Game',
  },

  // --- Camera ---
  fov: {
    value: 44,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 30,
    max: 75,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 9.2,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 9.6,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals ---
  backgroundColor: {
    value: '#121526',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  primaryColor: {
    value: '#eab308',
    type: 'color',
    label: 'Primary Accent Color',
    group: 'Visuals',
  },
  fontFamily: {
    value: "'Cinzel', Georgia, serif",
    type: 'string',
    label: 'Font Family',
    group: 'Visuals',
  },
  ambientColor: {
    value: '#8894b8',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.6,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 5,
    step: 0.1,
  },
  sunColor: {
    value: '#fff4dc',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.4,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 10,
    step: 0.1,
  },
  hemiSkyColor: {
    value: '#8db4e8',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#665b4c',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.1,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.4,
    max: 2.5,
    step: 0.1,
  },

  // --- Rules & Cinematics ---
  captureDurationSec: {
    value: 1.85,
    type: 'number',
    label: 'Capture Animation Length (s)',
    group: 'Cinematics',
    min: 0.85,
    max: 2.6,
    step: 0.05,
  },
  moveDurationSec: {
    value: 0.34,
    type: 'number',
    label: 'Piece Move Speed (s)',
    group: 'Cinematics',
    min: 0.15,
    max: 0.75,
    step: 0.05,
  },
  cinematicCameraZoom: {
    value: true,
    type: 'boolean',
    label: 'Cinematic Capture Camera',
    group: 'Cinematics',
  },
  cameraShakeIntensity: {
    value: 1.0,
    type: 'number',
    label: 'Impact Shake Intensity',
    group: 'Cinematics',
    min: 0,
    max: 2.0,
    step: 0.1,
  },
  aiThinkDelayMs: {
    value: 450,
    type: 'number',
    label: 'AI Response Delay (ms)',
    group: 'Rules',
    min: 150,
    max: 1200,
    step: 50,
  },
  captureScoreMultiplier: {
    value: 1.0,
    type: 'number',
    label: 'Capture Score Multiplier',
    group: 'Rules',
    min: 0.5,
    max: 2.5,
    step: 0.25,
  },

  // --- Physics ---
  gravity: {
    value: -14,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: -4,
    step: 0.5,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'System',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'System',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'System',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.18,
    type: 'number',
    label: 'Music Volume',
    group: 'Audio',
    min: 0,
    max: 0.6,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.7,
    type: 'number',
    label: 'SFX Volume',
    group: 'Audio',
    min: 0,
    max: 1,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value:
      'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'Audio',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

/** Optional presets for the game. */
export const PRESETS = {};

export const TOTAL_LEVELS = 3;
export const BOARD_SQUARE_SIZE = 1.0;

export const THEME = {
  fontDisplay: "'Cinzel', Georgia, serif",
  fontBody: "'Inter', system-ui, -apple-system, sans-serif",
  goldAccent: '#f5c451',
  panelBg: 'rgba(13, 17, 30, 0.94)',
  borderGold: 'rgba(245, 196, 81, 0.45)',
};

export interface ColorThemePalette {
  id: ColorThemeId;
  name: string;
  shortName: string;
  swatch: [string, string, string];
  bg: string;
  fogColor: string;
  lightTile: string;
  darkTile: string;
  boardFrame: string;
  boardTrim: string;
  floorBase: string;
  floorAccent: string;
  pillarColor: string;
  whitePiece: string;
  whiteAccent: string;
  blackPiece: string;
  blackAccent: string;
  brazierColor: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  selectGlow: string;
  moveGlow: string;
  captureGlow: string;
  lastMoveTint: string;
}

export const COLOR_THEMES: Record<ColorThemeId, ColorThemePalette> = {
  obsidian: {
    id: 'obsidian',
    name: 'Royal Obsidian',
    shortName: 'Obsidian',
    swatch: ['#f3e7d0', '#2b3042', '#eab308'],
    bg: '#131728',
    fogColor: '#131728',
    lightTile: '#efe3cd',
    darkTile: '#2a3146',
    boardFrame: '#1f1916',
    boardTrim: '#d9a441',
    floorBase: '#272c3d',
    floorAccent: '#1a1e2b',
    pillarColor: '#454c63',
    whitePiece: '#f8f0df',
    whiteAccent: '#eab308',
    blackPiece: '#2c3144',
    blackAccent: '#c084fc',
    brazierColor: '#ffaa44',
    sunColor: '#fff3da',
    sunIntensity: 3.5,
    hemiSky: '#98bce8',
    hemiGround: '#6b5c49',
    hemiIntensity: 1.15,
    ambientColor: '#8d9bc2',
    ambientIntensity: 1.65,
    selectGlow: '#facc15',
    moveGlow: '#38bdf8',
    captureGlow: '#f43f5e',
    lastMoveTint: '#d97706',
  },
  emerald: {
    id: 'emerald',
    name: 'Imperial Emerald',
    shortName: 'Emerald',
    swatch: ['#f4efe1', '#1b5e4b', '#d4af37'],
    bg: '#0f231e',
    fogColor: '#0f231e',
    lightTile: '#f2ead7',
    darkTile: '#1d5c4a',
    boardFrame: '#2d1e15',
    boardTrim: '#d6ae4b',
    floorBase: '#1f3b32',
    floorAccent: '#142923',
    pillarColor: '#406055',
    whitePiece: '#fcf5e6',
    whiteAccent: '#d4af37',
    blackPiece: '#1f3b34',
    blackAccent: '#34d399',
    brazierColor: '#ffca66',
    sunColor: '#fff7e0',
    sunIntensity: 3.6,
    hemiSky: '#a8e6cf',
    hemiGround: '#645c48',
    hemiIntensity: 1.2,
    ambientColor: '#8db8a8',
    ambientIntensity: 1.7,
    selectGlow: '#fde047',
    moveGlow: '#34d399',
    captureGlow: '#fb7185',
    lastMoveTint: '#ca8a04',
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson Dusk',
    shortName: 'Crimson',
    swatch: ['#f2dfcc', '#6d232c', '#f59e0b'],
    bg: '#231318',
    fogColor: '#231318',
    lightTile: '#f0dcc7',
    darkTile: '#6d232b',
    boardFrame: '#291714',
    boardTrim: '#e08b3e',
    floorBase: '#3c2529',
    floorAccent: '#28171a',
    pillarColor: '#664347',
    whitePiece: '#faecd9',
    whiteAccent: '#f59e0b',
    blackPiece: '#3d1d24',
    blackAccent: '#fb7185',
    brazierColor: '#ff7b33',
    sunColor: '#ffe4c4',
    sunIntensity: 3.5,
    hemiSky: '#f4b59c',
    hemiGround: '#755346',
    hemiIntensity: 1.15,
    ambientColor: '#b88f8a',
    ambientIntensity: 1.65,
    selectGlow: '#fbbf24',
    moveGlow: '#38bdf8',
    captureGlow: '#ff3b5c',
    lastMoveTint: '#f59e0b',
  },
  sapphire: {
    id: 'sapphire',
    name: 'Glacier Sapphire',
    shortName: 'Sapphire',
    swatch: ['#e8f2fc', '#244b7c', '#67e8f9'],
    bg: '#101d31',
    fogColor: '#101d31',
    lightTile: '#e6f0fa',
    darkTile: '#264d7d',
    boardFrame: '#1b283b',
    boardTrim: '#94c5f8',
    floorBase: '#243a56',
    floorAccent: '#18283e',
    pillarColor: '#56759c',
    whitePiece: '#f4f9ff',
    whiteAccent: '#38bdf8',
    blackPiece: '#1f3654',
    blackAccent: '#a5f3fc',
    brazierColor: '#67e8f9',
    sunColor: '#eef8ff',
    sunIntensity: 3.7,
    hemiSky: '#b7dcff',
    hemiGround: '#596b80',
    hemiIntensity: 1.25,
    ambientColor: '#9cb9d8',
    ambientIntensity: 1.75,
    selectGlow: '#fde047',
    moveGlow: '#22d3ee',
    captureGlow: '#f43f5e',
    lastMoveTint: '#38bdf8',
  },
  gilded: {
    id: 'gilded',
    name: 'Sunlit Pharaoh',
    shortName: 'Pharaoh',
    swatch: ['#f7e3b5', '#214578', '#f59e0b'],
    bg: '#241b12',
    fogColor: '#241b12',
    lightTile: '#f5dfae',
    darkTile: '#244775',
    boardFrame: '#3b2914',
    boardTrim: '#f5b83d',
    floorBase: '#453520',
    floorAccent: '#2e2214',
    pillarColor: '#7a6343',
    whitePiece: '#fff4d6',
    whiteAccent: '#f59e0b',
    blackPiece: '#1c3354',
    blackAccent: '#fbbf24',
    brazierColor: '#ffbe3b',
    sunColor: '#fff0c7',
    sunIntensity: 3.8,
    hemiSky: '#ffe3a8',
    hemiGround: '#876942',
    hemiIntensity: 1.25,
    ambientColor: '#ccb082',
    ambientIntensity: 1.75,
    selectGlow: '#fde047',
    moveGlow: '#38bdf8',
    captureGlow: '#f97316',
    lastMoveTint: '#eab308',
  },
  amethyst: {
    id: 'amethyst',
    name: 'Twilight Amethyst',
    shortName: 'Amethyst',
    swatch: ['#efe4fa', '#4c266e', '#e879f9'],
    bg: '#180f26',
    fogColor: '#180f26',
    lightTile: '#ede1f8',
    darkTile: '#4a256b',
    boardFrame: '#241433',
    boardTrim: '#d896ff',
    floorBase: '#301d45',
    floorAccent: '#20132e',
    pillarColor: '#5c4078',
    whitePiece: '#f8f0ff',
    whiteAccent: '#d946ef',
    blackPiece: '#2c1742',
    blackAccent: '#c084fc',
    brazierColor: '#e879f9',
    sunColor: '#f7e6ff',
    sunIntensity: 3.55,
    hemiSky: '#d4a6ff',
    hemiGround: '#59416e',
    hemiIntensity: 1.2,
    ambientColor: '#a88ec2',
    ambientIntensity: 1.7,
    selectGlow: '#fde047',
    moveGlow: '#a78bfa',
    captureGlow: '#f43f5e',
    lastMoveTint: '#c084fc',
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Courtyard',
    shortName: 'Sakura',
    swatch: ['#fff0f5', '#8c3b57', '#fda4af'],
    bg: '#24151e',
    fogColor: '#24151e',
    lightTile: '#fcebf1',
    darkTile: '#873a55',
    boardFrame: '#331c24',
    boardTrim: '#f7a6b9',
    floorBase: '#402630',
    floorAccent: '#2c1921',
    pillarColor: '#754e5d',
    whitePiece: '#fff7fa',
    whiteAccent: '#f472b6',
    blackPiece: '#3b1c28',
    blackAccent: '#fda4af',
    brazierColor: '#ff9eb5',
    sunColor: '#ffedf2',
    sunIntensity: 3.65,
    hemiSky: '#ffc4d6',
    hemiGround: '#75505e',
    hemiIntensity: 1.2,
    ambientColor: '#c999ab',
    ambientIntensity: 1.7,
    selectGlow: '#fde047',
    moveGlow: '#38bdf8',
    captureGlow: '#fb7185',
    lastMoveTint: '#f472b6',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Magma Forge',
    shortName: 'Volcanic',
    swatch: ['#d9cec5', '#3b2422', '#ff5722'],
    bg: '#1c100e',
    fogColor: '#1c100e',
    lightTile: '#d8ccc2',
    darkTile: '#3b221f',
    boardFrame: '#211311',
    boardTrim: '#ff6d2e',
    floorBase: '#331d19',
    floorAccent: '#1f110f',
    pillarColor: '#593b34',
    whitePiece: '#f2e8df',
    whiteAccent: '#fb923c',
    blackPiece: '#261817',
    blackAccent: '#ff5722',
    brazierColor: '#ff5722',
    sunColor: '#ffdcc2',
    sunIntensity: 3.6,
    hemiSky: '#ffa880',
    hemiGround: '#633c30',
    hemiIntensity: 1.15,
    ambientColor: '#b58472',
    ambientIntensity: 1.65,
    selectGlow: '#facc15',
    moveGlow: '#38bdf8',
    captureGlow: '#ff3d00',
    lastMoveTint: '#f97316',
  },
};

export const COLOR_THEME_ORDER: ColorThemeId[] = [
  'obsidian',
  'emerald',
  'crimson',
  'sapphire',
  'gilded',
  'amethyst',
  'sakura',
  'volcanic',
];

export interface PieceSetMeta {
  id: PieceSetId;
  name: string;
  shortName: string;
  tagline: string;
  motionStyle: string;
  vfxColor: string;
  metalness: number;
  roughness: number;
}

export const PIECE_SETS: Record<PieceSetId, PieceSetMeta> = {
  classic: {
    id: 'classic',
    name: 'Classic Grandmaster',
    shortName: 'Grandmaster',
    tagline: 'Sculpted bevelled Staunton marble & onyx',
    motionStyle: 'Regal Glide · Ceremonial Arc',
    vfxColor: '#facc15',
    metalness: 0.22,
    roughness: 0.32,
  },
  crusader: {
    id: 'crusader',
    name: 'Ironwood Crusaders',
    shortName: 'Crusaders',
    tagline: 'Armored helms, shields & fortress towers',
    motionStyle: 'Heavy March · Shield Slam',
    vfxColor: '#f97316',
    metalness: 0.45,
    roughness: 0.36,
  },
  astral: {
    id: 'astral',
    name: 'Astral Monoliths',
    shortName: 'Astral',
    tagline: 'Floating faceted crystals & orbital halos',
    motionStyle: 'Phase Blink · Starlight Beam',
    vfxColor: '#38bdf8',
    metalness: 0.35,
    roughness: 0.2,
  },
  clockwork: {
    id: 'clockwork',
    name: 'Brass Clockwork',
    shortName: 'Clockwork',
    tagline: 'Riveted gearwork automatons & cogs',
    motionStyle: 'Gear Ratchet · Piston Overdrive',
    vfxColor: '#fbbf24',
    metalness: 0.65,
    roughness: 0.28,
  },
  shogun: {
    id: 'shogun',
    name: 'Crimson Shogun',
    shortName: 'Shogun',
    tagline: 'Kabuto crests, pagodas & bladed crowns',
    motionStyle: 'Iaijutsu Dash · Flash Cleave',
    vfxColor: '#fb7185',
    metalness: 0.52,
    roughness: 0.26,
  },
  pharaoh: {
    id: 'pharaoh',
    name: 'Solar Pharaoh',
    shortName: 'Pharaoh',
    tagline: 'Stepped pyramids, obelisks & solar disks',
    motionStyle: 'Solar Levitation · Sky Pillar',
    vfxColor: '#f59e0b',
    metalness: 0.58,
    roughness: 0.24,
  },
  cyber: {
    id: 'cyber',
    name: 'Neon Cyber',
    shortName: 'Cyber',
    tagline: 'Hover-thruster drones & holographic prisms',
    motionStyle: 'Thruster Boost · Plasma Laser',
    vfxColor: '#22d3ee',
    metalness: 0.72,
    roughness: 0.16,
  },
  eldritch: {
    id: 'eldritch',
    name: 'Abyssal Relics',
    shortName: 'Abyssal',
    tagline: 'Horned dark totems & runic void spires',
    motionStyle: 'Shadow Submerge · Void Nova',
    vfxColor: '#c084fc',
    metalness: 0.38,
    roughness: 0.3,
  },
};

export const PIECE_SET_ORDER: PieceSetId[] = [
  'classic',
  'crusader',
  'astral',
  'clockwork',
  'shogun',
  'pharaoh',
  'cyber',
  'eldritch',
];

export interface AiTierConfig {
  level: number;
  name: string;
  subtitle: string;
  elo: number;
  depth: number;
  blunderChance: number;
  winBonus: number;
}

export const INITIAL_PLAYER_ELO = 1200;

export const AI_TIERS: AiTierConfig[] = [
  {
    level: 1,
    name: 'Apprentice Strategist',
    subtitle: 'Tier I · Opening Tactics',
    elo: 1050,
    depth: 1,
    blunderChance: 0.22,
    winBonus: 500,
  },
  {
    level: 2,
    name: 'Grand Tactician',
    subtitle: 'Tier II · Sharp Counterplay',
    elo: 1350,
    depth: 2,
    blunderChance: 0.06,
    winBonus: 900,
  },
  {
    level: 3,
    name: 'Sovereign Master',
    subtitle: 'Tier III · Championship Finale',
    elo: 1650,
    depth: 3,
    blunderChance: 0,
    winBonus: 1500,
  },
];

export function calculateEloChange(
  playerElo: number,
  opponentElo: number,
  actualScore: 1 | 0.5 | 0,
  kFactor = 32,
): {newElo: number; delta: number} {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const rawDelta = Math.round(kFactor * (actualScore - expected));
  const newElo = Math.max(400, playerElo + rawDelta);
  return {newElo, delta: newElo - playerElo};
}

export function getEloRankTitle(elo: number): string {
  if (elo >= 1800) return 'Sovereign GM';
  if (elo >= 1600) return 'Intl. Master';
  if (elo >= 1400) return 'FIDE Master';
  if (elo >= 1250) return 'Cand. Master';
  if (elo >= 1100) return 'Club Player';
  return 'Novice';
}

export interface MusicOptionMeta {
  id: MusicTrackId;
  label: string;
  mood: string;
  url: string;
}

export const MUSIC_OPTIONS: readonly MusicOptionMeta[] = [
  {
    id: 'heroes_journey',
    label: 'Royal March',
    mood: 'Orchestral Adventure',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
  },
  {
    id: 'titan_clash',
    label: 'Titan Clash',
    mood: 'Epic Battle Brass',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
  },
  {
    id: 'zen_garden',
    label: 'Zen Study',
    mood: 'Tranquil Koto & Flute',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/zen_garden.mp3',
  },
  {
    id: 'chrome_cobblestone',
    label: 'Club Lounge',
    mood: 'Precision Smooth Jazz',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/chrome_cobblestone.mp3',
  },
];

export const PIECE_MATERIAL_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_CAPTURE_POINTS: Record<PieceType, number> = {
  p: 100,
  n: 300,
  b: 320,
  r: 500,
  q: 900,
  k: 1200,
};

export const PIECE_DISPLAY_NAME: Record<PieceType, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

/** Background music tracks available for the game to use. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'heroes_journey',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
    description:
      'Uplifting orchestral adventure with horns, flute and harp. Use this for fantasy, RPG or exploration games.',
  },
  {
    name: 'titan_clash',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
    description:
      'Epic, relentless orchestral battle music with war drums and brass. Use this for boss fights or intense final levels.',
  },
  {
    name: 'zen_garden',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/zen_garden.mp3',
    description:
      'Tranquil koto, bamboo flute and bells. Use this for calm, meditative or zen puzzle games.',
  },
  {
    name: 'chrome_cobblestone',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/chrome_cobblestone.mp3',
    description:
      'A smooth jazz track with a slightly industrial sound. Good for games that require precision and concentration.',
  },
];
