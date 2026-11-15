import { isUser, isUserArray, type User } from "../domain/types.js";

/**
 * Fetch all demo personas for the demo switcher with static fallback.
 */
export async function fetchUsers(): Promise<User[]> {
  let res: Response;
  try {
    res = await fetch("/api/users", {
      headers: { credentials: "same-origin", Accept: "application/json" },
    });
    if (res.status === 404) {
      res = await fetch(import.meta.env.BASE_URL + "api/users.json");
    }
  } catch (_err) {
    try {
      res = await fetch(import.meta.env.BASE_URL + "api/users.json");
    } catch (_err2) {
      throw new Error(
        "Network error: Unable to reach the accounts service. Please check your connection."
      );
    }
  }

  if (!res.ok) {
    throw new Error(
      `Server error: Request failed with status ${res.status} (${res.statusText || "Error"})`
    );
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch (_err) {
    throw new Error(
      "Data error: Received invalid or corrupted JSON response from the server."
    );
  }

  if (!isUserArray(data)) {
    throw new Error(
      "Data error: Received invalid or corrupted users schema from the server."
    );
  }

  return data;
}

export interface SessionResponse {
  authenticated: boolean;
  user: User | null;
}

/**
 * Check active session status.
 */
export async function fetchSession(): Promise<SessionResponse> {
  const res = await fetch("/api/session", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    return { authenticated: false, user: null };
  }
  const data = (await res.json()) as SessionResponse;
  return data;
}

/**
 * Log in as a demo user by ID.
 * Sets signed httpOnly session cookie.
 */
export async function loginUser(
  userId: string
): Promise<{ ok: boolean; user: User }> {
  const res = await fetch("/api/session", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ userId }),
  });

  if (!res.ok) {
    const errorData = (await res.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(errorData.error || `Login failed with status ${res.status}`);
  }

  const data = (await res.json()) as { ok: boolean; user: User };
  return data;
}

/**
 * Log out and clear session cookie.
 */
export async function logoutUser(): Promise<{ ok: boolean }> {
  const res = await fetch("/api/session", {
    method: "DELETE",
    credentials: "same-origin",
  });
  return (await res.json().catch(() => ({ ok: true }))) as { ok: boolean };
}

/**
 * Fetch current authenticated user from /api/users/me.
 */
export async function fetchCurrentUser(): Promise<User> {
  const res = await fetch("/api/users/me", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Unauthorized or request failed: ${res.status}`);
  }
  const data = (await res.json()) as { user: User };
  if (!isUser(data.user)) {
    throw new Error("Invalid user response from /api/users/me");
  }
  return data.user;
}

/**
 * Reset current user's altered data to seed state.
 */
export async function resetUserData(): Promise<{
  ok: boolean;
  message: string;
  user: User;
}> {
  const res = await fetch("/api/reset", {
    method: "POST",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });

  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After") || "60";
    throw new Error(
      `Rate limit exceeded: Too many reset requests. Please wait ${retryAfter}s.`
    );
  }

  if (!res.ok) {
    throw new Error(`Reset failed with status ${res.status}`);
  }

  return (await res.json()) as {
    ok: boolean;
    message: string;
    user: User;
  };
}
