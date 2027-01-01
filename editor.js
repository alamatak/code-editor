/* محرر أكواد — ملف واحد، من غير مكتبات ولا طلبات خارجية (الرفع بس هو اللي بيخرج على النت) */
(function () {
'use strict';

var KEY = 'instinct-editor-v1';
var UPLOAD_URL = 'https://kids-upload.alamatak5.workers.dev/upload';
var EXT = { html:'html', htm:'html', css:'css', js:'js', mjs:'js', txt:'txt', md:'txt',
            json:'json', svg:'svg', png:'img', jpg:'img', jpeg:'img', gif:'img', webp:'img' };
var TYPE_LABEL = { html:'HTML', css:'CSS', js:'JS', txt:'نص', json:'JSON', svg:'SVG', img:'صورة' };
var NEW_BY_TYPE = { html:'.html', css:'.css', js:'.js', txt:'.txt', json:'.json', svg:'.svg' };

var $ = function (id) { return document.getElementById(id); };
var el = {
  app: $('app'), fileList: $('fileList'), activeName: $('activeName'), activeLang: $('activeLang'),
  ta: $('ta'), hl: $('hl'), gutter: $('gutter'), codeArea: $('codeArea'), estatus: $('estatus'),
  pv: $('pv'), pvErr: $('pvErr'), projSub: $('projSub'), toast: $('toast'),
  modal: $('modal'), mTitle: $('mTitle'), mHint: $('mHint'), mName: $('mName'),
  mType: $('mType'), mTypeWrap: $('mTypeWrap'), mOk: $('mOk'), mCancel: $('mCancel'),
  filePick: $('filePick'), folderPick: $('folderPick')
};

/* ---------------- state ---------------- */
var DEFAULT = [
  { name: 'index.html', content: '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n  <meta charset="utf-8">\n  <title>صفحتي</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>أهلاً يا سامح</h1>\n  <p>اكتب هنا وعدّل براحتك، والمعاينة هتتحدّث لوحدها.</p>\n  <a class="btn" href="#">دوس هنا</a>\n</body>\n</html>\n' },
  { name: 'style.css', content: 'body {\n  font-family: Tahoma, sans-serif;\n  background: #f4f7ff;\n  color: #101828;\n  padding: 24px;\n}\nh1 { color: #1d4ed8; }\n.btn {\n  display: inline-block;\n  padding: 10px 16px;\n  border-radius: 10px;\n  background: #1d4ed8;\n  color: #fff;\n  text-decoration: none;\n}\n' }
];
var state = { files: [], active: '' };
var saveTimer = null, pvTimer = null;

function langOf(name) {
  var ext = (name.split('.').pop() || '').toLowerCase();
  return EXT[ext] || 'txt';
}
function isText(lang) { return lang !== 'img'; }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function load() {
  var raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (raw) {
    try {
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.files) && d.files.length) {
        state.files = d.files.filter(function (f) { return f && typeof f.name === 'string'; })
          .map(function (f) { return { name: f.name, content: String(f.content == null ? '' : f.content) }; });
        state.active = d.active || state.files[0].name;
      }
    } catch (e) {}
  }
  if (!state.files.length) {
    state.files = DEFAULT.map(function (f) { return { name: f.name, content: f.content }; });
    state.active = 'index.html';
  }
  if (!byName(state.active)) state.active = state.files[0].name;
}

function byName(n) {
  for (var i = 0; i < state.files.length; i++) if (state.files[i].name === n) return state.files[i];
  return null;
}
function idxOf(n) {
  for (var i = 0; i < state.files.length; i++) if (state.files[i].name === n) return i;
  return -1;
}
function activeFile() { return byName(state.active) || state.files[0]; }

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
    try {
      localStorage.setItem(KEY, JSON.stringify({ files: state.files, active: state.active }));
      flash('اتحفظ');
    } catch (e) {
      toast('مش قادر أحفظ — يمكن المشروع كبر أوى على المتصفح');
    }
  }, 250);
}
function saveNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify({ files: state.files, active: state.active })); return true; }
  catch (e) { return false; }
}

/* ---------------- toast ---------------- */
var toastTimer = null;
function toast(html, ms) {
  el.toast.innerHTML = html;
  el.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.toast.classList.remove('on'); }, ms || 2600);
}
var flashTimer = null;
function flash(txt) {
  clearTimeout(flashTimer);
  el.estatus.innerHTML = '<span>' + esc(txt) + '</span><span class="r"></span>';
  flashTimer = setTimeout(function () { setStatus(); }, 1500);
}

