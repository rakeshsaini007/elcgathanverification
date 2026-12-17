/**
 * Manual Google Apps Script Web App Deployment URL Configuration
 *
 * After deploying code.js as a Web App in Google Apps Script
 * (Execute as: Me | Who has access: Anyone),
 * paste your deployed ".../exec" URL directly below:
 */
export const APPS_SCRIPT_DEPLOY_URL = 'https://script.google.com/macros/s/AKfycbwahC57aLYFGjNEi6CcLI3HpLsKrftkJIo26fONTLWJfqM7j9U9-O4m6GCnAf6y766KVA/exec';

export const ELC_REGISTER_URL = 'https://elc.eci.gov.in/elc-register';

/**
 * Reference ID format: S24D20A034E174288
 * S + 2 digits (State) + D + 2 digits (District) + A + 3 digits (Assembly) + E + 6 digits (ELC ID)
 */
export const REFERENCE_ID_REGEX = /^S\d{2}D\d{2}A\d{3}E\d{6}$/;

export const REFERENCE_ID_EXAMPLE = 'S24D20A034E174288';

const OVERRIDE_STORAGE_KEY = 'elc_apps_script_url_override';

export function isConfiguredDeployUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL' &&
    trimmed.startsWith('https://script.google.com/')
  );
}

export function getActiveAppsScriptUrl(): string {
  if (isConfiguredDeployUrl(APPS_SCRIPT_DEPLOY_URL)) {
    return APPS_SCRIPT_DEPLOY_URL.trim();
  }
  try {
    const saved = window.localStorage.getItem(OVERRIDE_STORAGE_KEY) || '';
    if (isConfiguredDeployUrl(saved)) {
      return saved.trim();
    }
  } catch {
    // Ignore storage errors
  }
  return APPS_SCRIPT_DEPLOY_URL.trim();
}

export function saveAppsScriptUrlOverride(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      window.localStorage.removeItem(OVERRIDE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(OVERRIDE_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}
