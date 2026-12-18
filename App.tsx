// tslint:disable
/* eslint-disable */
import {
  Gamepad,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AI_TIERS,
  COLOR_THEMES,
  COLOR_THEME_ORDER,
  INITIAL_PLAYER_ELO,
  MUSIC_OPTIONS,
  PIECE_SETS,
  PIECE_SET_ORDER,
  THEME,
  TOTAL_LEVELS,
  calculateEloChange,
  getConfig,
  getEloRankTitle,
} from './constants';
import {Game, type GameControllerHandle, type TouchState} from './Game';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import type {
  ColorThemeId,
  GameMode,
  MatchHudSnapshot,
  MatchResultSummary,
  MusicTrackId,
  PieceSetId,
  PieceType,
  PromotionRequest,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  GameState,
  MenuOverlay,
  gameAudio,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

// --- Input-Following Touch Mode Helpers (Defined strictly in App.tsx) ---
const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

const createTouchState = (usingTouch = isCoarsePointer()): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
});

function useTouchMode(touch: React.MutableRefObject<TouchState>): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);
  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;
    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };
    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
      });
    };
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouchControls(isTouch);
    };
    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
    };
    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);
  return showTouchControls;
}

function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);
  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);
  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}

const PIECE_UNICODE: Record<PieceType, string> = {
  p: '♟',
  n: '♞',
  b: '♝',
  r: '♜',
  q: '♛',
  k: '♚',
};

const INITIAL_HUD: MatchHudSnapshot = {
  turn: 'w',
  inCheck: false,
  checkColor: null,
  materialDiff: 0,
  capturedByWhite: [],
  capturedByBlack: [],
  moveCount: 1,
  canUndo: false,
  aiThinking: false,
  captureBanner: null,
  cinematicActive: false,
  impactFlash: 0,
  lastOutcomeReason: '',
};

