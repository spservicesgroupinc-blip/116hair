// ---------------------------------------------------------------------------
// Scheduler connection
//
// Paste your Google Apps Script Web App URL here (it ends with "/exec").
// Setup instructions: SCHEDULER_SETUP.md. Until a real URL is pasted, the
// scheduler runs in demo mode with sample availability — nothing is booked.
// ---------------------------------------------------------------------------
export const SCHEDULER_API_URL = 'YOUR_APPS_SCRIPT_WEB_APP_URL';

export function isDemoMode(url: string): boolean {
  const value = (url || '').trim();
  if (!value) return true;
  if (!/^https:\/\//i.test(value)) return true;
  return /(YOUR_|PASTE|REPLACE_|CHANGE_ME|example\.com)/i.test(value);
}

/** True while SCHEDULER_API_URL is still the placeholder (demo mode). */
export const IS_DEMO_MODE = isDemoMode(SCHEDULER_API_URL);
