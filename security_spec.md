# Security Specification — Risk Relay

## 1. Data Invariants
1. Every room ID (`roomCode`) matches `^[A-HJ-NP-Z2-9]{6}$` (6 uppercase alphanumeric chars, excluding visually ambiguous `I`, `O`, `0`, `1`).
2. A player document's `uid` must equal `request.auth.uid` on creation, and `playerId` path variable must equal `request.auth.uid`.
3. Only authenticated users (`request.auth != null`) may create or join rooms.
4. `playerOrder` is strictly bounded to `<= 7` entries and `maxPlayers` is bounded to `2..7`.
5. Room membership is verified via `playerOrder` on the parent room document (`request.auth.uid in room.data.playerOrder`).
6. Timestamps (`createdAt`, `updatedAt`) are strictly enforced with `== request.time` on writes.
7. Events in `/rooms/{roomCode}/events/{eventId}` are append-only (`allow update, delete: if false;`).
8. All writes run through strict validation helpers (`isValidRoom`, `isValidPlayer`, `isValidPublicState`, `isValidDeckShoe`, `isValidEvent`).
9. Note on Starter Tier architecture: Because Google-hosted Starter Tier projects do not allow server-side `firebase-admin` Firestore IAM access, gameplay mutations run in client-initiated Firestore atomic transactions (`runTransaction`) governed by these rules, and upcoming cards are never rendered in the UI. Users upgrading to a user-owned project may later move `deck/shoe` behind a trusted server endpoint.

## 2. "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Room Read**: Unauthenticated client runs `get /rooms/K7M2XP` -> DENIED.
2. **Invalid Room Code Poisoning**: Authenticated user creates `/rooms/lowercase_invalid_id_12345` -> DENIED by `isValidRoomCode`.
3. **Oversized Room Capacity**: Creating a room with `maxPlayers: 99` -> DENIED by `maxPlayers >= 2 && maxPlayers <= 7`.
4. **Shadow Field Injection on Room**: Creating a room with extra field `{ isAdmin: true }` -> DENIED by `hasOnly`.
5. **Identity Spoofing on Player Create**: User `alice` creates `/rooms/K7M2XP/players/bob` with `{ uid: "bob" }` -> DENIED by `playerId == request.auth.uid`.
6. **Display Name Exhaustion**: Player sets `displayName` to a 500-char string -> DENIED by `size() <= 24`.
7. **Unauthorized Room List Scraping**: User calls `list /rooms` to scrape all rooms -> DENIED (`allow list: if false`).
8. **Fake Timestamp Injection**: Room updated with client-fabricated `updatedAt: 2020-01-01` -> DENIED by `updatedAt == request.time`.
9. **Non-member Reading Deck**: User not in `room.playerOrder` reads `/rooms/K7M2XP/deck/shoe` -> DENIED by `isRoomMember`.
10. **Non-member Reading Events**: User not in `room.playerOrder` lists `/rooms/K7M2XP/events` -> DENIED by `isRoomMember`.
11. **Mutating Append-Only Event**: Seated player updates or deletes an existing `/rooms/K7M2XP/events/{eventId}` -> DENIED (`allow update, delete: if false`).
12. **Corrupting Deck Size**: Seated player writes `drawPile` with 1000 elements -> DENIED by `drawPile.size() <= 84`.
