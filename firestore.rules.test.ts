/**
 * Adversarial "Dirty Dozen" Security Test Spec for Firestore Rules.
 * Verifies identity, integrity, PII isolation, and atomicity invariants.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const dirtyDozenScenarios: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'PII Snooping across partner private info',
    collectionPath: '/users/partnerA/private/info',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on UserProfile',
    collectionPath: '/users/u1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'u1', displayName: 'Atii', roleLabel: 'girlfriend', coupleId: '', isAdmin: true },
  },
  {
    id: 3,
    name: 'UID Spoofing on GifMessage creation',
    collectionPath: '/couples/c1/gifMessages/m1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { coupleId: 'c1', senderId: 'partnerB', senderName: 'Spoof', gifPreset: 'kiss', customGifData: '', caption: 'Hi', pinnedToHome: true },
  },
  {
    id: 4,
    name: 'Invite Enumeration via list query',
    collectionPath: '/invites',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Non-Atomic Couple Hijack without Invite claim',
    collectionPath: '/couples/c1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { partnerBId: 'attacker', partnerBName: 'Hacker', status: 'connected' },
  },
  {
    id: 6,
    name: 'Claimed Invite Reuse (Terminal State Lock)',
    collectionPath: '/invites/CODE1234',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { status: 'claimed', claimedBy: 'attacker' },
  },
  {
    id: 7,
    name: 'Timestamp Forgery bypassing request.time',
    collectionPath: '/couples/c1/goals/g1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { coupleId: 'c1', authorId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Path Variable ID Poisoning with invalid chars',
    collectionPath: '/couples/c1/goals/../../admin',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized Caption Resource Exhaustion',
    collectionPath: '/couples/c1/gifMessages/m2',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { caption: 'x'.repeat(1000) },
  },
  {
    id: 10,
    name: 'Cross-Couple Subcollection List by outsider',
    collectionPath: '/couples/c1/photos',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unverified Email Write attempt',
    collectionPath: '/couples/c1/dates/d1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable partnerAId overwrite',
    collectionPath: '/couples/c1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { partnerAId: 'attacker' },
  },
];
