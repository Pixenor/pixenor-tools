import { useEffect, useState } from "react";

const KEY = "theme";
const system = () => matchMedia("(prefers-color-scheme: dark)");

function saved() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked
  }
}

/** Follows the device theme until the visitor picks one, then remembers the choice. */
export function useTheme() {
  // index.html has already put the right class on <html>.
  const [dark, setDark] = useState(() => !import.meta.env.SSR && document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    const mq = system();
    const on = () => {
      if (!saved()) setDark(mq.matches);
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const toggle = () => {
    const next = !dark;
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
    setDark(next);
  };

  return { dark, toggle };
}
