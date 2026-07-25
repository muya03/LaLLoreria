import { createContext, useContext, useEffect, useState } from "react";

export type ThemeColor = "purple" | "blue" | "red" | "yellow" | "green";
export type ThemeMode = "light" | "dark";

export const ALL_THEME_COLORS: ThemeColor[] = ["purple", "blue", "red", "yellow", "green"];
// Temas que se desbloquean con gotas en la tienda
export const PREMIUM_THEME_KEYS: Record<string, ThemeColor> = {
  theme_red: "red",
  theme_yellow: "yellow",
  theme_green: "green",
};

interface ThemeContextValue {
  color: ThemeColor;
  mode: ThemeMode;
  setColor: (c: ThemeColor) => void;
  setMode: (m: ThemeMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY_COLOR = "lloro-theme-color";
const STORAGE_KEY_MODE  = "lloro-theme-mode";

function readStored<T extends string>(key: string, allowed: T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    if (v && (allowed as string[]).includes(v)) return v as T;
  } catch {}
  return fallback;
}

function applyTheme(color: ThemeColor, mode: ThemeMode) {
  const html = document.documentElement;
  html.setAttribute("data-theme", color);
  if (mode === "dark") html.classList.add("dark");
  else html.classList.remove("dark");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [color, setColorState] = useState<ThemeColor>(() =>
    readStored(STORAGE_KEY_COLOR, ALL_THEME_COLORS, "purple")
  );
  const [mode, setModeState] = useState<ThemeMode>(() =>
    readStored(STORAGE_KEY_MODE, ["light", "dark"], "light")
  );

  useEffect(() => {
    applyTheme(color, mode);
  }, [color, mode]);

  const setColor = (c: ThemeColor) => {
    setColorState(c);
    try { localStorage.setItem(STORAGE_KEY_COLOR, c); } catch {}
  };

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    try { localStorage.setItem(STORAGE_KEY_MODE, m); } catch {}
  };

  const toggleMode = () => setMode(mode === "light" ? "dark" : "light");

  return (
    <ThemeContext.Provider value={{ color, mode, setColor, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
