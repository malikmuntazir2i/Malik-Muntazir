import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Candy,
  Crown,
  Diamond,
  Flower2,
  Heart,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CoupleSpace, GameRoom, UserProfile } from '../types/couple';
import { soundFx } from '../utils/soundFx';

interface SweetCrushGameProps {
  couple: CoupleSpace;
  userProfile: UserProfile;
}

const GRID_SIZE = 8;
const CANDY_TYPES = 6;
const COOP_TARGET_SCORE = 1800;
const COOP_TOTAL_MOVES = 20;
const VERSUS_DURATION_SEC = 60;

const CANDY_STYLES = [
  { name: 'Rose Heart', bg: '#FDF2F4', border: '#F2B8C6', color: '#A82848', Icon: Heart },
  { name: 'Honey Star', bg: '#FEF9EB', border: '#F3D47E', color: '#B57B14', Icon: Star },
  { name: 'Plum Gem', bg: '#F5EFFA', border: '#D4BCEB', color: '#703D9A', Icon: Diamond },
  { name: 'Peach Bloom', bg: '#FFF3EC', border: '#F6C2A3', color: '#C25525', Icon: Flower2 },
  { name: 'Mint Drop', bg: '#EEF8F3', border: '#A7DEC3', color: '#1F7A52', Icon: Candy },
  { name: 'Sky Spark', bg: '#EEF4FB', border: '#B2CCE9', color: '#275D9C', Icon: Sparkles },
];

function findMatches(board: number[]): Set<number> {
  const matched = new Set<number>();

  // Horizontal
  for (let r = 0; r < GRID_SIZE; r++) {
    let c = 0;
    while (c < GRID_SIZE) {
      const val = board[r * GRID_SIZE + c];
      let end = c + 1;
      while (end < GRID_SIZE && board[r * GRID_SIZE + end] === val) {
        end++;
      }
      if (val >= 0 && end - c >= 3) {
        for (let k = c; k < end; k++) matched.add(r * GRID_SIZE + k);
      }
      c = end;
    }
  }

  // Vertical
  for (let c = 0; c < GRID_SIZE; c++) {
    let r = 0;
    while (r < GRID_SIZE) {
      const val = board[r * GRID_SIZE + c];
      let end = r + 1;
      while (end < GRID_SIZE && board[end * GRID_SIZE + c] === val) {
        end++;
      }
      if (val >= 0 && end - r >= 3) {
        for (let k = r; k < end; k++) matched.add(k * GRID_SIZE + c);
      }
      r = end;
    }
  }

  return matched;
}

function findValidMove(board: number[]): [number, number] | null {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const idx = r * GRID_SIZE + c;
      if (c + 1 < GRID_SIZE) {
        const right = idx + 1;
        const copy = [...board];
        [copy[idx], copy[right]] = [copy[right], copy[idx]];
        if (findMatches(copy).size > 0) return [idx, right];
      }
      if (r + 1 < GRID_SIZE) {
        const down = idx + GRID_SIZE;
        const copy = [...board];
        [copy[idx], copy[down]] = [copy[down], copy[idx]];
        if (findMatches(copy).size > 0) return [idx, down];
      }
    }
  }
  return null;
}

function generateCleanBoard(): number[] {
  const board = new Array<number>(GRID_SIZE * GRID_SIZE).fill(0);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const forbidden = new Set<number>();
      if (c >= 2 && board[r * GRID_SIZE + c - 1] === board[r * GRID_SIZE + c - 2]) {
        forbidden.add(board[r * GRID_SIZE + c - 1]);
      }
      if (r >= 2 && board[(r - 1) * GRID_SIZE + c] === board[(r - 2) * GRID_SIZE + c]) {
        forbidden.add(board[(r - 1) * GRID_SIZE + c]);
      }
      const choices: number[] = [];
      for (let t = 0; t < CANDY_TYPES; t++) {
        if (!forbidden.has(t)) choices.push(t);
      }
      board[r * GRID_SIZE + c] = choices[Math.floor(Math.random() * choices.length)];
    }
  }
  if (!findValidMove(board)) return generateCleanBoard();
  return board;
}

function resolveBoardCascades(initialBoard: number[]): {
  finalBoard: number[];
  pointsEarned: number;
  maxCombo: number;
} {
  let current = [...initialBoard];
  let pointsEarned = 0;
  let combo = 0;

  while (combo < 12) {
    const matches = findMatches(current);
    if (matches.size === 0) break;
    combo += 1;
    pointsEarned += matches.size * 30 * combo;

    // Clear matched cells
    matches.forEach((idx) => {
      current[idx] = -1;
    });

    // Drop down per column & refill top
    for (let c = 0; c < GRID_SIZE; c++) {
      const colVals: number[] = [];
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        const val = current[r * GRID_SIZE + c];
        if (val >= 0) colVals.push(val);
      }
      while (colVals.length < GRID_SIZE) {
        colVals.push(Math.floor(Math.random() * CANDY_TYPES));
      }
      for (let r = GRID_SIZE - 1, k = 0; r >= 0; r--, k++) {
        current[r * GRID_SIZE + c] = colVals[k];
      }
    }
  }

  if (!findValidMove(current)) {
    current = generateCleanBoard();
  }

  return { finalBoard: current, pointsEarned, maxCombo: combo };
}