/* ---------------- file list ---------------- */
function renderFiles() {
  el.fileList.innerHTML = '';
  state.files.forEach(function (f) {
    var lang = langOf(f.name);
    var li = document.createElement('li');
    if (f.name === state.active) li.className = 'on';
    li.setAttribute('role', 'button');
    li.tabIndex = 0;
    var nm = document.createElement('span');
    nm.className = 'fname'; nm.textContent = f.name; nm.title = f.name;
    var b = document.createElement('span');
    b.className = 'badge ' + lang; b.textContent = TYPE_LABEL[lang] || 'نص';
    var x = document.createElement('button');
    x.className = 'x'; x.type = 'button'; x.title = 'امسح الملف'; x.textContent = '×';
    x.addEventListener('click', function (ev) { ev.stopPropagation(); askDelete(f.name); });
    li.appendChild(b); li.appendChild(nm); li.appendChild(x);
    li.addEventListener('click', function () { openFile(f.name); });
    li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openFile(f.name); } });
    el.fileList.appendChild(li);
  });
  var n = state.files.length;
  el.projSub.textContent = n + (n === 1 ? ' ملف' : ' ملفات') + ' · محفوظ على الجهاز';
}

function openFile(name) {
  if (!byName(name)) return;
  state.active = name;
  var f = activeFile();
  el.activeName.textContent = f.name;
  var lang = langOf(f.name);
  el.activeLang.textContent = TYPE_LABEL[lang] || 'نص';
  el.ta.value = f.content;
  el.ta.readOnly = !isText(lang);
  el.ta.style.display = isText(lang) ? '' : 'none';
  el.hl.style.display = isText(lang) ? '' : 'none';
  el.gutter.style.display = isText(lang) ? '' : 'none';
  if (!isText(lang)) {
    el.ta.value = '';
    el.hl.innerHTML = '<span class="t-com">' + esc('[' + f.name + '] ملف صورة — بيتحسب في المعاينة وفي التحميل، ومفيش كود يتعدّل هنا.') + '</span>';
    el.gutter.innerHTML = '';
  } else {
    paint();
  }
  renderFiles();
  save();
  if (window.matchMedia('(max-width:900px)').matches) setPane('code');
}

/* ---------------- editor ---------------- */
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

var RE = {
  html: /(<!--[\s\S]*?-->)|(<!DOCTYPE[^>]*>)|(<\/?)([A-Za-z][\w:-]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_:][-\w:.]*)(?==)|(=)/g,
  css: /(\/\*[\s\S]*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(@[-\w]+)|(#[0-9a-fA-F]{3,8}\b)|([-\w]+)(?=\s*:)|([.#][-\w]+)|([{}();:,])/g,
  js: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b(?:var|let|const|function|return|if|else|for|while|do|new|class|this|true|false|null|undefined|try|catch|finally|switch|case|break|continue|typeof|instanceof|in|of|async|await|import|export|from|default|throw|delete|extends|super|yield|void|static|get|set)\b)|(\b\d+(?:\.\d+)?\b)/g,
  json: /("(?:[^"\\]|\\.)*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)/g
};

