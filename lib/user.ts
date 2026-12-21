import { useMemo, useSyncExternalStore } from "react";

export type User = { name: string }; // mayúsculas, máximo 10 caracteres

const KEY = "av_user";
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // "storage" avisa de los cambios hechos en otras pestañas.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// El snapshot es el texto guardado, no el objeto: useSyncExternalStore
// necesita un valor estable entre lecturas.
function getSnapshot(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string | null {
  return null;
}

function parseUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return typeof value?.name === "string" ? { name: value.name } : null;
  } catch {
    return null;
  }
}

export function useUser(): User | null {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => parseUser(raw), [raw]);
}

export function signIn(name: string) {
  const user: User = { name: (name || "PLAYER1").toUpperCase().slice(0, 10) };
  try {
    localStorage.setItem(KEY, JSON.stringify(user));
  } catch {
    // Sin localStorage la app sigue funcionando sin usuario guardado.
  }
  notify();
}

export function signOut() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Igual que en signIn.
  }
  notify();
}
