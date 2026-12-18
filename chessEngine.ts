import type {
  BoardCoord,
  CastlingRights,
  ChessBoardState,
  ChessMove,
  ChessPieceData,
  PieceColor,
  PieceType,
} from './types';

// --- Piece-Square Tables (from White's perspective: row 0 = rank 8, row 7 = rank 1) ---
const PIECE_BASE_SCORE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [12, 12, 22, 32, 32, 22, 12, 12],
  [6, 6, 12, 26, 26, 12, 6, 6],
  [0, 0, 0, 22, 22, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 6, 16, 22, 22, 16, 6, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 6, 12, 16, 16, 12, 6, -30],
  [-40, -20, 0, 6, 6, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const PST_QUEEN = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 5, 6, 6, 6, 6, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const PST_KING = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST_BY_TYPE: Record<PieceType, number[][]> = {
  p: PST_PAWN,
  n: PST_KNIGHT,
  b: PST_BISHOP,
  r: PST_ROOK,
  q: PST_QUEEN,
  k: PST_KING,
};

export function oppositeColor(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function squareToWorld(row: number, col: number): [number, number, number] {
  return [col - 3.5, 0, row - 3.5];
}

export function coordToAlgebraic(coord: BoardCoord): string {
  const file = String.fromCharCode(97 + coord.col);
  const rank = String(8 - coord.row);
  return `${file}${rank}`;
}

export function createInitialBoardState(): ChessBoardState {
  const board: (ChessPieceData | null)[][] = Array.from({length: 8}, () =>
    Array<ChessPieceData | null>(8).fill(null),
  );
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

  for (let col = 0; col < 8; col++) {
    board[0][col] = {
      id: `b_${backRank[col]}_${col}`,
      color: 'b',
      type: backRank[col],
      row: 0,
      col,
      hasMoved: false,
    };
    board[1][col] = {
      id: `b_p_${col}`,
      color: 'b',
      type: 'p',
      row: 1,
      col,
      hasMoved: false,
    };
    board[6][col] = {
      id: `w_p_${col}`,
      color: 'w',
      type: 'p',
      row: 6,
      col,
      hasMoved: false,
    };
    board[7][col] = {
      id: `w_${backRank[col]}_${col}`,
      color: 'w',
      type: backRank[col],
      row: 7,
      col,
      hasMoved: false,
    };
  }

  return {
    board,
    turn: 'w',
    castling: {wK: true, wQ: true, bK: true, bQ: true},
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    capturedByWhite: [],
    capturedByBlack: [],
    lastMove: null,
  };
}

export function cloneBoardState(state: ChessBoardState): ChessBoardState {
  const board = state.board.map((row) =>
    row.map((cell) => (cell ? {...cell} : null)),
  );
  return {
    board,
    turn: state.turn,
    castling: {...state.castling},
    enPassantTarget: state.enPassantTarget ? {...state.enPassantTarget} : null,
    halfMoveClock: state.halfMoveClock,
    fullMoveNumber: state.fullMoveNumber,
    capturedByWhite: [...state.capturedByWhite],
    capturedByBlack: [...state.capturedByBlack],
    lastMove: state.lastMove ? {...state.lastMove} : null,
  };
}

export function getAllPieces(state: ChessBoardState): ChessPieceData[] {
  const pieces: ChessPieceData[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p) pieces.push(p);
    }
  }
  return pieces;
}

export function findKing(
  board: (ChessPieceData | null)[][],
  color: PieceColor,
): BoardCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return {row: r, col: c};
      }
    }
  }
  return null;
}

/** Checks if `square` is attacked by any piece belonging to `byColor`. */
export function isSquareAttacked(
  board: (ChessPieceData | null)[][],
  row: number,
  col: number,
  byColor: PieceColor,
): boolean {
  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // If attacker is white, white pawns sit at row + 1
  for (const dc of [-1, 1]) {
    const pr = row + pawnDir;
    const pc = col + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = row + dr;
      const kc = col + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let r = row + dr;
    let c = col + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          return true;
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: (ChessPieceData | null)[][],
  color: PieceColor,
): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king.row, king.col, oppositeColor(color));
}

