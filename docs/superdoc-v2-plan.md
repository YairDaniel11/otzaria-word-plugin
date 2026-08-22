# תכנית ביצוע — עורך Word חדש על SuperDoc v2

מסמך זה הוא תכנית העבודה המעשית שנגזרת מ־[superdoc_word_ui_plan_he.md](../superdoc_word_ui_plan_he.md).
מסמך ה־POC קבע את הכיוון; כאן נקבעים המבנה, השלבים, שערי ההחלטה וקריטריוני הסיום.

ענף עבודה: `feat/superdoc-v2-editor`. התוסף הקיים ב־`src/` **אינו נוגע** ואינו מפסיק לעבוד —
העורך החדש נבנה במקביל ב־`v2/`, וההחלפה תתבצע רק אחרי שיעבור את כל שערי ההחלטה.

---

## 1. עובדות שנבדקו בפועל (23.8.2026)

מסמך ה־POC כתב "SuperDoc v2" בלי לקבוע חבילה. הבדיקה במרשם npm מראה:

| עובדה | מה נמצא |
|---|---|
| שם החבילה של v2 | **`superdoc`** (לא `@harbour-enterprises/superdoc` — שם זה נעצר ב־1.46.2, ו־v2 שלו הוא prerelease `2.0.0-next.*`) |
| גרסה יציבה | `superdoc@2.8.0`, רישיון AGPL-3.0 |
| `ui: false` | קיים ומתועד ב־v2: `Config.ui?: false \| UIConfig`. מכבה toolbar, comments, contextMenu, loading, search, linkPopover, ruler, contentControls |
| API לממשק עצמאי | תת־יבוא `superdoc/ui` → `createSuperDocUI`, `BUILT_IN_COMMAND_IDS`, `shallowEqual`. זהו controller v2־native (לא re-export של v1) |
| קטלוג הפקודות | **50 פקודות, 49 מהן `routed`** (רק `table-fix` מסומנת `unsupported`) — ראו טבלה בסעיף 6 |
| RTL | נתמך נייטיב: `direction-rtl` / `direction-ltr` → `format.paragraph.setDirection` |
| ייצוא | `superdoc.export({ exportType, triggerDownload, ... }) → Promise<Blob>` |
| מנוע פנימי | v2 מריץ Vue 3 + Pinia בתוכו (`superdoc.pinia`), גם תחת `ui: false` |
| מנוע DOCX | `@superdoc/docx-engine@0.7.0` — **קנייני, לא קוד פתוח**, 65MB לא־ארוז, כולל worker entries |
| טלמטריה | `SuperDocTelemetryConfig.enabled` — חייב `false` (התוסף עובד אופליין וללא הרשאת רשת) |

### המשמעות המעשית

- הכיוון של מסמך ה־POC נכון וישים: יש API רשמי ומתועד לממשק עצמאי, ורוב מה שצריך ל־Ribbon כבר `routed`.
- שני החסמים האמיתיים אינם בקוד אלא ב**רישוי** וב**סביבת ההרצה** — לכן שלב 0 בתכנית הוא spike, לא פיצ'ר.

---

## 2. שערי החלטה (Gates)

אין להתקדם לשלב הבא לפני שהשער נסגר. שער שנכשל = עצירה והחלטה מחדש, לא "נתקן אחר כך".

### שער A — האם המנוע רץ בכלל ב־WebView של אוצריא (file://)

`@superdoc/docx-engine` טוען Web Workers. ב־WebView2 של Windows התוסף הארוז נטען מ־`file://`,
ושם מקור הדף הוא `null` — Workers מקובץ נפרד ו־`<script type="module">` נחסמים
(ה־SDK מתעד במפורש את מגבלת ה־module ב־WebView2 מ־`file://`).

מה שנבדק בשער: build ב־IIFE, workers מוטמעים כ־`blob:` (ה־SDK מתיר `blob:` ו־`data:`),
טעינת DOCX ורינדור — בתוסף **ארוז** (לא dev server), על Windows.

