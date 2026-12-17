// Security test specifications verifying Dirty Dozen payloads against firestore.rules
export const dirtyDozenSecurityCases = [
  { id: 1, name: 'Unauthenticated user profile read', path: '/users/user1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user practice session read', path: '/users/userB/practiceSessions/sess1', op: 'get', actor: 'userA', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow admin field injection on profile', path: '/users/userA', op: 'create', payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Forged createdAt timestamp on bookmark', path: '/users/userA/bookmarks/b1', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin question creation', path: '/questions/q1', op: 'create', actor: 'student', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Student listing draft questions', path: '/questions', op: 'list', filter: 'draft', actor: 'student', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Oversized document ID poisoning', path: '/users/userA/bookmarks/' + 'x'.repeat(200), op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Practice session uid mutation attempt', path: '/users/userA/practiceSessions/s1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Student deleting curriculum', path: '/curriculum/math', op: 'delete', actor: 'student', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unverified email admin spoof', path: '/questions/q1', op: 'create', actor: 'unverified_admin', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Cross-user payment read', path: '/payments/payB', op: 'get', actor: 'userA', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Student reading audit logs', path: '/auditLogs/log1', op: 'list', actor: 'student', expected: 'PERMISSION_DENIED' },
];