function generatePseudoLegalForPiece(
  state: ChessBoardState,
  piece: ChessPieceData,
): ChessMove[] {
  const moves: ChessMove[] = [];
  const {board} = state;
  const {row, col, color, type} = piece;
  const enemy = oppositeColor(color);

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const promoRow = color === 'w' ? 0 : 7;

    // Single forward
    const r1 = row + dir;
    if (inBounds(r1, col) && !board[r1][col]) {
      if (r1 === promoRow) {
        moves.push({from: {row, col}, to: {row: r1, col}, piece, promotion: 'q'});
      } else {
        moves.push({from: {row, col}, to: {row: r1, col}, piece});
      }
      // Double forward
      const r2 = row + dir * 2;
      if (row === startRow && inBounds(r2, col) && !board[r2][col]) {
        moves.push({from: {row, col}, to: {row: r2, col}, piece});
      }
    }

    // Diagonal captures & en passant
    for (const dc of [-1, 1]) {
      const nc = col + dc;
      if (!inBounds(r1, nc)) continue;
      const target = board[r1][nc];
      if (target && target.color === enemy) {
        if (r1 === promoRow) {
          moves.push({
            from: {row, col},
            to: {row: r1, col: nc},
            piece,
            captured: target,
            promotion: 'q',
          });
        } else {
          moves.push({
            from: {row, col},
            to: {row: r1, col: nc},
            piece,
            captured: target,
          });
        }
      } else if (
        state.enPassantTarget &&
        state.enPassantTarget.row === r1 &&
        state.enPassantTarget.col === nc
      ) {
        const epCaptured = board[row][nc];
        if (epCaptured && epCaptured.color === enemy && epCaptured.type === 'p') {
          moves.push({
            from: {row, col},
            to: {row: r1, col: nc},
            piece,
            captured: epCaptured,
            isEnPassant: true,
          });
        }
      }
    }
  } else if (type === 'n') {
    const offsets = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({
          from: {row, col},
          to: {row: nr, col: nc},
          piece,
          captured: target ?? undefined,
        });
      }
    }
  } else if (type === 'b' || type === 'r' || type === 'q') {
    const dirs: number[][] = [];
    if (type === 'b' || type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (type === 'r' || type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({from: {row, col}, to: {row: nr, col: nc}, piece});
        } else {
          if (target.color === enemy) {
            moves.push({
              from: {row, col},
              to: {row: nr, col: nc},
              piece,
              captured: target,
            });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({
            from: {row, col},
            to: {row: nr, col: nc},
            piece,
            captured: target ?? undefined,
          });
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    if (row === homeRow && col === 4 && !piece.hasMoved && !isKingInCheck(board, color)) {
      const canK = color === 'w' ? state.castling.wK : state.castling.bK;
      const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;

      if (canK) {
        const rook = board[homeRow][7];
        if (
          rook &&
          rook.color === color &&
          rook.type === 'r' &&
          !rook.hasMoved &&
          !board[homeRow][5] &&
          !board[homeRow][6] &&
          !isSquareAttacked(board, homeRow, 5, enemy) &&
          !isSquareAttacked(board, homeRow, 6, enemy)
        ) {
          moves.push({
            from: {row: homeRow, col: 4},
            to: {row: homeRow, col: 6},
            piece,
            isCastle: 'kingside',
            rookFrom: {row: homeRow, col: 7},
            rookTo: {row: homeRow, col: 5},
            rookPieceId: rook.id,
          });
        }
      }
      if (canQ) {
        const rook = board[homeRow][0];
        if (
          rook &&
          rook.color === color &&
          rook.type === 'r' &&
          !rook.hasMoved &&
          !board[homeRow][1] &&
          !board[homeRow][2] &&
          !board[homeRow][3] &&
          !isSquareAttacked(board, homeRow, 3, enemy) &&
          !isSquareAttacked(board, homeRow, 2, enemy)
        ) {
          moves.push({
            from: {row: homeRow, col: 4},
            to: {row: homeRow, col: 2},
            piece,
            isCastle: 'queenside',
            rookFrom: {row: homeRow, col: 0},
            rookTo: {row: homeRow, col: 3},
            rookPieceId: rook.id,
          });
        }
      }
    }
  }

  return moves;
}

export function applyMove(state: ChessBoardState, move: ChessMove): ChessBoardState {
  const next = cloneBoardState(state);
  const moving = next.board[move.from.row][move.from.col];
  if (!moving) return next;

  next.board[move.from.row][move.from.col] = null;

  let capturedPiece = next.board[move.to.row][move.to.col];
  if (move.isEnPassant) {
    capturedPiece = next.board[move.from.row][move.to.col];
    next.board[move.from.row][move.to.col] = null;
  }

  if (capturedPiece) {
    if (moving.color === 'w') {
      next.capturedByWhite.push(capturedPiece.type);
    } else {
      next.capturedByBlack.push(capturedPiece.type);
    }
  }

  moving.row = move.to.row;
  moving.col = move.to.col;
  moving.hasMoved = true;
  if (move.promotion) {
    moving.type = move.promotion;
  }
  next.board[move.to.row][move.to.col] = moving;

  // Castling rook move
  if (move.isCastle && move.rookFrom && move.rookTo) {
    const rook = next.board[move.rookFrom.row][move.rookFrom.col];
    if (rook) {
      next.board[move.rookFrom.row][move.rookFrom.col] = null;
      rook.row = move.rookTo.row;
      rook.col = move.rookTo.col;
      rook.hasMoved = true;
      next.board[move.rookTo.row][move.rookTo.col] = rook;
    }
  }

  // Update castling rights
  const castling: CastlingRights = next.castling;
  if (moving.type === 'k') {
    if (moving.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.from.row === 7 && move.from.col === 0) castling.wQ = false;
  if (move.from.row === 7 && move.from.col === 7) castling.wK = false;
  if (move.from.row === 0 && move.from.col === 0) castling.bQ = false;
  if (move.from.row === 0 && move.from.col === 7) castling.bK = false;
  if (move.to.row === 7 && move.to.col === 0) castling.wQ = false;
  if (move.to.row === 7 && move.to.col === 7) castling.wK = false;
  if (move.to.row === 0 && move.to.col === 0) castling.bQ = false;
  if (move.to.row === 0 && move.to.col === 7) castling.bK = false;

  // En passant target
  if (move.piece.type === 'p' && Math.abs(move.to.row - move.from.row) === 2) {
    next.enPassantTarget = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  } else {
    next.enPassantTarget = null;
  }

  next.halfMoveClock =
    move.piece.type === 'p' || capturedPiece ? 0 : state.halfMoveClock + 1;
  if (state.turn === 'b') {
    next.fullMoveNumber = state.fullMoveNumber + 1;
  }
  next.turn = oppositeColor(state.turn);
  next.lastMove = {
    ...move,
    captured: capturedPiece ?? move.captured,
  };
  return next;
}

export function getLegalMovesForSquare(
  state: ChessBoardState,
  row: number,
  col: number,
): ChessMove[] {
  const piece = state.board[row][col];
  if (!piece || piece.color !== state.turn) return [];
  const pseudo = generatePseudoLegalForPiece(state, piece);
  const legal: ChessMove[] = [];
  for (const m of pseudo) {
    const after = applyMove(state, m);
    if (!isKingInCheck(after.board, piece.color)) {
      legal.push(m);
    }
  }
  return legal;
}

export function getAllLegalMoves(
  state: ChessBoardState,
  color: PieceColor = state.turn,
): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.color === color) {
        const pseudo = generatePseudoLegalForPiece(state, p);
        for (const m of pseudo) {
          const after = applyMove(state, m);
          if (!isKingInCheck(after.board, color)) {
            all.push(m);
          }
        }
      }
    }
  }
  return all;
}

