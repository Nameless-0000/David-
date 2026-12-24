# CodePath Guide — Firestore Security Specification

## 1. Data Invariants

1. **Private Ownership**: Every document under `/users/{userId}`, `/users/{userId}/roadmaps/{roadmapId}`, and `/users/{userId}/messages/{messageId}` belongs strictly to the authenticated user whose `request.auth.uid` matches `{userId}` and whose `email_verified` claim is `true`.
2. **Parent Existence (Master Gate)**: A roadmap or chat message cannot exist unless its parent `/users/{userId}` document exists.
3. **Approved Path Integrity**: `pathId` must be strictly one of `'web'`, `'mobile-react-native'`, `'mobile-kotlin'`, or `'mobile-swift'`. Quiz answer enums are strictly allowlisted.
4. **Bounded Collections & Fields**: `completedStepIds` is capped at 20 items; `content` is capped at 4,000 characters; `displayName` is capped at 100 characters; `email` is capped at 254 characters; document IDs match `^[a-zA-Z0-9_\-]+$` and are at most 128 characters.
5. **Immutable Identity & Timestamps**: `uid`, `ownerId`, and `createdAt` cannot change after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
6. **Zero Blanket Reads / List Leaks**: Collection `list` on `/users` is completely denied. Collection `list` on `/users/{userId}/roadmaps` and `/users/{userId}/messages` requires `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.
7. **PII Isolation**: Email addresses live only inside `/users/{userId}`, readable solely by the matching owner.

## 2. The "Dirty Dozen" Attack Payloads

1. **Unauthenticated profile write**: `{ uid: "alice", email: "a@example.com" }` with `auth: null` → DENIED.
2. **Cross-user roadmap read**: User `bob` reads `/users/alice/roadmaps/current` → DENIED.
3. **Identity spoofing on create**: User `bob` writes `/users/bob/roadmaps/current` with `ownerId: "alice"` → DENIED.
4. **Shadow field injection**: User `alice` creates `/users/alice` with extra field `isAdmin: true` → DENIED.
5. **Unverified email spoofing**: User with `email_verified: false` attempts to create `/users/alice` → DENIED.
6. **Resource poisoning (oversized ID)**: User `alice` writes `/users/alice/messages/` + `"a".repeat(200)` → DENIED.
7. **Unapproved roadmap path**: User `alice` sets `pathId: "python-hacking-course"` → DENIED.
8. **Array flooding**: User `alice` sets `completedStepIds` to an array of 50 strings → DENIED.
9. **Value poisoning on update**: User `alice` updates `content` or `pathId` to a boolean or 10KB string → DENIED.
10. **Immutable field tampering**: User `alice` updates `ownerId` or `createdAt` on `/users/alice/roadmaps/current` → DENIED.
11. **Forged client timestamp**: User `alice` sets `updatedAt` to a fake past/future timestamp instead of `request.time` → DENIED.
12. **Blanket list scraping**: User `bob` lists `/users` or `/users/alice/messages` → DENIED.
