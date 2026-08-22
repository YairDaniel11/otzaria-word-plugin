# יומן שלב 0 — spike

מטרת השלב: להוכיח ששרשרת SuperDoc v2 + מנוע ה-DOCX חיה ב-WebView של אוצריא
מתוסף **ארוז**. פירוט שערי ההחלטה: [../../docs/superdoc-v2-plan.md](../../docs/superdoc-v2-plan.md) §2.

## מה נבנה

| רכיב | קובץ |
|---|---|
| עטיפת ה-SDK של אוצריא | `src/host/otzaria.ts` |
| ערכת נושא → CSS variables | `src/host/theme.ts` |
| stub לפיתוח בדפדפן | `src/host/dev-stub.ts` |
| הקמת המנוע ב-`ui: false` | `src/engine/create-editor.ts` |
| Workers כ-blob URLs | `src/engine/workers.ts` |
| הרצת פקודות עם שגיאות בעברית | `src/engine/commands.ts` |
| פתיחה וייצוא של DOCX | `src/engine/io.ts` |

## מה הושג עד כה (בסביבת פיתוח, macOS)

- `npx vue-tsc --noEmit` — נקי.
- `npx vite build` — עובר. הפלט קלאסי לחלוטין: אין `<script type="module">` באריזה.
- `node --check` על שני קובצי הפלט — נקי.
- ה-CSS מוטמע ב-JS (Vite עושה זאת לפלט IIFE), כך שפחות בקשות `file://`.

### מדידות אריזה (שער B)

| קובץ | גודל |
|---|---|
| `assets/app.js` | 10.7MB (3.1MB gzip) |
| `assets/engine-workers.js` | 5.1MB |
| סה"כ `dist/` | ~15MB |
| `.otzplugin` (ZIP) | ~5.7MB במדידה מקבילה לפני הטמעת ה-workers |

worker השיתופיות (5.3MB) הוסר מהאריזה: התוסף עובד אופליין וללא הרשאת רשת ולכן
הוא לעולם לא נטען. אם בעתיד תתווסף שיתופיות — להחזיר אותו ב-`WORKER_ROLES`.

## הפתרון לבעיית ה-workers מ-file://

מנוע ה-DOCX טוען שלושה workers כקבצים נפרדים. בתוסף ארוז הדף נטען מ-`file://`,
שם המקור הוא `null` ו-worker מקובץ נחסם. SuperDoc תומך בהחלפת ה-URLs רשמית
דרך `config.workerUrls`, ולכן:

1. תוסף Vite (`inlineEngineWorkers` ב-`vite.config.ts`) מוציא את קובצי ה-worker
   מהאריזה ומטמיע את הקוד שלהם כמחרוזות ב-`assets/engine-workers.js`.
2. בזמן ריצה `engineWorkerUrls()` בונה מהמחרוזות `blob:` URLs — פרוטוקול שה-SDK
   של אוצריא מתיר במפורש — ומעביר אותם ל-`workerUrls`.
3. בפיתוח מ-localhost המחרוזות אינן קיימות, ו-SuperDoc משתמש ב-URL המובנה שלו.

התיעוד של `workerUrls` מדבר על "same-origin **module** worker". האם module worker
מ-`blob:` נטען ב-WebView2 כשהדף עצמו ב-`file://` — **זו בדיוק השאלה שנותרה לבדיקה**.
אם לא, החלופה הבאה לבדיקה היא טעינת התוסף במצב פיתוח מ-localhost כדי לאמת שהמנוע
עצמו תקין, ואז פנייה לאוצריא בשאלה אם התוסף הארוז יכול להיטען מ-origin מקומי.

## מה עוד לא נבדק — נדרשת הרצה על Windows

- [ ] טעינת התוסף במצב פיתוח מ-localhost (`otzaria.exe --dev-plugins`) — האם המסמך נפתח.
- [ ] טעינת ה-`.otzplugin` הארוז — **שער A**. כאן נבדקים ה-workers מ-`blob:`.
- [ ] פתיחת DOCX בעברית, בדיקה ויזואלית של RTL, ניקוד וטעמים.
- [ ] ייצוא חזרה ל-DOCX ופתיחת התוצר ב-Word אמיתי.
- [ ] זמן טעינה ראשון וזמן פתיחת מסמך של 50 עמודים.
- [ ] האם החנות מקבלת אריזה בסדר גודל כזה — **שער B**.

## אריזה ובדיקה

```bash
cd v2
npm install
npx vite build          # הפלט: v2/dist

# אריזה עם ולידציה של אוצריא (מומלץ — בודק manifest, הרשאות ותאימות עיצוב):
otzaria pack-plugin v2/dist --output otzaria-word-editor-v2.otzplugin --force
```

לפיתוח חי: `npm run dev` ואז באוצריא (עם `--dev-plugins`) טעינה מ-`http://localhost:5173`.
`manifest.json` יושב ב-`public/` כדי שיישרת גם בשרת הפיתוח וגם ב-build.

## פתוח לבדיקה בהמשך

- `fonts` — SuperDoc אינו מגיע עם גופנים; ללא הגדרה המסמך מרונדר בגופני מערכת.
  לכתיבה תורנית בעברית צריך לבדוק אם נדרש `fonts.assetBaseUrl` מקומי.
- `proofing` — בדיקת האיות של SuperDoc מול המילון התורני של התוסף הקיים.
- ההגדרה `pdf.workerSrc` נופלת ל-CDN כברירת מחדל. אם וכאשר נוסיף ייצוא/תצוגת PDF —
  חייבים להגדיר אותה מקומית, אחרת תהיה בקשת רשת שאוצריא תחסום.
