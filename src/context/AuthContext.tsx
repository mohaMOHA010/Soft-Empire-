import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiRequest } from '../lib/api';
import type { AuthMeResponse, AuthSessionUser, DbUser } from '../types';

interface AuthContextValue {
  user: AuthSessionUser | null;
  permissions: string[];
  dbConfigured: boolean;
  firebaseUser: User | null;
  dbUser: DbUser | null;
  loading: boolean;
  authError: string | null;
  hasPermission: (key: string) => boolean;
  hasAnyPermission: (...keys: string[]) => boolean;
  refreshSession: () => Promise<AuthSessionUser | null>;
  getToken: () => Promise<string | null>;
  signInWithGoogle: () => Promise<DbUser | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSessionUserToDbUser(sessionUser: AuthSessionUser): DbUser {
  return {
    id: sessionUser.id,
    uid: `d1:${sessionUser.id}`,
    email: sessionUser.email,
    displayName: sessionUser.name,
    phone: sessionUser.phone || '',
    role: sessionUser.role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [dbConfigured, setDbConfigured] = useState<boolean>(true);
  const [d1Loading, setD1Loading] = useState(true);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [firebaseLoading, setFirebaseLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const me = await apiRequest<AuthMeResponse>('/api/auth/me');
      setDbConfigured(Boolean(me.dbConfigured));
      if (me.authenticated && me.user) {
        setUser(me.user);
        setPermissions(Array.isArray(me.permissions) ? me.permissions : []);
        setDbUser(mapSessionUserToDbUser(me.user));
        setAuthError(null);
        return me.user;
      }
      setUser(null);
      setPermissions([]);
      if (!auth.currentUser) {
        setDbUser(null);
      }
      return null;
    } catch {
      setUser(null);
      setPermissions([]);
      return null;
    } finally {
      setD1Loading(false);
    }
  }, []);

  const syncFirebaseUser = useCallback(async (fbUser: User | null) => {
    if (!fbUser) {
      setDbUser((prev) => (prev?.uid.startsWith('d1:') ? prev : null));
      return null;
    }
    try {
      const token = await fbUser.getIdToken();
      const res = await apiRequest<{ user: DbUser }>('/api/me', { token });
      setDbUser((prev) => (prev?.uid.startsWith('d1:') ? prev : res.user));
      setAuthError(null);
      return res.user;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر مزامنة الحساب');
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await syncFirebaseUser(fbUser);
      } else {
        setDbUser((prev) => (prev?.uid.startsWith('d1:') ? prev : null));
      }
      setFirebaseLoading(false);
    });
    return () => unsub();
  }, [syncFirebaseUser]);

  const getToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      return await syncFirebaseUser(result.user);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر جوجل';
      setAuthError(msg);
      throw err;
    }
  }, [syncFirebaseUser]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: {} });
    } catch {
      // Clear local state even if backend session already expired
    }
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // ignore
      }
    }
    setUser(null);
    setPermissions([]);
    setDbUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await refreshSession();
    if (auth.currentUser) {
      await syncFirebaseUser(auth.currentUser);
    }
  }, [refreshSession, syncFirebaseUser]);

  const hasPermission = useCallback(
    (key: string) => {
      if (!user || user.status !== 'active') return false;
      if (user.role === 'admin') return true;
      return permissions.includes(key);
    },
    [permissions, user]
  );

  const hasAnyPermission = useCallback(
    (...keys: string[]) => {
      if (!user || user.status !== 'active') return false;
      if (user.role === 'admin') return true;
      return keys.some((k) => permissions.includes(k));
    },
    [permissions, user]
  );

  const loading = d1Loading || firebaseLoading;

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        dbConfigured,
        firebaseUser,
        dbUser,
        loading,
        authError,
        hasPermission,
        hasAnyPermission,
        refreshSession,
        getToken,
        signInWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