- ✅ עובד → ממשיכים.
- ❌ לא עובד → העורך החדש אינו בר־מימוש בתוסף ארוז, והתשובה היא להישאר עם `src/` הקיים.
  זו הסיבה שהשער הזה ראשון: הוא הזול לבדיקה והיקר ביותר לגלות מאוחר.

### שער B — גודל האריזה

התוסף הקיים שוקל ~600KB. dist של המנוע לבדו הוא 36MB. צריך למדוד מה **באמת** נכנס
ל־bundle אחרי tree-shaking, ולבדוק מול מגבלת הגודל של חנות התוספים.
קריטריון: אם ה־`.otzplugin` חורג ממה שהחנות מקבלת — לפנות למתחזקי אוצריא לפני שממשיכים לפתח UI.

### שער C — רישוי (חסם הפצה, לא חסם פיתוח)

`DOCX-ENGINE-LICENSE.md` סעיף 3.1(d) אוסר במפורש:
"Redistribute, republish, mirror, resell, rent, lease, sublicense … or otherwise make the
DOCX Engine Materials available to any third party".

הפצת `.otzplugin` שמכיל את המנוע לחנות התוספים **היא** הפצה לצדדים שלישיים.
ה־Authorized Use בסעיף 1.5 מדבר על "evaluation, development, testing, and other use permitted
under the AGPLv3" — ניסוח שאינו מכריע מול האיסור המפורש בסעיף 3.1(d).

לכן:
- פיתוח, בנייה מקומית ובדיקות — מותרים כבר עכשיו.
- **פרסום בחנות דורש אישור בכתב מ־Harbour Enterprises** לפני העלאה. לא להעלות בלי זה.
- אין לנסות לעקוף בהורדת המנוע בזמן ריצה: הרשת בתוסף חסומה ודורשת allowlist רשמי של אוצריא,
  והורדה כזו היא בדיוק ה־"make available to a third party" שהרישיון אוסר.
- הרישיון גם אוסר reverse engineering / benchmarking של המנוע, כולל בעזרת כלי AI. אנחנו צורכים
  אך ורק את ה־API הציבורי — אין לפרק, לנתח או לתעד את הפנימיות שלו.

**המלצה:** לשלוח פנייה ל־Harbour כבר בתחילת שלב 0, במקביל ל־spike. התשובה קובעת אם התוצר הוא
כלי פנימי/מקומי או תוסף בחנות.

---

## 3. ארכיטקטורה

```text
┌─────────────────────────────────────────────┐
│ ממשק אוצריא (Vue 3 + TS, עברית, RTL)        │
│ Ribbon · חלוניות · שורת מצב · לשונית אוצריא │
└───────────────┬─────────────────────────────┘
                │  commands + state (subscribe)
┌───────────────▼─────────────────────────────┐
│ superdoc/ui — createSuperDocUI()            │
│ slices: selection, toolbar, zoom, fonts,    │
│ styles, comments, trackChanges, document    │
└───────────────┬─────────────────────────────┘
┌───────────────▼─────────────────────────────┐
│ SuperDoc v2  (ui: false)                    │
│ @superdoc/docx-engine — עימוד, DOCX, ייצוא  │
└─────────────────────────────────────────────┘
                ▲
┌───────────────┴─────────────────────────────┐
│ שכבת Host — window.Otzaria                  │
│ theme · storage · reader · library · search  │
└─────────────────────────────────────────────┘
```

### כללי ברזל

1. SuperDoc הוא **מקור האמת היחיד** לתוכן ולעיצוב. אין מודל HTML מקביל, אין `contentEditable`
   משלנו, אין `execCommand`.
