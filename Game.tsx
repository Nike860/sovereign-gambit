import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Bloom, EffectComposer} from '@react-three/postprocessing';
import {Physics} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  buildCaptureBanner,
  createEmptyCapturePose,
  createEmptyIdlePose,
  createEmptyMovePose,
  evaluateCapturePose,
  evaluateSkinIdlePose,
  evaluateSkinMovePose,
  getDebrisProfile,
  getImpactNormalizedTime,
  playCaptureImpactSfx,
  playCaptureStartSfx,
  playSkinMoveSfx,
} from './CaptureChoreography';
import {ChessPieceMesh} from './ChessPieces';
import {GrandHall} from './GrandHall';
import {
  applyMove,
  chooseBestMove,
  cloneBoardState,
  computeMaterialDiff,
  createInitialBoardState,
  evaluateMatchResolution,
  findKing,
  getAllPieces,
  getLegalMovesForSquare,
  isKingInCheck,
  squareToWorld,
} from './chessEngine';
import {
  AI_TIERS,
  COLOR_THEMES,
  PIECE_CAPTURE_POINTS,
  PIECE_MATERIAL_VALUE,
  TOTAL_LEVELS,
  getConfig,
  type ColorThemePalette,
} from './constants';
import {type InputSnapshot, useInput} from './input';
import type {
  ActiveMoveAnim,
  BoardCoord,
  ChessBoardState,
  ChessMove,
  ChessPieceData,
  ColorThemeId,
  GameMode,
  MatchHudSnapshot,
  MatchResultSummary,
  PieceSetId,
  PieceType,
  PromotionRequest,
} from './types';
import {gameAudio, type GameState} from './utils/helper';

export interface TouchState {
  stickX: number;
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
}

export interface GameControllerHandle {
  undoMove: () => void;
  cycleCameraView: () => void;
  flipBoardView: () => void;
  confirmPromotion: (pieceType: PieceType) => void;
  cancelPromotion: () => void;
}

export interface GameProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  exitChat: (payload: Record<string, unknown>) => Promise<void>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef?: MutableRefObject<InputSnapshot>;
  touchRef?: MutableRefObject<TouchState>;
  gameMode: GameMode;
  colorTheme: ColorThemeId;
  pieceSet: PieceSetId;
  assistOn: boolean;
  isGameMenuOpen: boolean;
  isHowToPlayOpen: boolean;
  captureSpeedMode: 'cinematic' | 'quick';
  onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  onMatchResult: (summary: MatchResultSummary) => void;
  onRequestPromotion: (req: PromotionRequest | null) => void;
  controllerRef: MutableRefObject<GameControllerHandle | null>;
}

// Static initial camera configuration (never recreated per render)
const INITIAL_CAMERA_CONFIG = {
  fov: getConfig('fov'),
  near: 0.1,
  far: 120,
  position: [
    getConfig('cameraX'),
    getConfig('cameraY'),
    getConfig('cameraZ'),
  ] as [number, number, number],
};

// --- Allocation-free scratch math objects ---
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _cinCamPos = new THREE.Vector3();
const _cinLookAt = new THREE.Vector3();
const _beamStart = new THREE.Vector3();
const _beamEnd = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _beamQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _shardDummy = new THREE.Object3D();
const _shardColor = new THREE.Color();
const _capturePose = createEmptyCapturePose();
const _movePose = createEmptyMovePose();
const _idlePose = createEmptyIdlePose();

interface ShardParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
}

const MAX_SHARDS = 64;

function createShardPool(): ShardParticle[] {
  return Array.from({length: MAX_SHARDS}, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    size: 0.1,
    life: 0,
    maxLife: 1,
    gravity: 12,
  }));
}

interface SceneProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  inputRef: MutableRefObject<InputSnapshot>;
  gameStateRef: MutableRefObject<GameState>;
  gameMode: GameMode;
  palette: ColorThemePalette;
  pieceSet: PieceSetId;
  assistOn: boolean;
  paused: boolean;
  captureSpeedMode: 'cinematic' | 'quick';
  onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  onMatchResult: (summary: MatchResultSummary) => void;
  onRequestPromotion: (req: PromotionRequest | null) => void;
  controllerRef: MutableRefObject<GameControllerHandle | null>;
  orbitRef: MutableRefObject<{
    yaw: number;
    targetYaw: number;
    pitch: number;
    radius: number;
    overhead: boolean;
  }>;
}

