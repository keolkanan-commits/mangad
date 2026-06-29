import React from 'react';
import { useLanguage, LANGUAGES, LanguageCode } from './LanguageContext';
import { Globe } from 'lucide-react';

export default function LanguageSwitcher() {
  const { currentLanguage, setLanguage } = useLanguage();

  return (
    <div id="language-switcher-root" className="relative inline-block text-left max-w-full">
      <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-650 rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 transition-all">
        <Globe className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300 shrink-0" />
        <select
          id="language-select-dropdown"
          value={currentLanguage}
          onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          className="bg-transparent text-slate-800 dark:text-slate-200 text-[11px] sm:text-xs font-semibold tracking-normal border-none focus:outline-none outline-none pr-4 cursor-pointer max-w-[120px] sm:max-w-xs overflow-hidden text-ellipsis whitespace-nowrap"
          style={{ WebkitAppearance: 'none', appearance: 'none', backgroundImage: 'none' }}
        >
          {LANGUAGES.map((lang) => (
            <option
              key={lang.code}
              value={lang.code}
              className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-sans text-xs sm:text-sm py-1"
            >
              {lang.nativeName} ({lang.code.toUpperCase()})
            </option>
          ))}
        </select>
        {/* Safe chevron overlay index */}
        <span className="pointer-events-none absolute right-2.5 sm:right-3.5 text-[10px] text-slate-500 font-bold">▾</span>
      </div>
    </div>
  );
}