function highlight(text, lang) {
  if (lang === 'txt' || lang === 'svg' || lang === 'img') return esc(text);
  if (lang === 'json') {
    return text.replace(RE.json, function (m, str, colon, kw, num) {
      if (str) return '<span class="t-str">' + esc(str) + '</span>' + (colon ? '<span class="t-pun">' + esc(colon) + '</span>' : '');
      if (kw) return '<span class="t-key">' + esc(kw) + '</span>';
      if (num) return '<span class="t-num">' + esc(num) + '</span>';
      return esc(m);
    });
  }
  var re = RE[lang] || RE.js;
  re.lastIndex = 0;
  var out = '', last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out += esc(text.slice(last, m.index));
    if (lang === 'html') {
      if (m[1]) out += '<span class="t-com">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="t-at">' + esc(m[2]) + '</span>';
      else if (m[3] !== undefined && m[4]) out += '<span class="t-pun">' + esc(m[3]) + '</span><span class="t-tag">' + esc(m[4]) + '</span>';
      else if (m[5]) out += '<span class="t-str">' + esc(m[5]) + '</span>';
      else if (m[6]) out += '<span class="t-att">' + esc(m[6]) + '</span>';
      else if (m[7]) out += '<span class="t-pun">' + esc(m[7]) + '</span>';
      else out += esc(m[0]);
    } else if (lang === 'css') {
      if (m[1]) out += '<span class="t-com">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="t-str">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="t-at">' + esc(m[3]) + '</span>';
      else if (m[4]) out += '<span class="t-num">' + esc(m[4]) + '</span>';
      else if (m[5]) out += '<span class="t-prop">' + esc(m[5]) + '</span>';
      else if (m[6]) out += '<span class="t-sel">' + esc(m[6]) + '</span>';
      else if (m[7]) out += '<span class="t-pun">' + esc(m[7]) + '</span>';
      else out += esc(m[0]);
    } else {
      if (m[1]) out += '<span class="t-com">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="t-str">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="t-key">' + esc(m[3]) + '</span>';
      else if (m[4]) out += '<span class="t-num">' + esc(m[4]) + '</span>';
      else out += esc(m[0]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out += esc(text.slice(last));
  return out;
}

function paint() {
  var f = activeFile();
  if (!f) return;
  var lang = langOf(f.name);
  if (!isText(lang)) return;
  var text = el.ta.value;
  el.hl.innerHTML = highlight(text, lang) + '\n';
  var lines = text.split('\n').length;
  var g = '';
  for (var i = 1; i <= lines; i++) g += '<div>' + i + '</div>';
  el.gutter.innerHTML = g;
  setStatus();
  syncScroll();
}

function syncScroll() {
  el.hl.scrollTop = el.ta.scrollTop;
  el.hl.scrollLeft = el.ta.scrollLeft;
  el.gutter.scrollTop = el.ta.scrollTop;
}

function setStatus() {
  var f = activeFile();
  if (!f) return;
  var text = isText(langOf(f.name)) ? el.ta.value : '';
  var lines = text ? text.split('\n').length : 0;
  var chars = text.length;
  el.estatus.innerHTML = '<span>محفوظ على الجهاز</span><span class="r">' + lines + ' سطر · ' + chars + ' حرف</span>';
}

function onInput() {
  var f = activeFile();
  if (!f) return;
  f.content = el.ta.value;
  paint();
  save();
  schedulePreview();
}

el.ta.addEventListener('input', onInput);
el.ta.addEventListener('scroll', syncScroll);

el.ta.addEventListener('keydown', function (ev) {
  var ta = el.ta;
  if (ev.key === 'Tab') {
    ev.preventDefault();
    var s = ta.selectionStart, e2 = ta.selectionEnd;
    if (s === e2 && !ev.shiftKey) {
      insert('  ');
    } else {
      var val = ta.value;
      var lineStart = val.lastIndexOf('\n', s - 1) + 1;
      var block = val.slice(lineStart, e2);
      var out = block.split('\n').map(function (l) {
        return ev.shiftKey ? l.replace(/^ {1,2}/, '') : '  ' + l;
      }).join('\n');
      ta.setRangeText(out, lineStart, e2, 'select');
      onInput();
    }
    return;
  }
  if (ev.key === 'Enter') {
    var v = ta.value, p = ta.selectionStart;
    var ls = v.lastIndexOf('\n', p - 1) + 1;
    var line = v.slice(ls, p);
    var ind = (line.match(/^[ \t]*/) || [''])[0];
    var before = v.charAt(p - 1), after = v.charAt(p);
    var extra = (before === '{' || before === '>' ) ? '  ' : '';
    ev.preventDefault();
    var ins = '\n' + ind + extra;
    if (extra && (after === '}' || after === '<')) {
      ta.setRangeText(ins + '\n' + ind, p, p, 'end');
      ta.selectionStart = ta.selectionEnd = p + ins.length;
    } else {
      ta.setRangeText(ins, p, p, 'end');
    }
    onInput();
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && (ev.key === 's' || ev.key === 'S')) {
    ev.preventDefault();
    saveNow() ? flash('اتحفظ على الجهاز') : toast('مش قادر أحفظ');
  }
});

function insert(txt) {
  var ta = el.ta;
  ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end');
  onInput();
}

/* ---------------- modal ---------------- */
var modalCb = null;
function openModal(opts) {
  el.mTitle.textContent = opts.title;
  el.mHint.innerHTML = opts.hint || '';
  el.mName.value = opts.value || '';
  el.mName.parentNode.style.display = (opts.showName === false) ? 'none' : '';
  el.mTypeWrap.style.display = opts.type ? '' : 'none';
  if (opts.type) el.mType.value = opts.type;
  el.mOk.textContent = opts.ok || 'تم';
  el.mCancel.textContent = opts.cancel || 'إلغاء';
  modalCb = opts.onOk;
  el.modal.hidden = false;
  setTimeout(function () { el.mName.focus(); el.mName.select(); }, 30);
}
function closeModal() { el.modal.hidden = true; modalCb = null; }
el.mCancel.addEventListener('click', closeModal);
el.modal.addEventListener('click', function (ev) { if (ev.target === el.modal) closeModal(); });
el.mOk.addEventListener('click', function () {
  var v = el.mName.value.trim();
  var t = el.mType.value;
  var cb = modalCb;
  if (!v && cb && cb.needsName !== false) { el.mName.focus(); return; }
  closeModal();
  if (cb) cb(v, t);
});
el.mName.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); el.mOk.click(); } });
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && !el.modal.hidden) closeModal();
});

