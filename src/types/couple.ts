import type { Timestamp } from 'firebase/firestore';

export type RoleLabel = 'boyfriend' | 'girlfriend' | 'partner';
export type GoalCategory = 'Travel' | 'Cozy' | 'Milestones' | 'Dreams';
export type DateVibe =
  | 'Candlelit Dinner'
  | 'Stargazing'
  | 'Picnic'
  | 'Coffee Walk'
  | 'Movie Night'
  | 'Surprise';

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 60,
  NICKNAME_MAX: 60,
  EMAIL_MAX: 160,
  PHONE_MIN: 5,
  PHONE_MAX: 30,
  PHONE_PATTERN: /^[+0-9()\-\s]{5,30}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  GIF_CAPTION_MAX: 240,
  GOAL_TITLE_MAX: 120,
  GOAL_NOTES_MAX: 400,
  DATE_TITLE_MAX: 120,
  DATE_LOCATION_MAX: 120,
  DATE_NOTES_MAX: 500,
  ANNIVERSARY_TITLE_MAX: 100,
  ANNIVERSARY_NOTE_MAX: 300,
  PHOTO_CAPTION_MAX: 200,
  CHAT_TEXT_MAX: 1000,
  CUSTOM_GIF_LABEL_MAX: 60,
  IMAGE_DATA_MAX: 450000,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  roleLabel: RoleLabel;
  coupleId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phoneNumber: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CoupleSpace {
  id: string;
  nickname: string;
  anniversaryDate: string;
  partnerAId: string;
  partnerAName: string;
  partnerBId: string;
  partnerBName: string;
  inviteCode: string;
  status: 'waiting' | 'connected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PartnerInvite {
  inviteCode: string;
  coupleId: string;
  creatorId: string;
  creatorName: string;
  coupleNickname: string;
  claimedBy: string;
  status: 'open' | 'claimed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GifMessage {
  id: string;
  coupleId: string;
  senderId: string;
  senderName: string;
  gifPreset: string;
  customGifData: string;
  caption: string;
  pinnedToHome: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SharedGoal {
  id: string;
  coupleId: string;
  authorId: string;
  authorName: string;
  title: string;
  category: GoalCategory;
  notes: string;
  targetDate: string;
  achieved: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RomanticDate {
  id: string;
  coupleId: string;
  plannerId: string;
  plannerName: string;
  title: string;
  dateTime: string;
  location: string;
  vibe: DateVibe;
  notes: string;
  partnerExcited: boolean;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CuteAnniversary {
  id: string;
  coupleId: string;
  authorId: string;
  title: string;
  date: string;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SharedPhoto {
  id: string;
  coupleId: string;
  uploaderId: string;
  uploaderName: string;
  imageData: string;
  caption: string;
  memoryDate: string;
  lovedByPartner: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type GameRoomId = 'sweet_crush' | 'thief_chasers';

export interface GameRoom {
  id: GameRoomId;
  coupleId: string;
  gameType: GameRoomId;
  mode: 'coop' | 'versus' | 'thief_vs_chaser';
  status: 'idle' | 'playing' | 'finished';
  board: number[];
  coopScore: number;
  coopMovesLeft: number;
  partnerAScore: number;
  partnerBScore: number;
  thiefUid: string;
  chaserUid: string;
  thiefDistance: number;
  chaserDistance: number;
  thiefCoins: number;
  chaserCoins: number;
  winnerLabel: string;
  roundNumber: number;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  coupleId: string;
  senderId: string;
  senderName: string;
  kind: 'text' | 'gif' | 'text_gif';
  text: string;
  gifPreset: string;
  customGifData: string;
  likedByPartner: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CoupleCustomGif {
  id: string;
  coupleId: string;
  uploaderId: string;
  uploaderName: string;
  label: string;
  imageData: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActiveTab = 'home' | 'chat' | 'dates' | 'goals' | 'games' | 'photos';
