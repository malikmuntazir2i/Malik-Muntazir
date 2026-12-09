import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crown,
  Footprints,
  Play,
  RefreshCw,
  ShieldAlert,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CoupleSpace, GameRoom, UserProfile } from '../types/couple';
import { soundFx } from '../utils/soundFx';

interface ThiefChasersGameProps {
  couple: CoupleSpace;
  userProfile: UserProfile;
}

type RunnerRole = 'thief' | 'chaser';
type ChaseState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface TrackItem {
  id: number;
  lane: number; // 0, 1, 2
  z: number; // 0 (player) -> 1 (horizon)
  kind: 'barrier' | 'train' | 'coin' | 'boost';
  collected?: boolean;
}

const MATCH_DURATION_SEC = 40;
const INITIAL_LEAD_METERS = 110;

export const ThiefChasersGame: React.FC<ThiefChasersGameProps> = ({ couple, userProfile }) => {
  const roomRef = doc(db, 'couples', couple.id, 'gameRooms', 'thief_chasers');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [roomReady, setRoomReady] = useState(false);

  const [playMode, setPlayMode] = useState<'live' | 'solo'>('solo');
  const [soloRole, setSoloRole] = useState<RunnerRole>('thief');
  const [gameState, setGameState] = useState<ChaseState>('TITLE_MENU');

  const [timeLeft, setTimeLeft] = useState(MATCH_DURATION_SEC);
  const [myDistance, setMyDistance] = useState(0);
  const [myCoins, setMyCoins] = useState(0);
  const [partnerSimDistance, setPartnerSimDistance] = useState(0);
  const [statusNote, setStatusNote] = useState('');
  const [outcomeText, setOutcomeText] = useState('');
  const [muted, setMuted] = useState(false);

  // Mutable simulation refs for 60fps canvas loop
  const stateRef = useRef<{
    lane: number;
    targetLane: number;
    jumpY: number;
    jumpVel: number;
    speed: number;
    boostTimer: number;
    stumbleTimer: number;
    distance: number;
    coins: number;
    simPartnerDist: number;
    simPartnerLane: number;
    items: TrackItem[];
    nextItemId: number;
    spawnTimer: number;
    elapsedSec: number;
    lastSyncMs: number;
    scrollOffset: number;
  }>({
    lane: 1,
    targetLane: 1,
    jumpY: 0,
    jumpVel: 0,
    speed: 22,
    boostTimer: 0,
    stumbleTimer: 0,
    distance: 0,
    coins: 0,
    simPartnerDist: 0,
    simPartnerLane: 1,
    items: [],
    nextItemId: 1,
    spawnTimer: 0.4,
    elapsedSec: 0,
    lastSyncMs: 0,
    scrollOffset: 0,
  });

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Subscribe to Thief Chasers Firestore room
  useEffect(() => {
    const path = `couples/${couple.id}/gameRooms/thief_chasers`;
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          setRoom(snap.data() as GameRoom);
        } else {
          setRoom(null);
        }
        setRoomReady(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
    return unsub;
  }, [couple.id]);

  // Create initial Firestore room if missing
  useEffect(() => {
    if (!roomReady || room) return;
    const defaultThief = couple.partnerAId;
    const defaultChaser = couple.partnerBId || '';
    void setDoc(roomRef, {
      id: 'thief_chasers',
      coupleId: couple.id,
      gameType: 'thief_chasers',
      mode: 'thief_vs_chaser',
      status: 'idle',
      board: [],
      coopScore: 0,
      coopMovesLeft: 0,
      partnerAScore: 0,
      partnerBScore: 0,
      thiefUid: defaultThief,
      chaserUid: defaultChaser,
      thiefDistance: INITIAL_LEAD_METERS,
      chaserDistance: 0,
      thiefCoins: 0,
      chaserCoins: 0,
      winnerLabel: '',
      roundNumber: 1,
      updatedBy: userProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((err) =>
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `couples/${couple.id}/gameRooms/thief_chasers`
      )
    );
  }, [roomReady, room, couple.id, couple.partnerAId, couple.partnerBId, userProfile.uid]);

  const myLiveRole: RunnerRole =
    playMode === 'solo'
      ? soloRole
      : room?.thiefUid === userProfile.uid
      ? 'thief'
      : 'chaser';

  const thiefName =
    playMode === 'solo'
      ? soloRole === 'thief'
        ? userProfile.displayName
        : `${couple.partnerBName || 'Partner'} Bot`
      : room?.thiefUid === couple.partnerAId
      ? couple.partnerAName
      : couple.partnerBName || 'Partner B';

  const chaserName =
    playMode === 'solo'
      ? soloRole === 'chaser'
        ? userProfile.displayName
        : `${couple.partnerBName || 'Partner'} Bot`
      : room?.chaserUid === couple.partnerAId
      ? couple.partnerAName
      : couple.partnerBName || 'Partner B';

  const handleToggleMute = () => {
    soundFx.muted = !muted;
    setMuted(!muted);
  };

  const handleSwapRoles = async () => {
    if (playMode === 'solo') {
      setSoloRole((prev) => (prev === 'thief' ? 'chaser' : 'thief'));
      return;
    }
    if (!room) return;
    const partnerOther =
      userProfile.uid === couple.partnerAId ? couple.partnerBId : couple.partnerAId;
    const nextThief = room.thiefUid === userProfile.uid ? partnerOther : userProfile.uid;
    const nextChaser = nextThief === userProfile.uid ? partnerOther : userProfile.uid;

    try {
      await updateDoc(roomRef, {
        thiefUid: nextThief,
        chaserUid: nextChaser,
        updatedBy: userProfile.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `couples/${couple.id}/gameRooms/thief_chasers`
      );
    }
  };

  const startRun = useCallback(async () => {
    const startDist = myLiveRole === 'thief' ? INITIAL_LEAD_METERS : 0;
    const otherStartDist = myLiveRole === 'thief' ? 0 : INITIAL_LEAD_METERS;

    stateRef.current = {
      lane: 1,
      targetLane: 1,
      jumpY: 0,
      jumpVel: 0,
      speed: myLiveRole === 'chaser' ? 23.5 : 21.5,
      boostTimer: 0,
      stumbleTimer: 0,
      distance: startDist,
      coins: 0,
      simPartnerDist: otherStartDist,
      simPartnerLane: 1,
      items: [],
      nextItemId: 1,
      spawnTimer: 0.45,
      elapsedSec: 0,
      lastSyncMs: Date.now(),
      scrollOffset: 0,
    };

    setMyDistance(startDist);
    setMyCoins(0);
    setPartnerSimDistance(otherStartDist);
    setTimeLeft(MATCH_DURATION_SEC);
    setStatusNote(myLiveRole === 'thief' ? 'Outrun the chaser!' : 'Close the gap & catch the thief!');
    setOutcomeText('');
    setGameState('PLAYING');
    soundFx.playTone(540, 100);

    if (playMode === 'live' && room) {
      try {
        await updateDoc(roomRef, {
          status: 'playing',
          thiefDistance: INITIAL_LEAD_METERS,
          chaserDistance: 0,
          thiefCoins: 0,
          chaserCoins: 0,
          winnerLabel: '',
          roundNumber: (room.roundNumber || 1) + 1,
          updatedBy: userProfile.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `couples/${couple.id}/gameRooms/thief_chasers`
        );
      }
    }
  }, [myLiveRole, playMode, room, couple.id, userProfile.uid]);

  const moveLane = useCallback((dir: -1 | 1) => {
    if (gameState !== 'PLAYING') return;
    const s = stateRef.current;
    const next = Math.max(0, Math.min(2, s.targetLane + dir));
    if (next !== s.targetLane) {
      s.targetLane = next;
      soundFx.playTone(dir < 0 ? 380 : 440, 55, 'sine', 0.04);
    }
  }, [gameState]);

  const triggerJump = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const s = stateRef.current;
    if (s.jumpY <= 0.01) {
      s.jumpVel = 13.5;
      soundFx.playTone(620, 75, 'triangle', 0.06);
    }
  }, [gameState]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveLane(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, moveLane, triggerJump]);

  // Main 60fps Canvas Loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let animId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const s = stateRef.current;
      s.elapsedSec += dt;
      const remaining = Math.max(0, Math.ceil(MATCH_DURATION_SEC - s.elapsedSec));
      setTimeLeft(remaining);

      // Smooth lane interpolation & jump gravity
      s.lane += (s.targetLane - s.lane) * Math.min(1, dt * 14);
      if (s.jumpY > 0 || s.jumpVel > 0) {
        s.jumpY += s.jumpVel * dt;
        s.jumpVel -= 34 * dt;
        if (s.jumpY <= 0) {
          s.jumpY = 0;
          s.jumpVel = 0;
        }
      }

      if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - dt);
      if (s.stumbleTimer > 0) s.stumbleTimer = Math.max(0, s.stumbleTimer - dt);

      const baseSpeed = myLiveRole === 'chaser' ? 23.5 : 21.5;
      const activeSpeed =
        s.stumbleTimer > 0 ? baseSpeed * 0.45 : s.boostTimer > 0 ? baseSpeed * 1.45 : baseSpeed;
      s.speed = activeSpeed;
      s.distance += activeSpeed * dt;
      s.scrollOffset = (s.scrollOffset + activeSpeed * dt * 0.14) % 1;

      // Bot partner movement in solo practice
      if (playMode === 'solo') {
        const botBase = myLiveRole === 'thief' ? 23.4 : 21.0;
        const wobble = Math.sin(s.elapsedSec * 1.9) * 2.5;
        s.simPartnerDist += (botBase + wobble) * dt;
        s.simPartnerLane = 1 + Math.sin(s.elapsedSec * 1.3) * 0.85;
        setPartnerSimDistance(Math.round(s.simPartnerDist));
      }

      // Spawn obstacles & coins
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = 0.55 + Math.random() * 0.45;
        const lane = Math.floor(Math.random() * 3);
        const roll = Math.random();
        const kind: TrackItem['kind'] =
          roll < 0.34 ? 'coin' : roll < 0.46 ? 'boost' : roll < 0.76 ? 'barrier' : 'train';
        s.items.push({
          id: s.nextItemId++,
          lane,
          z: 1.0,
          kind,
        });
      }

      // Advance items & check collisions
      const approachRate = (activeSpeed / 22) * 0.72;
      for (const item of s.items) {
        item.z -= approachRate * dt;
        if (!item.collected && item.z <= 0.13 && item.z >= 0.03) {
          const sameLane = Math.abs(item.lane - s.lane) < 0.48;
          if (sameLane) {
            if (item.kind === 'coin') {
              item.collected = true;
              s.coins += 1;
              s.distance += 6;
              soundFx.playCoin();
              setStatusNote('+6m Coin Dash!');
            } else if (item.kind === 'boost') {
              item.collected = true;
              s.boostTimer = 2.0;
              s.coins += 2;
              soundFx.playMatch(2);
              setStatusNote('Turbo Boost Active!');
            } else if (item.kind === 'barrier') {
              if (s.jumpY < 0.65) {
                item.collected = true;
                s.stumbleTimer = 1.1;
                soundFx.playHit();
                setStatusNote('Hit a barrier — slowed down!');
              }
            } else if (item.kind === 'train') {
              item.collected = true;
              s.stumbleTimer = 1.4;
              soundFx.playHit();
              setStatusNote('Train block! Switch lanes!');
            }
          }
        }
      }
      s.items = s.items.filter((i) => i.z > -0.1 && !i.collected);

      setMyDistance(Math.round(s.distance));
      setMyCoins(s.coins);

      // Throttled Firestore live sync (>= 1200ms)
      if (playMode === 'live' && room && now - s.lastSyncMs >= 1200) {
        s.lastSyncMs = now;
        const fields =
          myLiveRole === 'thief'
            ? { thiefDistance: Math.round(s.distance), thiefCoins: s.coins }
            : { chaserDistance: Math.round(s.distance), chaserCoins: s.coins };
        void updateDoc(roomRef, {
          ...fields,
          updatedBy: userProfile.uid,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      // Check win / end conditions
      const thiefDist =
        myLiveRole === 'thief'
          ? s.distance
          : playMode === 'solo'
          ? s.simPartnerDist
          : room?.thiefDistance ?? INITIAL_LEAD_METERS;
      const chaserDist =
        myLiveRole === 'chaser'
          ? s.distance
          : playMode === 'solo'
          ? s.simPartnerDist
          : room?.chaserDistance ?? 0;

      const caught = chaserDist >= thiefDist && s.elapsedSec > 1.5;
      const timeExpired = s.elapsedSec >= MATCH_DURATION_SEC;

      if (caught || timeExpired) {
        const winner = caught
          ? `${chaserName} (Chaser) caught ${thiefName}!`
          : `${thiefName} (Thief) escaped cleanly!`;
        setOutcomeText(winner);
        setGameState('GAME_OVER');
        soundFx.playVictory();

        if (playMode === 'live' && room) {
          const finalFields =
            myLiveRole === 'thief'
              ? { thiefDistance: Math.round(s.distance), thiefCoins: s.coins }
              : { chaserDistance: Math.round(s.distance), chaserCoins: s.coins };
          void updateDoc(roomRef, {
            ...finalFields,
            status: 'finished',
            winnerLabel: winner.slice(0, 80),
            updatedBy: userProfile.uid,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return;
      }

      // Render 3-Lane Subway Track on Canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        drawChaseCanvas(
          ctx,
          canvas.width,
          canvas.height,
          s.lane,
          s.jumpY,
          s.scrollOffset,
          s.items,
          myLiveRole,
          s.boostTimer > 0,
          s.stumbleTimer > 0,
          thiefDist - chaserDist
        );
      }

      animId = window.requestAnimationFrame(step);
    };

    animId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animId);
  }, [gameState, myLiveRole, playMode, room, chaserName, thiefName, userProfile.uid]);

  // Draw idle preview frame on canvas when in menu
  useEffect(() => {
    if (gameState !== 'TITLE_MENU') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      drawChaseCanvas(ctx, canvas.width, canvas.height, 1, 0, 0, [], myLiveRole, false, false, INITIAL_LEAD_METERS);
    }
  }, [gameState, myLiveRole]);

  const liveThiefDist =
    gameState === 'PLAYING' && myLiveRole === 'thief'
      ? myDistance
      : playMode === 'solo' && myLiveRole === 'chaser'
      ? partnerSimDistance
      : room?.thiefDistance ?? INITIAL_LEAD_METERS;

  const liveChaserDist =
    gameState === 'PLAYING' && myLiveRole === 'chaser'
      ? myDistance
      : playMode === 'solo' && myLiveRole === 'thief'
      ? partnerSimDistance
      : room?.chaserDistance ?? 0;

  const gapMeters = Math.max(0, Math.round(liveThiefDist - liveChaserDist));

  return (
    <div className="bg-white border border-[#EAE2E0] rounded-3xl p-5 sm:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EAE2E0] pb-5">
        <div>
          <p className="text-xs font-medium text-[#A82848] mb-1">
            3-Lane Subway Dash · One Thief vs One Chaser
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D1718]">
            Thief Chasers
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F3EEED] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setGameState('TITLE_MENU');
                setPlayMode('solo');
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                playMode === 'solo'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              Solo Practice (vs Bot)
            </button>
            <button
              type="button"
              onClick={() => {
                setGameState('TITLE_MENU');
                setPlayMode('live');
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                playMode === 'live'
                  ? 'bg-white text-[#1D1718] shadow-xs'
                  : 'text-[#6F6164] hover:text-[#1D1718]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#A82848]" />
              <span>Live Partner Match</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleSwapRoles()}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#EAE2E0] text-xs font-medium text-[#1D1718] hover:bg-[#FAF8F7] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A82848]" />
            <span>Swap Roles</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute game sounds' : 'Mute game sounds'}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#EAE2E0] text-[#6F6164] hover:text-[#1D1718] flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Role Assignment & Live Gap Meter */}
      <div className="bg-[#FAF8F7] border border-[#EAE2E0] rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FDF2F4] text-[#A82848] flex items-center justify-center shrink-0">
              <Footprints className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#6F6164]">Thief</p>
              <p className="text-sm font-semibold text-[#1D1718] truncate">{thiefName}</p>
            </div>
          </div>

          <div className="text-center">
            <p className="text-xs text-[#6F6164]">Lead Gap · Time Left</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#A82848]">
              {gapMeters}m · {timeLeft}s
            </p>
          </div>

          <div className="flex items-center sm:justify-end gap-2.5">
            <div className="min-w-0 sm:text-right">
              <p className="text-xs text-[#6F6164]">Chaser</p>
              <p className="text-sm font-semibold text-[#1D1718] truncate">{chaserName}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#1D1718] text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Visual Gap Progress Bar */}
        <div className="h-2.5 rounded-full bg-[#EAE2E0] overflow-hidden relative">
          <div
            className="h-full bg-[#A82848] transition-all duration-200"
            style={{ width: `${Math.min(100, Math.max(8, (gapMeters / 160) * 100))}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-[#6F6164]">
          <span>
            You are playing as: <strong className="text-[#1D1718]">{myLiveRole === 'thief' ? 'Thief (Escape!)' : 'Chaser (Catch!)'}</strong>
          </span>
          <span className="font-mono tabular-nums">
            Your Distance: {myDistance}m · Coins: {myCoins}
          </span>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="relative max-w-xl mx-auto rounded-2xl overflow-hidden border border-[#EAE2E0] bg-[#1D1718]">
        <canvas
          ref={canvasRef}
          width={560}
          height={380}
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            if (!start || gameState !== 'PLAYING') return;
            const t = e.changedTouches[0];
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 24) {
              moveLane(dx > 0 ? 1 : -1);
            } else if (dy < -24) {
              triggerJump();
            }
          }}
          className="w-full h-auto block touch-none"
        />

        {statusNote && gameState === 'PLAYING' && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-black/70 text-white text-xs font-medium whitespace-nowrap">
            {statusNote}
          </div>
        )}

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="text-xs text-white/80 mb-1">
              {playMode === 'live' ? 'Synced Live Match' : 'Solo Practice vs Partner Bot'}
            </p>
            <h3 className="font-editorial text-3xl font-semibold mb-2">
              {myLiveRole === 'thief' ? 'Escape for 40 seconds!' : 'Catch the Thief in 40 seconds!'}
            </h3>
            <p className="text-xs text-white/80 max-w-sm mb-5 leading-relaxed">
              Use Arrow keys / A &amp; D / Swipe or the buttons below to dodge subway trains, jump barriers, and grab Turbo Boosts.
            </p>
            <button
              type="button"
              onClick={() => void startRun()}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#A82848] hover:bg-[#8E1F3B] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>Start Chase</span>
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center text-white">
            <Crown className="w-9 h-9 text-[#F3D47E] mb-2" />
            <h3 className="font-editorial text-3xl font-semibold mb-1">Chase Complete</h3>
            <p className="text-sm text-white/90 mb-4">{outcomeText || room?.winnerLabel}</p>
            <p className="font-mono tabular-nums text-xs text-white/75 mb-5">
              Your Distance: {myDistance}m · Coins Collected: {myCoins}
            </p>
            <button
              type="button"
              onClick={() => void startRun()}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#A82848] hover:bg-[#8E1F3B] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch & Click Controls */}
      <div className="max-w-xl mx-auto grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => moveLane(-1)}
          disabled={gameState !== 'PLAYING'}
          className="min-h-[50px] rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:bg-[#F3EEED] active:scale-[0.98] text-sm font-medium text-[#1D1718] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Left</span>
        </button>
        <button
          type="button"
          onClick={triggerJump}
          disabled={gameState !== 'PLAYING'}
          className="min-h-[50px] rounded-xl bg-[#1D1718] hover:bg-black active:scale-[0.98] text-sm font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-transform"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Jump</span>
        </button>
        <button
          type="button"
          onClick={() => moveLane(1)}
          disabled={gameState !== 'PLAYING'}
          className="min-h-[50px] rounded-xl border border-[#EAE2E0] bg-[#FAF8F7] hover:bg-[#F3EEED] active:scale-[0.98] text-sm font-medium text-[#1D1718] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-transform"
        >
          <span>Right</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

function drawChaseCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lane: number,
  jumpY: number,
  scrollOffset: number,
  items: TrackItem[],
  myRole: RunnerRole,
  boosting: boolean,
  stumbled: boolean,
  gapMeters: number
) {
  // Twilight city sky backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.36);
  skyGrad.addColorStop(0, '#1B1928');
  skyGrad.addColorStop(1, '#3B283A');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.36);

  // Ground
  ctx.fillStyle = '#252126';
  ctx.fillRect(0, h * 0.36, w, h * 0.64);

  const horizonY = h * 0.36;
  const bottomY = h;
  const topWidth = 110;
  const bottomWidth = 440;

  const projectX = (lanePos: number, z: number) => {
    const scale = 1 - z * 0.74;
    const trackW = topWidth + (bottomWidth - topWidth) * scale;
    const laneOffset = (lanePos - 1) * (trackW / 3);
    return w / 2 + laneOffset;
  };

  const projectY = (z: number) => {
    return bottomY - z * (bottomY - horizonY);
  };

  // Track trapezoid
  ctx.fillStyle = '#332D33';
  ctx.beginPath();
  ctx.moveTo(w / 2 - topWidth / 2, horizonY);
  ctx.lineTo(w / 2 + topWidth / 2, horizonY);
  ctx.lineTo(w / 2 + bottomWidth / 2, bottomY);
  ctx.lineTo(w / 2 - bottomWidth / 2, bottomY);
  ctx.closePath();
  ctx.fill();

  // Scrolling railway ties
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const z = ((i / 12) + (1 - scrollOffset) / 12) % 1;
    const y = projectY(z);
    const scale = 1 - z * 0.74;
    const halfW = (topWidth + (bottomWidth - topWidth) * scale) * 0.46;
    ctx.beginPath();
    ctx.moveTo(w / 2 - halfW, y);
    ctx.lineTo(w / 2 + halfW, y);
    ctx.stroke();
  }

  // Lane dividers
  ctx.strokeStyle = 'rgba(255, 224, 232, 0.28)';
  ctx.lineWidth = 2;
  [-0.5, 0.5].forEach((offset) => {
    ctx.beginPath();
    ctx.moveTo(w / 2 + (topWidth / 3) * offset, horizonY);
    ctx.lineTo(w / 2 + (bottomWidth / 3) * offset, bottomY);
    ctx.stroke();
  });

  // If player is Chaser, show the Thief silhouette ahead on the horizon proportional to gap
  if (myRole === 'chaser' && gapMeters > 0) {
    const thiefZ = Math.min(0.92, Math.max(0.25, gapMeters / 130));
    const tx = projectX(1 + Math.sin(scrollOffset * Math.PI * 2) * 0.4, thiefZ);
    const ty = projectY(thiefZ);
    const tScale = 1 - thiefZ * 0.65;
    ctx.fillStyle = '#A82848';
    ctx.beginPath();
    ctx.arc(tx, ty - 14 * tScale, 11 * tScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.max(9, Math.round(11 * tScale))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('THIEF', tx, ty - 28 * tScale);
  }

  // Draw sorted items back-to-front
  const sortedItems = [...items].sort((a, b) => b.z - a.z);
  for (const item of sortedItems) {
    if (item.z < 0 || item.z > 1) continue;
    const scale = Math.max(0.22, 1 - item.z * 0.74);
    const x = projectX(item.lane, item.z);
    const y = projectY(item.z);

    if (item.kind === 'coin') {
      ctx.fillStyle = '#F2B705';
      ctx.beginPath();
      ctx.arc(x, y - 14 * scale, 11 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF7D6';
      ctx.lineWidth = 2 * scale;
      ctx.stroke();
    } else if (item.kind === 'boost') {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(x, y - 16 * scale, 13 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${Math.round(12 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('⚡', x, y - 12 * scale);
    } else if (item.kind === 'barrier') {
      const bw = 64 * scale;
      const bh = 24 * scale;
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(x - bw / 2, y - bh, bw, bh);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x - bw / 2 + 4 * scale, y - bh + 4 * scale, bw - 8 * scale, 5 * scale);
    } else if (item.kind === 'train') {
      const tw = 74 * scale;
      const th = 72 * scale;
      ctx.fillStyle = '#475569';
      ctx.fillRect(x - tw / 2, y - th, tw, th);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x - tw / 2 + 8 * scale, y - th + 12 * scale, tw - 16 * scale, 22 * scale);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x - tw / 2 + 8 * scale, y - 14 * scale, 12 * scale, 6 * scale);
      ctx.fillRect(x + tw / 2 - 20 * scale, y - 14 * scale, 12 * scale, 6 * scale);
    }
  }

  // Draw Runner (Player)
  const runnerZ = 0.08;
  const px = projectX(lane, runnerZ);
  const groundY = projectY(runnerZ) - 10;
  const py = groundY - jumpY * 34;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(px, groundY + 6, Math.max(10, 22 - jumpY * 4), 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = stumbled ? '#9CA3AF' : boosting ? '#10B981' : myRole === 'thief' ? '#A82848' : '#2563EB';
  ctx.beginPath();
  ctx.roundRect(px - 16, py - 42, 32, 38, 10);
  ctx.fill();

  // Head
  ctx.fillStyle = '#FDE6D8';
  ctx.beginPath();
  ctx.arc(px, py - 52, 12, 0, Math.PI * 2);
  ctx.fill();

  // Role label badge above head
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(myRole === 'thief' ? 'YOU (THIEF)' : 'YOU (CHASER)', px, py - 70);
}
