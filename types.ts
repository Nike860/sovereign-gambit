// tslint:disable
/* eslint-disable */

/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

// --- Sovereign Gambit Chess Types ---

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ColorThemeId =
  | 'obsidian'
  | 'emerald'
  | 'crimson'
  | 'sapphire'
  | 'gilded'
  | 'amethyst'
  | 'sakura'
  | 'volcanic';
export type PieceSetId =
  | 'classic'
  | 'crusader'
  | 'astral'
  | 'clockwork'
  | 'shogun'
  | 'pharaoh'
  | 'cyber'
  | 'eldritch';
export type GameMode = 'ranked' | 'practice';
export type MusicTrackId =
  | 'heroes_journey'
  | 'titan_clash'
  | 'zen_garden'
  | 'chrome_cobblestone';

export interface BoardCoord {
  row: number; // 0 = Rank 8 (Black back rank, -Z), 7 = Rank 1 (White back rank, +Z)
  col: number; // 0 = File A (-X), 7 = File H (+X)
}

export interface ChessPieceData {
  id: string;
  color: PieceColor;
  type: PieceType;
  row: number;
  col: number;
  hasMoved: boolean;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: BoardCoord;
  to: BoardCoord;
  piece: ChessPieceData;
  captured?: ChessPieceData;
  promotion?: PieceType;
  isEnPassant?: boolean;
  isCastle?: 'kingside' | 'queenside';
  rookFrom?: BoardCoord;
  rookTo?: BoardCoord;
  rookPieceId?: string;
}

export interface ChessBoardState {
  board: (ChessPieceData | null)[][];
  turn: PieceColor;
  castling: CastlingRights;
  enPassantTarget: BoardCoord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  lastMove: ChessMove | null;
}

export interface CaptureBannerInfo {
  title: string;
  subtitle: string;
  attackerColor: PieceColor;
  isGiantSlayer: boolean;
}

export interface ActiveMoveAnim {
  id: number;
  move: ChessMove;
  isCapture: boolean;
  elapsed: number;
  duration: number;
  impactTriggered: boolean;
  impactTime: number;
  banner: CaptureBannerInfo | null;
  nextState: ChessBoardState;
  attackerStartPos: Position3D;
  attackerEndPos: Position3D;
  victimPos: Position3D;
  rookStartPos?: Position3D;
  rookEndPos?: Position3D;
}

export interface PromotionRequest {
  from: BoardCoord;
  to: BoardCoord;
  piece: ChessPieceData;
  captured?: ChessPieceData;
}

export interface MatchHudSnapshot {
  turn: PieceColor;
  inCheck: boolean;
  checkColor: PieceColor | null;
  materialDiff: number;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  moveCount: number;
  canUndo: boolean;
  aiThinking: boolean;
  captureBanner: CaptureBannerInfo | null;
  cinematicActive: boolean;
  impactFlash: number;
  lastOutcomeReason: string;
}

export interface MatchResultSummary {
  outcome: 'win' | 'loss' | 'draw' | 'practice_end';
  winnerColor: PieceColor | null;
  reason: string;
  opponentElo: number;
}
