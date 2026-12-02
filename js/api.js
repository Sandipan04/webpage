// js/api.js
const API_CONFIG = {
  // Cloudflare Worker API backed by D1
  BASE_URL: "https://portfolio-api.sandipansamanta2004.workers.dev/api",
};

async function fetchAPIWithStatus(endpoint, { timeoutMs = 8000 } = {}) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
      signal: controller ? controller.signal : undefined,
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return { ok: true, data, status: response.status, error: null };
  } catch (error) {
    const message = error && error.name === "AbortError"
      ? `Request timed out after ${Math.round(timeoutMs / 1000)}s`
      : error?.message || "Network request failed";
    console.warn(`[API] Fetch failed for ${endpoint}: ${message}`, error);
    return { ok: false, data: null, status: 0, error: message };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchAPI(endpoint) {
  const result = await fetchAPIWithStatus(endpoint);
  return result.data;
}
