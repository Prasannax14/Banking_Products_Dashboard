import { isProductsResponse, type ProductsResponse } from "../domain/types.js";

/**
 * Fetch products from /api/products with static fallback.
 */
export async function fetchProducts(): Promise<ProductsResponse> {
  let res: Response;
  try {
    res = await fetch("/api/products", {
      headers: { credentials: "same-origin", Accept: "application/json" },
    });
    if (res.status === 404) {
      res = await fetch(import.meta.env.BASE_URL + "api/products.json");
    }
  } catch (_err) {
    try {
      res = await fetch(import.meta.env.BASE_URL + "api/products.json");
    } catch (_err2) {
      throw new Error(
        "Network error: Unable to reach the banking products service. Please check your connection."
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

  if (!isProductsResponse(data)) {
    throw new Error(
      "Data error: Received invalid or corrupted products schema from the server."
    );
  }

  return data;
}