function ChessScene({
  gameState,
  setGameState,
  inputRef,
  gameStateRef,
  gameMode,
  palette,
  pieceSet,
  assistOn,
  paused,
  captureSpeedMode,
  onHudUpdate,
  onMatchResult,
  onRequestPromotion,
  controllerRef,
  orbitRef,
}: SceneProps) {
  const {camera, size} = useThree();

  const [boardState, setBoardState] = useState<ChessBoardState>(() =>
    createInitialBoardState(),
  );
  const boardStateRef = useRef<ChessBoardState>(boardState);
  boardStateRef.current = boardState;

  const historyRef = useRef<ChessBoardState[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<BoardCoord | null>(null);
  const [legalMoves, setLegalMoves] = useState<ChessMove[]>([]);
  const [cursorSquare, setCursorSquare] = useState<BoardCoord>({row: 6, col: 4});
  const [cursorVisible, setCursorVisible] = useState(false);
  const [hintMove, setHintMove] = useState<ChessMove | null>(null);

  const selectedRef = useRef<BoardCoord | null>(null);
  selectedRef.current = selectedSquare;
  const legalMovesRef = useRef<ChessMove[]>([]);
  legalMovesRef.current = legalMoves;
  const cursorRef = useRef<BoardCoord>(cursorSquare);
  cursorRef.current = cursorSquare;

  // Pending pawn promotion request
  const pendingPromoRef = useRef<PromotionRequest | null>(null);
  // Active move / capture animation
  const animIdCounter = useRef(1);
  const activeAnimRef = useRef<ActiveMoveAnim | null>(null);
  const [animatingPieceIds, setAnimatingPieceIds] = useState<{
    attackerId: string | null;
    victimId: string | null;
  }>({attackerId: null, victimId: null});

  // AI turn scheduling
  const aiTimerRef = useRef<number | null>(null);
  const aiThinkingRef = useRef(false);

  // Piece Three.Group refs keyed by stable piece.id
  const pieceRefs = useRef<Map<string, THREE.Group>>(new Map());
  const registerPieceRef = useCallback(
    (id: string) => (el: THREE.Group | null) => {
      if (el) {
        pieceRefs.current.set(id, el);
      } else {
        pieceRefs.current.delete(id);
      }
    },
    [],
  );

  // VFX refs (imperatively updated in useFrame)
  const shardMeshRef = useRef<THREE.InstancedMesh>(null);
  const shardsRef = useRef<ShardParticle[]>(createShardPool());
  const beamRef = useRef<THREE.Mesh>(null);
  const novaRef = useRef<THREE.Mesh>(null);
  const pillarRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const secondaryRingRef = useRef<THREE.Mesh>(null);
  const slashRef = useRef<THREE.Mesh>(null);
  const clashLightRef = useRef<THREE.PointLight>(null);
  const vfxMatBeamRef = useRef<THREE.MeshBasicMaterial>(null);
  const vfxMatNovaRef = useRef<THREE.MeshBasicMaterial>(null);
  const vfxMatPillarRef = useRef<THREE.MeshBasicMaterial>(null);
  const vfxMatRingRef = useRef<THREE.MeshBasicMaterial>(null);
  const vfxMatSecondaryRingRef = useRef<THREE.MeshBasicMaterial>(null);
  const vfxMatSlashRef = useRef<THREE.MeshBasicMaterial>(null);
  const impactFlashCounterRef = useRef(0);

  // Keyboard edge-tracking for 3D board cursor
  const prevKeysRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    confirm: false,
  });

  // Publish HUD snapshot cleanly on discrete events
  const emitHud = useCallback(
    (
      state: ChessBoardState,
      options?: {
        aiThinking?: boolean;
        captureBanner?: ActiveMoveAnim['banner'];
        cinematicActive?: boolean;
        impactFlash?: number;
        outcomeReason?: string;
      },
    ) => {
      const wCheck = isKingInCheck(state.board, 'w');
      const bCheck = isKingInCheck(state.board, 'b');
      onHudUpdate({
        turn: state.turn,
        inCheck: wCheck || bCheck,
        checkColor: wCheck ? 'w' : bCheck ? 'b' : null,
        materialDiff: computeMaterialDiff(state),
        capturedByWhite: state.capturedByWhite,
        capturedByBlack: state.capturedByBlack,
        moveCount: state.fullMoveNumber,
        canUndo:
          historyRef.current.length > 0 &&
          !activeAnimRef.current &&
          !aiThinkingRef.current,
        aiThinking: options?.aiThinking ?? aiThinkingRef.current,
        captureBanner: options?.captureBanner ?? null,
        cinematicActive: options?.cinematicActive ?? false,
        impactFlash: options?.impactFlash ?? impactFlashCounterRef.current,
        lastOutcomeReason: options?.outcomeReason ?? '',
      });
    },
    [onHudUpdate],
  );

  // Initial HUD sync
  useEffect(() => {
    emitHud(boardStateRef.current);
  }, [emitHud]);

  // Compute Assist hint move when assistOn is active for the active human side
  useEffect(() => {
    const canSuggestForTurn =
      gameMode === 'practice' || boardState.turn === 'w';
    if (
      !assistOn ||
      gameState.status !== 'PLAYING' ||
      !canSuggestForTurn ||
      activeAnimRef.current
    ) {
      setHintMove(null);
      return;
    }
    const suggested = chooseBestMove(boardState, 2, 0);
    setHintMove(suggested);
  }, [assistOn, boardState, gameMode, gameState.status]);

  // Spawn debris shards at victim square on capture impact
  const spawnDebris = useCallback(
    (
      attackerType: PieceType,
      victimType: PieceType,
      victimColor: 'w' | 'b',
      x: number,
      z: number,
    ) => {
      const profile = getDebrisProfile(
        attackerType,
        victimType,
        victimColor === 'w' ? palette.whiteAccent : palette.blackAccent,
        pieceSet,
      );
      const basePieceColor =
        victimColor === 'w' ? palette.whitePiece : palette.blackPiece;
      const shards = shardsRef.current;
      const mesh = shardMeshRef.current;

      // Update VFX mesh colors to match the clash
      if (vfxMatBeamRef.current) vfxMatBeamRef.current.color.set(profile.vfxColor);
      if (vfxMatNovaRef.current) vfxMatNovaRef.current.color.set(profile.vfxColor);
      if (vfxMatPillarRef.current)
        vfxMatPillarRef.current.color.set(profile.vfxColor);
      if (vfxMatRingRef.current) vfxMatRingRef.current.color.set(profile.vfxColor);
      if (vfxMatSecondaryRingRef.current)
        vfxMatSecondaryRingRef.current.color.set(profile.vfxColor);
      if (vfxMatSlashRef.current)
        vfxMatSlashRef.current.color.set(profile.vfxColor);
      if (clashLightRef.current) clashLightRef.current.color.set(profile.vfxColor);

      for (let i = 0; i < MAX_SHARDS; i++) {
        const s = shards[i];
        if (i < profile.count) {
          const angle =
            (i / profile.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const speed =
            profile.speedMin +
            Math.random() * (profile.speedMax - profile.speedMin);
          s.active = true;
          s.x = x + (Math.random() - 0.5) * 0.25;
          s.y = 0.25 + Math.random() * 0.65;
          s.z = z + (Math.random() - 0.5) * 0.25;
          s.vx = Math.cos(angle) * speed;
          s.vy = profile.upwardBoost * (0.65 + Math.random() * 0.6);
          s.vz = Math.sin(angle) * speed;
          s.rx = Math.random() * Math.PI;
          s.ry = Math.random() * Math.PI;
          s.rz = Math.random() * Math.PI;
          s.vrx = (Math.random() - 0.5) * profile.spinSpeed * 2;
          s.vry = (Math.random() - 0.5) * profile.spinSpeed * 2;
          s.vrz = (Math.random() - 0.5) * profile.spinSpeed * 2;
          s.size = profile.baseSize * (0.65 + Math.random() * 0.75);
          s.life = 0;
          s.maxLife = 0.75 + Math.random() * 0.55;
          s.gravity = profile.gravity;
          if (mesh) {
            _shardColor.set(i % 3 === 0 ? profile.vfxColor : basePieceColor);
            mesh.setColorAt(i, _shardColor);
          }
        } else {
          s.active = false;
        }
      }
      if (mesh && mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    },
    [palette, pieceSet],
  );

  // Trigger move or capture animation
  const launchMove = useCallback(
    (move: ChessMove, saveHistory: boolean) => {
      const current = boardStateRef.current;
      if (saveHistory) {
        historyRef.current = [...historyRef.current.slice(-24), cloneBoardState(current)];
      }

      const nextState = applyMove(current, move);
      const isCapture = Boolean(move.captured);
      const startPos = squareToWorld(move.from.row, move.from.col);
      const endPos = squareToWorld(move.to.row, move.to.col);
      const victimCoord = move.isEnPassant
        ? {row: move.from.row, col: move.to.col}
        : move.to;
      const victimPos = squareToWorld(victimCoord.row, victimCoord.col);

      const speedMult = captureSpeedMode === 'quick' ? 0.58 : 1.0;
      // Skin-tailored non-capture movement duration so phase-blinks, levitations, ratchets & dashes read cleanly
      const skinMoveFactor =
        pieceSet === 'astral' || pieceSet === 'eldritch' || pieceSet === 'pharaoh'
          ? 1.48
          : pieceSet === 'clockwork' || pieceSet === 'crusader'
            ? 1.32
            : pieceSet === 'shogun'
              ? 1.18
              : 1.0;
      const duration = isCapture
        ? Math.max(0.55, getConfig('captureDurationSec') * speedMult)
        : Math.max(0.22, getConfig('moveDurationSec') * skinMoveFactor);

      const banner =
        isCapture && move.captured
          ? buildCaptureBanner(
              move.piece.type,
              move.captured.type,
              move.piece.color,
              pieceSet,
            )
          : null;

      if (isCapture) {
        playCaptureStartSfx(move.piece.type, pieceSet);
      } else {
        playSkinMoveSfx(pieceSet, move.piece.type, Boolean(move.isCastle));
      }

      const anim: ActiveMoveAnim = {
        id: animIdCounter.current++,
        move,
        isCapture,
        elapsed: 0,
        duration,
        impactTriggered: false,
        impactTime: isCapture
          ? getImpactNormalizedTime(move.piece.type, pieceSet)
          : 1,
        banner,
        nextState,
        attackerStartPos: startPos,
        attackerEndPos: endPos,
        victimPos,
        rookStartPos: move.rookFrom
          ? squareToWorld(move.rookFrom.row, move.rookFrom.col)
          : undefined,
        rookEndPos: move.rookTo
          ? squareToWorld(move.rookTo.row, move.rookTo.col)
          : undefined,
      };

      activeAnimRef.current = anim;
      setSelectedSquare(null);
      setLegalMoves([]);
      setAnimatingPieceIds({
        attackerId: move.piece.id,
        victimId: move.captured ? move.captured.id : null,
      });

      // Pre-tint VFX for beam/nova/pillar/slash before impact
      if (isCapture && move.captured) {
        const profile = getDebrisProfile(
          move.piece.type,
          move.captured.type,
          move.captured.color === 'w' ? palette.whiteAccent : palette.blackAccent,
          pieceSet,
        );
        if (vfxMatBeamRef.current)
          vfxMatBeamRef.current.color.set(profile.vfxColor);
        if (vfxMatNovaRef.current)
          vfxMatNovaRef.current.color.set(profile.vfxColor);
        if (vfxMatPillarRef.current)
          vfxMatPillarRef.current.color.set(profile.vfxColor);
        if (vfxMatRingRef.current)
          vfxMatRingRef.current.color.set(profile.vfxColor);
        if (vfxMatSecondaryRingRef.current)
          vfxMatSecondaryRingRef.current.color.set(profile.vfxColor);
        if (vfxMatSlashRef.current)
          vfxMatSlashRef.current.color.set(profile.vfxColor);
        if (clashLightRef.current)
          clashLightRef.current.color.set(profile.vfxColor);
      }

      emitHud(current, {
        aiThinking: gameMode === 'ranked' && move.piece.color === 'b',
        captureBanner: banner,
        cinematicActive: isCapture,
      });
    },
    [captureSpeedMode, emitHud, gameMode, palette, pieceSet],
  );

  // Schedule AI turn when it becomes Black's turn (Disabled in Practice mode)
  const scheduleAiMove = useCallback(
    (state: ChessBoardState) => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      if (
        gameMode === 'practice' ||
        gameStateRef.current.status !== 'PLAYING' ||
        state.turn !== 'b'
      ) {
        return;
      }

      aiThinkingRef.current = true;
      emitHud(state, {aiThinking: true});

      const delay = Math.max(150, getConfig('aiThinkDelayMs'));
      aiTimerRef.current = window.setTimeout(() => {
        aiTimerRef.current = null;
        if (gameStateRef.current.status !== 'PLAYING') {
          aiThinkingRef.current = false;
          return;
        }
        const current = boardStateRef.current;
        if (current.turn !== 'b' || activeAnimRef.current) {
          aiThinkingRef.current = false;
          return;
        }

        const levelIdx = Math.max(
          0,
          Math.min(AI_TIERS.length - 1, (gameStateRef.current.level ?? 1) - 1),
        );
        const tier = AI_TIERS[levelIdx];
        // Assist mode gently reduces AI aggressiveness if enabled
        const effectiveDepth = assistOn ? Math.max(1, tier.depth - 1) : tier.depth;
        const effectiveBlunder = assistOn
          ? Math.min(0.4, tier.blunderChance + 0.16)
          : tier.blunderChance;

        const aiMove = chooseBestMove(current, effectiveDepth, effectiveBlunder);
        aiThinkingRef.current = false;
        if (aiMove) {
          launchMove(aiMove, false);
        } else {
          emitHud(current, {aiThinking: false});
        }
      }, delay);
    },
    [assistOn, emitHud, gameMode, gameStateRef, launchMove],
  );

  // Cleanup AI timer on unmount
  useEffect(() => {
    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
      }
    };
  }, []);

  // Commit move after animation finishes, award score, check checkmate/stalemate
  const finishActiveAnimation = useCallback(
    (anim: ActiveMoveAnim) => {
      activeAnimRef.current = null;
      setAnimatingPieceIds({attackerId: null, victimId: null});

      const nextState = anim.nextState;
      boardStateRef.current = nextState;
      setBoardState(nextState);

      const move = anim.move;
      let pointsEarned = 0;
      if (move.piece.color === 'w') {
        if (move.captured) {
          const basePts = PIECE_CAPTURE_POINTS[move.captured.type];
          const giantBonus =
            move.piece.type === 'p' &&
            PIECE_MATERIAL_VALUE[move.captured.type] >= 5
              ? 250
              : 0;
          pointsEarned += Math.round(
            (basePts + giantBonus) * getConfig('captureScoreMultiplier'),
          );
        }
        if (move.promotion) {
          pointsEarned += 200;
          gameAudio.playPowerupChime();
        }
      }

      const resolution = evaluateMatchResolution(nextState);
      if (resolution.status === 'ongoing') {
        if (resolution.inCheck) {
          gameAudio.playErrorBuzz();
          if (gameMode === 'ranked' && move.piece.color === 'w') {
            pointsEarned += 50;
          }
        }
        if (gameMode === 'ranked' && pointsEarned > 0) {
          setGameState((prev) => ({
            ...prev,
            score: prev.score + pointsEarned,
            moves: nextState.fullMoveNumber,
          }));
        } else {
          setGameState((prev) => ({
            ...prev,
            moves: nextState.fullMoveNumber,
          }));
        }
        emitHud(nextState, {
          aiThinking: false,
          captureBanner: null,
          cinematicActive: false,
        });
        if (gameMode === 'ranked' && nextState.turn === 'b') {
          scheduleAiMove(nextState);
        }
      } else if (resolution.status === 'checkmate') {
        const currentLevel = gameStateRef.current.level ?? 1;
        const tier =
          AI_TIERS[Math.max(0, Math.min(AI_TIERS.length - 1, currentLevel - 1))];

        if (gameMode === 'practice') {
          gameAudio.playVictoryFanfare();
          const winnerLabel = resolution.winner === 'w' ? 'White' : 'Black';
          const reason = `Checkmate! ${winnerLabel} claims victory in Practice.`;
          emitHud(nextState, {
            aiThinking: false,
            captureBanner: null,
            cinematicActive: false,
            outcomeReason: reason,
          });
          onMatchResult({
            outcome: 'practice_end',
            winnerColor: resolution.winner,
            reason,
            opponentElo: tier.elo,
          });
          setGameState((prev) => ({
            ...prev,
            moves: nextState.fullMoveNumber,
            status: 'GAME_OVER',
          }));
          return;
        }

        if (resolution.winner === 'w') {
          const totalGain = pointsEarned + tier.winBonus;
          const isFinalLevel = currentLevel >= TOTAL_LEVELS;
          if (isFinalLevel) {
            gameAudio.playVictoryFanfare();
          } else {
            gameAudio.playLevelUpStinger();
          }
          const reason = `Checkmate! You defeated ${tier.name} (${tier.elo} ELO).`;
          emitHud(nextState, {
            aiThinking: false,
            captureBanner: null,
            cinematicActive: false,
            outcomeReason: reason,
          });
          onMatchResult({
            outcome: 'win',
            winnerColor: 'w',
            reason,
            opponentElo: tier.elo,
          });
          setGameState((prev) => ({
            ...prev,
            score: prev.score + totalGain,
            moves: nextState.fullMoveNumber,
            status: isFinalLevel ? 'VICTORY' : 'LEVEL_COMPLETE',
          }));
        } else {
          gameAudio.playDefeatMotif();
          const reason = `Checkmate — ${tier.name} (${tier.elo} ELO) trapped your King.`;
          emitHud(nextState, {
            aiThinking: false,
            captureBanner: null,
            cinematicActive: false,
            outcomeReason: reason,
          });
          onMatchResult({
            outcome: 'loss',
            winnerColor: 'b',
            reason,
            opponentElo: tier.elo,
          });
          setGameState((prev) => ({
            ...prev,
            moves: nextState.fullMoveNumber,
            status: 'GAME_OVER',
          }));
        }
      } else {
        // Stalemate / Draw
        const currentLevel = gameStateRef.current.level ?? 1;
        const tier =
          AI_TIERS[Math.max(0, Math.min(AI_TIERS.length - 1, currentLevel - 1))];
        gameAudio.playDefeatMotif();
        emitHud(nextState, {
          aiThinking: false,
          captureBanner: null,
          cinematicActive: false,
          outcomeReason: resolution.reason,
        });
        onMatchResult({
          outcome: gameMode === 'practice' ? 'practice_end' : 'draw',
          winnerColor: null,
          reason: resolution.reason,
          opponentElo: tier.elo,
        });
        setGameState((prev) => ({
          ...prev,
          moves: nextState.fullMoveNumber,
          status: 'GAME_OVER',
        }));
      }
    },
    [emitHud, gameMode, gameStateRef, onMatchResult, scheduleAiMove, setGameState],
  );

  // Handle selecting or moving to a board square (used by mouse, touch, and keyboard)
  const handleSquareInteract = useCallback(
    (row: number, col: number) => {
      if (
        paused ||
        gameStateRef.current.status !== 'PLAYING' ||
        activeAnimRef.current ||
        aiThinkingRef.current ||
        pendingPromoRef.current
      ) {
        return;
      }

      const state = boardStateRef.current;
      // In Ranked mode, player controls White; in Practice mode, player controls BOTH sides!
      if (gameMode === 'ranked' && state.turn !== 'w') return;
      const activeControlColor = gameMode === 'practice' ? state.turn : 'w';

      const curSelected = selectedRef.current;
      const curLegals = legalMovesRef.current;

      // Check if tapped square is a legal destination for the selected piece
      if (curSelected) {
        const match = curLegals.find(
          (m) => m.to.row === row && m.to.col === col,
        );
        if (match) {
          const isPromoRow =
            (match.piece.color === 'w' && match.to.row === 0) ||
            (match.piece.color === 'b' && match.to.row === 7);
          if (match.piece.type === 'p' && isPromoRow) {
            const promoReq: PromotionRequest = {
              from: match.from,
              to: match.to,
              piece: match.piece,
              captured: match.captured,
            };
            pendingPromoRef.current = promoReq;
            gameAudio.playConfirmSelect();
            onRequestPromotion(promoReq);
            return;
          }
          launchMove(match, true);
          return;
        }
      }

      // Otherwise check if tapped square has a piece belonging to the active side
      const clickedPiece = state.board[row][col];
      if (clickedPiece && clickedPiece.color === activeControlColor) {
        if (curSelected && curSelected.row === row && curSelected.col === col) {
          setSelectedSquare(null);
          setLegalMoves([]);
          gameAudio.playCrispClick();
          return;
        }
        const moves = getLegalMovesForSquare(state, row, col);
        setSelectedSquare({row, col});
        setLegalMoves(moves);
        if (moves.length > 0) {
          gameAudio.playCrispClick();
        } else {
          gameAudio.playErrorBuzz();
        }
      } else if (curSelected) {
        setSelectedSquare(null);
        setLegalMoves([]);
      }
    },
    [gameMode, gameStateRef, launchMove, onRequestPromotion, paused],
  );

  // Expose imperative actions to App.tsx (Undo, Camera toggle, Promotion confirm)
  useEffect(() => {
    controllerRef.current = {
      undoMove: () => {
        if (
          activeAnimRef.current ||
          aiThinkingRef.current ||
          historyRef.current.length === 0
        ) {
          return;
        }
        if (aiTimerRef.current !== null) {
          window.clearTimeout(aiTimerRef.current);
          aiTimerRef.current = null;
        }
        const prev = historyRef.current[historyRef.current.length - 1];
        historyRef.current = historyRef.current.slice(0, -1);
        boardStateRef.current = prev;
        setBoardState(prev);
        setSelectedSquare(null);
        setLegalMoves([]);
        pendingPromoRef.current = null;
        onRequestPromotion(null);
        gameAudio.playConfirmSelect();
        emitHud(prev, {aiThinking: false, captureBanner: null});
      },
      cycleCameraView: () => {
        orbitRef.current.overhead = !orbitRef.current.overhead;
        gameAudio.playCrispClick();
      },
      flipBoardView: () => {
        orbitRef.current.targetYaw += Math.PI;
        gameAudio.playCrispClick();
      },
      confirmPromotion: (pieceType: PieceType) => {
        const req = pendingPromoRef.current;
        if (!req) return;
        pendingPromoRef.current = null;
        onRequestPromotion(null);
        launchMove(
          {
            from: req.from,
            to: req.to,
            piece: req.piece,
            captured: req.captured,
            promotion: pieceType,
          },
          true,
        );
      },
      cancelPromotion: () => {
        pendingPromoRef.current = null;
        onRequestPromotion(null);
        gameAudio.playCrispClick();
      },
    };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef, emitHud, launchMove, onRequestPromotion, orbitRef]);

  // --- Per-Frame Loop (Zero Allocations, Zero setState) ---
  useFrame(({clock}, delta) => {
    const dt = Math.min(delta, 0.1);
    const elapsedTotal = clock.getElapsedTime();

    // 1. Keyboard 3D Board Cursor Navigation (edge-triggered from useInput)
    if (!paused && gameStateRef.current.status === 'PLAYING') {
      const actions = inputRef.current?.actions;
      if (actions) {
        const prev = prevKeysRef.current;
        let moved = false;
        let nextRow = cursorRef.current.row;
        let nextCol = cursorRef.current.col;

        if (actions.up && !prev.up) {
          nextRow = Math.max(0, nextRow - 1);
          moved = true;
        }
        if (actions.down && !prev.down) {
          nextRow = Math.min(7, nextRow + 1);
          moved = true;
        }
        if (actions.left && !prev.left) {
          nextCol = Math.max(0, nextCol - 1);
          moved = true;
        }
        if (actions.right && !prev.right) {
          nextCol = Math.min(7, nextCol + 1);
          moved = true;
        }
        if (moved) {
          setCursorVisible(true);
          setCursorSquare({row: nextRow, col: nextCol});
          gameAudio.playCrispClick();
        }
        if (actions.confirm && !prev.confirm) {
          setCursorVisible(true);
          handleSquareInteract(cursorRef.current.row, cursorRef.current.col);
        }
        prev.up = actions.up;
        prev.down = actions.down;
        prev.left = actions.left;
        prev.right = actions.right;
        prev.confirm = actions.confirm;
      }
    }

    // 2. Active Move & Capture Animation Update
    let camBlend = 0;
    let camFovDelta = 0;
    let shakeAmount = 0;
    const anim = activeAnimRef.current;

    if (anim && !paused) {
      // Apply subtle slow-motion hit-stop dilation across impact on cinematic captures
      const prevT = Math.min(1, anim.elapsed / anim.duration);
      const stepScale =
        anim.isCapture &&
        captureSpeedMode === 'cinematic' &&
        prevT >= anim.impactTime - 0.04 &&
        prevT <= anim.impactTime + 0.07
          ? 0.34
          : 1.0;
      anim.elapsed += dt * stepScale;
      const t = Math.min(1, anim.elapsed / anim.duration);
      const attackerGroup = pieceRefs.current.get(anim.move.piece.id);
      const victimGroup = anim.move.captured
        ? pieceRefs.current.get(anim.move.captured.id)
        : undefined;

      if (anim.isCapture && anim.move.captured) {
        evaluateCapturePose(
          anim.move.piece.type,
          anim.move.captured.type,
          anim.move.piece.color,
          anim.attackerStartPos[0],
          anim.attackerStartPos[2],
          anim.attackerEndPos[0],
          anim.attackerEndPos[2],
          t,
          _capturePose,
          pieceSet,
        );

        // Trigger impact SFX, shatter debris & HUD flash once at exact strike beat
        if (!anim.impactTriggered && t >= anim.impactTime) {
          anim.impactTriggered = true;
          playCaptureImpactSfx(
            anim.move.piece.type,
            anim.move.captured.type,
            pieceSet,
          );
          spawnDebris(
            anim.move.piece.type,
            anim.move.captured.type,
            anim.move.captured.color,
            anim.victimPos[0],
            anim.victimPos[2],
          );
          impactFlashCounterRef.current += 1;
          emitHud(boardStateRef.current, {
            aiThinking: gameMode === 'ranked' && anim.move.piece.color === 'b',
            captureBanner: anim.banner,
            cinematicActive: true,
            impactFlash: impactFlashCounterRef.current,
          });
        }

        if (attackerGroup) {
          attackerGroup.position.set(
            _capturePose.attackerX,
            _capturePose.attackerY,
            _capturePose.attackerZ,
          );
          attackerGroup.rotation.set(
            _capturePose.attackerRotX,
            _capturePose.attackerRotY,
            _capturePose.attackerRotZ,
          );
          attackerGroup.scale.set(
            _capturePose.attackerScaleX,
            _capturePose.attackerScaleY,
            _capturePose.attackerScaleZ,
          );
        }

        if (victimGroup) {
          victimGroup.visible = _capturePose.victimVisible;
          if (_capturePose.victimVisible) {
            victimGroup.position.set(
              _capturePose.victimX,
              _capturePose.victimY,
              _capturePose.victimZ,
            );
            victimGroup.rotation.set(
              _capturePose.victimRotX,
              _capturePose.victimRotY,
              _capturePose.victimRotZ,
            );
            victimGroup.scale.setScalar(_capturePose.victimScale);
          }
        }

        // Update 3D VFX meshes & dynamic clash light imperatively
        if (clashLightRef.current) {
          clashLightRef.current.position.set(
            anim.victimPos[0],
            1.4,
            anim.victimPos[2],
          );
          clashLightRef.current.intensity = _capturePose.clashLightIntensity;
        }
        if (beamRef.current && vfxMatBeamRef.current) {
          beamRef.current.visible = _capturePose.beamActive;
          if (_capturePose.beamActive) {
            _beamStart.set(
              _capturePose.attackerX,
              _capturePose.attackerY + 0.95,
              _capturePose.attackerZ,
            );
            _beamEnd.set(
              anim.victimPos[0],
              _capturePose.victimY + 0.6,
              anim.victimPos[2],
            );
            _beamDir.subVectors(_beamEnd, _beamStart);
            const fullLen = Math.max(0.01, _beamDir.length());
            const curLen = fullLen * _capturePose.beamProgress;
            _beamDir.normalize();
            _beamMid.copy(_beamStart).addScaledVector(_beamDir, curLen * 0.5);
            beamRef.current.position.copy(_beamMid);
            _beamQuat.setFromUnitVectors(_upAxis, _beamDir);
            beamRef.current.quaternion.copy(_beamQuat);
            beamRef.current.scale.set(1.25, curLen, 1.25);
            vfxMatBeamRef.current.opacity = 0.92;
          }
        }
        if (novaRef.current && vfxMatNovaRef.current) {
          novaRef.current.visible = _capturePose.novaActive;
          if (_capturePose.novaActive) {
            novaRef.current.position.set(
              anim.victimPos[0],
              0.85,
              anim.victimPos[2],
            );
            novaRef.current.scale.setScalar(_capturePose.novaScale);
            novaRef.current.rotation.y = elapsedTotal * 5.2;
            novaRef.current.rotation.x = elapsedTotal * 2.4;
            vfxMatNovaRef.current.opacity = _capturePose.novaOpacity;
          }
        }
        if (pillarRef.current && vfxMatPillarRef.current) {
          pillarRef.current.visible = _capturePose.pillarActive;
          if (_capturePose.pillarActive) {
            pillarRef.current.position.set(
              anim.victimPos[0],
              2.6,
              anim.victimPos[2],
            );
            pillarRef.current.scale.set(
              _capturePose.pillarScale,
              1,
              _capturePose.pillarScale,
            );
            vfxMatPillarRef.current.opacity = _capturePose.pillarOpacity;
          }
        }
        if (ringRef.current && vfxMatRingRef.current) {
          ringRef.current.visible = _capturePose.ringActive;
          if (_capturePose.ringActive) {
            ringRef.current.position.set(
              anim.victimPos[0],
              0.05,
              anim.victimPos[2],
            );
            ringRef.current.scale.set(
              _capturePose.ringScale,
              _capturePose.ringScale,
              1,
            );
            vfxMatRingRef.current.opacity = _capturePose.ringOpacity;
          }
        }
        if (secondaryRingRef.current && vfxMatSecondaryRingRef.current) {
          secondaryRingRef.current.visible = _capturePose.secondaryRingActive;
          if (_capturePose.secondaryRingActive) {
            secondaryRingRef.current.position.set(
              anim.victimPos[0],
              0.09,
              anim.victimPos[2],
            );
            secondaryRingRef.current.scale.set(
              _capturePose.secondaryRingScale,
              _capturePose.secondaryRingScale,
              1,
            );
            vfxMatSecondaryRingRef.current.opacity =
              _capturePose.secondaryRingOpacity;
          }
        }
        if (slashRef.current && vfxMatSlashRef.current) {
          slashRef.current.visible = _capturePose.slashActive;
          if (_capturePose.slashActive) {
            slashRef.current.position.set(
              anim.victimPos[0],
              0.72,
              anim.victimPos[2],
            );
            slashRef.current.rotation.set(
              Math.PI / 2,
              _capturePose.slashRotY,
              _capturePose.slashRotZ,
            );
            slashRef.current.scale.setScalar(_capturePose.slashScale);
            vfxMatSlashRef.current.opacity = _capturePose.slashOpacity;
          }
        }

        camBlend = getConfig('cinematicCameraZoom') ? _capturePose.camBlend : 0;
        camFovDelta =
          getConfig('cinematicCameraZoom') ? _capturePose.camFovDelta : 0;
        shakeAmount = _capturePose.shakeAmount;

        // Dynamic sweeping low-angle camera dolly around the duel
        if (camBlend > 0.001) {
          const midX = (anim.attackerStartPos[0] + anim.victimPos[0]) * 0.5;
          const midZ = (anim.attackerStartPos[2] + anim.victimPos[2]) * 0.5;
          const dx = anim.victimPos[0] - anim.attackerStartPos[0];
          const dz = anim.victimPos[2] - anim.attackerStartPos[2];
          const baseSideAngle = Math.atan2(dx, dz) + Math.PI * 0.5;
          const sweepAngle = baseSideAngle + _capturePose.camOrbitSweep;
          const distCam = _capturePose.camDist;

          _cinLookAt.set(
            THREE.MathUtils.lerp(midX, anim.victimPos[0], 0.55),
            0.72,
            THREE.MathUtils.lerp(midZ, anim.victimPos[2], 0.55),
          );
          _cinCamPos.set(
            _cinLookAt.x + Math.sin(sweepAngle) * distCam,
            _capturePose.camHeight,
            _cinLookAt.z + Math.cos(sweepAngle) * distCam,
          );
        }
      } else {
        // Skin-specific non-capture piece movement animation!
        if (attackerGroup) {
          evaluateSkinMovePose(
            pieceSet,
            anim.move.piece.type,
            anim.move.piece.color,
            anim.attackerStartPos[0],
            anim.attackerStartPos[2],
            anim.attackerEndPos[0],
            anim.attackerEndPos[2],
            t,
            _movePose,
          );
          attackerGroup.visible = _movePose.visible;
          attackerGroup.position.set(_movePose.x, _movePose.y, _movePose.z);
          attackerGroup.rotation.set(
            _movePose.rotX,
            _movePose.rotY,
            _movePose.rotZ,
          );
          attackerGroup.scale.set(
            _movePose.scaleX,
            _movePose.scaleY,
            _movePose.scaleZ,
          );
        }
        if (
          anim.move.isCastle &&
          anim.move.rookPieceId &&
          anim.rookStartPos &&
          anim.rookEndPos
        ) {
          const rookGroup = pieceRefs.current.get(anim.move.rookPieceId);
          if (rookGroup) {
            evaluateSkinMovePose(
              pieceSet,
              'r',
              anim.move.piece.color,
              anim.rookStartPos[0],
              anim.rookStartPos[2],
              anim.rookEndPos[0],
              anim.rookEndPos[2],
              t,
              _movePose,
            );
            rookGroup.position.set(_movePose.x, _movePose.y + 0.12, _movePose.z);
            rookGroup.rotation.set(
              _movePose.rotX,
              _movePose.rotY,
              _movePose.rotZ,
            );
            rookGroup.scale.set(
              _movePose.scaleX,
              _movePose.scaleY,
              _movePose.scaleZ,
            );
          }
        }
      }

      if (t >= 1) {
        if (beamRef.current) beamRef.current.visible = false;
        if (novaRef.current) novaRef.current.visible = false;
        if (pillarRef.current) pillarRef.current.visible = false;
        if (ringRef.current) ringRef.current.visible = false;
        if (secondaryRingRef.current) secondaryRingRef.current.visible = false;
        if (slashRef.current) slashRef.current.visible = false;
        if (clashLightRef.current) clashLightRef.current.intensity = 0;
        finishActiveAnimation(anim);
      }
    } else if (!anim) {
      // Ensure VFX meshes stay hidden when idle
      if (beamRef.current) beamRef.current.visible = false;
      if (novaRef.current) novaRef.current.visible = false;
      if (pillarRef.current) pillarRef.current.visible = false;
      if (ringRef.current) ringRef.current.visible = false;
      if (secondaryRingRef.current) secondaryRingRef.current.visible = false;
      if (slashRef.current) slashRef.current.visible = false;
      if (clashLightRef.current) clashLightRef.current.intensity = 0;
    }

    // 3. Idle Piece Positioning, Selection Levitation & Astral Hover
    const curState = boardStateRef.current;
    const sel = selectedRef.current;
    const activeAttackerId = activeAnimRef.current?.move.piece.id ?? null;
    const activeVictimId = activeAnimRef.current?.move.captured?.id ?? null;
    const activeRookId = activeAnimRef.current?.move.rookPieceId ?? null;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = curState.board[r][c];
        if (!piece) continue;
        if (
          piece.id === activeAttackerId ||
          piece.id === activeVictimId ||
          piece.id === activeRookId
        ) {
          continue;
        }
        const g = pieceRefs.current.get(piece.id);
        if (!g) continue;
        const wx = c - 3.5;
        const wz = r - 3.5;
        const isSel = Boolean(sel && sel.row === r && sel.col === c);
        const baseYaw = piece.color === 'w' ? 0 : Math.PI;
        evaluateSkinIdlePose(
          pieceSet,
          elapsedTotal,
          r * 1.3 + c * 0.9,
          baseYaw,
          isSel,
          _idlePose,
        );
        g.position.set(
          wx,
          THREE.MathUtils.lerp(g.position.y, _idlePose.y, Math.min(1, dt * 12)),
          wz,
        );
        g.rotation.set(_idlePose.rotX, _idlePose.rotY, _idlePose.rotZ);
        g.scale.set(_idlePose.scaleX, _idlePose.scaleY, _idlePose.scaleZ);
        g.visible = true;
      }
    }

    // 4. Shatter Debris InstancedMesh Simulation (Zero-allocation)
    const shardMesh = shardMeshRef.current;
    if (shardMesh && !paused) {
      const shards = shardsRef.current;
      let anyActive = false;
      for (let i = 0; i < MAX_SHARDS; i++) {
        const s = shards[i];
        if (!s.active) {
          _shardDummy.position.set(0, -20, 0);
          _shardDummy.scale.setScalar(0.0001);
          _shardDummy.updateMatrix();
          shardMesh.setMatrixAt(i, _shardDummy.matrix);
          continue;
        }
        anyActive = true;
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.active = false;
          _shardDummy.position.set(0, -20, 0);
          _shardDummy.scale.setScalar(0.0001);
          _shardDummy.updateMatrix();
          shardMesh.setMatrixAt(i, _shardDummy.matrix);
          continue;
        }
        s.vy -= s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < 0.06) {
          s.y = 0.06;
          s.vy = Math.abs(s.vy) * 0.36;
          s.vx *= 0.72;
          s.vz *= 0.72;
        }
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;
        s.rz += s.vrz * dt;
        const fadeScale =
          s.size * Math.max(0.001, 1 - Math.pow(s.life / s.maxLife, 2));
        _shardDummy.position.set(s.x, s.y, s.z);
        _shardDummy.rotation.set(s.rx, s.ry, s.rz);
        _shardDummy.scale.set(fadeScale, fadeScale * 1.15, fadeScale * 0.85);
        _shardDummy.updateMatrix();
        shardMesh.setMatrixAt(i, _shardDummy.matrix);
      }
      if (anyActive || anim) {
        shardMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // 5. Responsive Portrait/Landscape Camera & Cinematic Blending
    const aspect = size.width / Math.max(1, size.height);
    const baseFov = getConfig('fov');
    if (camera instanceof THREE.PerspectiveCamera) {
      const responsiveFov =
        aspect < 1
          ? Math.min(72, baseFov / Math.pow(Math.max(aspect, 0.45), 0.4))
          : baseFov;
      const targetFov = THREE.MathUtils.clamp(
        responsiveFov + camFovDelta,
        28,
        74,
      );
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(
          camera.fov,
          targetFov,
          Math.min(1, dt * 10),
        );
        camera.updateProjectionMatrix();
      }
    }

    const orb = orbitRef.current;
    // Gentle slow showcase orbit on START screen; smooth yaw interpolation when flipping board
    if (gameStateRef.current.status === 'START') {
      orb.yaw = Math.sin(elapsedTotal * 0.25) * 0.38;
      orb.targetYaw = orb.yaw;
    } else {
      orb.yaw = THREE.MathUtils.lerp(orb.yaw, orb.targetYaw, Math.min(1, dt * 8));
    }

    const portraitPullback =
      aspect < 1 ? Math.min(1.48, 1 / Math.sqrt(Math.max(aspect, 0.45))) : 1;
    const targetPitch = orb.overhead ? 1.28 : orb.pitch;
    const dist = orb.radius * portraitPullback;
    const horiz = Math.cos(targetPitch) * dist;
    const vert = Math.sin(targetPitch) * dist;

    _camDesired.set(Math.sin(orb.yaw) * horiz, vert, Math.cos(orb.yaw) * horiz);
    _camLookAt.set(0, 0.25, 0);

    if (camBlend > 0.001) {
      _camDesired.lerp(_cinCamPos, camBlend);
      _camLookAt.lerp(_cinLookAt, camBlend);
    }

    // Apply scaled impact screen shake
    const shakeMag = shakeAmount * getConfig('cameraShakeIntensity') * 0.16;
    if (shakeMag > 0.001) {
      _camDesired.x += Math.sin(elapsedTotal * 85) * shakeMag;
      _camDesired.y += Math.cos(elapsedTotal * 97) * shakeMag * 0.7;
      _camDesired.z += Math.sin(elapsedTotal * 73) * shakeMag;
    }

    camera.position.lerp(_camDesired, Math.min(1, dt * (camBlend > 0.05 ? 9 : 6.5)));
    camera.lookAt(_camLookAt);
  });

  // Compute highlight lookup sets
  const legalTargetMap = useMemo(() => {
    const map = new Map<string, ChessMove>();
    for (const m of legalMoves) {
      map.set(`${m.to.row}_${m.to.col}`, m);
    }
    return map;
  }, [legalMoves]);

  const checkedKingCoord = useMemo(() => {
    if (isKingInCheck(boardState.board, 'w')) {
      return findKing(boardState.board, 'w');
    }
    if (isKingInCheck(boardState.board, 'b')) {
      return findKing(boardState.board, 'b');
    }
    return null;
  }, [boardState]);

  const pieces = useMemo(() => getAllPieces(boardState), [boardState]);

  return (
    <group>
      {/* Dynamic Theme Background & Matching Fog */}
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fogColor, 17, 38]} />

      {/* Dynamic Physically-Correct 3-Point Lighting Rig */}
      <ambientLight
        color={palette.ambientColor}
        intensity={Math.max(1.5, palette.ambientIntensity)}
      />
      <hemisphereLight
        color={palette.hemiSky}
        groundColor={palette.hemiGround}
        intensity={palette.hemiIntensity}
      />
      <directionalLight
        position={[7, 15, 9]}
        color={palette.sunColor}
        intensity={Math.max(3.0, palette.sunIntensity)}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Grand Royal Hall Environment */}
      <GrandHall palette={palette} paused={paused} />

      {/* 8x8 Interactive Chessboard Squares (Flush top at Y=0) */}
      <group>
        {Array.from({length: 64}).map((_, idx) => {
          const row = Math.floor(idx / 8);
          const col = idx % 8;
          const isLight = (row + col) % 2 === 0;
          const wx = col - 3.5;
          const wz = row - 3.5;

          const isSelected = Boolean(
            selectedSquare &&
              selectedSquare.row === row &&
              selectedSquare.col === col,
          );
          const legalMove = legalTargetMap.get(`${row}_${col}`);
          const isCaptureSquare = Boolean(legalMove?.captured);
          const isLastFrom = Boolean(
            boardState.lastMove &&
              boardState.lastMove.from.row === row &&
              boardState.lastMove.from.col === col,
          );
          const isLastTo = Boolean(
            boardState.lastMove &&
              boardState.lastMove.to.row === row &&
              boardState.lastMove.to.col === col,
          );
          const isCheckedTile = Boolean(
            checkedKingCoord &&
              checkedKingCoord.row === row &&
              checkedKingCoord.col === col,
          );
          const isHintFrom = Boolean(
            hintMove && hintMove.from.row === row && hintMove.from.col === col,
          );
          const isHintTo = Boolean(
            hintMove && hintMove.to.row === row && hintMove.to.col === col,
          );
          const isCursor =
            cursorVisible &&
            cursorSquare.row === row &&
            cursorSquare.col === col;

          let tileColor = isLight ? palette.lightTile : palette.darkTile;
          let tileEmissive = '#000000';
          let tileEmissiveInt = 0;

          if (isCheckedTile) {
            tileEmissive = '#ef4444';
            tileEmissiveInt = 0.65;
          } else if (isSelected) {
            tileEmissive = palette.selectGlow;
            tileEmissiveInt = 0.5;
          } else if (isCaptureSquare) {
            tileEmissive = palette.captureGlow;
            tileEmissiveInt = 0.52;
          } else if (legalMove) {
            tileEmissive = palette.moveGlow;
            tileEmissiveInt = 0.25;
          } else if (isLastFrom || isLastTo) {
            tileEmissive = palette.lastMoveTint;
            tileEmissiveInt = 0.2;
          }

          return (
            <group key={idx} position={[wx, 0, wz]}>
              <mesh
                position={[0, -0.05, 0]}
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.delta > 10) return;
                  handleSquareInteract(row, col);
                }}>
                <boxGeometry args={[0.965, 0.1, 0.965]} />
                <meshStandardMaterial
                  color={tileColor}
                  roughness={isLight ? 0.34 : 0.4}
                  metalness={0.12}
                  emissive={tileEmissive}
                  emissiveIntensity={tileEmissiveInt}
                />
              </mesh>

              {/* Legal Move Pip (Quiet Move) */}
              {legalMove && !isCaptureSquare && (
                <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.16, 18]} />
                  <meshBasicMaterial
                    color={palette.moveGlow}
                    transparent
                    opacity={0.85}
                  />
                </mesh>
              )}

              {/* Legal Capture Target Ring */}
              {isCaptureSquare && (
                <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.32, 0.44, 24]} />
                  <meshBasicMaterial
                    color={palette.captureGlow}
                    transparent
                    opacity={0.92}
                  />
                </mesh>
              )}

              {/* Selected Square Gold Halo */}
              {isSelected && (
                <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.36, 0.45, 24]} />
                  <meshBasicMaterial
                    color={palette.selectGlow}
                    transparent
                    opacity={0.95}
                  />
                </mesh>
              )}

              {/* Assist Mode Hint Ring */}
              {(isHintFrom || isHintTo) && !isSelected && (
                <mesh position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.26, 0.34, 20]} />
                  <meshBasicMaterial
                    color="#34d399"
                    transparent
                    opacity={0.75}
                  />
                </mesh>
              )}

              {/* Keyboard 3D Square Cursor */}
              {isCursor && (
                <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.42, 0.48, 4]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>

      {/* Crisp 3D Chessboard Grid Lines separating all 8x8 Ranks & Files */}
      <group>
        {Array.from({length: 9}).map((_, i) => {
          const offset = i - 4;
          const isOuter = i === 0 || i === 8;
          const thickness = isOuter ? 0.048 : 0.028;
          return (
            <React.Fragment key={`grid_${i}`}>
              {/* File line (runs North-South along Z) */}
              <mesh
                position={[offset, 0.004, 0]}
                raycast={() => null}
                receiveShadow>
                <boxGeometry args={[thickness, 0.01, 8.04]} />
                <meshStandardMaterial
                  color={palette.boardTrim}
                  roughness={0.28}
                  metalness={0.78}
                  emissive={palette.boardTrim}
                  emissiveIntensity={isOuter ? 0.25 : 0.14}
                />
              </mesh>
              {/* Rank line (runs West-East along X) */}
              <mesh
                position={[0, 0.004, offset]}
                raycast={() => null}
                receiveShadow>
                <boxGeometry args={[8.04, 0.01, thickness]} />
                <meshStandardMaterial
                  color={palette.boardTrim}
                  roughness={0.28}
                  metalness={0.78}
                  emissive={palette.boardTrim}
                  emissiveIntensity={isOuter ? 0.25 : 0.14}
                />
              </mesh>
            </React.Fragment>
          );
        })}
      </group>

      {/* Chess Pieces (Imperatively Animated via pieceRefs) */}
      <group>
        {pieces.map((piece: ChessPieceData) => {
          const isSel = Boolean(
            selectedSquare &&
              selectedSquare.row === piece.row &&
              selectedSquare.col === piece.col &&
              !animatingPieceIds.attackerId,
          );
          const isCheckedKing = Boolean(
            piece.type === 'k' &&
              checkedKingCoord &&
              checkedKingCoord.row === piece.row &&
              checkedKingCoord.col === piece.col,
          );
          const initialPos = squareToWorld(piece.row, piece.col);
          const initialRot: [number, number, number] = [
            0,
            piece.color === 'w' ? 0 : Math.PI,
            0,
          ];

          return (
            <ChessPieceMesh
              key={piece.id}
              ref={registerPieceRef(piece.id)}
              type={piece.type}
              color={piece.color}
              pieceSet={pieceSet}
              palette={palette}
              isSelected={isSel}
              isCheckedKing={isCheckedKing}
              position={initialPos}
              rotation={initialRot}
              onClick={(e: any) => {
                e.stopPropagation();
                if (e.delta > 10) return;
                handleSquareInteract(piece.row, piece.col);
              }}
            />
          );
        })}
      </group>

      {/* Capture Combat VFX Meshes (Imperatively Controlled) */}
      {/* 1. Bishop Arcane Beam */}
      <mesh ref={beamRef} visible={false}>
        <cylinderGeometry args={[0.075, 0.11, 1, 12]} />
        <meshBasicMaterial
          ref={vfxMatBeamRef}
          color="#38bdf8"
          transparent
          opacity={0.9}
        />
      </mesh>
      {/* 2. Queen Telekinetic Nova */}
      <mesh ref={novaRef} visible={false}>
        <icosahedronGeometry args={[0.65, 1]} />
        <meshBasicMaterial
          ref={vfxMatNovaRef}
          color="#e879f9"
          transparent
          opacity={0.75}
          wireframe
        />
      </mesh>
      {/* 3. King / Bishop Judgment Pillar */}
      <mesh ref={pillarRef} visible={false}>
        <cylinderGeometry args={[0.42, 0.52, 5.0, 16, 1, true]} />
        <meshBasicMaterial
          ref={vfxMatPillarRef}
          color="#facc15"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 4. Primary Impact Shockwave Ring */}
      <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.34, 0.56, 32]} />
        <meshBasicMaterial
          ref={vfxMatRingRef}
          color="#facc15"
          transparent
          opacity={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 5. Secondary Concentric Shockwave */}
      <mesh ref={secondaryRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.54, 32]} />
        <meshBasicMaterial
          ref={vfxMatSecondaryRingRef}
          color="#facc15"
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 6. Melee Energy Slash Crescent */}
      <mesh ref={slashRef} visible={false}>
        <torusGeometry args={[0.46, 0.055, 8, 28, Math.PI * 1.15]} />
        <meshBasicMaterial
          ref={vfxMatSlashRef}
          color="#facc15"
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 7. Dynamic Clash Flash Light */}
      <pointLight
        ref={clashLightRef}
        position={[0, 1.4, 0]}
        color="#facc15"
        intensity={0}
        distance={10}
        decay={1.4}
        castShadow={false}
      />

      {/* Shatter Debris InstancedMesh Pool */}
      <instancedMesh
        ref={shardMeshRef}
        args={[undefined, undefined, MAX_SHARDS]}
        castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.35} metalness={0.35} flatShading />
      </instancedMesh>
    </group>
  );
}

