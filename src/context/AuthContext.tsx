import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { queryClient } from "@/lib/queryClient";
import { TOKEN_KEY } from "@/services/apiclient";
import { authApi, type Me } from "@/services/signflow";

interface AuthState {
  user: Me | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** Показать окно «смените пароль»: только что вошли с выданным паролем. */
  passwordPrompt: boolean;
  dismissPasswordPrompt: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordPrompt, setPasswordPrompt] = useState(false);

  // Личность берётся с сервера через /auth/me, а не раскодированием полезной
  // нагрузки токена, как это сделано в EDMS: там отключённый сотрудник с ещё
  // живым токеном продолжал выглядеть действующим.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { access_token } = await authApi.login(email, password);
    localStorage.setItem(TOKEN_KEY, access_token);
    const me = await authApi.me();
    // За одним компьютером работают разные люди: чужие списки не должны
    // показаться даже на миг.
    queryClient.clear();
    setUser(me);
    // Окно — сразу после входа, а не при каждой перезагрузке страницы:
    // смена пароля предлагается, но не навязывается.
    setPasswordPrompt(me.must_change_password);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    queryClient.clear();
    setUser(null);
    setPasswordPrompt(false);
  }, []);

  const dismissPasswordPrompt = useCallback(() => setPasswordPrompt(false), []);

  // После смены пароля личность перечитывается с сервера: признак
  // «сменить пароль» снимает он, а не клиент.
  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await authApi.changePassword(currentPassword, newPassword);
    setUser(await authApi.me());
    setPasswordPrompt(false);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, changePassword, passwordPrompt, dismissPasswordPrompt }),
    [user, loading, login, logout, changePassword, passwordPrompt, dismissPasswordPrompt],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth должен вызываться внутри AuthProvider");
  }
  return context;
}
