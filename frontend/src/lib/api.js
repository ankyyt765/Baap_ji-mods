import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

export default api;

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export function loginWithGoogle() {
  const redirect = window.location.origin + "/dashboard";
  window.location.href =
    "https://auth.emergentagent.com/?redirect=" + encodeURIComponent(redirect);
}

export async function fetchMe() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function postSession(sessionId) {
  const { data } = await api.post("/auth/session", { session_id: sessionId });
  return data;
}

export async function logout() {
  await api.post("/auth/logout");
}
