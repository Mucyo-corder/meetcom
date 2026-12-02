import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { api, extractErrorMessage, setApiToken, setUnauthorizedHandler } from '../services/api.ts';
import { User } from '../types/meetcom.ts';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  sessionExpiredMessage: string | null;
  loginWithCredentials: (identifier: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearSessionMessage: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const handleSessionExpired = useCallback(() => {
    setApiToken(null);
    setUser(null);
    setSessionExpiredMessage('Your session expired. Please sign in again.');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  // Restore Firebase Google session if active in Firebase SDK (never stored in localStorage manually)
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          setApiToken(idToken);
          const { data } = await api.post<{ user: User }>('/auth/firebase', { idToken });
          if (active) {
            setUser(data.user);
          }
        } catch {
          setApiToken(null);
          if (active) setUser(null);
        }
      }
      if (active) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loginWithCredentials = async (identifier: string, password: string) => {
    setSessionExpiredMessage(null);
    try {
      const { data } = await api.post<{ token: string; user: User }>('/auth/login', {
        identifier,
        password,
      });
      setApiToken(data.token);
      setUser(data.user);
    } catch (err) {
      throw new Error(extractErrorMessage(err, 'Invalid login credentials.'));
    }
  };

  const loginWithGoogle = async () => {
    setSessionExpiredMessage(null);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();
      setApiToken(idToken);
      const { data } = await api.post<{ user: User }>('/auth/firebase', { idToken });
      setUser(data.user);
    } catch (err) {
      setApiToken(null);
      throw new Error(extractErrorMessage(err, 'Google sign-in could not be completed.'));
    }
  };

  const logout = async () => {
    setApiToken(null);
    setUser(null);
    setSessionExpiredMessage(null);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // Ignore Firebase signout error if signed in via local JWT
    }
  };

  const refreshUser = async () => {
    const { data } = await api.get<{ user: User }>('/auth/me');
    setUser(data.user);
  };

  const clearSessionMessage = () => setSessionExpiredMessage(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionExpiredMessage,
        loginWithCredentials,
        loginWithGoogle,
        logout,
        refreshUser,
        clearSessionMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
