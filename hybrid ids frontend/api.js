
const BASE_URL = "http://localhost:5000";

async function apiFetch(endpoint) {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      console.warn(`[API] ${endpoint} returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (err) {
    console.error(`[API] Failed to fetch ${endpoint}:`, err.message);
    return null;
  }
}

export async function fetchStats() {
  return await apiFetch("/api/stats");
}

export async function fetchAlerts() {
  return await apiFetch("/api/alerts");
}

export async function fetchTraffic() {
  return await apiFetch("/api/traffic");
}

export async function fetchLogs() {
  return await apiFetch("/api/logs");
}
