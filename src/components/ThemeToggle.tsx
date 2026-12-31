import { useState } from 'react';
import type { Translate } from '../lib/i18n';

const labels = { system: 'System', light: 'Light', dark: 'Dark' } as const;
type Theme = keyof typeof labels;
const nextTheme: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };

function initialTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}

export default function ThemeToggle({ t }: { t: Translate }) {
  const [theme, setTheme] = useState(initialTheme);
  const next = nextTheme[theme];
  const label = t('Theme: {current}. Switch to {next}', { current: t(labels[theme]), next: t(labels[next]) });

  function switchTheme() {
    if (next === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      if (next === 'system') localStorage.removeItem('plinth.theme');
      else localStorage.setItem('plinth.theme', next);
    } catch { /* the theme still works without storage */ }
  }

  return (
    <button type="button" className="btn theme-toggle" aria-label={label} title={label} onClick={switchTheme}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {theme === 'system' && <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M12 17v4m-4 0h8" /></>}
        {theme === 'light' && <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>}
        {theme === 'dark' && <path d="M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4Z" />}
      </svg>
    </button>
  );
}
