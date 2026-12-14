import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, logOutFirebase, signInWithGoogle } from '../lib/firebase.ts';
import { authApi, getInMemoryAuthToken, setInMemoryAuthToken } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signInGoogle: () => Promise<void>;
  registerWithEmail: (params: { email: string; password: string; fullName: string }) => Promise<void>;
  loginWithEmail: (params: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      // If user is already logged in with an email/password session, don't override
      if (getInMemoryAuthToken()) {
        setLoading(false);
        return;
      }

      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const res = await authApi.me();
        setUser(res.user);
      } catch (error) {
        console.error('Failed to sync authenticated profile:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInGoogle = useCallback(async () => {
    setInMemoryAuthToken(null);
    await signInWithGoogle();
    const res = await authApi.me();
    setUser(res.user);
  }, []);

  const registerWithEmail = useCallback(
    async (params: { email: string; password: string; fullName: string }) => {
      const res = await authApi.register(params);
      setInMemoryAuthToken(res.token);
      setUser(res.user);
    },
    [],
  );

  const loginWithEmail = useCallback(async (params: { email: string; password: string }) => {
    const res = await authApi.login(params);
    setInMemoryAuthToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    setInMemoryAuthToken(null);
    if (auth.currentUser) {
      await logOutFirebase();
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInGoogle,
        registerWithEmail,
        loginWithEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