/* ---------------- file operations ---------------- */
function uniqueName(name) {
  if (!byName(name)) return name;
  var dot = name.lastIndexOf('.');
  var base = dot > 0 ? name.slice(0, dot) : name;
  var ext = dot > 0 ? name.slice(dot) : '';
  var i = 2;
  while (byName(base + '-' + i + ext)) i++;
  return base + '-' + i + ext;
}

function askNew() {
  var n = 1, nm;
  do { nm = 'file-' + n + '.txt'; n++; } while (byName(nm));
  openModal({
    title: 'ملف جديد', hint: 'اكتب اسم الملف بالامتداد. النوع بيتحدد من الامتداد، وتقدر تغيّره من القايمة.',
    value: nm, type: 'txt', ok: 'اعمله',
    onOk: function (name, type) {
      if (!name) return;
      if (!/\.[a-z0-9]+$/i.test(name)) name += NEW_BY_TYPE[type] || '.txt';
      var lang = langOf(name);
      if (lang === 'img') { toast('الصور بتتضاف من «افتح من جهازك»'); return; }
      name = uniqueName(name);
      state.files.push({ name: name, content: '' });
      state.active = name;
      renderFiles(); openFile(name); schedulePreview(true);
      el.ta.focus();
      toast('اتعمل «' + esc(name) + '»');
    }
  });
}

function askRename() {
  var f = activeFile();
  if (!f) return;
  openModal({
    title: 'غيّر اسم الملف', value: f.name, ok: 'غيّر',
    onOk: function (name) {
      name = name.trim();
      if (!name || name === f.name) return;
      if (byName(name)) { toast('فيه ملف بالاسم ده'); return; }
      f.name = name;
      state.active = name;
      renderFiles(); openFile(name); schedulePreview(true);
    }
  });
}

function askDelete(name) {
  var f = byName(name);
  if (!f) return;
  if (state.files.length === 1) { toast('لازم يفضل ملف واحد على الأقل'); return; }
  openModal({
    title: 'تمسح «' + f.name + '»؟', hint: 'مش هينفع ترجّعه بعد كده.', value: f.name,
    ok: 'امسح', cancel: 'لا', showName: false,
    onOk: function () {
      var i = idxOf(f.name);
      state.files.splice(i, 1);
      if (state.active === f.name) state.active = state.files[clamp(i, 0, state.files.length - 1)].name;
      renderFiles(); openFile(state.active); schedulePreview(true);
      toast('اتمسح');
    }
  });
}

function askReset() {
  openModal({
    title: 'نبدأ من الأول؟', hint: 'كل ملفات المشروع اللي على الجهاز هتتمسح ويرجع المشروع التجريبي.',
    value: '', ok: 'امسح وابدأ', cancel: 'لا', showName: false,
    onOk: function () {
      state.files = DEFAULT.map(function (f) { return { name: f.name, content: f.content }; });
      state.active = 'index.html';
      renderFiles(); openFile('index.html'); schedulePreview(true); saveNow();
      toast('بدأنا من جديد');
    }
  });
}

