/**
 * פתיחה וייצוא של קבצים.
 *
 * שני הדפוסים כאן מוכחים ב-WebView של אוצריא בתוסף הקיים: בחירת קובץ דרך
 * <input type="file"> והורדה דרך blob: עם <a download>. הם עובדים בלי הרשאת
 * מערכת קבצים, כי בשניהם המשתמש הוא שיזם את הפעולה.
 */
import type { SuperDoc } from 'superdoc';

/** פותחת דיאלוג בחירת קובץ ומחזירה את הקובץ, או null אם המשתמש ביטל. */
export function pickDocxFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    // ביטול הדיאלוג אינו יורה change בכל הפלטפורמות — לא ננעלים על ההבטחה.
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

/** מייצאת את המסמך הפעיל ל-DOCX ומורידה אותו בשם שנבחר. */
export async function exportDocx(superdoc: SuperDoc, fileName: string): Promise<void> {
  const blob = await superdoc.export({
    exportType: ['docx'],
    triggerDownload: false,
  });
  saveBlob(blob, fileName.endsWith('.docx') ? fileName : `${fileName}.docx`);
}

export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // שחרור מיד אחרי הקליק מבטל את ההורדה בחלק מהמנועים — נותנים לה רגע.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
