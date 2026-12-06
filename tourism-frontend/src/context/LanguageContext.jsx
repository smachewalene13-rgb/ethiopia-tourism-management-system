import { createContext, useContext, useEffect, useState } from 'react';
import { translations } from '../i18n/translations';

const LanguageContext = createContext(null);

export const useLanguage = () => useContext(LanguageContext);

function lookup(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem('tms_lang');
    return saved === 'am' ? 'am' : 'en';
  });

  useEffect(() => {
    localStorage.setItem('tms_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (nextLang) => {
    setLangState(nextLang === 'am' ? 'am' : 'en');
  };

  const t = (key, vars = {}) => {
    const current = lookup(translations[lang], key);
    const fallback = lookup(translations.en, key);
    let text = current !== undefined ? current : fallback !== undefined ? fallback : key;

    if (typeof text === 'string') {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{{${k}}}`, String(v));
      }
    }
    return text;
  };

  const tStatus = (value) => {
    if (!value) return '';
    const key = String(value).toLowerCase();
    return t(`status.${key}`) !== `status.${key}` ? t(`status.${key}`) : value;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, tStatus }}>
      {children}
    </LanguageContext.Provider>
  );
}