export type MatchResolution =
  | {status: 'ongoing'; inCheck: boolean}
  | {status: 'checkmate'; winner: PieceColor}
  | {status: 'stalemate'; reason: string};

export function evaluateMatchResolution(state: ChessBoardState): MatchResolution {
  const legal = getAllLegalMoves(state, state.turn);
  const inCheck = isKingInCheck(state.board, state.turn);
  if (legal.length === 0) {
    if (inCheck) {
      return {status: 'checkmate', winner: oppositeColor(state.turn)};
    }
    return {status: 'stalemate', reason: 'Stalemate — No legal moves remaining'};
  }

  // Insufficient material check (K vs K, K+B vs K, K+N vs K)
  const pieces = getAllPieces(state);
  if (pieces.length === 2) {
    return {status: 'stalemate', reason: 'Draw — Insufficient material'};
  }
  if (
    pieces.length === 3 &&
    pieces.some((p) => p.type === 'b' || p.type === 'n')
  ) {
    return {status: 'stalemate', reason: 'Draw — Insufficient material'};
  }

  return {status: 'ongoing', inCheck};
}

export function computeMaterialDiff(state: ChessBoardState): number {
  const vals: Record<PieceType, number> = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0};
  let white = 0;
  let black = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      if (p.color === 'w') white += vals[p.type];
      else black += vals[p.type];
    }
  }
  return white - black;
}

