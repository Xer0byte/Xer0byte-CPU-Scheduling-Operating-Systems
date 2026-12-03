// This file is a reference. It is only active if <AuthProvider> is mounted in the app root.
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { invokeEdgeFunction } from '../lib/edgeFunctions';

interface AppUser {
  id: string;
  email: string;
  name: string;
  role: 'buyer' | 'seller' | 'admin';
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name: string, role: 'hire' | 'work') => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'cq-auth-token';

function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

function storeToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const token = getStoredToken();
        if (!token) { setUser(null); setLoading(false); return; }
        const result = await invokeEdgeFunction<{ valid: boolean; user?: AppUser }>('auth-session', { token });
        if (result.valid && result.user) setUser(result.user);
        else { setUser(null); clearToken(); }
      } catch { setUser(null); }
      setLoading(false);
    };
    checkSession();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const result = await invokeEdgeFunction<{ token: string; user: AppUser }>('auth-login', { email, password });
      if (result.token) { storeToken(result.token); setUser(result.user); return { error: null }; }
      return { error: 'Invalid email or password.' };
    } catch { return { error: 'Invalid email or password.' }; }
  };

  const signUp = async (email: string, password: string, name: string, role: 'hire' | 'work') => {
    try {
      const result = await invokeEdgeFunction<{ token: string; user: AppUser }>('auth-signup', { email, password, name, role });
      if (result.token) { storeToken(result.token); setUser(result.user); return { error: null }; }
      return { error: 'Registration failed.' };
    } catch { return { error: 'Registration failed.' }; }
  };

  const signOut = async () => {
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
