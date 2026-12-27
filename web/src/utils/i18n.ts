import { computed, ref } from 'vue';

export type AppLangChoice = 'system' | 'fr' | 'en' | 'ar';
export type ResolvedLang = 'fr' | 'en' | 'ar';

const STORAGE_KEY = 'autotrack_lang';

function readStoredLang(): AppLangChoice {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'system' || raw === 'fr' || raw === 'en' || raw === 'ar') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'system';
}

function detectSystemLang(): ResolvedLang {
  if (typeof navigator !== 'undefined' && navigator.language) {
    const base = navigator.language.slice(0, 2).toLowerCase();
    if (base === 'en') return 'en';
    if (base === 'ar') return 'ar';
  }
  return 'fr';
}

export const appLangChoice = ref<AppLangChoice>(readStoredLang());

export const resolvedLang = computed<ResolvedLang>(() => {
  if (appLangChoice.value === 'system') {
    return detectSystemLang();
  }
  return appLangChoice.value;
});

export function setAppLang(choice: AppLangChoice): void {
  appLangChoice.value = choice;
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // ignore
  }
  applyDocumentLang();
}

export function applyDocumentLang(): void {
  if (typeof document === 'undefined') return;
  const lang = resolvedLang.value;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function getActiveSpeechLang(): string {
  const lang = resolvedLang.value;
  if (lang === 'en') return 'en-US';
  if (lang === 'ar') return 'ar-TN';
  return 'fr-FR';
}

const DICT: Record<ResolvedLang, Record<string, string>> = {
  fr: {
    sync: 'Synchroniser',
    syncing: 'Sync…',
    logout: 'Déconnexion',
    language: 'Langue',
    langSystem: 'Système',
  },
  en: {
    sync: 'Sync',
    syncing: 'Syncing…',
    logout: 'Logout',
    language: 'Language',
    langSystem: 'System',
  },
  ar: {
    sync: 'مزامنة',
    syncing: 'مزامنة…',
    logout: 'تسجيل الخروج',
    language: 'اللغة',
    langSystem: 'النظام',
  },
};

export function t(key: string): string {
  return DICT[resolvedLang.value][key] || DICT.fr[key] || key;
}

applyDocumentLang();
