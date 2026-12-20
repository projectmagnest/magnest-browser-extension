import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/common.json';

// All user-visible text of the UI lives in locales/<language>/*.json, never in components. English only in the MVP.
// Texts the browser shows itself (extension name, toolbar tooltip, later the context menu) are in
// public/_locales/<language>/messages.json instead. See docs/i18n.md.
export const defaultNS = 'common';
export const resources = { en: { common: en } } as const;

void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  defaultNS,
  resources,
  interpolation: { escapeValue: false },
});

export default i18n;
