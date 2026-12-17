import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile as fbUpdateProfile,
  signOut,
  deleteUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  getDocs,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BookmarkRecord,
  PracticeSessionRecord,
  QuestionRecord,
  ThemePreference,
  UserProfile,
} from '../types';
import { SEED_QUESTIONS } from '../data/questions';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  clearAllOfflinePacks,
  getPendingBookmarks,
  getPendingSessions,
  queueOfflineBookmark,
  queueOfflineSession,
  removePendingBookmark,
  removePendingSession,
  setLastSyncDate,
} from '../lib/offlineDb';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  needsOnboarding: boolean;
  isAdmin: boolean;
  isPro: boolean;
  isOnline: boolean;
  theme: ThemePreference;
  resolvedDark: boolean;
  questions: QuestionRecord[];
  sessions: PracticeSessionRecord[];
  bookmarks: BookmarkRecord[];
  syncMessage: string | null;
  setTheme: (theme: ThemePreference) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  completeOnboarding: (data: Partial<UserProfile>) => Promise<void>;
  recordSession: (session: Omit<PracticeSessionRecord, 'uid'>) => Promise<void>;
  toggleBookmark: (question: QuestionRecord, note?: string, revisionList?: string, isDifficult?: boolean) => Promise<void>;
  updateBookmarkNote: (bookmarkId: string, note: string, revisionList: string, isDifficult: boolean) => Promise<void>;
  deleteBookmark: (bookmarkId: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  syncOfflineQueue: () => Promise<number>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [firestoreQuestions, setFirestoreQuestions] = useState<QuestionRecord[]>([]);
  const [sessions, setSessions] = useState<PracticeSessionRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('exampilot-theme') as ThemePreference | null;
    return saved && ['light', 'dark', 'system'].includes(saved) ? saved : 'system';
  });
  const [serverProVerified, setServerProVerified] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const isAdmin = Boolean(
    user && user.email === ADMIN_BOOTSTRAP_EMAIL && user.emailVerified
  );

  // Resolve Light / Dark / System theme on <html>
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedDark = theme === 'dark' || (theme === 'system' && systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
    localStorage.setItem('exampilot-theme', theme);
  }, [resolvedDark, theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setProfileChecked(true);
        setSessions([]);
        setBookmarks([]);
        setServerProVerified(false);
      } else {
        setProfileChecked(false);
      }
    });
    return () => unsub();
  }, []);

  // Firestore listeners ONLY when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    const userPath = `users/${user.uid}`;
    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (data.preferredTheme) {
            setThemeState(data.preferredTheme);
          }
        } else {
          setProfile(null);
        }
        setProfileChecked(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, userPath)
    );

    const sessionsPath = `users/${user.uid}/practiceSessions`;
    const unsubSessions = onSnapshot(
      query(collection(db, 'users', user.uid, 'practiceSessions'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list: PracticeSessionRecord[] = snap.docs.map((d) => {
          const data = d.data() as PracticeSessionRecord;
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return { ...data, id: d.id, createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now() };
        });
        setSessions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, sessionsPath)
    );

    const bookmarksPath = `users/${user.uid}/bookmarks`;
    const unsubBookmarks = onSnapshot(
      collection(db, 'users', user.uid, 'bookmarks'),
      (snap) => {
        setBookmarks(snap.docs.map((d) => ({ ...(d.data() as BookmarkRecord), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, bookmarksPath)
    );

    const questionsQuery = isAdmin
      ? collection(db, 'questions')
      : query(collection(db, 'questions'), where('verificationStatus', '==', 'published'));

    const unsubQuestions = onSnapshot(
      questionsQuery,
      (snap) => {
        setFirestoreQuestions(snap.docs.map((d) => ({ ...(d.data() as QuestionRecord), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'questions')
    );

    return () => {
      unsubUser();
      unsubSessions();
      unsubBookmarks();
      unsubQuestions();
    };
  }, [authReady, user, isAdmin]);

  // Verify Pro entitlement token on backend whenever profile changes
  useEffect(() => {
    let cancelled = false;
    async function verifyPro() {
      if (!user || !profile || profile.subscriptionPlan !== 'pro' || !profile.proEntitlementToken) {
        setServerProVerified(false);
        return;
      }
      if (!isOnline) {
        // Offline grace check against stored expiry when offline
        const exp = profile.subscriptionExpiresAt ? new Date(profile.subscriptionExpiresAt).getTime() : 0;
        setServerProVerified(exp > Date.now());
        return;
      }
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/subscriptions/verify-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ proEntitlementToken: profile.proEntitlementToken }),
        });
        const data = (await res.json()) as { active?: boolean };
        if (!cancelled) {
          setServerProVerified(Boolean(data.active));
        }
      } catch {
        // Fallback to expiry check if backend temporarily unreachable
        const exp = profile.subscriptionExpiresAt ? new Date(profile.subscriptionExpiresAt).getTime() : 0;
        if (!cancelled) setServerProVerified(exp > Date.now());
      }
    }
    verifyPro();
    return () => {
      cancelled = true;
    };
  }, [user, profile, isOnline]);

  // Merge seed verified questions with Firestore admin-uploaded questions (Firestore overrides by id)
  const questions = useMemo(() => {
    const map = new Map<string, QuestionRecord>();
    for (const q of SEED_QUESTIONS) {
      map.set(q.id, q);
    }
    for (const fq of firestoreQuestions) {
      if (fq.verificationStatus === 'published' || isAdmin) {
        map.set(fq.id, fq);
      }
    }
    return Array.from(map.values());
  }, [firestoreQuestions, isAdmin]);

  const isPro = Boolean(
    user &&
      profile?.subscriptionPlan === 'pro' &&
      (serverProVerified ||
        (profile.proEntitlementToken &&
          profile.subscriptionExpiresAt &&
          new Date(profile.subscriptionExpiresAt).getTime() > Date.now()))
  );

  const needsOnboarding = Boolean(user && profileChecked && !profile);

  const syncOfflineQueue = useCallback(async (): Promise<number> => {
    if (!user || !isOnline) return 0;
    let syncedCount = 0;

    const pendingSess = await getPendingSessions();
    for (const s of pendingSess) {
      if (s.uid !== user.uid) continue;
      const safeId = s.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      try {
        await setDoc(doc(db, 'users', user.uid, 'practiceSessions', safeId), {
          id: safeId,
          uid: user.uid,
          mode: s.mode,
          examType: s.examType,
          subjectId: s.subjectId,
          subjectName: s.subjectName,
          programme: s.programme || '',
          year: s.year || 'All',
          topic: s.topic || 'All',
          totalQuestions: s.totalQuestions,
          correctCount: s.correctCount,
          incorrectCount: s.incorrectCount,
          unansweredCount: s.unansweredCount,
          accuracy: s.accuracy,
          durationSeconds: s.durationSeconds,
          topicBreakdown: s.topicBreakdown || {},
          source: 'offline_sync',
          createdAt: serverTimestamp(),
        });
        await removePendingSession(s.id);
        syncedCount += 1;
      } catch (err) {
        console.error('Offline session sync failed:', err);
      }
    }

    const pendingBk = await getPendingBookmarks();
    for (const b of pendingBk) {
      if (b.uid !== user.uid) continue;
      const safeId = b.id.replace(/[^a-zA-Z0-9_-]/g, '_');
      try {
        await setDoc(doc(db, 'users', user.uid, 'bookmarks', safeId), {
          id: safeId,
          uid: user.uid,
          questionId: b.questionId,
          examType: b.examType,
          subjectName: b.subjectName,
          year: b.year,
          topic: b.topic,
          questionPreview: b.questionPreview || '',
          note: b.note || '',
          revisionList: b.revisionList || 'General Revision',
          isDifficult: b.isDifficult,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await removePendingBookmark(b.id);
        syncedCount += 1;
      } catch (err) {
        console.error('Offline bookmark sync failed:', err);
      }
    }

    if (syncedCount > 0) {
      await setLastSyncDate(new Date().toISOString());
      setSyncMessage(`Synchronised ${syncedCount} offline record${syncedCount > 1 ? 's' : ''} to your cloud account.`);
      setTimeout(() => setSyncMessage(null), 5000);
    }
    return syncedCount;
  }, [user, isOnline]);

  useEffect(() => {
    if (user && isOnline) {
      syncOfflineQueue();
    }
  }, [user, isOnline, syncOfflineQueue]);

  const setTheme = async (next: ThemePreference) => {
    setThemeState(next);
    if (user && profile) {
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          preferredTheme: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  };

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const registerWithEmail = async (email: string, password: string, fullName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await fbUpdateProfile(cred.user, { displayName: fullName.trim() });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email best-effort
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  const completeOnboarding = async (data: Partial<UserProfile>) => {
    if (!user) throw new Error('Must be signed in to complete onboarding.');
    const examCat = data.examCategory === 'WASSCE' ? 'WASSCE' : 'BECE';
    const level = examCat === 'BECE' ? 'JHS' : 'SHS';
    const payload = {
      uid: user.uid,
      fullName: (data.fullName || user.displayName || 'ExamPilot Student').trim().slice(0, 120),
      email: (user.email || data.email || 'student@exampilot.gh').slice(0, 200),
      photoUrl: (data.photoUrl || user.photoURL || '').slice(0, 500),
      examCategory: examCat,
      educationalLevel: level,
      schoolName: (data.schoolName || '').trim().slice(0, 160),
      classLevel: (data.classLevel || (examCat === 'BECE' ? 'JHS 3' : 'SHS 3')).slice(0, 40),
      programmeId: data.programmeId || '',
      selectedCoreSubjects: data.selectedCoreSubjects || [],
      selectedElectiveSubjects: data.selectedElectiveSubjects || [],
      preferredTheme: data.preferredTheme || theme,
      soundEnabled: data.soundEnabled ?? true,
      notificationsEnabled: data.notificationsEnabled ?? true,
      subscriptionPlan: 'free' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', user.uid), payload);
      if (data.preferredTheme) setThemeState(data.preferredTheme);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
    }
  };

  const saveProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const fields: (keyof UserProfile)[] = [
      'fullName',
      'photoUrl',
      'examCategory',
      'educationalLevel',
      'schoolName',
      'classLevel',
      'programmeId',
      'selectedCoreSubjects',
      'selectedElectiveSubjects',
      'preferredTheme',
      'soundEnabled',
      'notificationsEnabled',
      'subscriptionPlan',
      'subscriptionExpiresAt',
      'proEntitlementToken',
    ];
    for (const key of fields) {
      if (updates[key] !== undefined) {
        allowed[key] = updates[key];
      }
    }
    try {
      await updateDoc(doc(db, 'users', user.uid), allowed);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const recordSession = async (session: Omit<PracticeSessionRecord, 'uid'>) => {
    if (!user) return;
    const safeId = session.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fullSession: PracticeSessionRecord = { ...session, id: safeId, uid: user.uid };

    if (!isOnline) {
      await queueOfflineSession(fullSession);
      setSessions((prev) => [{ ...fullSession, createdAtMs: Date.now() }, ...prev]);
      return;
    }

    try {
      await setDoc(doc(db, 'users', user.uid, 'practiceSessions', safeId), {
        id: safeId,
        uid: user.uid,
        mode: fullSession.mode,
        examType: fullSession.examType,
        subjectId: fullSession.subjectId,
        subjectName: fullSession.subjectName,
        programme: fullSession.programme || '',
        year: fullSession.year || 'All',
        topic: fullSession.topic || 'All',
        totalQuestions: fullSession.totalQuestions,
        correctCount: fullSession.correctCount,
        incorrectCount: fullSession.incorrectCount,
        unansweredCount: fullSession.unansweredCount,
        accuracy: fullSession.accuracy,
        durationSeconds: fullSession.durationSeconds,
        topicBreakdown: fullSession.topicBreakdown || {},
        source: fullSession.source,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/practiceSessions/${safeId}`);
    }
  };

  const toggleBookmark = async (
    question: QuestionRecord,
    note = '',
    revisionList = 'General Revision',
    isDifficult = false
  ) => {
    if (!user) return;
    const existing = bookmarks.find((b) => b.questionId === question.id);
    if (existing) {
      await deleteBookmark(existing.id);
      return;
    }
    const safeId = `bk_${question.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 120);
    const bk: BookmarkRecord = {
      id: safeId,
      uid: user.uid,
      questionId: question.id,
      examType: question.examType,
      subjectName: question.subjectName,
      year: question.year,
      topic: question.topic,
      questionPreview: question.questionText.slice(0, 280),
      note: note.slice(0, 1000),
      revisionList: revisionList.slice(0, 80),
      isDifficult,
    };

    if (!isOnline) {
      await queueOfflineBookmark(bk);
      setBookmarks((prev) => [bk, ...prev]);
      return;
    }

    try {
      await setDoc(doc(db, 'users', user.uid, 'bookmarks', safeId), {
        ...bk,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/bookmarks/${safeId}`);
    }
  };

  const updateBookmarkNote = async (
    bookmarkId: string,
    note: string,
    revisionList: string,
    isDifficult: boolean
  ) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'bookmarks', bookmarkId), {
        note: note.slice(0, 1000),
        revisionList: revisionList.slice(0, 80),
        isDifficult,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/bookmarks/${bookmarkId}`);
    }
  };

  const deleteBookmark = async (bookmarkId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', bookmarkId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/bookmarks/${bookmarkId}`);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    const uid = user.uid;
    const sessSnap = await getDocs(collection(db, 'users', uid, 'practiceSessions'));
    for (const d of sessSnap.docs) {
      await deleteDoc(d.ref);
    }
    const bkSnap = await getDocs(collection(db, 'users', uid, 'bookmarks'));
    for (const d of bkSnap.docs) {
      await deleteDoc(d.ref);
    }
    await deleteDoc(doc(db, 'users', uid));
    await clearAllOfflinePacks();
    await deleteUser(user);
  };

  const getIdToken = async () => {
    if (!user) return null;
    return user.getIdToken();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        needsOnboarding,
        isAdmin,
        isPro,
        isOnline,
        theme,
        resolvedDark,
        questions,
        sessions,
        bookmarks,
        syncMessage,
        setTheme,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        resetPassword,
        logout,
        saveProfile,
        completeOnboarding,
        recordSession,
        toggleBookmark,
        updateBookmarkNote,
        deleteBookmark,
        deleteAccount,
        getIdToken,
        syncOfflineQueue,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