/* ---------------- preview ---------------- */
var REPORTER = '<script>(function(){function send(t){try{parent.postMessage({__edErr:String(t)},"*")}catch(e){}}' +
  'window.onerror=function(m,s,l){send(m+"  ("+String(s||"").split("/").pop()+":"+l+")")};' +
  'window.addEventListener("unhandledrejection",function(e){var r=e.reason;send("Promise: "+((r&&r.message)||r))});' +
  'var ce=console.error;console.error=function(){send(Array.prototype.join.call(arguments," "));ce.apply(console,arguments)};' +
  '})();<\/script>';

function findRef(ref) {
  var clean = String(ref).split('#')[0].split('?')[0].replace(/^\.?\//, '');
  var base = clean.split('/').pop();
  return byName(clean) || byName(base) || null;
}

function buildDoc() {
  var htmlFile = byName('index.html');
  if (!htmlFile) {
    for (var i = 0; i < state.files.length; i++) if (langOf(state.files[i].name) === 'html') { htmlFile = state.files[i]; break; }
  }
  var css = state.files.filter(function (f) { return langOf(f.name) === 'css'; });
  var js = state.files.filter(function (f) { return langOf(f.name) === 'js'; });
  if (!htmlFile) {
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>' +
      'body{font-family:Tahoma,sans-serif;background:#0b1220;color:#cfd9f2;display:grid;place-items:center;height:100vh;margin:0;text-align:center;padding:20px}' +
      'b{color:#6ee7b7}</style></head><body><div><p>مفيش ملف <b>HTML</b> في المشروع.</p>' +
      '<p>اعمل ملف جديد بامتداد <b>.html</b> عشان تشوف المعاينة.</p></div></body></html>';
  }
  var html = htmlFile.content;
  var usedCss = {}, usedJs = {};

  html = html.replace(/<link\b[^>]*>/gi, function (tag) {
    var m = /href\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (!m) return tag;
    var f = findRef(m[1]);
    if (!f || langOf(f.name) !== 'css') return tag;
    usedCss[f.name] = 1;
    return '<style data-file="' + f.name + '">\n' + f.content + '\n</style>';
  });

  html = html.replace(/<script\b([^>]*)>\s*<\/script>/gi, function (tag, attrs) {
    var m = /src\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (!m) return tag;
    var f = findRef(m[1]);
    if (!f || langOf(f.name) !== 'js') return tag;
    usedJs[f.name] = 1;
    return '<script data-file="' + f.name + '">\n' + f.content + '\n<\/script>';
  });

  var asset = function (ref) {
    var f = findRef(ref);
    return f && langOf(f.name) === 'img' ? f : null;
  };
  html = html.replace(/(src|href)\s*=\s*["']([^"']+)["']/gi, function (all, attr, ref) {
    var f = asset(ref);
    return f ? attr + '="' + f.content + '"' : all;
  });
  css.forEach(function (f) {
    f.content = f.content.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g, function (all, ref) {
      var a = asset(ref);
      return a ? 'url("' + a.content + '")' : all;
    });
  });

  var extraCss = css.filter(function (f) { return !usedCss[f.name]; })
    .map(function (f) { return '<style data-file="' + f.name + '">\n' + f.content + '\n</style>'; }).join('\n');
  var extraJs = js.filter(function (f) { return !usedJs[f.name]; })
    .map(function (f) { return '<script data-file="' + f.name + '">\n' + f.content + '\n<\/script>'; }).join('\n');

  if (extraCss) {
    if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, extraCss + '\n</head>');
    else html = extraCss + html;
  }
  if (extraJs) {
    if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, extraJs + '\n</body>');
    else html = html + extraJs;
  }
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, function (m) { return m + REPORTER; });
  else html = REPORTER + html;
  return html;
}

function previewNow() {
  clearTimeout(pvTimer);
  el.pvErr.hidden = true;
  el.pvErr.textContent = '';
  try { el.pv.srcdoc = buildDoc(); }
  catch (e) { el.pvErr.hidden = false; el.pvErr.textContent = 'المعاينة وقعت: ' + e.message; }
}
function schedulePreview(now) {
  clearTimeout(pvTimer);
  pvTimer = setTimeout(previewNow, now ? 0 : 550);
}

window.addEventListener('message', function (ev) {
  var d = ev.data;
  if (!d || typeof d !== 'object') return;
  if (d.__edErr) {
    el.pvErr.hidden = false;
    el.pvErr.innerHTML = '<b>خطأ في الصفحة</b>';
    el.pvErr.appendChild(document.createTextNode(String(d.__edErr).slice(0, 600)));
  }
  if (d.type === 'editor:name' && typeof d.name === 'string') { window.__EDITOR_NAME = d.name.trim(); }
  if (d.type === 'editor:embed') setEmbed(d.on !== false);
});

