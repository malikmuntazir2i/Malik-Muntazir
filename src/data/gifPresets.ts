export type GifCategory = 'Romance' | 'Daily' | 'Playful' | 'Cozy';

export type GifMotionKind =
  | 'kisses'
  | 'heartbeat'
  | 'coffee'
  | 'hug'
  | 'stars'
  | 'petals'
  | 'letter'
  | 'forever'
  | 'fireworks'
  | 'iloveyou'
  | 'crown'
  | 'datenight'
  | 'sorry'
  | 'dance'
  | 'cuddles'
  | 'laugh';

export interface GifPreset {
  id: string;
  label: string;
  subtitle: string;
  category: GifCategory;
  accentBg: string;
  accentColor: string;
  motionKind: GifMotionKind;
  suggestedCaption: string;
}

export const GIF_PRESETS: GifPreset[] = [
  {
    id: 'kisses',
    label: 'Sending Kisses',
    subtitle: 'Floating hearts loop',
    category: 'Romance',
    accentBg: '#FDF2F4',
    accentColor: '#A82848',
    motionKind: 'kisses',
    suggestedCaption: 'Sending a thousand forehead kisses to my princess right now.',
  },
  {
    id: 'iloveyou',
    label: 'I Love You',
    subtitle: 'Double heart pulse',
    category: 'Romance',
    accentBg: '#FCEFF2',
    accentColor: '#9E1D3F',
    motionKind: 'iloveyou',
    suggestedCaption: 'Three words, a million feelings — I love you so much.',
  },
  {
    id: 'crown',
    label: 'Princess Crown',
    subtitle: 'Golden shimmer loop',
    category: 'Romance',
    accentBg: '#FCF7EC',
    accentColor: '#96651A',
    motionKind: 'crown',
    suggestedCaption: 'Never forget you are always my princess.',
  },
  {
    id: 'heartbeat',
    label: 'Missing You',
    subtitle: 'Warm pulse loop',
    category: 'Romance',
    accentBg: '#F9F0F3',
    accentColor: '#9D2242',
    motionKind: 'heartbeat',
    suggestedCaption: 'Counting every second until I get to hold your hand again.',
  },
  {
    id: 'morning',
    label: 'Good Morning',
    subtitle: 'Warm coffee & sunshine',
    category: 'Daily',
    accentBg: '#FAF5EE',
    accentColor: '#9A5B25',
    motionKind: 'coffee',
    suggestedCaption: 'Good morning gorgeous — saving the first iced latte for you.',
  },
  {
    id: 'stars',
    label: 'Goodnight Stars',
    subtitle: 'Twilight sparkle loop',
    category: 'Daily',
    accentBg: '#EEF1F7',
    accentColor: '#2B426B',
    motionKind: 'stars',
    suggestedCaption: 'Sleep tight my princess. Dream of our next stargazing night.',
  },
  {
    id: 'datenight',
    label: 'Date Night',
    subtitle: 'Evening sparkle loop',
    category: 'Daily',
    accentBg: '#F5F0F7',
    accentColor: '#6D3878',
    motionKind: 'datenight',
    suggestedCaption: 'Get dressed cute tonight — I have special plans for us.',
  },
  {
    id: 'letter',
    label: 'Love Note',
    subtitle: 'Sealed envelope loop',
    category: 'Daily',
    accentBg: '#F8F4F1',
    accentColor: '#7C434B',
    motionKind: 'letter',
    suggestedCaption: 'Opened my heart and found your name written on every page.',
  },
  {
    id: 'hug',
    label: 'Warm Hug',
    subtitle: 'Cozy embrace loop',
    category: 'Cozy',
    accentBg: '#F4F1F8',
    accentColor: '#63437A',
    motionKind: 'hug',
    suggestedCaption: 'Wrapping you in the longest, warmest hug through your screen.',
  },
  {
    id: 'cuddles',
    label: 'Cuddle Time',
    subtitle: 'Soft drifting clouds',
    category: 'Cozy',
    accentBg: '#EFF5F9',
    accentColor: '#375A7A',
    motionKind: 'cuddles',
    suggestedCaption: 'Wish you were tucked right under my arm right now.',
  },
  {
    id: 'petals',
    label: 'Fresh Roses',
    subtitle: 'Falling petals loop',
    category: 'Cozy',
    accentBg: '#FDF3F5',
    accentColor: '#B43855',
    motionKind: 'petals',
    suggestedCaption: 'Just because you deserve flowers every single day.',
  },
  {
    id: 'forever',
    label: 'Forever Yours',
    subtitle: 'Infinity loop',
    category: 'Cozy',
    accentBg: '#F4F6F2',
    accentColor: '#3E5F47',
    motionKind: 'forever',
    suggestedCaption: 'Always you, always us — today and every tomorrow.',
  },
  {
    id: 'fireworks',
    label: 'Heart Fireworks',
    subtitle: 'Sparkling celebration',
    category: 'Playful',
    accentBg: '#FDF1F6',
    accentColor: '#B52B5C',
    motionKind: 'fireworks',
    suggestedCaption: 'My heart goes boom every single time your name pops up!',
  },
  {
    id: 'dance',
    label: 'Happy Dance',
    subtitle: 'Joyful bounce loop',
    category: 'Playful',
    accentBg: '#FFF6EC',
    accentColor: '#B45309',
    motionKind: 'dance',
    suggestedCaption: 'Doing a literal happy dance just thinking about seeing you!',
  },
  {
    id: 'laugh',
    label: 'You Make Me Smile',
    subtitle: 'Sunburst glow loop',
    category: 'Playful',
    accentBg: '#F2F8F3',
    accentColor: '#2F6B48',
    motionKind: 'laugh',
    suggestedCaption: 'You are still the fastest person in the world to make me smile.',
  },
  {
    id: 'sorry',
    label: 'Big Sorry Hug',
    subtitle: 'Gentle peace rose',
    category: 'Playful',
    accentBg: '#F6F2F4',
    accentColor: '#7A4256',
    motionKind: 'sorry',
    suggestedCaption: "I'm sorry baby — come here and let me hug it out right now.",
  },
];

export function getGifPreset(id: string): GifPreset {
  return GIF_PRESETS.find((preset) => preset.id === id) || GIF_PRESETS[0];
}
