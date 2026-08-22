/**
 * שכבת הפקודות. כל פקד ב-Ribbon עובר דרך כאן ולא קורא ל-ui.commands ישירות,
 * כדי שכשל יגיע למשתמש בעברית ולא ייעלם בשקט.
 *
 * מזהי הפקודות הם הקטלוג של superdoc/ui (49 מ-50 routed). הרשימה המלאה
 * והמיפוי ללשוניות: docs/superdoc-v2-plan.md §6.
 */
import type { CommandExecutionResult, CommandState, SuperDocUI } from 'superdoc/ui';
import { notifyError } from '../host/otzaria';

/**
 * ה-reason של ה-controller — למה הפקודה חסומה. מתורגם להודעה שאומרת
 * למשתמש מה לעשות, ולא רק שנכשל.
 */
const REASON_TEXT: Record<string, string> = {
  'not-ready': 'המסמך עדיין נטען',
  'document-api-unavailable': 'המסמך עדיין נטען',
  'document-readonly': 'המסמך פתוח לקריאה בלבד',
  'selection-required': 'יש למקם את הסמן במסמך',
  'range-selection-required': 'יש לסמן טקסט תחילה',
  'context-unavailable': 'הפעולה אינה זמינה במקום הזה במסמך',
  'table-context-unavailable': 'יש למקם את הסמן בתוך תא בטבלה',
  'target-unresolved': 'לא ניתן לזהות את היעד של הפעולה',
  'target-not-visible': 'היעד של הפעולה אינו מוצג במסך',
  'command-unsupported': 'הפעולה אינה נתמכת',
  'command-deferred': 'הפעולה אינה נתמכת בגרסה זו',
  'operation-unavailable': 'הפעולה אינה זמינה כרגע',
};

/** קודי כשל שמגיעים בתוך receipt של ה-Document API. */
const FAILURE_TEXT: Record<string, string> = {
  DOCUMENT_READONLY: 'המסמך פתוח לקריאה בלבד',
  NO_SELECTION: 'יש למקם את הסמן במסמך',
  PARTIAL_LINK_EDIT: 'הקישור עודכן אך הטקסט המוצג לא הוחלף',
};

function isReceipt(result: CommandExecutionResult): result is Exclude<CommandExecutionResult, boolean> {
  return typeof result === 'object' && result !== null;
}

export function createCommandRunner(ui: SuperDocUI) {
  /** מצב הפקד — active / enabled / value. תמיד מהמנוע, לעולם לא מה-DOM. */
  const state = (id: string): CommandState => ui.commands.get(id).getState();

  return {
    state,

    /** מאזינה לשינויי מצב של פקד. מחזירה פונקציית ביטול. */
    observe(id: string, listener: (state: CommandState) => void): () => void {
      return ui.commands.get(id).observe(listener);
    },

    /** מריצה פקודה. מחזירה true אם הצליחה, ומודיעה למשתמש בעברית אם לא. */
    async run(id: string, payload?: unknown): Promise<boolean> {
      if (!ui.commands.has(id)) {
        notifyError(`הפעולה ${id} אינה מוכרת למנוע`);
        return false;
      }

      let result: CommandExecutionResult;
      try {
        result = await ui.commands.executeAsync(id, payload);
      } catch (error) {
        notifyError(error instanceof Error ? error.message : 'הפעולה נכשלה');
        return false;
      }

      // false = ה-controller לא ניתב את הפקודה בכלל. ה-reason שבמצב הפקד
      // מסביר למה, ורק הוא יודע להבחין בין "אין בחירה" ל"לא נתמך".
      if (result === false) {
        const reason = state(id).reason;
        notifyError(reason ? (REASON_TEXT[reason] ?? `הפעולה נכשלה (${reason})`) : 'הפעולה נכשלה');
        return false;
      }

      if (isReceipt(result) && result.success === false) {
        const code = result.failure.code;
        notifyError(FAILURE_TEXT[code] ?? result.failure.message ?? 'הפעולה נכשלה');
        return false;
      }

      return true;
    },
  };
}

export type CommandRunner = ReturnType<typeof createCommandRunner>;
