import { useEffect, useState } from 'react';

export interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
}

/**
 * Mock Google OAuth hook - In production, use next-auth with Google provider
 *
 * Improvement: Emit and listen for a global "authChanged" event so separate
 * hook instances stay in sync when logging in/out (useful for the demo app).
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check localStorage for demo purposes
    const loadFromStorage = () => {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (e) {
          console.error('Failed to parse stored user');
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setIsLoading(false);
    };

    loadFromStorage();

    // Listen for cross-component login/logout events
    const handler = () => loadFromStorage();
    window.addEventListener('authChanged', handler);

    return () => {
      window.removeEventListener('authChanged', handler);
    };
  }, []);

  const login = (userData: User) => {
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    // Notify other hook instances in this window
    window.dispatchEvent(new Event('authChanged'));
  };

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);
    window.dispatchEvent(new Event('authChanged'));
  };

  return {
    user,
    isLoading,
    login,
    logout,
    isAuthenticated: !!user,
  };
}
