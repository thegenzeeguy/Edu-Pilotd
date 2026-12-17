# ExamPilot Firestore Security Specification

## 1. Data Invariants
1. Students can only read and write their own profile, practice sessions, and bookmarks under `/users/{userId}`.
2. Published questions (`verificationStatus == 'published'`) are readable by students; drafts, under-review, approved, and archived items are readable only by verified administrators.
3. Students can never create, modify, or delete `/questions`, `/curriculum`, or `/auditLogs`.
4. Every question must carry a valid `year` integer (1990-2035), `subjectId`, `topic`, and `verificationStatus`.
5. `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on updates.
6. Self-elevation to admin or arbitrary shadow fields are rejected via strict `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)` checks.
7. Admin identity requires both `request.auth.token.email == 'yeshakoto1@gmail.com' && request.auth.token.email_verified == true` or existence in `/admins/{uid}`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/user1`.
2. Student A reading Student B's `/users/userB/practiceSessions/sess1`.
3. Student injecting shadow field `isAdmin: true` into `/users/userA`.
4. Student forging `createdAt` timestamp on `/users/userA/bookmarks/b1`.
5. Student creating a question in `/questions/q1`.
6. Student listing unpublished questions (`verificationStatus == 'draft'`) via `/questions`.
7. Student injecting oversized 2KB document ID into `/users/userA/bookmarks/{longId}`.
8. Student updating `uid` field on an existing practice session.
9. Student deleting `/curriculum/math`.
10. Unverified email admin spoof (`email: yeshakoto1@gmail.com`, `email_verified: false`).
11. Student reading another user's payment record in `/payments/{paymentId}`.
12. Student reading `/auditLogs/{logId}`.
