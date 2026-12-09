# Security Specification — atii is princess

## 1. Data Invariants
1. **PII Isolation**: User email ID and phone number live strictly inside `/users/{userId}/private/info` and are readable/writable only by `request.auth.uid == userId`.
2. **Master Gate Membership**: Every couple subcollection (`/couples/{coupleId}/gifMessages`, `/goals`, `/dates`, `/anniversaries`, `/photos`) derives access strictly from the parent `/couples/{coupleId}` document (`partnerAId == uid || partnerBId == uid`).
3. **Single-Use Atomic Partner Linking**: A partner can only join `/couples/{coupleId}` when `status == 'waiting'`, `partnerBId == ''`, and atomically claiming the matching `/invites/{inviteCode}` (`existsAfter` / `getAfter` verification).
4. **Immutable Ownership & Timestamps**: `createdAt` equals `request.time` on creation and never changes; `updatedAt` equals `request.time` on every write; creator/author/uploader/sender IDs cannot be spoofed or reassigned.
5. **No Blanket Reads or Client-Delegated Queries**: `allow list` is disabled (`false`) on `/users`, `/couples`, and `/invites`, and strictly checks `isCoupleMember(coupleId) && resource.data.coupleId == coupleId` on all couple subcollections.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **PII Snooping**: Partner B attempts `get` on `/users/partnerA/private/info` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on User**: User creates `/users/u1` with `{ ..., isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects).
3. **UID Spoofing on GifMessage**: Partner A creates `/couples/c1/gifMessages/m1` with `senderId: "partnerB"` -> `PERMISSION_DENIED`.
4. **Invite Enumeration**: Unlinked user runs `list` on `/invites` -> `PERMISSION_DENIED`.
5. **Non-Atomic Couple Hijack**: Attacker updates `/couples/c1` to set `partnerBId: attackerUid` without claiming `/invites/{code}` in the same batch -> `PERMISSION_DENIED` (`getAfter` check fails).
6. **Claimed Invite Reuse**: Attacker attempts to update an already `'claimed'` `/invites/{code}` -> `PERMISSION_DENIED` (terminal state lock).
7. **Timestamp Forgery**: Partner A creates `/couples/c1/goals/g1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: User attempts `create` on `/couples/c1/goals/` with a 500-char ID or invalid characters `../admin` -> `PERMISSION_DENIED` (`isValidId`).
9. **Denial-of-Wallet Oversized Caption**: Partner sends a 50KB `caption` on a `GifMessage` -> `PERMISSION_DENIED` (`size() <= 240`).
10. **Cross-Couple Subcollection Read**: Outsider `u3` (not `partnerAId` or `partnerBId`) lists `/couples/c1/photos` -> `PERMISSION_DENIED`.
11. **Unverified Email Write**: User with `email_verified: false` attempts to write to `/couples/c1/dates/d1` -> `PERMISSION_DENIED`.
12. **Immutable Owner Overwrite**: Partner B updates `/couples/c1` attempting to overwrite `partnerAId` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)` + immutability check).
