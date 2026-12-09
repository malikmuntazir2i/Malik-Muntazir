import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Cloud,
  Coffee,
  Crown,
  Flower2,
  Heart,
  Mail,
  Moon,
  Music,
  Smile,
  Sparkles,
  Wine,
} from 'lucide-react';
import { getGifPreset } from '../data/gifPresets';

interface AnimatedGifCardProps {
  gifPreset: string;
  customGifData?: string;
  compact?: boolean;
}

export const AnimatedGifCard: React.FC<AnimatedGifCardProps> = ({
  gifPreset,
  customGifData,
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const preset = getGifPreset(gifPreset);

  if (customGifData && customGifData.trim().length > 0) {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border border-[#EAE2E0] bg-[#F3EEED] ${
          compact ? 'aspect-square w-full' : 'aspect-[4/3] w-full'
        }`}
      >
        <img
          src={customGifData}
          alt="Partner GIF love note"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: preset.accentBg, color: preset.accentColor }}
      className={`relative overflow-hidden rounded-2xl border border-[#EAE2E0] flex flex-col items-center justify-center select-none ${
        compact ? 'aspect-square w-full p-2.5' : 'aspect-[4/3] w-full p-6'
      }`}
    >
      {/* Ambient floating elements */}
      {!prefersReducedMotion &&
        (preset.motionKind === 'kisses' ||
          preset.motionKind === 'iloveyou' ||
          preset.motionKind === 'fireworks') && (
          <>
            <motion.div
              aria-hidden="true"
              animate={{ y: [18, -32], opacity: [0, 0.9, 0], scale: [0.7, 1.15, 0.85] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut' }}
              className="absolute left-1/4 bottom-5"
            >
              <Heart className="w-4 h-4 fill-current" />
            </motion.div>
            <motion.div
              aria-hidden="true"
              animate={{ y: [24, -40], opacity: [0, 0.85, 0], scale: [0.6, 1.05, 0.8] }}
              transition={{ duration: 3, delay: 0.85, repeat: Infinity, ease: 'easeOut' }}
              className="absolute right-1/4 bottom-4"
            >
              <Heart className="w-5 h-5 fill-current" />
            </motion.div>
          </>
        )}

      {!prefersReducedMotion &&
        (preset.motionKind === 'petals' || preset.motionKind === 'sorry') && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ y: [-24, 48], x: [-6, 10, -4], rotate: [0, 45, 90], opacity: [0, 0.75, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute top-3 left-5 w-3 h-4 rounded-full bg-current opacity-35"
            />
            <motion.span
              aria-hidden="true"
              animate={{ y: [-20, 52], x: [8, -8, 6], rotate: [20, -30, 40], opacity: [0, 0.75, 0] }}
              transition={{ duration: 4.2, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute top-4 right-6 w-2.5 h-3.5 rounded-full bg-current opacity-30"
            />
          </>
        )}

      {!prefersReducedMotion &&
        (preset.motionKind === 'stars' ||
          preset.motionKind === 'crown' ||
          preset.motionKind === 'datenight') && (
          <>
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.25, 1, 0.25], scale: [0.85, 1.2, 0.85] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute top-3.5 left-5"
            >
              <Sparkles className="w-4 h-4" />
            </motion.div>
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.2, 0.95, 0.2], scale: [0.8, 1.25, 0.8] }}
              transition={{ duration: 2.7, delay: 0.7, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute bottom-4 right-5"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </motion.div>
          </>
        )}

      {/* Central animated motif */}
      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : preset.motionKind === 'heartbeat' ||
              preset.motionKind === 'kisses' ||
              preset.motionKind === 'iloveyou'
            ? { scale: [1, 1.13, 0.98, 1.08, 1] }
            : preset.motionKind === 'hug' || preset.motionKind === 'sorry'
            ? { rotate: [-5, 5, -5], scale: [1, 1.05, 1] }
            : preset.motionKind === 'dance' || preset.motionKind === 'fireworks'
            ? { y: [0, -7, 0], rotate: [-4, 4, -4], scale: [1, 1.08, 1] }
            : preset.motionKind === 'forever' || preset.motionKind === 'crown'
            ? { rotate: [0, 4, 0, -4, 0], scale: [1, 1.06, 1] }
            : { y: [0, -5, 0] }
        }
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`rounded-full bg-white/85 border border-black/5 flex items-center justify-center shadow-xs ${
          compact ? 'w-11 h-11' : 'w-18 h-18'
        }`}
      >
        {preset.motionKind === 'coffee' ? (
          <Coffee className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'stars' ? (
          <Moon className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'letter' ? (
          <Mail className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'crown' ? (
          <Crown className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'datenight' ? (
          <Wine className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'dance' ? (
          <Music className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'cuddles' ? (
          <Cloud className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'laugh' ? (
          <Smile className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'sorry' ? (
          <Flower2 className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : preset.motionKind === 'fireworks' ? (
          <Sparkles className={compact ? 'w-5 h-5' : 'w-8 h-8'} />
        ) : (
          <Heart className={`${compact ? 'w-5 h-5' : 'w-8 h-8'} fill-current`} />
        )}
      </motion.div>

      <div className="mt-2.5 text-center">
        <p className={`font-editorial font-semibold tracking-tight leading-tight ${compact ? 'text-xs' : 'text-xl'}`}>
          {preset.label}
        </p>
        {!compact && <p className="text-xs opacity-75 mt-0.5">{preset.subtitle}</p>}
      </div>
    </div>
  );
};
