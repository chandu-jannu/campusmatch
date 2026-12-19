import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hasProfile, setHasProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(() => {
    setToken(null);
    setUser(null);
    setHasProfile(false);
  }, []);

  const refresh = useCallback(async () => {
    const data = await api('/auth/me');
    setUser(data.user);
    setHasProfile(data.hasProfile);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    refresh()
      .catch(clear)
      .finally(() => setLoading(false));
  }, [refresh, clear]);

  useEffect(() => {
    window.addEventListener('cm:logout', clear);
    return () => window.removeEventListener('cm:logout', clear);
  }, [clear]);

  const finish = async (data) => {
    setToken(data.token);
    await refresh();
  };

  const value = {
    user,
    hasProfile,
    loading,
    refresh,
    logout: clear,
    signup: (body) => api('/auth/signup', { method: 'POST', body }),
    resend: (email) => api('/auth/resend', { method: 'POST', body: { email } }),
    verify: async (email, code) => finish(await api('/auth/verify', { method: 'POST', body: { email, code } })),
    login: async (email, password) => finish(await api('/auth/login', { method: 'POST', body: { email, password } })),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
