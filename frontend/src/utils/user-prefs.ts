import { apiClient } from '../api/client';
import { AppLangChoice, setAppLang } from './i18n';

export interface UserPreferences {
  theme?: 'dark' | 'light';
  lang?: AppLangChoice;
  carAlerts?: Record<string, { enabled: boolean; sound: string }>;
}

export function applyServerPreferences(prefs?: UserPreferences | null): void {
  if (!prefs || typeof prefs !== 'object') return;

  if (prefs.theme === 'dark' || prefs.theme === 'light') {
    try {
      localStorage.setItem('autotrack_theme', prefs.theme);
    } catch {
      // ignore
    }
    const isDark = prefs.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    window.dispatchEvent(new CustomEvent('autotrack-theme-change', { detail: { isDark } }));
  }

  if (
    prefs.lang === 'system' ||
    prefs.lang === 'fr' ||
    prefs.lang === 'en' ||
    prefs.lang === 'ar'
  ) {
    setAppLang(prefs.lang);
  }

  if (prefs.carAlerts && typeof prefs.carAlerts === 'object') {
    try {
      localStorage.setItem('autotrack_car_alerts', JSON.stringify(prefs.carAlerts));
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('autotrack-car-alerts-change'));
  }
}

export async function fetchAndApplyUserPreferences(): Promise<void> {
  if (!localStorage.getItem('auth_token')) return;
  try {
    const res = await apiClient.get('/auth/preferences');
    applyServerPreferences(res.data);
  } catch {
    // ignore transient offline errors
  }
}

export function saveUserPreference(partial: UserPreferences): void {
  if (!localStorage.getItem('auth_token')) return;
  void apiClient.patch('/auth/preferences', partial).catch(() => {});
}
