import { isUserArray, type User } from "../domain/types.js";

// Mock API layer for users.
export async function fetchUsers(): Promise<User[]> {
  let res: Response;
  try {
    res = await fetch(import.meta.env.BASE_URL + "api/users.json");
  } catch (_err) {
    throw new Error("Network error: Unable to reach the accounts service. Please check your connection.");
  }

  if (!res.ok) {
    throw new Error(`Server error: Request failed with status ${res.status} (${res.statusText || "Error"})`);
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch (_err) {
    throw new Error("Data error: Received invalid or corrupted JSON response from the server.");
  }

  if (!isUserArray(data)) {
    throw new Error("Data error: Received invalid or corrupted users schema from the server.");
  }

  return data;
}