2. מצב הפקדים (active / disabled / value) מגיע **רק** מ־slices של `createSuperDocUI`, לעולם לא מה־DOM.
3. ה־UI שולח `commands` ומאזין ל־state. אין קריאות לפנימיות המנוע.
4. RTL מההתחלה: `dir="rtl"` על ה־document, לוגיקת start/end ולא left/right בכל CSS.
5. כל צבע מגיע מ־`plugin.boot` / `theme.changed` דרך CSS variables. אין hex בקוד מחוץ ל־`:root`.
6. הערות, מעקב שינויים, טבלאות ועימוד — באחריות SuperDoc. אנחנו רק מציירים פקדים.

### למה Vue 3 ולא React

מסמך ה־POC הציע React בעקבות LocalOffice. Vue 3 עדיף כאן: SuperDoc v2 **כבר** מריץ Vue 3 + Pinia
בתוך ה־bundle, כך ש־Vue הוא תלות קיימת ולא תוספת משקל, בעוד React יוסיף framework שני לאריזה
שכבר חשודה בגודל (שער B). ארכיטקטורת ה־Ribbon של LocalOffice נשארת הרפרנס — היא מבנה
קומפוננטות, לא React ספציפית. מי שמעדיף React, `superdoc/ui/react` קיים — אבל אז שער B נבדק מחדש.

### מבנה תיקיות

```text
v2/
├── package.json
├── vite.config.ts            ← build IIFE, workers inline, ללא CDN
├── index.html                ← lang="he" dir="rtl"
├── public/
│   └── manifest.json         ← נדרש ב-public כדי שיעבוד גם ב-dev server (Vite SPA fallback)
├── src/
│   ├── main.ts               ← boot: מחכה ל-plugin.boot, ואז מרכיב הכול
│   ├── host/
│   │   ├── otzaria.ts        ← עטיפה טיפוסית ל-window.Otzaria (call/on/off)
│   │   ├── theme.ts          ← colorScheme → CSS variables
│   │   ├── storage.ts        ← autosave, מסמכים, ארכיון
│   │   └── dev-stub.ts       ← stub לפיתוח בדפדפן (לא נארז)
│   ├── engine/
│   │   ├── create-editor.ts  ← new SuperDoc({ ui: false, telemetry: { enabled: false } })
│   │   ├── commands.ts       ← מיפוי מזהי פקודות + עטיפה בטוחה לשגיאות
│   │   └── io.ts             ← פתיחת DOCX, export(), TXT של אוצריא
│   └── ui/
│       ├── App.vue
│       ├── ribbon/           ← Ribbon.vue, HomeTab, InsertTab, LayoutTab, ReviewTab, OtzariaTab, Btn
│       ├── panels/           ← ניווט לפי כותרות, חיפוש בספרייה
│       └── status/           ← שורת מצב, זום, ספירת מילים
└── docs/                     ← יומן spike, מדידות, תוצאות בדיקה
```

הפלט: `v2/dist/` שמכיל `index.html`, `manifest.json` והנכסים — נארז ל־`.otzplugin` כשה־manifest בשורש הארכיון.

---

## 4. השלבים

### שלב 0 — Spike: האם זה רץ באוצריא (שער A + שער B)

מטרה אחת: להוכיח שהמנוע חי בתוסף ארוז. אין UI, אין Ribbon.

1. פרויקט Vite + TS ב־`v2/`, `manifest.json` ב־`public/`.
2. `new SuperDoc({ selector, document: file, ui: false, telemetry: { enabled: false } })`.
3. `<input type="file">` לפתיחת DOCX (הדפוס הזה מוכח בתוסף הקיים) ורינדור לתצוגה.
4. כפתור ייצוא: `export({ exportType: 'docx', triggerDownload: false })` → `Blob` → הורדה
   דרך `URL.createObjectURL` + `<a download>` (גם זה דפוס מוכח מהתוסף הקיים).
