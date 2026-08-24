export const GOOGLE_AUTO_SYNC_BLOCKED_KEY = "google-auto-sync-blocked";

export function blockGoogleAutoSync() {
  window.sessionStorage.setItem(GOOGLE_AUTO_SYNC_BLOCKED_KEY, "1");
}

export function allowGoogleAutoSync() {
  window.sessionStorage.removeItem(GOOGLE_AUTO_SYNC_BLOCKED_KEY);
}