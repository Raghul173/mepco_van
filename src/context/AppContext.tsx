import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, VanSettings } from '../types/domain';
import { RegisterStudentInput } from '../services/IDataService';
import { getDataService } from '../services/serviceRegistry';

interface AppContextValue {
  user: AuthUser | null;
  vanSettings: VanSettings | null;
  unreadNotifications: number;
  refreshVersion: number;
  authLoading: boolean;
  loginAdmin: (username: string, password: string) => Promise<AuthUser>;
  loginStudentByMobile: (mobile: string) => Promise<AuthUser>;
  registerStudent: (input: RegisterStudentInput) => Promise<AuthUser>;
  requestPasswordReset: (identifier: string, role: 'admin' | 'student') => Promise<void>;
  logout: () => Promise<void>;
  notifyDataChanged: () => void;
  refreshSettings: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [vanSettings, setVanSettings] = useState<VanSettings | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [authLoading, setAuthLoading] = useState(false);

  const refreshSettings = useCallback(async () => {
    const svc = getDataService();
    const settings = await svc.getVanSettings();
    setVanSettings(settings);
  }, []);

  const refreshNotifications = useCallback(async (activeUser: AuthUser | null) => {
    if (!activeUser) {
      setUnreadNotifications(0);
      return;
    }
    const svc = getDataService();
    const list = await svc.getNotifications(activeUser.role, activeUser.studentId);
    setUnreadNotifications(list.filter((n) => !n.isRead).length);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getDataService()
      .getVanSettings()
      .then((settings) => {
        if (!cancelled) setVanSettings(settings);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshVersion]);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      void Promise.resolve().then(() => {
        if (!cancelled) setUnreadNotifications(0);
      });
      return () => {
        cancelled = true;
      };
    }
    void getDataService()
      .getNotifications(user.role, user.studentId)
      .then((list) => {
        if (!cancelled) setUnreadNotifications(list.filter((n) => !n.isRead).length);
      });
    return () => {
      cancelled = true;
    };
  }, [user, refreshVersion]);

  const notifyDataChanged = useCallback(() => {
    setRefreshVersion((v) => v + 1);
  }, []);

  const loginAdmin = useCallback(
    async (username: string, password: string) => {
      setAuthLoading(true);
      try {
        const loggedIn = await getDataService().loginAdmin(username, password);
        setUser(loggedIn);
        await refreshSettings();
        await refreshNotifications(loggedIn);
        return loggedIn;
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshNotifications, refreshSettings]
  );

  const loginStudentByMobile = useCallback(
    async (mobile: string) => {
      setAuthLoading(true);
      try {
        const loggedIn = await getDataService().loginStudentByMobile(mobile);
        setUser(loggedIn);
        await refreshSettings();
        await refreshNotifications(loggedIn);
        return loggedIn;
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshNotifications, refreshSettings]
  );

  const registerStudent = useCallback(
    async (input: RegisterStudentInput) => {
      setAuthLoading(true);
      try {
        const created = await getDataService().registerStudent(input);
        setUser(created);
        notifyDataChanged();
        return created;
      } finally {
        setAuthLoading(false);
      }
    },
    [notifyDataChanged]
  );

  const requestPasswordReset = useCallback(
    async (email: string, role: 'admin' | 'student') => {
      await getDataService().requestPasswordReset(email, role);
    },
    []
  );

  const logout = useCallback(async () => {
    setAuthLoading(true);
    try {
      await getDataService().logout();
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        vanSettings,
        unreadNotifications,
        refreshVersion,
        authLoading,
        loginAdmin,
        loginStudentByMobile,
        registerStudent,
        requestPasswordReset,
        logout,
        notifyDataChanged,
        refreshSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
