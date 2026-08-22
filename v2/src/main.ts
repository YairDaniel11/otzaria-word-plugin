/**
 * נקודת הכניסה.
 *
 * שלב 0 בתכנית (docs/superdoc-v2-plan.md) הוא spike ולא פיצ'ר: המטרה היחידה
 * כאן היא להוכיח ששרשרת SuperDoc v2 + מנוע ה-DOCX חיה ב-WebView של אוצריא
 * מתוסף ארוז — פתיחת DOCX, רינדור, ייצוא חזרה. ה-Ribbon נבנה בשלב 2.
 */
import './styles/base.css';
import { notifyError, waitForBoot, onThemeChanged } from './host/otzaria';
import { applyTheme } from './host/theme';
import { createEditor, type EditorSession } from './engine/create-editor';
import { createCommandRunner, type CommandRunner } from './engine/commands';
import { exportDocx, pickDocxFile } from './engine/io';

/** ב-build הסקריפט קלאסי ויושב ב-head, כלומר הוא רץ לפני שה-body נפרס. */
function domReady(): Promise<void> {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => {
    document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
  });
}

const SHELL = `
  <header class="topbar"><span class="topbar__title">וורד לאוצריא</span></header>
  <div class="spike-bar">
    <button id="open">פתיחת קובץ Word</button>
    <button id="export" disabled>ייצוא ל-Word</button>
    <button id="bold" disabled>מודגש</button>
    <button id="rtl" disabled>כיוון מימין לשמאל</button>
  </div>
  <main id="editor" class="editor-host"></main>
  <footer id="status" class="status">ממתין לטעינת אוצריא…</footer>
`;

// ה-build הוא IIFE (WebView2 מ-file:// אינו טוען מודולים), ולכן אין
// top-level await — כל האתחול יושב בפונקציה אחת.
async function main(): Promise<void> {
  if (import.meta.env.DEV) {
    const { installDevStub } = await import('./host/dev-stub');
    installDevStub();
  }

  await domReady();

  const app = document.getElementById('app');
  if (!app) throw new Error('חסר #app ב-index.html');
  app.innerHTML = SHELL;

  const statusEl = app.querySelector<HTMLElement>('#status')!;
  const editorHost = app.querySelector<HTMLElement>('#editor')!;
  const openBtn = app.querySelector<HTMLButtonElement>('#open')!;
  const exportBtn = app.querySelector<HTMLButtonElement>('#export')!;
  const boldBtn = app.querySelector<HTMLButtonElement>('#bold')!;
  const rtlBtn = app.querySelector<HTMLButtonElement>('#rtl')!;

  function status(text: string, isError = false): void {
    statusEl.textContent = text;
    statusEl.classList.toggle('status--error', isError);
  }

  let session: EditorSession | null = null;
  let commands: CommandRunner | null = null;
  let fileName = 'מסמך חדש';

  async function openDocument(file?: File): Promise<void> {
    session?.destroy();
    session = null;
    commands = null;
    editorHost.innerHTML = '';

    const startedAt = performance.now();
    status(file ? `פותח את ${file.name}…` : 'פותח מסמך ריק…');

    try {
      session = await createEditor({
        container: editorHost,
        file,
        onError: (error) => console.error('[superdoc]', error),
      });
      commands = createCommandRunner(session.ui);

      const ms = Math.round(performance.now() - startedAt);
      fileName = file ? file.name.replace(/\.docx$/i, '') : 'מסמך חדש';
      status(`${fileName} — נטען ב-${ms} מילישניות`);

      for (const btn of [exportBtn, boldBtn, rtlBtn]) btn.disabled = false;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'טעינת המסמך נכשלה';
      status(message, true);
      notifyError(message);
    }
  }

  openBtn.addEventListener('click', async () => {
    const file = await pickDocxFile();
    if (file) await openDocument(file);
  });

  exportBtn.addEventListener('click', async () => {
    if (!session) return;
    try {
      await exportDocx(session.superdoc, fileName);
      status(`${fileName} יוצא ל-Word`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'הייצוא נכשל';
      status(message, true);
      notifyError(message);
    }
  });

  boldBtn.addEventListener('click', () => void commands?.run('bold'));
  rtlBtn.addEventListener('click', () => void commands?.run('direction-rtl'));

  const boot = await waitForBoot();
  applyTheme(boot.theme);
  onThemeChanged(applyTheme);
  status(`אוצריא ${boot.app.version} · ${boot.app.platform} — בחר קובץ Word כדי להתחיל`);
  await openDocument();
}

void main();
