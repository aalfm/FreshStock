/**
 * Membaca respons JSON secara aman agar error server non-JSON (mis. HTML 502/504)
 * tidak memunculkan error parsing mentah ke pengguna.
 */
export async function parseResponseJson(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return {};
  }
  try {
    return await response.json();
  } catch {
    return {};
  }
}