export default function App() {
  // Load distinctive Cinzel & Inter fonts dynamically
  useEffect(() => {
    if (document.getElementById('sovereign-gambit-fonts')) return;
    const link = document.createElement('link');
    link.id = 'sovereign-gambit-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800;900&family=Inter:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const isMobile = useIsMobile();
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const touchRef = useRef<TouchState>(createTouchState());
  const showTouchControls = useTouchMode(touchRef);
  const controllerRef = useRef<GameControllerHandle | null>(null);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    moves: 1,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);

  // Overlay & customization states (opening Game Menu keeps gameState.status === 'PLAYING')
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [howToPlayOrigin, setHowToPlayOrigin] = useState<'START' | 'MENU'>(
    'START',
  );
  const [isStyleDrawerOpen, setIsStyleDrawerOpen] = useState(false);

  // Live customization, mode, ELO & soundtrack states
  const [gameMode, setGameMode] = useState<GameMode>('ranked');
  const [colorTheme, setColorTheme] = useState<ColorThemeId>('obsidian');
  const [pieceSet, setPieceSet] = useState<PieceSetId>('classic');
  const [musicTrackId, setMusicTrackId] =
    useState<MusicTrackId>('heroes_journey');
  const [musicPreviewUnlocked, setMusicPreviewUnlocked] = useState(false);
  const [captureSpeedMode, setCaptureSpeedMode] = useState<'cinematic' | 'quick'>(
    'cinematic',
  );
  const [assistOn, setAssistOn] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);

  const [playerElo, setPlayerElo] = useState<number>(INITIAL_PLAYER_ELO);
  const playerEloRef = useRef<number>(INITIAL_PLAYER_ELO);
  playerEloRef.current = playerElo;
  const [lastEloUpdate, setLastEloUpdate] = useState<{
    prev: number;
    next: number;
    delta: number;
  } | null>(null);

  const [hud, setHud] = useState<MatchHudSnapshot>(INITIAL_HUD);
  const [flashVisible, setFlashVisible] = useState(false);
  const [promoRequest, setPromoRequest] = useState<PromotionRequest | null>(null);
  const [showBriefHint, setShowBriefHint] = useState(true);

  // Place useTouchReset AFTER useState declarations
  useTouchReset(touchRef, gameState.status, showTouchControls, isGameMenuOpen);

  // Apply default SFX volume once
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Brief white-gold screen flash right on cinematic capture strike beat
  useEffect(() => {
    if (hud.impactFlash <= 0) return;
    setFlashVisible(true);
    const id = window.setTimeout(() => setFlashVisible(false), 180);
    return () => window.clearTimeout(id);
  }, [hud.impactFlash]);

  // Auto-hide subtle controls hint after 5 seconds of active gameplay
  useEffect(() => {
    if (gameState.status !== 'PLAYING') return;
    setShowBriefHint(true);
    const id = window.setTimeout(() => setShowBriefHint(false), 5000);
    return () => window.clearTimeout(id);
  }, [gameState.status, gameKey]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status);
    (window as unknown as Record<string, unknown>).canHandleBackKey =
      canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- Game Init / Run Control ---
  const startRun = useCallback(
    (level: number, score: number, mode: GameMode = 'ranked') => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_LEVELS, level));
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      setGameMode(mode);
      setLastEloUpdate(null);
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsStyleDrawerOpen(false);
      setPromoRequest(null);
      setHud(INITIAL_HUD);
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
        moves: 1,
      }));
      setGameKey((prev) => prev + 1);

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    if (persistenceEnabled && !runWonRef.current) {
      startRun(
        gameStateRef.current.level,
        levelStartScoreRef.current,
        'ranked',
      );
    } else {
      startRun(1, 0, 'ranked');
    }
  }, [startRun, persistenceEnabled]);

  const startPracticeMode = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    startRun(gameStateRef.current.level, levelStartScoreRef.current, 'practice');
  }, [startRun]);

  const resetGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    startRun(1, 0, 'ranked');
  }, [startRun]);

  const advanceToNextTier = useCallback(() => {
    gameAudio.playConfirmSelect();
    const nextLevel = Math.min(TOTAL_LEVELS, gameStateRef.current.level + 1);
    startRun(nextLevel, gameStateRef.current.score, 'ranked');
  }, [startRun]);

  const handleMatchResult = useCallback((summary: MatchResultSummary) => {
    if (summary.outcome === 'practice_end') {
      setLastEloUpdate(null);
      return;
    }
    const actualScore: 1 | 0.5 | 0 =
      summary.outcome === 'win' ? 1 : summary.outcome === 'draw' ? 0.5 : 0;
    const prev = playerEloRef.current;
    const {newElo, delta} = calculateEloChange(
      prev,
      summary.opponentElo,
      actualScore,
    );
    playerEloRef.current = newElo;
    setPlayerElo(newElo);
    setLastEloUpdate({prev, next: newElo, delta});
  }, []);

  const quitToMainMenu = useCallback(() => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsStyleDrawerOpen(false);
    setPromoRequest(null);
    setGameState((prev) => ({...prev, status: 'START'}));
  }, []);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // Escape Key Handling for Game Menu & How to Play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.code !== 'Escape') return;
      if (isHowToPlayOpen) {
        e.preventDefault();
        setIsHowToPlayOpen(false);
        return;
      }
      if (isStyleDrawerOpen) {
        e.preventDefault();
        setIsStyleDrawerOpen(false);
        return;
      }
      if (gameStateRef.current.status === 'PLAYING') {
        e.preventDefault();
        setIsGameMenuOpen((prev) => !prev);
      } else if (gameStateRef.current.status === 'START') {
        exitChat({}).catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitChat, isHowToPlayOpen, isStyleDrawerOpen]);

  const activeTier =
    AI_TIERS[Math.max(0, Math.min(AI_TIERS.length - 1, gameState.level - 1))];
  const activePalette = COLOR_THEMES[colorTheme];
  const activeMusic =
    MUSIC_OPTIONS.find((m) => m.id === musicTrackId) ?? MUSIC_OPTIONS[0];
  const isMusicPlaying =
    ['PLAYING', 'LEVEL_COMPLETE'].includes(gameState.status) ||
    (gameState.status === 'START' && musicPreviewUnlocked);

  const handleSelectTheme = (id: ColorThemeId) => {
    setColorTheme(id);
    gameAudio.playPowerupChime();
  };

  const handleSelectPieceSet = (id: PieceSetId) => {
    setPieceSet(id);
    gameAudio.playConfirmSelect();
  };

  const handleSelectMusic = (id: MusicTrackId) => {
    gameAudio.resume();
    gameAudio.playCrispClick();
    setMusicTrackId(id);
    setMusicMuted(false);
    setMusicPreviewUnlocked(true);
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-slate-950 text-amber-50 select-none"
      style={{fontFamily: THEME.fontBody}}>
      <BackgroundMusic
        url={activeMusic.url}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* COMPACT TOP HUD BAR (Fits 360px Portrait & Short Landscape cleanly) */}
      {gameState.status === 'PLAYING' && (
        <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-slate-950/92 border-b border-amber-400/25 z-20 shrink-0">
          {/* Left Readouts & Quick Customization */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {gameMode === 'practice' ? (
              <div className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/45 text-cyan-200 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                PRACTICE
                <span className="max-[400px]:hidden"> · Both Sides</span>
              </div>
            ) : (
              <>
                <div className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                  ELO {playerElo}
                  <span className="max-[520px]:hidden text-slate-300 font-semibold">
                    {' '}
                    vs {activeTier.elo}
                  </span>
                </div>

                <div className="max-[400px]:hidden px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-100 text-[10px] sm:text-xs font-bold whitespace-nowrap">
                  Score:{' '}
                  <span className="text-amber-300">{gameState.score}</span>
                </div>
              </>
            )}

            <div
              className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap ${
                hud.inCheck
                  ? 'bg-rose-600/85 border-rose-300 text-white animate-pulse'
                  : hud.turn === 'w'
                    ? 'bg-emerald-900/60 border-emerald-400/45 text-emerald-200'
                    : 'bg-indigo-900/65 border-indigo-400/45 text-indigo-200'
              }`}>
              {hud.inCheck
                ? hud.checkColor === 'w'
                  ? 'White in CHECK!'
                  : 'Black in CHECK!'
                : gameMode === 'practice'
                  ? hud.turn === 'w'
                    ? 'White Turn'
                    : 'Black Turn'
                  : hud.turn === 'w'
                    ? 'Your Turn'
                    : 'AI Thinking...'}
            </div>

            {hud.materialDiff !== 0 && (
              <div className="max-[460px]:hidden px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[10px] sm:text-xs font-semibold text-amber-200 whitespace-nowrap">
                {hud.materialDiff > 0 ? `+${hud.materialDiff}` : hud.materialDiff}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsStyleDrawerOpen((v) => !v);
              }}
              className={`px-2 py-1 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                isStyleDrawerOpen
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-slate-800/90 text-amber-200 border-amber-400/35 hover:bg-slate-700'
              }`}>
              Style
            </button>

            <button
              type="button"
              disabled={!hud.canUndo}
              onClick={() => controllerRef.current?.undoMove()}
              className="px-2 py-1 rounded border border-slate-600 bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors">
              Undo
            </button>

            {gameMode === 'practice' && (
              <button
                type="button"
                onClick={() => controllerRef.current?.flipBoardView()}
                className="px-2 py-1 rounded border border-cyan-400/45 bg-cyan-950/75 hover:bg-cyan-900 text-cyan-100 text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors">
                Flip
              </button>
            )}

            <button
              type="button"
              onClick={() => controllerRef.current?.cycleCameraView()}
              className="max-[400px]:hidden px-2 py-1 rounded border border-slate-600 bg-slate-800/90 hover:bg-slate-700 text-slate-100 text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors">
              View
            </button>
          </div>

          {/* Top-Right Exclusively Reserved for Persistent Menu Button */}
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsStyleDrawerOpen(false);
              setIsGameMenuOpen(true);
            }}
            className="shrink-0 px-3 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs tracking-wide shadow flex items-center gap-1 transition-colors">
            <Settings size={14} />
            Menu
          </button>
        </header>
      )}

      {/* MAIN 3D CANVAS CONTAINER */}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState}
          setGameState={setGameState}
          exitChat={exitChat}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          gameMode={gameMode}
          colorTheme={colorTheme}
          pieceSet={pieceSet}
          assistOn={assistOn}
          isGameMenuOpen={isGameMenuOpen}
          isHowToPlayOpen={isHowToPlayOpen}
          captureSpeedMode={captureSpeedMode}
          onHudUpdate={setHud}
          onMatchResult={handleMatchResult}
          onRequestPromotion={setPromoRequest}
          controllerRef={controllerRef}
        />

        {/* CINEMATIC WIDESCREEN LETTERBOX BARS & STRIKE IMPACT FLASH */}
        {gameState.status === 'PLAYING' && !isGameMenuOpen && (
          <>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 left-0 right-0 bg-black/90 z-10 transition-all duration-300 ${
                hud.cinematicActive ? 'h-7 sm:h-10 opacity-100' : 'h-0 opacity-0'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0 left-0 right-0 bg-black/90 z-10 transition-all duration-300 ${
                hud.cinematicActive ? 'h-7 sm:h-10 opacity-100' : 'h-0 opacity-0'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-150 ${
                flashVisible ? 'opacity-45 bg-amber-100' : 'opacity-0'
              }`}
            />
          </>
        )}

        {/* LIVE STYLE & SOUNDTRACK CUSTOMIZER DRAWER */}
        {gameState.status === 'PLAYING' &&
          isStyleDrawerOpen &&
          !isGameMenuOpen &&
          !isHowToPlayOpen && (
            <div className="absolute top-2 left-2 z-30 w-[min(320px,calc(100%-16px))] max-h-[calc(100%-16px)] overflow-y-auto rounded-xl bg-slate-950/95 border border-amber-400/45 shadow-2xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-extrabold tracking-wider uppercase text-amber-300"
                  style={{fontFamily: THEME.fontDisplay}}>
                  Hall Theme &amp; Piece Set
                </span>
                <button
                  type="button"
                  onClick={() => setIsStyleDrawerOpen(false)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-100 text-[11px] font-bold">
                  Done
                </button>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">
                  Board Theme ({COLOR_THEME_ORDER.length}) · {activePalette.name}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {COLOR_THEME_ORDER.map((id) => {
                    const t = COLOR_THEMES[id];
                    const active = colorTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectTheme(id)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left text-[11px] font-bold transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <span className="flex items-center shrink-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/40"
                            style={{backgroundColor: t.swatch[0]}}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full -ml-1 border border-white/40"
                            style={{backgroundColor: t.swatch[1]}}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full -ml-1 border border-white/40"
                            style={{backgroundColor: t.swatch[2]}}
                          />
                        </span>
                        <span className="truncate">{t.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">
                  Piece Skin ({PIECE_SET_ORDER.length}) ·{' '}
                  <span className="text-amber-300">
                    {PIECE_SETS[pieceSet].motionStyle}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {PIECE_SET_ORDER.map((id) => {
                    const s = PIECE_SETS[id];
                    const active = pieceSet === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectPieceSet(id)}
                        className={`px-2 py-1 rounded-lg border text-left transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <div className="text-[11px] font-bold truncate">
                          {s.shortName}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {s.motionStyle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1">
                  Soundtrack · {activeMusic.label}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MUSIC_OPTIONS.map((track) => {
                    const active = musicTrackId === track.id && !musicMuted;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleSelectMusic(track.id)}
                        className={`px-2 py-1.5 rounded-lg border text-left transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <div className="text-[11px] font-bold truncate">
                          {track.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Capture Pace
                </span>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setCaptureSpeedMode((m) =>
                      m === 'cinematic' ? 'quick' : 'cinematic',
                    );
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-[11px] font-bold text-amber-200 hover:bg-slate-700">
                  {captureSpeedMode === 'cinematic' ? 'Cinematic' : 'Quick'}
                </button>
              </div>
            </div>
          )}

        {/* CINEMATIC CAPTURE CLASH BANNER */}
        {gameState.status === 'PLAYING' &&
          hud.captureBanner &&
          !isGameMenuOpen &&
          !isHowToPlayOpen && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[92%]">
              <div
                className={`px-4 py-1.5 rounded-full border shadow-xl backdrop-blur-md text-center ${
                  hud.captureBanner.isGiantSlayer
                    ? 'bg-amber-950/90 border-amber-300 text-amber-200'
                    : hud.captureBanner.attackerColor === 'w'
                      ? 'bg-slate-950/88 border-amber-400/70 text-amber-200'
                      : 'bg-rose-950/88 border-rose-400/70 text-rose-100'
                }`}>
                <div
                  className="text-xs sm:text-sm font-black tracking-widest uppercase flex items-center justify-center gap-1.5"
                  style={{fontFamily: THEME.fontDisplay}}>
                  <Zap size={13} className="shrink-0 text-amber-300" />
                  <span>{hud.captureBanner.title}</span>
                </div>
                <div className="text-[10px] font-bold tracking-wider text-slate-200/90">
                  {hud.captureBanner.subtitle}
                </div>
              </div>
            </div>
          )}

        {/* SLIM CAPTURED TRAY PILL (Top-Left below header, never bottom corners) */}
        {gameState.status === 'PLAYING' &&
          !isStyleDrawerOpen &&
          !hud.captureBanner &&
          (hud.capturedByWhite.length > 0 || hud.capturedByBlack.length > 0) && (
            <div className="absolute top-2 left-2 z-10 pointer-events-none flex flex-col gap-0.5 max-w-[190px]">
              {hud.capturedByWhite.length > 0 && (
                <div className="px-2 py-0.5 rounded bg-slate-950/75 border border-amber-400/20 text-[11px] text-amber-200 truncate">
                  <span className="text-[9px] uppercase text-slate-400 mr-1">
                    Taken:
                  </span>
                  {hud.capturedByWhite.map((p) => PIECE_UNICODE[p]).join('')}
                </div>
              )}
              {hud.capturedByBlack.length > 0 && (
                <div className="px-2 py-0.5 rounded bg-slate-950/75 border border-rose-400/20 text-[11px] text-rose-200 truncate">
                  <span className="text-[9px] uppercase text-slate-400 mr-1">
                    Lost:
                  </span>
                  {hud.capturedByBlack.map((p) => PIECE_UNICODE[p]).join('')}
                </div>
              )}
            </div>
          )}

        {/* AUTO-HIDING SUBTLE CONTROL HINT (Fades after 5s) */}
        {gameState.status === 'PLAYING' &&
          showBriefHint &&
          !hud.captureBanner &&
          !isGameMenuOpen && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none px-3 py-1 rounded-full bg-slate-950/75 border border-amber-400/20 text-[10px] sm:text-xs text-slate-200 whitespace-nowrap">
              {isMobile
                ? 'Tap piece & glowing tile · Drag to orbit · Pinch to zoom'
                : 'Click piece & square · Drag to orbit · Scroll zoom · Arrows + Enter'}
            </div>
          )}
      </div>

      {/* === START SCREEN OVERLAY (Root Mounted) === */}
      {gameState.status === 'START' && !autoStartPending && !isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 border-amber-400/55 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="text-center">
              <div className="[@media(max-height:450px)]:hidden inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-300 text-[11px] font-bold tracking-wider uppercase mb-1">
                <Trophy size={12} />
                ELO {playerElo} · {getEloRankTitle(playerElo)}
              </div>
              <h1
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black tracking-wide text-amber-300 leading-tight"
                style={{fontFamily: THEME.fontDisplay}}>
                {getConfig('title')}
              </h1>
              <p className="[@media(max-height:450px)]:hidden text-xs sm:text-sm text-slate-300 line-clamp-2 mt-0.5">
                Next Rival: {activeTier.name} ({activeTier.elo} ELO) · Or practice freely controlling both sides.
              </p>
            </div>

            {/* Primary CTA placed strictly ABOVE secondary mode/help buttons */}
            <div className="w-full flex flex-col gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2 shadow-lg">
                <Play size={20} />
                {persistenceEnabled && gameState.level > 1
                  ? `CONTINUE RATED (TIER ${gameState.level})`
                  : 'PLAY RATED MATCH'}
              </button>

              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={startPracticeMode}
                  className="min-h-[46px] bg-cyan-950/90 hover:bg-cyan-900 text-cyan-100 border border-cyan-400/50 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5">
                  <Gamepad size={16} />
                  Practice (Both Sides)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setHowToPlayOrigin('START');
                    setIsHowToPlayOpen(true);
                  }}
                  className="min-h-[46px] bg-slate-800 hover:bg-slate-700 text-amber-100 border border-amber-400/35 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5">
                  <Info size={16} />
                  How to Play
                </button>
              </div>
            </div>

            {/* Live Pre-Match Theme, Chess Set & Soundtrack Customizer (Hidden on ultra-short landscape) */}
            <div className="w-full flex flex-col gap-2 pt-2 border-t border-slate-800 [@media(max-height:450px)]:hidden">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-bold mb-1">
                  Board Theme ({COLOR_THEME_ORDER.length}) · {activePalette.name}
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {COLOR_THEME_ORDER.map((id) => {
                    const t = COLOR_THEMES[id];
                    const active = colorTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectTheme(id)}
                        className={`py-1 px-1 rounded-lg border text-[10px] font-bold flex flex-col items-center gap-0.5 transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <span className="flex items-center">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{backgroundColor: t.swatch[0]}}
                          />
                          <span
                            className="w-2 h-2 rounded-full -ml-0.5"
                            style={{backgroundColor: t.swatch[1]}}
                          />
                          <span
                            className="w-2 h-2 rounded-full -ml-0.5"
                            style={{backgroundColor: t.swatch[2]}}
                          />
                        </span>
                        <span className="truncate max-w-full">{t.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-bold mb-1 flex items-center justify-between gap-1">
                  <span>Piece Skin · {PIECE_SETS[pieceSet].name}</span>
                  <span className="text-[9px] text-cyan-300 font-semibold normal-case truncate">
                    {PIECE_SETS[pieceSet].motionStyle}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {PIECE_SET_ORDER.map((id) => {
                    const s = PIECE_SETS[id];
                    const active = pieceSet === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectPieceSet(id)}
                        className={`px-2 py-1 rounded-lg border text-left transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <div className="text-[11px] font-bold truncate">
                          {s.shortName}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">
                          {s.motionStyle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-bold mb-1 flex items-center justify-between">
                  <span>Soundtrack · {activeMusic.label}</span>
                  <span className="text-slate-400 font-normal normal-case">
                    {activeMusic.mood}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MUSIC_OPTIONS.map((track) => {
                    const active = musicTrackId === track.id && !musicMuted;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleSelectMusic(track.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                          active
                            ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}>
                        <Volume2 size={12} className="shrink-0" />
                        <span className="truncate">{track.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* === GAME MENU / PAUSE OVERLAY (Primary gameState stays PLAYING) === */}
      {gameState.status === 'PLAYING' && isGameMenuOpen && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 border-amber-400/55 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-300 tracking-wide leading-tight"
              style={{fontFamily: THEME.fontDisplay}}>
              Game Menu
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2 shadow-lg">
              <Play size={20} />
              Resume
            </button>

            {/* ALL Secondary Buttons in Compact 2-Column Grid */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setIsGameMenuOpen(false);
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                    gameMode,
                  );
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                <RotateCw size={16} />
                {gameMode === 'practice' ? 'Reset Board' : 'Try Level Again'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setHowToPlayOrigin('MENU');
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                <Info size={16} />
                How to Play
              </button>

              <button
                type="button"
                onClick={() => {
                  const muted = gameAudio.toggleMute();
                  setSfxMuted(muted);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                {sfxMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                SFX: {sfxMuted ? 'Off' : 'On'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setMusicMuted((m) => !m);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                {musicMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                Music: {musicMuted ? 'Off' : 'On'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((a) => !a);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ${
                  assistOn
                    ? 'bg-emerald-800/80 border-emerald-400 text-emerald-100'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-amber-100'
                }`}>
                <Gamepad size={16} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                onClick={quitToMainMenu}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-950/90 hover:bg-rose-900 border border-rose-500/50 text-rose-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                <Home size={16} />
                Quit to Menu
              </button>
            </div>

            {/* Compact Live Theme & Set Switcher Inside Pause Menu */}
            <div className="w-full pt-2 border-t border-slate-800 flex flex-col gap-1.5 [@media(max-height:450px)]:hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-300/85 uppercase">
                  Theme
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {COLOR_THEME_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectTheme(id)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border ${
                        colorTheme === id
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}>
                      {COLOR_THEMES[id].shortName}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-300/85 uppercase">
                  Pieces
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {PIECE_SET_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectPieceSet(id)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border ${
                        pieceSet === id
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}>
                      {PIECE_SETS[id].shortName}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-amber-300/85 uppercase">
                  Music
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {MUSIC_OPTIONS.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectMusic(track.id)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border ${
                        musicTrackId === track.id && !musicMuted
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : 'bg-slate-900 text-slate-300 border-slate-700'
                      }`}>
                      {track.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* === HOW TO PLAY OVERLAY (Higher z-index, solid opaque backdrop & card) === */}
      {isHowToPlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-playground-modal="true"
          data-overlay-container=""
          className="fixed inset-0 bg-black/90 overflow-y-auto touch-auto"
          style={{zIndex: 1001}}>
          <div className="min-h-full flex flex-col items-center p-4">
            <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-slate-950 border-2 border-amber-400/60 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2
                  className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300"
                  style={{fontFamily: THEME.fontDisplay}}>
                  How to Play
                </h2>
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(false);
                  }}
                  className="min-h-[44px] px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm">
                  {howToPlayOrigin === 'MENU' ? 'Back to Menu' : 'Close'}
                </button>
              </div>

              <div className="text-xs sm:text-sm text-slate-200 space-y-2 leading-relaxed">
                <p>
                  <strong className="text-amber-300">Rated &amp; ELO:</strong>{' '}
                  Challenge three escalating AI tiers (1050, 1350, and 1650 ELO)
                  to climb from 1200 ELO toward Sovereign Grandmaster.
                </p>
                <p>
                  <strong className="text-amber-300">Practice Mode:</strong>{' '}
                  Select <em>Practice (Both Sides)</em> before starting to
                  control both White and Black pieces freely, test openings, and
                  use the <em>Flip</em> button (or F key) to swing the camera.
                </p>
                <p>
                  <strong className="text-amber-300">Cinematic Attacks:</strong>{' '}
                  Every capture launches a widescreen close-up clash with dynamic
                  sweeping camera, hit-stop slow motion, slash &amp; shockwave
                  VFX, shatter debris, and layered sound effects.
                </p>
                <p>
                  <strong className="text-amber-300">
                    Skins, Themes &amp; Unique Animations:
                  </strong>{' '}
                  Switch anytime between 8 board themes, 8 sculpted 3D piece
                  skins, and 4 soundtracks. Each skin has its own movement
                  physics and signature capture animation (such as Shogun flash
                  cleaves, Astral phase-blinks, Pharaoh sky-pillars, Cyber
                  thruster lasers, Clockwork ratchets, and Abyssal shadow
                  eruptions).
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === PAWN PROMOTION MODAL === */}
      {gameState.status === 'PLAYING' && promoRequest && (
        <MenuOverlay tone="neutral" zIndex={55}>
          <div className="w-full max-w-sm max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 border-amber-400/70 rounded-2xl p-5 gap-3 shadow-2xl">
            <h2
              className="text-2xl font-black text-amber-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              Promote Pawn
            </h2>
            <p className="text-xs text-slate-300 text-center">
              Choose the champion your pawn ascends into:
            </p>
            <div className="w-full grid grid-cols-2 gap-2">
              {(
                [
                  {type: 'q', label: 'Queen', sym: '♛'},
                  {type: 'r', label: 'Rook', sym: '♜'},
                  {type: 'b', label: 'Bishop', sym: '♝'},
                  {type: 'n', label: 'Knight', sym: '♞'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  autoFocus={opt.type === 'q'}
                  onClick={() =>
                    controllerRef.current?.confirmPromotion(opt.type)
                  }
                  className="min-h-[52px] rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/45 text-amber-100 font-bold text-sm flex items-center justify-center gap-2 transition-colors">
                  <span className="text-xl">{opt.sym}</span>
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => controllerRef.current?.cancelPromotion()}
              className="text-xs text-slate-400 hover:text-slate-200 underline">
              Cancel Move
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* === LEVEL COMPLETE OVERLAY (Tiers 1 & 2) === */}
      {gameState.status === 'LEVEL_COMPLETE' && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 border-emerald-400/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-emerald-300 text-center leading-tight"
              style={{fontFamily: THEME.fontDisplay}}>
              CHECKMATE!
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 text-center">
              {hud.lastOutcomeReason || `Tier ${gameState.level} Conquered!`} ·
              Score: <strong className="text-amber-300">{gameState.score}</strong>
            </p>
            {lastEloUpdate && (
              <div className="px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-400/50 text-xs font-bold text-emerald-200">
                ELO: {lastEloUpdate.prev} &rarr;{' '}
                <span className="text-amber-300">{lastEloUpdate.next}</span> (
                {lastEloUpdate.delta >= 0
                  ? `+${lastEloUpdate.delta}`
                  : lastEloUpdate.delta}
                ) · {getEloRankTitle(lastEloUpdate.next)}
              </div>
            )}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={advanceToNextTier}
                className="w-full min-h-[48px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-5 py-2.5 rounded-xl font-black text-base flex items-center justify-center gap-2">
                <Play size={20} />
                NEXT TIER ({gameState.level + 1}/{TOTAL_LEVELS})
              </button>
              <button
                type="button"
                onClick={quitToMainMenu}
                className="w-full min-h-[48px] bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2">
                <Home size={18} />
                Main Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* === GAME OVER / PRACTICE COMPLETE OVERLAY === */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay
          tone={gameMode === 'practice' ? 'neutral' : 'danger'}
          zIndex={50}>
          <div
            className={`w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl ${
              gameMode === 'practice'
                ? 'border-cyan-400/70'
                : 'border-rose-500/70'
            }`}>
            <h2
              className={`text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-center leading-tight ${
                gameMode === 'practice' ? 'text-cyan-300' : 'text-rose-400'
              }`}
              style={{fontFamily: THEME.fontDisplay}}>
              {gameMode === 'practice' ? 'PRACTICE COMPLETE' : 'MATCH ENDED'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 text-center">
              {hud.lastOutcomeReason || 'Your King has fallen.'}
              {gameMode === 'ranked' && (
                <>
                  {' '}
                  · Score:{' '}
                  <strong className="text-amber-300">{gameState.score}</strong>
                </>
              )}
            </p>
            {gameMode === 'practice' ? (
              <div className="px-3 py-1 rounded-full bg-cyan-950/90 border border-cyan-400/40 text-xs font-bold text-cyan-200">
                Unrated Practice · ELO unchanged ({playerElo})
              </div>
            ) : (
              lastEloUpdate && (
                <div className="px-3 py-1 rounded-full bg-rose-950/90 border border-rose-400/50 text-xs font-bold text-rose-200">
                  ELO: {lastEloUpdate.prev} &rarr;{' '}
                  <span className="text-amber-300">{lastEloUpdate.next}</span> (
                  {lastEloUpdate.delta >= 0
                    ? `+${lastEloUpdate.delta}`
                    : lastEloUpdate.delta}
                  ) · {getEloRankTitle(lastEloUpdate.next)}
                </div>
              )
            )}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={
                  gameMode === 'practice' ? startPracticeMode : initGame
                }
                data-testid="start-button"
                className={`w-full min-h-[48px] px-5 py-2.5 rounded-xl font-black text-base flex items-center justify-center gap-2 ${
                  gameMode === 'practice'
                    ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}>
                <RotateCw size={20} />
                {gameMode === 'practice' ? 'PRACTICE AGAIN' : 'TRY AGAIN'}
              </button>
              <button
                type="button"
                onClick={quitToMainMenu}
                className="w-full min-h-[48px] bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2">
                <Home size={18} />
                Main Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* === FINAL VICTORY OVERLAY (Tier 3 Sovereign Champion) === */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-950 border-2 border-amber-400 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="[@media(max-height:450px)]:hidden p-2.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-300">
              <Trophy size={28} />
            </div>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-300 text-center leading-tight"
              style={{fontFamily: THEME.fontDisplay}}>
              SOVEREIGN CHAMPION
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 text-center">
              You checkmated every grandmaster tier! Final Score:{' '}
              <strong className="text-amber-300">{gameState.score}</strong>
            </p>
            {lastEloUpdate && (
              <div className="px-3 py-1 rounded-full bg-amber-950/90 border border-amber-400/60 text-xs font-bold text-amber-200">
                ELO: {lastEloUpdate.prev} &rarr;{' '}
                <span className="text-emerald-300">{lastEloUpdate.next}</span> (
                {lastEloUpdate.delta >= 0
                  ? `+${lastEloUpdate.delta}`
                  : lastEloUpdate.delta}
                ) · {getEloRankTitle(lastEloUpdate.next)}
              </div>
            )}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={resetGame}
                data-testid="start-button"
                className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2.5 rounded-xl font-black text-base flex items-center justify-center gap-2">
                <RotateCw size={20} />
                PLAY AGAIN
              </button>
              <button
                type="button"
                onClick={quitToMainMenu}
                className="w-full min-h-[48px] bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2">
                <Home size={18} />
                Main Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