export const SweetCrushGame: React.FC<SweetCrushGameProps> = ({ couple, userProfile }) => {
  const roomRef = doc(db, 'couples', couple.id, 'gameRooms', 'sweet_crush');
  const isPartnerA = couple.partnerAId === userProfile.uid;

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [roomReady, setRoomReady] = useState(false);

  const [mode, setMode] = useState<'coop' | 'versus'>('coop');
  const [localBoard, setLocalBoard] = useState<number[]>(() => generateCleanBoard());
  const [localVersusScore, setLocalVersusScore] = useState(0);
  const [versusTimeLeft, setVersusTimeLeft] = useState(VERSUS_DURATION_SEC);
  const [versusActive, setVersusActive] = useState(false);

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintPair, setHintPair] = useState<[number, number] | null>(null);
  const [comboBanner, setComboBanner] = useState('');
  const [muted, setMuted] = useState(false);

  const touchStartRef = useRef<{ idx: number; x: number; y: number } | null>(null);
  const lastSyncRef = useRef(0);

  // Subscribe to shared Sweet Crush Firestore room
  useEffect(() => {
    const path = `couples/${couple.id}/gameRooms/sweet_crush`;
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as GameRoom;
          setRoom(data);
          if (data.mode === 'coop' || data.mode === 'versus') {
            setMode(data.mode);
          }
          if (data.mode === 'coop' && Array.isArray(data.board) && data.board.length === 64) {
            setLocalBoard(data.board);
          }
        } else {
          setRoom(null);
        }
        setRoomReady(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return unsub;
  }, [couple.id]);

  // Initialize room if not created yet
  useEffect(() => {
    if (!roomReady || room) return;
    const initialBoard = generateCleanBoard();
    setLocalBoard(initialBoard);
    void setDoc(roomRef, {
      id: 'sweet_crush',
      coupleId: couple.id,
      gameType: 'sweet_crush',
      mode: 'coop',
      status: 'playing',
      board: initialBoard,
      coopScore: 0,
      coopMovesLeft: COOP_TOTAL_MOVES,
      partnerAScore: 0,
      partnerBScore: 0,
      thiefUid: '',
      chaserUid: '',
      thiefDistance: 0,
      chaserDistance: 0,
      thiefCoins: 0,
      chaserCoins: 0,
      winnerLabel: '',
      roundNumber: 1,
      updatedBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, `couples/${couple.id}/gameRooms/sweet_crush`)
    );
  }, [roomReady, room, couple.id, userProfile.uid]);

  // Versus sprint countdown timer
  useEffect(() => {
    if (!versusActive || mode !== 'versus') return;
    const timer = window.setInterval(() => {
      setVersusTimeLeft((prev) => {
        if (prev <= 1) {
          setVersusActive(false);
          soundFx.playVictory();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [versusActive, mode]);

  // Sync final score when Versus Sprint finishes
  useEffect(() => {
    if (mode === 'versus' && !versusActive && versusTimeLeft === 0 && room) {
      const scoreField = isPartnerA ? 'partnerAScore' : 'partnerBScore';
      void updateDoc(roomRef, {
        [scoreField]: localVersusScore,
        status: 'finished',
        updatedBy: userProfile.uid,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}/gameRooms/sweet_crush`)
      );
    }
  }, [versusActive, versusTimeLeft, mode]);

  const handleToggleMute = () => {
    soundFx.muted = !muted;
    setMuted(!muted);
  };

  const handleSwitchMode = async (nextMode: 'coop' | 'versus') => {
    setSelectedIdx(null);
    setHintPair(null);
    setComboBanner('');
    const freshBoard = generateCleanBoard();
    setLocalBoard(freshBoard);

    if (nextMode === 'versus') {
      setLocalVersusScore(0);
      setVersusTimeLeft(VERSUS_DURATION_SEC);
      setVersusActive(true);
    } else {
      setVersusActive(false);
    }

    if (!room) return;
    try {
      await updateDoc(roomRef, {
        mode: nextMode,
        status: 'playing',
        board: freshBoard,
        coopScore: 0,
        coopMovesLeft: COOP_TOTAL_MOVES,
        partnerAScore: 0,
        partnerBScore: 0,
        winnerLabel: '',
        roundNumber: (room.roundNumber || 1) + 1,
        updatedBy: userProfile.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}/gameRooms/sweet_crush`);
    }
  };

  const handleResetRound = async () => {
    await handleSwitchMode(mode);
  };

  const attemptSwap = useCallback(
    async (idxA: number, idxB: number) => {
      if (mode === 'coop' && room && room.coopMovesLeft <= 0) return;
      if (mode === 'versus' && !versusActive) return;

      const r1 = Math.floor(idxA / GRID_SIZE);
      const c1 = idxA % GRID_SIZE;
      const r2 = Math.floor(idxB / GRID_SIZE);
      const c2 = idxB % GRID_SIZE;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) {
        setSelectedIdx(idxB);
        return;
      }

      const candidate = [...localBoard];
      [candidate[idxA], candidate[idxB]] = [candidate[idxB], candidate[idxA]];

      if (findMatches(candidate).size === 0) {
        soundFx.playHit();
        setSelectedIdx(null);
        setComboBanner('No match there — try another swap');
        return;
      }

      const { finalBoard, pointsEarned, maxCombo } = resolveBoardCascades(candidate);
      soundFx.playMatch(maxCombo);
      setSelectedIdx(null);
      setHintPair(null);
      setLocalBoard(finalBoard);
      setComboBanner(
        maxCombo > 1
          ? `${maxCombo}x Sweet Combo · +${pointsEarned} pts`
          : `+${pointsEarned} pts`
      );

      if (mode === 'coop' && room) {
        const nextScore = room.coopScore + pointsEarned;
        const nextMoves = Math.max(0, room.coopMovesLeft - 1);
        const wonCoop = nextScore >= COOP_TARGET_SCORE;
        const nextStatus = wonCoop || nextMoves === 0 ? 'finished' : 'playing';
        const nextWinner = wonCoop
          ? 'Team Victory! You cleared the Sweet Crush target together!'
          : nextMoves === 0
          ? `Finished with ${nextScore} pts — play again!`
          : '';
        if (wonCoop) soundFx.playVictory();

        try {
          await updateDoc(roomRef, {
            board: finalBoard,
            coopScore: nextScore,
            coopMovesLeft: nextMoves,
            status: nextStatus,
            winnerLabel: nextWinner,
            updatedBy: userProfile.uid,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `couples/${couple.id}/gameRooms/sweet_crush`
          );
        }
      } else if (mode === 'versus' && room) {
        const nextVersusScore = localVersusScore + pointsEarned;
        setLocalVersusScore(nextVersusScore);
        const now = Date.now();
        if (now - lastSyncRef.current >= 1100) {
          lastSyncRef.current = now;
          const scoreField = isPartnerA ? 'partnerAScore' : 'partnerBScore';
          void updateDoc(roomRef, {
            [scoreField]: nextVersusScore,
            updatedBy: userProfile.uid,
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `couples/${couple.id}/gameRooms/sweet_crush`
            )
          );
        }
      }
    },
    [mode, room, versusActive, localBoard, localVersusScore, isPartnerA, couple.id, userProfile.uid]
  );

  const handleTileClick = (idx: number) => {
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    void attemptSwap(selectedIdx, idx);
  };

  const handleShowHint = () => {
    const pair = findValidMove(localBoard);
    if (pair) {
      setHintPair(pair);
      soundFx.playTone(620, 80);
    }
  };

  const partnerAScore = isPartnerA && mode === 'versus' ? localVersusScore : room?.partnerAScore ?? 0;
  const partnerBScore = !isPartnerA && mode === 'versus' ? localVersusScore : room?.partnerBScore ?? 0;
  const coopScore = room?.coopScore ?? 0;
  const coopMovesLeft = room?.coopMovesLeft ?? COOP_TOTAL_MOVES;
  const coopProgressPct = Math.min(100, Math.round((coopScore / COOP_TARGET_SCORE) * 100));

  return (
    <div className="bg-white border border-[#EAE2E0] rounded-3xl p-5 sm:p-8 space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EAE2E0] pb-5">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">
            Match-3 Puzzle · Synced with {couple.partnerBName || 'Partner'}
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D1718]">
            Sweet Crush
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl">
            <button
              type="button"
              onClick={() => void handleSwitchMode('coop')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'coop'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#A82848]" />
              <span>Team Up (Shared Board)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSwitchMode('versus')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'versus'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              <Swords className="w-3.5 h-3.5 text-[#A82848]" />
              <span>Versus Sprint (60s)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleShowHint}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#EAE2E0] text-xs font-medium text-[#1D1718] hover:bg-[#FAF8F7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#B57B14]" />
            <span>Hint</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute game sounds' : 'Mute game sounds'}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#EAE2E0] text-[#6F6164] hover:text-[#1D1718] flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => void handleResetRound()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#EAE2E0] text-xs font-medium text-[#1D1718] hover:bg-[#FAF8F7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Round</span>
          </button>
        </div>
      </div>

      {/* Live HUD */}
      {mode === 'coop' ? (
        <div className="bg-[#FAF8F7] border border-[#EAE2E0] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#6F6164]">Team Score Target: {COOP_TARGET_SCORE.toLocaleString()} pts</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#1D1718]">
                {coopScore.toLocaleString()} pts
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#6F6164]">Shared Moves Left</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#A82848]">
                {coopMovesLeft}
              </p>
            </div>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#EAE2E0] overflow-hidden">
            <div
              className="h-full bg-[#A82848] transition-all duration-300"
              style={{ width: `${coopProgressPct}%` }}
            />
          </div>
          {room?.winnerLabel && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs font-semibold text-[#A82848] inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4" />
                <span>{room.winnerLabel}</span>
              </p>
              <button
                type="button"
                onClick={() => void handleResetRound()}
                className="px-3 py-1.5 rounded-lg bg-[#A82848] text-white text-xs font-medium cursor-pointer"
              >
                Play Again
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FAF8F7] border border-[#EAE2E0] rounded-2xl p-4 items-center">
          <div>
            <p className="text-xs text-[#6F6164]">{couple.partnerAName}</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#1D1718]">
              {partnerAScore.toLocaleString()} pts
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-[#6F6164]">Sprint Clock</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#A82848]">
              {versusTimeLeft}s
            </p>
            {!versusActive && (
              <button
                type="button"
                onClick={() => void handleSwitchMode('versus')}
                className="mt-1 px-3 py-1 rounded-lg bg-[#A82848] text-white text-xs font-medium cursor-pointer"
              >
                Start 60s Sprint
              </button>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-[#6F6164]">{couple.partnerBName || 'Partner B'}</p>
            <p className="font-mono tabular-nums text-2xl font-semibold text-[#1D1718]">
              {partnerBScore.toLocaleString()} pts
            </p>
          </div>
        </div>
      )}

      {/* Feedback Line */}
      <div className="flex items-center justify-between text-xs text-[#6F6164] min-h-[20px]">
        <span>
          {mode === 'coop'
            ? 'Swap any two neighboring candies — every match updates live for your partner.'
            : 'Match as fast as you can in 60 seconds to beat your partner.'}
        </span>
        {comboBanner && <span className="font-semibold text-[#A82848]">{comboBanner}</span>}
      </div>

      {/* 8x8 Interactive Board */}
      <div className="max-w-md mx-auto">
        <div className="grid grid-cols-8 gap-1.5 sm:gap-2 p-2.5 sm:p-3 rounded-2xl bg-[#FAF8F7] border border-[#EAE2E0] select-none touch-none">
          {localBoard.map((candyType, idx) => {
            const style = CANDY_STYLES[candyType] || CANDY_STYLES[0];
            const Icon = style.Icon;
            const isSelected = selectedIdx === idx;
            const isHinted = hintPair && (hintPair[0] === idx || hintPair[1] === idx);

            return (
              <button
                key={idx}
                type="button"
                aria-label={`${style.name} tile ${idx + 1}`}
                onClick={() => handleTileClick(idx)}
                onPointerDown={(e) => {
                  touchStartRef.current = { idx, x: e.clientX, y: e.clientY };
                }}
                onPointerUp={(e) => {
                  const start = touchStartRef.current;
                  touchStartRef.current = null;
                  if (!start) return;
                  const dx = e.clientX - start.x;
                  const dy = e.clientY - start.y;
                  if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
                  const r = Math.floor(start.idx / GRID_SIZE);
                  const c = start.idx % GRID_SIZE;
                  let target = -1;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    if (dx > 0 && c + 1 < GRID_SIZE) target = start.idx + 1;
                    if (dx < 0 && c - 1 >= 0) target = start.idx - 1;
                  } else {
                    if (dy > 0 && r + 1 < GRID_SIZE) target = start.idx + GRID_SIZE;
                    if (dy < 0 && r - 1 >= 0) target = start.idx - GRID_SIZE;
                  }
                  if (target >= 0) {
                    void attemptSwap(start.idx, target);
                  }
                }}
                style={{
                  backgroundColor: style.bg,
                  borderColor: isSelected ? '#1D1718' : isHinted ? '#A82848' : style.border,
                  color: style.color,
                }}
                className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                  isSelected ? 'scale-110 ring-2 ring-[#1D1718]/20 z-10' : 'hover:scale-105'
                } ${isHinted ? 'animate-pulse' : ''}`}
              >
                <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
