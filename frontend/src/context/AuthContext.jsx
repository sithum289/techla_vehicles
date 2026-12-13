import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../constants/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('techla_vehicles_token') || null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('login');
  const [loading, setLoading] = useState(true);
  const [favouriteIds, setFavouriteIds] = useState(new Set());

  const logout = useCallback(() => {
    localStorage.removeItem('techla_vehicles_token');
    setToken(null);
    setUser(null);
    setFavouriteIds(new Set());
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem('techla_vehicles_token');
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiFetch('/auth/me');
      setUser(data);
      const favs = await apiFetch('/favourites').catch(() => []);
      setFavouriteIds(new Set(favs.map((f) => f.vehicle?.id).filter(Boolean)));
      return data;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [token, refreshUser]);

  const openAuthModal = (mode = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const login = async (email, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    localStorage.setItem('techla_vehicles_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setIsAuthModalOpen(false);
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body: payload,
    });
    localStorage.setItem('techla_vehicles_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setIsAuthModalOpen(false);
    return data.user;
  };

  const loginWithGoogle = async (credential) => {
    const data = await apiFetch('/auth/google', {
      method: 'POST',
      body: { credential },
    });
    localStorage.setItem('techla_vehicles_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setIsAuthModalOpen(false);
    return data.user;
  };

  const toggleFavourite = async (vehicleId) => {
    if (!user) {
      openAuthModal('login');
      return false;
    }
    const res = await apiFetch(`/favourites/${vehicleId}/toggle`, { method: 'POST' });
    setFavouriteIds((prev) => {
      const next = new Set(prev);
      if (res.favourited) next.add(vehicleId);
      else next.delete(vehicleId);
      return next;
    });
    return res.favourited;
  };

  const isAdmin = Boolean(user && ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'].includes(user.role));
  const isDealer = Boolean(user && (user.role === 'DEALER' || user.dealer));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAdmin,
        isDealer,
        favouriteIds,
        toggleFavourite,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        openAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