/* ---------------- download ---------------- */
function saveBlob(blob, name) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
}

function downloadFile() {
  var f = activeFile();
  if (!f) return;
  if (langOf(f.name) === 'img') {
    var a = document.createElement('a');
    a.href = f.content; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    return;
  }
  saveBlob(new Blob([f.content], { type: 'text/plain;charset=utf-8' }), f.name);
  toast('نزل «' + esc(f.name) + '»');
}

/* ---- zip (store, no compression) ---- */
var CRC_TABLE = (function () {
  var t = new Uint32Array(256);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  var c = 0xFFFFFFFF;
  for (var i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function u16(n) { return [n & 255, (n >>> 8) & 255]; }
function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
function dataUrlBytes(d) {
  var s = String(d).split(',')[1] || '';
  var bin = atob(s), arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}
function zipFiles(entries) {
  var enc = new TextEncoder();
  var now = new Date();
  var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  var dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
  var parts = [], central = [], offset = 0;
  entries.forEach(function (e) {
    var nameBytes = enc.encode(e.name);
    var data = e.data;
    var crc = crc32(data);
    var head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0));
    parts.push(new Uint8Array(head), nameBytes, data);
    central.push({ name: nameBytes, crc: crc, size: data.length, offset: offset });
    offset += head.length + nameBytes.length + data.length;
  });
  var cdStart = offset, cdSize = 0;
  var cdParts = [];
  central.forEach(function (c) {
    var rec = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.offset));
    cdParts.push(new Uint8Array(rec), c.name);
    cdSize += rec.length + c.name.length;
  });
  var eocd = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length),
    u32(cdSize), u32(cdStart), u16(0)));
  return new Blob(parts.concat(cdParts, [eocd]), { type: 'application/zip' });
}

function downloadZip() {
  var enc = new TextEncoder();
  var entries = state.files.map(function (f) {
    var isImg = langOf(f.name) === 'img';
    return { name: f.name, data: isImg ? dataUrlBytes(f.content) : enc.encode(f.content) };
  });
  if (!entries.length) return;
  saveBlob(zipFiles(entries), 'project.zip');
  toast('نزل المشروع كله — ' + entries.length + ' ملف في zip');
}

/* ---------------- open from machine ---------------- */
function baseName(p) { return String(p).split('/').pop().split('\\').pop(); }

function handleFiles(list) {
  var files = Array.prototype.slice.call(list || []);
  if (!files.length) return;
  var added = 0, skipped = 0, pending = files.length;
  files.forEach(function (file) {
    var name = baseName(file.name);
    var lang = langOf(name);
    if (name.charAt(0) === '.') { skipped++; pending--; return; }
    var fr = new FileReader();
    fr.onload = function () {
      var content = String(fr.result || '');
      if (lang === 'img' && content.length > 3.5e6) { skipped++; done(); return; }
      if (lang !== 'img' && content.length > 2e6) { skipped++; done(); return; }
      name = uniqueName(name);
      state.files.push({ name: name, content: content });
      added++;
      done();
    };
    fr.onerror = function () { skipped++; done(); };
    if (lang === 'img') fr.readAsDataURL(file); else fr.readAsText(file);
  });
  function done() {
    if (--pending > 0) return;
    if (added) {
      var last = state.files[state.files.length - 1].name;
      renderFiles(); openFile(last); schedulePreview(true); saveNow();
    }
    toast(added ? ('اتضاف ' + added + ' ملف' + (skipped ? ' · اتجاهل ' + skipped : ''))
                : 'مفيش ملفات اتضافت');
    el.filePick.value = ''; el.folderPick.value = '';
  }
}

/* ---------------- upload ---------------- */
function projectForUpload() {
  var htmlFile = byName('index.html');
  if (!htmlFile) {
    for (var i = 0; i < state.files.length; i++) if (langOf(state.files[i].name) === 'html') { htmlFile = state.files[i]; break; }
  }
  if (!htmlFile) return null;
  var css = state.files.filter(function (f) { return langOf(f.name) === 'css'; })
    .map(function (f) { return '/* ' + f.name + ' */\n' + f.content; }).join('\n\n');
  return { html: htmlFile.content, css: css };
}

