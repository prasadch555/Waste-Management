import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../lib/firebase';
import {
  getOrCreateUserProfile,
  mapNotification,
  fetchWorkerByUserId,
} from '../lib/dbService';
import { ADMIN_EMAIL, AppNotification, UserProfile, UserRole, Worker } from '../types/models';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  workerRecord: Worker | null;
  authReady: boolean;
  profileLoading: boolean;
  profileError: string | null;
  loading: boolean;
  authError: string | null;
  activePortal: UserRole;
  setActivePortal: (role: UserRole) => void;
  notifications: AppNotification[];
  unreadCount: number;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing login. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Another sign-in attempt was cancelled. Please click Continue with Google once.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet authorized in Firebase Authentication.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Could not sign in right now. Please try again.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workerRecord, setWorkerRecord] = useState<Worker | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activePortal, setActivePortal] = useState<UserRole>('citizen');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadProfile = useCallback(async (user: User) => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const prof = await getOrCreateUserProfile(
        user.uid,
        user.email || '',
        user.displayName || ''
      );
      const isBootstrapAdmin = (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const resolvedProf: UserProfile = isBootstrapAdmin
        ? { ...prof, role: 'admin' }
        : prof;
      setProfile(resolvedProf);
      setActivePortal(resolvedProf.role);
      if (resolvedProf.role === 'worker' || resolvedProf.role === 'admin') {
        const wrk = await fetchWorkerByUserId(user.uid);
        setWorkerRecord(wrk);
      } else {
        setWorkerRecord(null);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      const isBootstrapAdmin = (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
      setProfileError(
        err instanceof Error
          ? 'Could not load your saved profile from the database. You can retry or continue.'
          : 'Profile loading error.'
      );
      // Fallback in-memory profile shell so portal UI never gets permanently stuck
      setProfile({
        userId: user.uid,
        fullName: user.displayName || (user.email || 'Citizen').split('@')[0],
        email: user.email || '',
        phone: '',
        role: isBootstrapAdmin ? 'admin' : 'citizen',
        address: '',
        locality: 'Adyar',
        areaType: 'Urban',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      setActivePortal(isBootstrapAdmin ? 'admin' : 'citizen');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadProfile(user);
      } else {
        setProfile(null);
        setWorkerRecord(null);
        setNotifications([]);
        setProfileError(null);
        setActivePortal('citizen');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadProfile]);

  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapNotification(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        setNotifications(items);
      },
      (err) => {
        console.error('Notifications listener error:', err);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setFirebaseUser(cred.user);
        await loadProfile(cred.user);
        return cred.user;
      }
      return null;
    } catch (error) {
      const msg = friendlyAuthError(error);
      setAuthError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setAuthError(null);
      setProfileError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (firebaseUser) {
      await loadProfile(firebaseUser);
    }
  }, [firebaseUser, loadProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        workerRecord,
        authReady,
        profileLoading,
        profileError,
        loading,
        authError,
        activePortal,
        setActivePortal,
        notifications,
        unreadCount,
        signInWithGoogle,
        logout,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