5. build IIFE, workers inline, כל התלויות מקומיות.
6. להריץ **גם** במצב dev מ־localhost **וגם** כ־`.otzplugin` ארוז ומותקן, על Windows.
7. למדוד: גודל האריזה, זמן טעינה ראשון, זמן פתיחת DOCX של 50 עמודים.

**קריטריון סיום:** מסמך DOCX בעברית נפתח, נראה נכון, ונשמר חזרה — בתוסף ארוז.
כל תוצאה נכתבת ל־`v2/docs/spike.md`, כולל כשלונות ומה נוסה.

במקביל: פנייה ל־Harbour בעניין שער C.

### שלב 1 — שכבת Host ועיצוב אוצריא

- `plugin.boot` → theme → CSS variables; `theme.changed` מעדכן בזמן אמת.
- פס כותרת עליון ב־`surfaceContainerHigh` כנדרש ב־DESIGN_GUIDE.
- `plugin.suspended` / `plugin.resumed` — עצירת autosave ו־timers.
- `storage.get/set` — טעינת המסמך האחרון בעלייה.
- מסך "אודות" עם גרסה, מפתח, קישור, ו־`shortcut.create` בדסקטופ.

**קריטריון:** מעבר בין מצב בהיר וכהה ובין ערכות צבע משנה את כל הממשק מיד, בלי רענון.

### שלב 2 — Ribbon "בית" מחובר לפקודות

הפקדים של סעיף 6, כולם דרך `ui.commands`. מצב active/disabled מ־slices בלבד.

**קריטריון:** כל פקד בלשונית עובד, ומצבו משתקף נכון בהזזת הסמן בין קטעים בעלי עיצוב שונה.

### שלב 3 — זום, שורת מצב, סרגלים

`zoom`, `zoom-fit-width`, `ruler`, `formatting-marks`, ספירת מילים ומספר עמודים מ־slices.

### שלב 4 — פתיחה, שמירה וייצוא

- פתיחת DOCX, autosave ל־storage (debounce ~2.5s כמו בתוסף הקיים), לשוניות מסמכים, ארכיון.
- ייצוא DOCX, ייצוא TXT בפורמט אוצריא, הדפסה.
- הודעת "יש שינויים לא שמורים" ב־`plugin.suspended`.

**קריטריון:** סגירת אוצריא ופתיחה מחדש מחזירה את המסמך במצב שבו היה.

### שלב 5 — לשוניות הוספה ופריסה

טבלאות (`table-*`), תמונות (`image`), קישורים (`link`), תוכן עניינים (`table-of-contents-insert`),
גודל עמוד ושוליים דרך ה־Document API.

### שלב 6 — לשונית סקירה

הערות ומעקב שינויים דרך `comments` ו־`trackChanges` slices. כאן **מוחקים** את מערכת ההערות
העצמאית של התוסף הקיים — SuperDoc עושה את זה נכון יותר, וכפילות תשבור את המסמך.

### שלב 7 — לשונית אוצריא

ייבוא מהקורא (`reader.getCurrentState` / `reader.getSelection`), פריט בתפריט ההקשר של הקורא,
חיפוש בספרייה (`search.query`), פתיחת ספר (`reader.openBookAtRef`), קישורים פנימיים.
בדיקת האיות התורנית — המילון מ־`src/js/dictionary.js` נשאר, המנגנון מותאם למודל המסמך של SuperDoc.

### שלב 8 — חלונית ניווט ומאקרו

ניווט לפי כותרות מ־`document` / `styles` slices. מאקרו = רצף `commands` מוקלט, לא רצף פעולות DOM.

### שלב 9 — בדיקות, אריזה, פרסום

תכנית הבדיקות של סעיף 7, עדכון `build.ps1` ו־`release.yml` לבנייה מ־`v2/`,
ורק אם שער C נסגר בחיוב — העלאה לחנות עם העלאת גרסת major.

---

## 5. מה נלקח מהתוסף הקיים ומה נזרק

