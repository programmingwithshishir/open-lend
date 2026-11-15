import { createContext, useContext, useState, useCallback } from 'react';
import {
  loginUser as apiLogin,
  registerUser as apiRegister,
  getUserById,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('openLendUser');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = useCallback(async (email, password, role) => {
    const { user: userData } = await apiLogin(email, password, role);
    setUser(userData);
    localStorage.setItem('openLendUser', JSON.stringify(userData));
    return userData;
  }, []);

  const register = useCallback(async (data) => {
    const { user: userData } = await apiRegister(data);
    setUser(userData);
    localStorage.setItem('openLendUser', JSON.stringify(userData));
    return userData;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!user?.id) return;
    const userData = await getUserById(user.id);
    const slim = {
      id: userData.id,
      name: userData.name,
      email: userData.email,
      role: userData.role,
      balance: userData.balance,
      walletAddress: userData.walletAddress,
    };
    setUser(slim);
    localStorage.setItem('openLendUser', JSON.stringify(slim));
  }, [user?.id]);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('openLendUser');
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