// --- Static Board Evaluation & Alpha-Beta Minimax AI ---

function evaluateBoard(state: ChessBoardState): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const base = PIECE_BASE_SCORE[p.type];
      const table = PST_BY_TYPE[p.type];
      const pstRow = p.color === 'w' ? r : 7 - r;
      const positional = table[pstRow][c];
      if (p.color === 'w') {
        score += base + positional;
      } else {
        score -= base + positional;
      }
    }
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const scoreMove = (m: ChessMove) => {
      let s = 0;
      if (m.captured) {
        s += 10 * PIECE_BASE_SCORE[m.captured.type] - PIECE_BASE_SCORE[m.piece.type];
      }
      if (m.promotion) s += 800;
      if (m.isCastle) s += 60;
      // Slight center bias
      const centerDist = Math.abs(m.to.row - 3.5) + Math.abs(m.to.col - 3.5);
      s += (7 - centerDist) * 4;
      return s;
    };
    return scoreMove(b) - scoreMove(a);
  });
}

function minimax(
  state: ChessBoardState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  const moves = getAllLegalMoves(state, state.turn);
  if (moves.length === 0) {
    if (isKingInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -99999 - depth * 10 : 99999 + depth * 10;
    }
    return 0;
  }
  if (depth === 0) {
    return evaluateBoard(state);
  }

  const ordered = orderMoves(moves);

  if (maximizingWhite) {
    let best = -Infinity;
    for (const move of ordered) {
      const next = applyMove(state, move);
      const val = minimax(next, depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of ordered) {
      const next = applyMove(state, move);
      const val = minimax(next, depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBestMove(
  state: ChessBoardState,
  depth: number,
  blunderChance = 0,
): ChessMove | null {
  const moves = getAllLegalMoves(state, state.turn);
  if (moves.length === 0) return null;

  const maximizingWhite = state.turn === 'w';
  const ordered = orderMoves(moves);

  // Score every root move
  const scored: {move: ChessMove; score: number}[] = [];
  let alpha = -Infinity;
  let beta = Infinity;

  for (const move of ordered) {
    const next = applyMove(state, move);
    const val = minimax(
      next,
      Math.max(0, depth - 1),
      alpha,
      beta,
      !maximizingWhite,
    );
    // Tiny deterministic-free tie-breaker noise so games stay varied
    const jitter = (Math.random() - 0.5) * 14;
    scored.push({move, score: val + jitter});
    if (maximizingWhite && val > alpha) alpha = val;
    if (!maximizingWhite && val < beta) beta = val;
  }

  scored.sort((a, b) => (maximizingWhite ? b.score - a.score : a.score - b.score));

  // Optional lower-tier inaccuracy so Apprentice AI feels approachable
  if (blunderChance > 0 && scored.length > 2 && Math.random() < blunderChance) {
    const pickIdx = Math.min(scored.length - 1, 1 + Math.floor(Math.random() * 3));
    return scored[pickIdx].move;
  }

  return scored[0].move;
}