// --- WebGL Safety Probe & ErrorBoundary ---
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCanvas.width = 0;
    probeCanvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function WebGlUnavailableFallback(): React.ReactElement {
  return (
    <div
      role="alert"
      className="w-full h-full flex items-center justify-center bg-zinc-950 text-zinc-300 p-6 text-center text-sm">
      3D graphics unavailable on this device or browser tab.
    </div>
  );
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i;

interface CanvasErrorBoundaryProps {
  readonly children: React.ReactNode;
}
interface CanvasErrorBoundaryState {
  readonly error: Error | null;
}

class CanvasErrorBoundary extends Component {
  declare readonly props: CanvasErrorBoundaryProps;
  state: CanvasErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error): void {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error);
    }
  }

  render(): React.ReactNode {
    const {error} = this.state;
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error;
      }
      return <WebGlUnavailableFallback />;
    }
    return this.props.children;
  }
}

/** Main 3D Chess Canvas wrapper with gesture orbit/pinch zoom & Rapier Physics. */
export function Game({
  gameState,
  setGameState,
  gameStateRef,
  externalInputRef,
  gameMode,
  colorTheme,
  pieceSet,
  assistOn,
  isGameMenuOpen,
  isHowToPlayOpen,
  captureSpeedMode,
  onHudUpdate,
  onMatchResult,
  onRequestPromotion,
  controllerRef,
}: GameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);

  const palette = COLOR_THEMES[colorTheme] ?? COLOR_THEMES.obsidian;
  const paused = isGameMenuOpen || isHowToPlayOpen;

  // Orbit camera state driven by pointer drag, pinch zoom, wheel, and Q/E/C/F keys
  const orbitRef = useRef({
    yaw: 0,
    targetYaw: 0,
    pitch: 0.78,
    radius: 11.4,
    overhead: false,
  });

  // Camera gesture controls (drag to orbit, pinch/wheel to zoom, Q/E/C shortcuts)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const activePointers = new Map<number, {x: number; y: number}>();
    let lastPinchDist = 0;
    let draggingOrbit = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if (activePointers.size === 1) {
        draggingOrbit = e.button === 2 || e.button === 0;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist > 0) {
          const delta = (lastPinchDist - dist) * 0.025;
          orbitRef.current.radius = THREE.MathUtils.clamp(
            orbitRef.current.radius + delta,
            7.2,
            16.5,
          );
        }
        lastPinchDist = dist;
        return;
      }

      if (draggingOrbit && activePointers.size === 1) {
        const totalMoved = Math.hypot(
          e.clientX - dragStartX,
          e.clientY - dragStartY,
        );
        if (totalMoved > 10) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          orbitRef.current.targetYaw -= dx * 0.0065;
          orbitRef.current.yaw = orbitRef.current.targetYaw;
          orbitRef.current.pitch = THREE.MathUtils.clamp(
            orbitRef.current.pitch + dy * 0.005,
            0.38,
            1.34,
          );
        }
        lastX = e.clientX;
        lastY = e.clientY;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (activePointers.size === 0) draggingOrbit = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRef.current.radius = THREE.MathUtils.clamp(
        orbitRef.current.radius + e.deltaY * 0.006,
        7.2,
        16.5,
      );
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      if (e.key === 'q' || e.key === 'Q') {
        orbitRef.current.targetYaw -= 0.28;
      } else if (e.key === 'e' || e.key === 'E') {
        orbitRef.current.targetYaw += 0.28;
      } else if (e.key === 'c' || e.key === 'C') {
        orbitRef.current.overhead = !orbitRef.current.overhead;
        gameAudio.playCrispClick();
      } else if (e.key === 'f' || e.key === 'F') {
        orbitRef.current.targetYaw += Math.PI;
        gameAudio.playCrispClick();
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, {passive: false});
    el.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gameStateRef]);

  const createGlRenderer = useCallback(
    (defaultProps: Record<string, unknown>) => {
      try {
        const context =
          !defaultProps.context &&
          defaultProps.canvas instanceof HTMLCanvasElement
            ? (defaultProps.canvas.getContext('webgl2', {
                alpha: false,
                antialias: false,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: false,
              }) ?? undefined)
            : undefined;
        const renderer = new THREE.WebGLRenderer({
          ...defaultProps,
          ...(context ? {context} : {}),
          alpha: false,
          antialias: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        return renderer;
      } catch (err) {
        console.error(err);
        setWebGlAvailable(false);
        return new Promise<never>(() => {});
      }
    },
    [],
  );

  return (
    <div
      ref={containerRef}
      className="w-full h-full canvas-wrapper relative touch-none select-none">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows
            dpr={[1, 1.25]}
            camera={INITIAL_CAMERA_CONFIG}
            gl={createGlRenderer}
            style={{width: '100%', height: '100%'}}>
            <Suspense fallback={null}>
              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate={false}
                paused={paused}>
                <ChessScene
                  gameState={gameState}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  gameStateRef={gameStateRef}
                  gameMode={gameMode}
                  palette={palette}
                  pieceSet={pieceSet}
                  assistOn={assistOn}
                  paused={paused}
                  captureSpeedMode={captureSpeedMode}
                  onHudUpdate={onHudUpdate}
                  onMatchResult={onMatchResult}
                  onRequestPromotion={onRequestPromotion}
                  controllerRef={controllerRef}
                  orbitRef={orbitRef}
                />
              </Physics>

              <EffectComposer multisampling={4}>
                <Bloom
                  luminanceThreshold={1.05}
                  luminanceSmoothing={0.85}
                  intensity={0.42}
                  mipmapBlur
                />
              </EffectComposer>
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  );
}
