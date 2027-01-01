'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase/config';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  authError: string | null;
  anonDisabled: boolean;
  ensureSignedIn: () => Promise<User>;
  signInWithGoogle: () => Promise<User>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [anonDisabled, setAnonDisabled] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User> => {
    setAuthError(null);
    const cred = await signInWithPopup(auth, googleProvider);
    setUser(cred.user);
    return cred.user;
  }, []);

  const ensureSignedIn = useCallback(async (): Promise<User> => {
    if (auth.currentUser) return auth.currentUser;
    setAuthError(null);
    try {
      const cred = await signInAnonymously(auth);
      setUser(cred.user);
      return cred.user;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        setAnonDisabled(true);
        setAuthError(
          'Guest sign-in is not yet enabled in Firebase Console. Sign in with Google below or enable Anonymous Auth.'
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
        );
      }
      throw err;
    }
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        authError,
        anonDisabled,
        ensureSignedIn,
        signInWithGoogle,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseProvider');
  }
  return ctx;
}
