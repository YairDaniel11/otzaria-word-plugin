/**
 * הקמת מנוע SuperDoc v2 במצב "מנוע בלבד" — ui: false.
 * הממשק כולו שלנו; SuperDoc אחראי למודל המסמך, לעימוד, ל-DOCX ולייצוא.
 */
import { SuperDoc } from 'superdoc';
import { createSuperDocUI } from 'superdoc/ui';
import type { SuperDocUI } from 'superdoc/ui';
import 'superdoc/style.css';
import { engineWorkerUrls } from './workers';

export interface EditorSession {
  superdoc: SuperDoc;
  /** ה-controller שממנו ה-UI קורא state ואליו הוא שולח פקודות. */
  ui: SuperDocUI;
  destroy(): void;
}

export interface CreateEditorOptions {
  /** האלמנט שבתוכו SuperDoc מרנדר את המסמך. */
  container: HTMLElement;
  /** קובץ DOCX לפתיחה. בלי קובץ נפתח מסמך ריק. */
  file?: File;
  onError?: (error: unknown) => void;
}

export function createEditor(options: CreateEditorOptions): Promise<EditorSession> {
  const { container, file, onError } = options;

  return new Promise((resolve, reject) => {
    let settled = false;
    let ui: SuperDocUI;

    const superdoc = new SuperDoc({
      selector: container,
      document: file,

      // הממשק כולו שלנו — מכבים כל surface מובנה של SuperDoc
      // (toolbar, comments, contextMenu, loading, search, linkPopover, ruler).
      ui: false,

      // התוסף עובד אופליין וללא הרשאת רשת; טלמטריה תיצור קריאות שייחסמו.
      telemetry: { enabled: false },

      // ב-file:// חייבים workers מ-blob: . undefined משאיר את ברירת המחדל
      // של SuperDoc, שנכונה בפיתוח מ-localhost.
      workerUrls: engineWorkerUrls(),

      onReady: () => {
        if (settled) return;
        settled = true;
        resolve({
          superdoc,
          ui,
          destroy: () => {
            ui.destroy();
            superdoc.destroy();
          },
        });
      },

      onException: (payload) => {
        onError?.(payload);
        if (settled) return;
        settled = true;
        reject(payload);
      },
    });

    // ה-controller נבנה מיד אחרי ה-instance ולפני onReady — כך שהוא כבר
    // מחובר כשהמסמך מוכן, וה-UI יכול להירשם ל-slices בלי מצב מעבר.
    ui = createSuperDocUI({ superdoc });
  });
}
