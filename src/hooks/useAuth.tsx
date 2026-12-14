import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { ApiError, authApi } from "@/lib/api";

interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: string;
  isVerified: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; fullName: string; phone?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [problem, setProblem] = useState("");
  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem("accessToken");
    try {
      if (!token) {
        setProblem("");
        setUser(null);
        return;
      }
      const res = await authApi.getMe();
      if (res.success && res.data) {
        setProblem("");
        setUser(res.data as User);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (localStorage.getItem("accessToken") === token) {
          localStorage.removeItem("accessToken");
          setUser(null);
          setProblem("");
        }
      } else setProblem(err instanceof Error ? err.message : "Could not verify your session.");
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setIsLoading(false));
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const data = res.data as { user: User; accessToken: string };
    localStorage.setItem("accessToken", data.accessToken);
    setUser(data.user);
  };

  const register = async (body: { email: string; password: string; fullName: string; phone?: string }) => {
    const res = await authApi.register(body);
    const data = res.data as { user: User; accessToken: string };
    localStorage.setItem("accessToken", data.accessToken);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    localStorage.removeItem("accessToken");
    sessionStorage.removeItem("lastReceipt");
    setProblem("");
    setUser(null);
  };

  if (problem && !user)
    return (
      <main className="grid min-h-screen place-content-center p-6 text-center">
        <h1 className="font-oswald text-2xl">Unable to load your account</h1>
        <p role="alert" className="my-4 text-muted-foreground">
          {problem}
        </p>
        <button className="bg-primary text-white rounded-md py-2" onClick={() => void refreshUser()}>
          Retry
        </button>
        <button
          className="mt-4"
          onClick={() => {
            setProblem("");
            void logout();
          }}
        >
          Sign out
        </button>
      </main>
    );
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isAdmin: user?.role === "ADMIN",
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
