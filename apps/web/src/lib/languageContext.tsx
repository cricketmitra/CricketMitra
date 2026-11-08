'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { LanguageCode, DICTIONARY } from '@cricketmitra/shared';

interface LanguageContextType {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: any;
}

const LanguageContext = createContext<LanguageContextType>({
  lang: 'hi',
  setLang: () => {},
  t: DICTIONARY.hi,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>('hi');

  useEffect(() => {
    const saved = localStorage.getItem('cm_lang') as LanguageCode;
    if (saved && (saved === 'hi' || saved === 'en')) {
      setLangState(saved);
    }
  }, []);

  const setLang = (newLang: LanguageCode) => {
    setLangState(newLang);
    localStorage.setItem('cm_lang', newLang);
  };

  const t = DICTIONARY[lang] || DICTIONARY.hi;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
