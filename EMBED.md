# محرر أكواد — وحدة جاهزة

فولدر فيه ٦ ملفات، من غير أي مكتبة أو طلب خارجي (الرفع بس هو اللي بيخرج على النت).

```
index.html            الصفحة (RTL، عربي، أسود زي باقي حاجاته)
editor.css            التنسيق
editor.js             كل المنطق: ملفات، معاينة، تحميل، zip، رفع
sw.js                 كاش أوفلاين للموقع المستقل (بيتسجّل لوحده بس لما الصفحة تكون لوحدها، مش جوه iframe)
manifest.webmanifest  عشان يتحمّل كتطبيق
icon.svg              الأيقونة
```

## ١) كموقع لوحده
ارفع الملفات في روت ريبو وخلّي GitHub Pages يخدم `main /`. العنوان:
`https://alamatak.github.io/code-editor/`

## ٢) جوه تطبيق الأطفال (أبسط طريقة)
1. انسخ الفولدر كله جوه ريبو التطبيق باسم `editor/` (مثلًا `kids-pages/editor/`).
2. زوّد المسارات دي في لستة الكاش بتاعة السيرفس وركر بتاع التطبيق:
   `editor/index.html`, `editor/editor.css`, `editor/editor.js`, `editor/icon.svg`, `editor/manifest.webmanifest`.
   ملف `editor/sw.js` مش محتاجه جوه التطبيق (سيب السيرفس وركر بتاع التطبيق هو اللي بيكاش).
3. زر «محرر أكواد» في التطبيق يفتح صفحة `editor/index.html` — إما كصفحة كاملة، أو جوه iframe:

```html
<iframe id="ed" src="editor/index.html?embed=1" style="width:100%;height:100%;border:0"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads"></iframe>
```

`?embed=1` بيشيل هيدر المحرر (الاسم واللوجو) عشان مايبقاش فيه هيدرين فوق بعض.
أزرار الشغل (افتح من جهازك / نزّل المشروع / ارفع) بتفضل في شريط رفيع فوق.
وبديلها من الـ postMessage: `{type:'editor:embed', on:true}` أو `EditorModule.setEmbed(true)`.

## ٣) تمرير اسم الطفل (عشان زر «ارفع»)
اسم الطفل بيتاخد من أول واحد من دول:
1. `postMessage` من صفحة التطبيق:
   ```js
   document.getElementById('ed').contentWindow.postMessage({ type:'editor:name', name:'يوسف' }, '*');
   ```
2. باراميتر في اللينك: `editor/index.html?name=يوسف`
3. لو مالوش، المحرر بيسأل الطفل ويكتب اسمه.

## ٤) الرفع
`POST https://kids-upload.alamatak5.workers.dev/upload` بجسم
`{"name":"<اسم الطفل>","html":"<ملف HTML>","css":"<ملف/ملفات CSS مدموجة>"}`
والرد `{"ok":true,"url":"..."}`. المحرر بياخد `index.html` (أو أول ملف HTML) وكل ملفات CSS،
وبيعرض اللينك مع ملاحظة إن الصفحة بتفتح بعد حوالي ٤٠ ثانية.

## ٥) المشروع الافتراضي
HTML و CSS بس (index.html + style.css) — من غير JavaScript، عشان الطفل أول حاجة يشوفها تبقى صفحة HTML.
JavaScript مدعوم كملف عادي لو حب يضيفه.

## ٦) التخزين
كل المشروع في `localStorage` تحت المفتاح `instinct-editor-v1`، واسم الطفل تحت `instinct-editor-name`.
