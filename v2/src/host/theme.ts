/**
 * ערכת הנושא של אוצריא → CSS variables.
 * אין hex בקוד מחוץ ל-base.css — המשתמש יכול להחליף ערכת צבעים ומצב כהה/בהיר
 * בכל רגע, וה-UI חייב להשתנות איתו בלי רענון.
 */
import type { ThemePayload } from '../types/otzaria_plugin';

export function applyTheme(theme: ThemePayload): void {
  const cs = theme.colorScheme ?? {};
  const root = document.documentElement;

  const map: Record<string, string | undefined> = {
    '--color-primary': cs.primary,
    '--color-on-primary': cs.onPrimary,
    '--color-surface': cs.surface,
    '--color-on-surface': cs.onSurface,
    '--color-surface-high': cs.surfaceContainerHigh,
    '--color-surface-highest': cs.surfaceContainerHighest,
    '--color-outline': cs.outline,
    '--color-error': cs.error,
  };

  for (const [name, value] of Object.entries(map)) {
    if (value) root.style.setProperty(name, value);
  }

  // הגופנים של אוצריא מוזרקים כ-@font-face לפני plugin.boot — אין לארוז אותם.
  // serif ו-David נשארים בסוף השרשרת למקרה שהמשתמש בחר גופן מערכת.
  const family = theme.typography?.fontFamily;
  if (family) {
    root.style.setProperty('--font-ui', `'${family}', 'David', serif`);
  }

  if (theme.mode) root.dataset.theme = theme.mode;
}
