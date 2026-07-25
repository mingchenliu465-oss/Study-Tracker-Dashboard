export interface AuthUser {
  id: number;
  username: string;
  role: "owner" | "user" | "guest";
}

const BASE = "/api/auth";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as any).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const authClient = {
  me: () => req<AuthUser>("/me"),
  login: (username: string, password: string) =>
    req<AuthUser>("/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  register: (username: string, password: string) =>
    req<AuthUser>("/register", { method: "POST", body: JSON.stringify({ username, password }) }),
  loginAsGuest: () =>
    req<AuthUser>("/login", { method: "POST", body: JSON.stringify({ username: "guest", password: "demo" }) }),
  logout: () => req<{ ok: boolean }>("/logout", { method: "POST" }),
};