| נלקח | נזרק |
|---|---|
| מבנה הממשק בעברית ו־RTL, שמות הלשוניות והפקדים | `contentEditable` כמנוע מסמך |
| לשונית אוצריא וכל החיבור לספרייה | `document.execCommand()` |
| מילון האיות התורני (`dictionary.js`) | חלוקת עמודים ידנית ב־HTML |
| דפוסי storage, autosave, לשוניות מסמכים, ארכיון | parser ו־exporter ידניים של OOXML |
| דפוסי פתיחה/הורדת קובץ שהוכחו ב־WebView | Mammoth ו־JSZip כמקור האמת |
| רעיונות הכתיבה התורנית: הערות, קישורים, תגים | מערכת הערות ומעקב שינויים עצמאית |

הקבצים `src/js/docs.js`, `export.js`, `utils.js`, `globals.js` הם שאריות שאינן נטענות — אין להעביר מהם קוד.

---

## 6. מיפוי Ribbon → מזהי פקודות (מאומת מול הקטלוג)

| קבוצה | מזהים |
|---|---|
| היסטוריה | `undo`, `redo` |
| עיצוב תו | `bold`, `italic`, `underline`, `strikethrough`, `clear-formatting`, `copy-format` |
| גופנים | `font-family`, `font-size`, `setFontFamily`, `setFontSize` |
| צבע | `text-color`, `highlight-color` |
| פסקה | `text-align`, `line-height`, `linked-style` |
| כיווניות | `direction-rtl`, `direction-ltr` |
| רשימות והזחה | `bullet-list`, `numbered-list`, `indent-increase`, `indent-decrease` |
| טבלאות | `table-insert`, `table-add-row-before/after`, `table-delete-row`, `table-add-column-before/after`, `table-delete-column`, `table-delete`, `table-merge-cells`, `table-split-cell`, `table-remove-borders` |
| מדיה וקישורים | `image`, `link`, `table-of-contents-insert` |
| סקירה | `acceptChange`, `rejectChange`, `acceptAllChanges`, `rejectAllChanges`, `track-changes-accept-selection`, `track-changes-reject-selection` |
| תצוגה | `zoom`, `zoom-fit-width`, `ruler`, `formatting-marks`, `document-mode`, `measurement-unit` |

לא זמין: `table-fix` (`unsupported`). פקודות ממשפחת הטבלאות תלויות בהקשר תא — אם ההקשר אינו
פתיר מה־state הציבורי הן נכשלות עם `table-context-unavailable`. הכפתורים האלה חייבים להיות
disabled כשאין תא נבחר, ולא להיכשל בשקט.

**כלל:** כל קריאת פקודה עוברת עטיפה שמתרגמת `reason` לשגיאה בעברית דרך `ui.showError` —
לעולם לא כשל שקט.

---

## 7. תכנית בדיקות

מסמכי הבדיקה נשמרים ב־`v2/docs/fixtures/`, וכל אחד נבדק בפתיחה, בעריכה, בייצוא ובפתיחה
מחדש של הקובץ המיוצא ב־Word אמיתי:

עברית מלאה RTL · עברית ואנגלית באותה פסקה · ניקוד וטעמים · הערות שוליים רבות ·
headers ו־footers · טבלאות מורכבות · תמונות · סגנונות Word · רשימות ממוספרות ורב־רמתיות ·
מעברי עמוד ומקטעים · הערות ומעקב שינויים · תוכן עניינים ושדות Word.

בכל פלטפורמה שאוצריא תומכת בה, ובמיוחד Windows/WebView2 — שם המגבלות הכי הדוקות.

---

## 8. מה לא נעשה בגרסה הזאת

- שיתופיות (collaboration) — דורשת שרת, ואין רשת בתוסף.
- ייצוא PDF — נבדק רק אחרי שה־DOCX יציב.
- Whiteboard וכל מודול שאינו נדרש לכתיבה תורנית.
