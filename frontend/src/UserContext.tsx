import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
interface UserContextType {
  login: boolean;
  setLogin: (value: boolean) => void;
  sessionId: string | null;
  setSessionId: (id: string | null) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [login, setLogin] = useState(false);
  const [sessionId, setSessionIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem('sprinklify_session') || null;
    } catch {
      return null;
    }
  });

  const setSessionId = (id: string | null) => {
    try {
      if (id) localStorage.setItem('sprinklify_session', id);
      else localStorage.removeItem('sprinklify_session');
    } catch {}
    setSessionIdState(id);
  };

  return (
    <UserContext.Provider value={{ login, setLogin, sessionId, setSessionId }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUserContext = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUserContext must be used within a UserProvider");
  }
  return context;
};