function askName(cb) {
  openModal({
    title: 'اسمك إيه؟', hint: 'بينزل مع الصفحة عشان نعرف صفحة مين.',
    value: '', ok: 'يلا',
    onOk: function (v) { if (v) cb(v); }
  });
}

function doUpload(name) {
  var p = projectForUpload();
  if (!p) { toast('مفيش ملف HTML ترفعه'); return; }
  var btn = $('btnUpload');
  btn.disabled = true; btn.textContent = 'بيرفع...';
  fetch(UPLOAD_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name, html: p.html, css: p.css })
  }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (d) {
    if (!d || !d.ok || !d.url) throw new Error('رد غير متوقع');
    var url = String(d.url);
    toast('اترفعت ✓ الصفحة بتفتح بعد حوالي 40 ثانية:<br><a href="' + url + '" target="_blank" rel="noopener">' + esc(url) + '</a>', 16000);
  }).catch(function (e) {
    toast('الرفع ماحصلش: ' + esc(e.message || 'مشكلة في النت') + ' — جرّب تاني', 5000);
  }).then(function () {
    btn.disabled = false; btn.textContent = 'ارفع';
  });
}

function upload() {
  var name = (window.__EDITOR_NAME || '').trim();
  if (!name) {
    try { name = (localStorage.getItem('instinct-editor-name') || '').trim(); } catch (e) {}
  }
  if (!name) { askName(function (v) { try { localStorage.setItem('instinct-editor-name', v); } catch (e) {} doUpload(v); }); return; }
  doUpload(name);
}

/* ---------------- layout ---------------- */
function setPane(which) {
  ['files', 'code', 'preview'].forEach(function (p) {
    var pane = { files: $('paneFiles'), code: $('paneCode'), preview: $('panePreview') }[p];
    pane.classList.toggle('show', p === which);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.mt'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-pane') === which);
  });
  if (which === 'code') setTimeout(function () { el.ta.focus(); }, 60);
}

/* ---------------- wiring ---------------- */
$('btnAdd').addEventListener('click', askNew);
$('btnRename').addEventListener('click', askRename);
$('btnDelete').addEventListener('click', function () { askDelete(state.active); });
$('btnSaveFile').addEventListener('click', downloadFile);
$('btnZip').addEventListener('click', downloadZip);
$('btnOpen').addEventListener('click', function () { el.filePick.click(); });
$('btnOpen2').addEventListener('click', function () { el.filePick.click(); });
$('btnOpenFolder').addEventListener('click', function () { el.folderPick.click(); });
$('btnReset').addEventListener('click', askReset);
$('btnRefresh').addEventListener('click', function () { previewNow(); flash('المعاينة اتحدّثت'); });
$('btnUpload').addEventListener('click', upload);
el.filePick.addEventListener('change', function () { handleFiles(this.files); });
el.folderPick.addEventListener('change', function () { handleFiles(this.files); });
$('btnFull').addEventListener('click', function () { el.app.classList.add('full'); previewNow(); });
$('btnExitFull').addEventListener('click', function () { el.app.classList.remove('full'); });
Array.prototype.forEach.call(document.querySelectorAll('.mt'), function (b) {
  b.addEventListener('click', function () { setPane(b.getAttribute('data-pane')); });
});

/* drag & drop files anywhere on the editor */
['dragover', 'drop'].forEach(function (t) {
  document.addEventListener(t, function (ev) { ev.preventDefault(); });
});
document.addEventListener('drop', function (ev) {
  if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) handleFiles(ev.dataTransfer.files);
});

window.addEventListener('beforeunload', function () { saveNow(); });

/* ---------------- embed ---------------- */
function setEmbed(on) {
  el.app.classList.toggle('embed', !!on);
  if (on && window.matchMedia('(max-width:900px)').matches) setPane('code');
}

/* ---------------- boot ---------------- */
load();
renderFiles();
openFile(state.active);
previewNow();
if (window.matchMedia('(max-width:900px)').matches) setPane('code');

if (/[?&]embed=1\b/.test(location.search)) setEmbed(true);

if ('serviceWorker' in navigator && window.top === window.self && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(function () {});
}

window.EditorModule = {
  highlight: highlight,
  setEmbed: setEmbed,
  setName: function (n) { window.__EDITOR_NAME = String(n || '').trim(); },
  upload: upload,
  getFiles: function () { return state.files.map(function (f) { return { name: f.name, content: f.content }; }); }
};
})();
