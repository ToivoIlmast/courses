'use strict';
const C = window.COURSE, $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const shuffle = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plain = s => s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
const LV = {
  'A1.1': ['Хельсинки', 'Первые шаги: познакомиться, назвать время, рассказать о семье'],
  'A1.2': ['Тампере', 'Быт: кафе, дом, распорядок дня, дорога'],
  'A1.3': ['Ювяскюля', 'Самостоятельность: магазин, врач, погода, рассказ о прошлом'],
  'A2.1': ['Оулу', 'Общение: гости, работа, квартира, планы'],
  'A2.2': ['Рованиеми', 'Уверенность: ведомства, мнения, новости, живая речь']};
const STEPS = [['words', 'Слова'], ['dialog', 'Диалог'], ['theory', 'Теория'], ['practice', 'Практика'], ['listen', 'Аудирование'], ['write', 'Письмо'], ['finish', 'Итог']];
const I = {
  say: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>',
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', x: '<svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  gear: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>'};

/* ---------- данные ---------- */
const WORDS = [];                                     // [fi, ru, пример, перевод, группа аудио, тема]
C.lessons.forEach(L => L.words.forEach(w => WORDS.push([...w, 'l' + String(L.id).padStart(2, 0), `Урок ${L.id}. ${L.ru}`])));
C.extra.forEach(g => g.w.forEach(w => WORDS.push([w[0], w[1], '', '', 'extra', g.t])));
const BY = new Map(); WORDS.forEach(w => { if (!BY.has(w[0])) BY.set(w[0], w); });
const UNIQ = [...BY.values()];
const grp = L => 'l' + String(L.id).padStart(2, 0);

/* ---------- прогресс ---------- */
const KEY = 'suomi-kurssi-1';
let S = {done: {}, best: {}, srs: {}, days: {}, draft: {}, size: 18, slow: 0};
try { S = {...S, ...JSON.parse(localStorage.getItem(KEY) || '{}')}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const day = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
const mark = () => { S.days[day()] = 1; save(); badge(); };
const step = (id, s) => { (S.done[id] ||= {})[s] = 1; mark(); };
const GAP = [0, 1, 3, 7, 16, 35, 90];
const grade = (fi, ok) => { if (!BY.has(fi)) return; const c = S.srs[fi] || [0, 0], b = ok ? Math.min(6, c[0] + 1) : Math.min(1, c[0]); S.srs[fi] = [b, day() + (ok ? GAP[b] : 0)]; };
const learn = list => { let n = 0; list.forEach(w => { if (!S.srs[w[0]]) { S.srs[w[0]] = [0, day()]; n++; } }); mark(); return n; };
const due = () => Object.entries(S.srs).filter(([f, c]) => c[1] <= day() && BY.has(f)).sort((a, b) => a[1][1] - b[1][1]).map(e => BY.get(e[0]));
const badge = () => { const n = due().length, b = $('#due'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; };
const size = () => document.documentElement.style.setProperty('--fs', S.size + 'px'); size();
const toast = t => { $('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); };
async function copy(t, msg = 'Скопировано. Теперь вставьте в сообщение') {
  try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); } catch {} a.remove(); }
  toast(msg);
}

/* ---------- звук: урок = один mp3 из склеенных клипов, у каждого клипа смещение и длина ---------- */
const au = new Audio(); let auUrl = null, auTok = 0; const full = new Map(), clips = new Map();
const load = g => { if (!full.has(g)) full.set(g, fetch(`audio/${g}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { full.get(g).buf = b; return b; }).catch(e => { full.delete(g); throw e; })); return full.get(g); };
const where = (t, g, v) => { t = plain(t); const k = v === 'B' ? 'B:' + t : t; for (const x of g ? [g, ...Object.keys(C.audio)] : Object.keys(C.audio)) { const p = C.audio[x]?.[k]; if (p) return [x, ...p]; } return v === 'B' ? where(t, g) : null; };
function play(t, g, v, btn, end) {
  const my = ++auTok, p = where(t, g, v); $('.say.on')?.classList.remove('on'); au.pause();
  if (!p) return end?.();
  const go = buf => {
    if (my !== auTok) return;
    if (auUrl) URL.revokeObjectURL(auUrl);
    au.src = auUrl = URL.createObjectURL(new Blob([buf], {type: 'audio/mpeg'}));
    au.playbackRate = au.defaultPlaybackRate = S.slow ? .72 : 1; au.preservesPitch = true;
    btn?.classList.add('on');
    au.onended = () => { btn?.classList.remove('on'); if (my === auTok) end?.(); };
    au.play().catch(() => btn?.classList.remove('on'));
  };
  const f = full.get(p[0]), cut = b => b.slice(p[1], p[1] + p[2]);
  if (f?.buf) return go(cut(f.buf));
  if (f) return f.then(b => go(cut(b))).catch(noSound);
  const ck = p[0] + p[1]; if (clips.has(ck)) return go(clips.get(ck));
  fetch(`audio/${p[0]}.mp3`, {headers: {Range: `bytes=${p[1]}-${p[1] + p[2] - 1}`}}).then(async r => {
    const b = await r.arrayBuffer(); if (r.status === 206) { clips.set(ck, b); go(b); } else if (r.ok) { const q = Promise.resolve(b); q.buf = b; full.set(p[0], q); go(cut(b)); } else throw 0;
  }).catch(noSound);
}
const noSound = () => toast('Не удалось загрузить звук. Проверьте интернет');
const stop = () => { auTok++; au.pause(); };
const say = (t, g = '', v = 'A') => `<button class="say" data-say="${esc(plain(t))}" data-g="${g}" data-v="${v}" aria-label="Прослушать: ${esc(plain(t))}">${I.say}</button>`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]'); if (b) return play(b.dataset.say, b.dataset.g, b.dataset.v, b.classList.contains('say') ? b : $('.say', b));
  if (e.target.closest('[data-slow]')) { S.slow = S.slow ? 0 : 1; save(); document.querySelectorAll('[data-slow]').forEach(x => x.textContent = slowT()); }
  const k = e.target.closest('[data-key]'); if (k) { const i = $(k.closest('[data-for]').dataset.for); const [a, z] = [i.selectionStart ?? i.value.length, i.selectionEnd ?? i.value.length]; i.setRangeText(k.dataset.key, a, z, 'end'); i.focus(); i.dispatchEvent(new Event('input')); }
});
document.addEventListener('mousedown', e => { if (e.target.closest('[data-key]')) e.preventDefault(); });
const slowT = () => S.slow ? 'Скорость: медленно' : 'Скорость: обычная';
const slowB = () => `<button class="btn alt" data-slow>${slowT()}</button>`;
const keys = id => `<div class="keys" data-for="${id}"><button type="button" data-key="ä">ä</button><button type="button" data-key="ö">ö</button></div>`;

/* ---------- проверка ответа ---------- */
const nrm = s => { s = s.toLowerCase().replace(/[’'`]/g, '').replace(/[^a-zäöåа-яё0-9]+/g, ' ').trim(); return s.includes(' ') ? s.replace(/^(min[äa]|sin[äa]|me|te) /, '') : s; };
const flat = s => s.replace(/ä/g, 'a').replace(/ö/g, 'o');
const lev = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; };
function check(v, ans) {
  const x = nrm(v), a = ans.map(nrm);
  if (a.includes(x)) return 'ok'; if (a.some(y => flat(y) === flat(x))) return 'dots';
  return x.length > 4 && a.some(y => lev(x, y) === 1) ? 'near' : 'no';
}

/* ---------- тренировка ---------- */
const filled = e => plain(e[2].replace(/\s*\([^)]*\)/g, '').replace('___', e[3][0]));
const fromEx = (e, g) => { const s = {k: e[1], q: e[2], a: e[3], why: e[4], g}; if (e[1] === 'c' || e[1] === 't') { const f = filled(e); if (where(f, g)) s.voice = f; } else s.voice = e[3][0]; return s; };
const others = (w, i, pool = UNIQ) => { const o = []; for (const x of shuffle(pool.filter(x => x[4] === w[4])).concat(shuffle(pool))) { if (x[0] !== w[0] && x[i] !== w[i] && !o.includes(x[i]) && x[0] !== '') o.push(x[i]); if (o.length === 3) break; } return o; };
const wEx = {
  fr: w => ({k: 'c', head: 'Что значит слово?', q: w[0], fi: 1, a: [w[1], ...others(w, 1)], voice: w[0], pre: 1, g: w[4], w: w[0]}),
  rf: w => ({k: 'c', head: 'Как это по-фински?', q: w[1], a: [w[0], ...others(w, 0)], ofi: 1, voice: w[0], g: w[4], w: w[0]}),
  ear: w => ({k: 'c', head: 'Послушайте и выберите перевод', ear: 1, q: '', a: [w[1], ...others(w, 1)], voice: w[0], pre: 1, g: w[4], w: w[0], show: w[0]}),
  ty: w => ({k: 't', head: 'Напишите по-фински', q: w[1], a: w[0].includes('?') ? [w[0]] : [w[0]], voice: w[0], g: w[4], w: w[0]})};
const dict = (fi, ru, g) => ({k: 't', head: 'Диктант: напишите, что слышите', ear: 1, q: '', a: [fi], voice: fi, pre: 1, g, why: ru});
const order = (ru, fi, g) => ({k: 'o', q: ru, a: [fi], voice: fi, g});
const HEAD = {c: 'Выберите ответ', t: 'Впишите пропуск', r: 'Переведите на финский', o: 'Соберите фразу'};

function session(title, items, exit, done) {
  document.body.classList.add('busy'); stop();
  const total = items.length, wrong = new Set(); let queue = [...items], good = 0, n = 0;
  const frame = h => { app.innerHTML = `<div class="top"><button id="quit" aria-label="Закончить">${I.x}</button><div class="bar"><i style="width:${n / total * 100}%"></i></div><b style="flex:none;padding:0 8px">${Math.min(n + 1, total)} / ${total}</b></div>${h}`; $('#quit').onclick = exit; scrollTo(0, 0); };
  function next() {
    if (!queue.length) return end();
    const it = queue[0]; let retry = false, over = false;
    const head = `<p class="kind">${it.again ? 'Ещё раз. ' : ''}${it.head || HEAD[it.k]}</p>` + (it.ear ? `<button class="bigsay" data-say="${esc(plain(it.voice))}" data-g="${it.g}" data-v="A" aria-label="Прослушать">${I.say}</button>` : `<p class="q" ${it.fi ? 'lang="fi"' : ''}>${esc(it.q).replace('___', '<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>')}</p>`);
    const finish = (ok, note = '') => {
      if (over) return; over = true;
      if (it.w) grade(it.w, ok && !it.again);
      if (ok) { if (!it.again) good++; } else wrong.add(it);
      queue.shift(); if (!ok && (it.again || 0) < 2) queue.splice(Math.min(3, queue.length), 0, {...it, again: (it.again || 0) + 1}); else n++;
      mark();
      const f = document.createElement('div'); f.className = 'fb ' + (ok ? 'r' : 'w'); f.setAttribute('role', 'status');
      const right = it.k === 'c' ? it.a[0] : it.a[0], showA = !ok || it.k === 'r' || note;
      f.innerHTML = `<b>${ok ? (note || ['Верно!', 'Oikein! Верно!', 'Hyvä! Отлично!'][Math.random() * 3 | 0]) : 'Пока нет. Это нормально'}</b>${showA ? `<p>Ответ: <b>${esc(right)}</b></p>` : ''}${it.show ? `<p lang="fi">${esc(it.show)}</p>` : ''}${it.k === 'r' && it.a.length > 1 ? `<p class="small">Можно и так: ${it.a.slice(1, 4).map(esc).join(' / ')}</p>` : ''}${it.why ? `<p>${esc(it.why)}</p>` : ''}${it.voice ? `<p class="row" style="align-items:center">${say(it.voice, it.g)}<span lang="fi" style="flex:1">${esc(it.voice)}</span></p>` : ''}<button class="btn" id="go">Дальше</button>`;
      app.append(f); $('#go').onclick = next; $('#chk')?.remove(); $('.keys')?.remove(); const inp = $('#ans'); if (inp) { inp.disabled = true; inp.blur(); }
      f.scrollIntoView({block: 'nearest', behavior: 'smooth'}); $('#go').focus({preventScroll: true}); if (it.voice && !it.pre) play(it.voice, it.g);
    };
    if (it.k === 'c') {
      frame(head + `<div class="opts" ${it.ofi ? 'lang="fi"' : ''}>${shuffle(it.a).map(o => `<button data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`);
      $('.opts').onclick = e => { const b = e.target.closest('button'); if (!b || over) return; const ok = b.dataset.o === it.a[0]; b.classList.add(ok ? 'r' : 'w'); if (!ok) [...$('.opts').children].find(x => x.dataset.o === it.a[0]).classList.add('r'); finish(ok); };
    } else if (it.k === 'o') {
      const words = it.a[0].replace(/ [–-] /g, ' ').split(' ').map(x => x.replace(/[.,!?]+$/, '')); let order = shuffle(words.map((w, i) => i)), put = [];
      if (order.join() === words.map((w, i) => i).join()) order.reverse();
      frame(head + '<div class="tiles a" lang="fi" aria-label="Ваша фраза"></div><div class="tiles b" lang="fi"></div><button class="btn" id="chk" disabled>Проверить</button>');
      const draw = () => { $('.tiles.a').innerHTML = put.map(i => `<button data-i="${i}">${esc(words[i])}</button>`).join(''); $('.tiles.b').innerHTML = order.filter(i => !put.includes(i)).map(i => `<button data-i="${i}">${esc(words[i])}</button>`).join(''); $('#chk').disabled = put.length < words.length; }; draw();
      document.querySelectorAll('.tiles').forEach(t => t.onclick = e => { const b = e.target.closest('button'); if (!b || over) return; const i = +b.dataset.i; put.includes(i) ? put = put.filter(x => x !== i) : put.push(i); draw(); });
      $('#chk').onclick = () => finish(put.map(i => words[i]).join(' ') === words.join(' '));
    } else {
      frame(head + `<form><input id="ans" lang="fi" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Ваш ответ" placeholder="Ваш ответ">${keys('#ans')}<p id="hint" class="soft" role="status"></p><button class="btn" id="chk">Проверить</button><button type="button" class="btn alt" id="idk">Не знаю, показать</button></form>`);
      const f = $('form'), i = $('#ans'); i.focus({preventScroll: true}); $('#idk').onclick = () => { $('#idk').remove(); finish(false); };
      f.onsubmit = e => { e.preventDefault(); if (over || !i.value.trim()) return; const r = check(i.value, it.a);
        if (r === 'near' && !retry) { retry = true; $('#hint').textContent = 'Почти! Одна буква не на месте. Попробуйте ещё раз.'; return i.focus(); }
        $('#idk').remove(); finish(r === 'ok' || r === 'dots', r === 'dots' ? 'Верно, но следите за точками: ä и ö' : ''); };
    }
    if (it.pre) play(it.voice, it.g, 'A', null);
  }
  function end() {
    const pc = Math.round(good / total * 100); done?.(pc);
    frame(`<h1>${esc(title)}</h1><p class="score">${pc}%</p><p>С первого раза: ${good} из ${total}.</p><p>${pc >= 85 ? 'Erinomaista! Отличный результат, можно идти дальше.' : pc >= 60 ? 'Hyvin menee! Хорошо идёт. Повторите завтра то, что не вышло.' : 'Вернитесь к теории и попробуйте снова. Ошибки помогают запомнить.'}</p>${wrong.size ? '<h3>На что обратить внимание</h3>' + [...wrong].slice(0, 12).map(w => `<div class="eg">${w.voice ? say(w.voice, w.g) : '<span></span>'}<span><span lang="fi">${esc(w.k === 'c' && w.voice ? w.voice : w.a[0])}</span><small>${esc(w.why || (w.k === 'c' ? w.a[0] : w.q))}</small></span></div>`).join('') : ''}<button class="btn" id="ok">Готово</button><button class="btn alt" id="re">Пройти ещё раз</button>`);
    $('.bar i').style.width = '100%'; $('.top b').textContent = ''; $('#ok').onclick = exit; $('#re').onclick = () => session(title, shuffle(items), exit, done);
  }
  next();
}

function pairs(L, exit) {
  document.body.classList.add('busy'); const sets = shuffle(L.words).slice(0, 18); let part = 0;
  (function round() {
    const ws = sets.slice(part * 6, part * 6 + 6); if (!ws.length) { step(L.id, 'pairs'); toast('Все пары собраны!'); return exit(); }
    const cells = (i, l) => shuffle(ws).map(w => `<button data-f="${esc(w[0])}" data-c="${i}" ${l}>${esc(w[i])}</button>`), a = cells(0, 'lang="fi"'), b = cells(1, '');
    app.innerHTML = `<div class="top"><button id="quit" aria-label="Закончить">${I.x}</button><b>Найдите пары, часть ${part + 1} из 3</b></div><p class="kind">Нажмите финское слово, потом его перевод</p><div class="pairs">${a.map((x, i) => x + b[i]).join('')}</div>`;
    $('#quit').onclick = exit; let sel = null, left = 6;
    $('.pairs').onclick = e => { const t = e.target.closest('button'); if (!t || t.classList.contains('r')) return; document.querySelectorAll('.pairs .w').forEach(x => x.classList.remove('w'));
      if (t.dataset.c === '0') play(t.dataset.f, grp(L));
      if (!sel || sel.dataset.c === t.dataset.c) { sel?.classList.remove('s'); sel = t; return t.classList.add('s'); }
      if (sel.dataset.f === t.dataset.f) { sel.classList.add('r'); t.classList.add('r'); if (!--left) { part++; setTimeout(round, 400); } } else { sel.classList.add('w'); t.classList.add('w'); }
      sel.classList.remove('s'); sel = null; };
  })();
}

function cards(ws, title, exit) {
  document.body.classList.add('busy'); let q = [...ws], n = 0; const total = q.length; learn(ws);
  (function show() {
    if (!q.length) { toast('Карточки пройдены. Слова добавлены в «Повторение»'); return exit(true); }
    const w = q[0]; app.innerHTML = `<div class="top"><button id="quit" aria-label="Закончить">${I.x}</button><div class="bar"><i style="width:${n / total * 100}%"></i></div><b style="flex:none;padding:0 8px">${n} / ${total}</b></div><p class="kind">${esc(title)}. Вспомните перевод, потом откройте карточку</p><button class="card" id="flip"><b lang="fi">${esc(w[0])}</b><span class="soft">Нажмите, чтобы открыть</span></button><div id="act">${slowB()}</div>`;
    $('#quit').onclick = () => exit(false); play(w[0], w[4]);
    $('#flip').onclick = () => { $('#flip').innerHTML = `<b lang="fi">${esc(w[0])}</b><span style="font-size:1.25rem">${esc(w[1])}</span>${w[2] ? `<span lang="fi">${esc(w[2])}</span><span class="soft">${esc(w[3])}</span>` : ''}`; play(w[2] || w[0], w[4]); $('#flip').onclick = () => play(w[2] || w[0], w[4]);
      $('#act').innerHTML = '<div class="row"><button class="btn alt" id="no">Ещё раз</button><button class="btn" id="yes">Помню</button></div>'; $('#no').onclick = () => { q.splice(4, 0, q[0]); q.shift(); show(); }; $('#yes').onclick = () => { q.shift(); n++; show(); }; };
  })();
}

/* ---------- экраны ---------- */
const ready = L => STEPS.filter(s => S.done[L.id]?.[s[0]]).length;
const HERO = () => {
  const tree = (x, y, h, c) => `<path fill="${c}" d="M${x} ${y - h}l${h * .16} ${h * .34}h-${h * .05}l${h * .13} ${h * .3}h-${h * .06}l${h * .13} ${h * .3}h-${h * .62}l${h * .13}-${h * .3}h-${h * .06}l${h * .13}-${h * .3}h-${h * .05}z"/>`;
  const row = (n, x0, dx, y, h, c) => [...Array(n)].map((_, i) => tree(x0 + i * dx + (i * 37 % 17), y, h + (i * 53 % 31), c)).join('');
  return `<svg viewBox="0 0 800 440" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c3059"/><stop offset=".62" stop-color="#2d73a8"/><stop offset="1" stop-color="#f3b9a6"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a94"/><stop offset=".35" stop-color="#3c79a6"/><stop offset="1" stop-color="#0c3059"/></linearGradient></defs>
  <rect width="800" height="330" fill="url(#g1)"/><path d="M0 268q120-44 250-20t260-14 290 10v60H0z" fill="#7d9dbb"/><path d="M0 286q160-30 330-10t470-8v50H0z" fill="#3f6b8f"/>${row(26, -10, 32, 306, 34, '#1d4a5c')}
  <rect y="302" width="800" height="140" fill="url(#g2)"/><g fill="#f6cdbd" opacity=".6"><rect x="250" y="318" width="210" height="3" rx="2"/><rect x="330" y="332" width="150" height="3" rx="2"/><rect x="230" y="348" width="120" height="3" rx="2"/></g>
  <path d="M440 330q120-34 360-24v134H520q-20-50-80-110z" fill="#eaf3fa"/><path d="M440 330q120-34 360-24v22q-200-6-330 26z" fill="#c4d9e8"/>${tree(520, 322, 120, '#0f3a40')}${tree(762, 330, 170, '#0f3a40')}
  <path d="M676 236q-12-16 0-28t-2-30" fill="none" stroke="#dbe8f2" stroke-width="7" stroke-linecap="round" opacity=".7"/><rect x="668" y="238" width="16" height="30" fill="#6b2430"/><path d="M572 284l66-46 74 46v64H572z" fill="#c8183f"/><path d="M638 238l74 46v64h-40v-86z" fill="#9c1232"/><path d="M560 288l78-56 88 56-6 9-82-52-72 52z" fill="#f5fafd"/><rect x="590" y="298" width="32" height="28" fill="#ffd98a" stroke="#fff" stroke-width="4"/><path d="M606 298v28M590 312h32" stroke="#fff" stroke-width="3"/><rect x="640" y="296" width="24" height="52" fill="#fff"/><rect x="644" y="300" width="16" height="48" fill="#5c1626"/>
  <path d="M590 356l-90 60h60l58-60z" fill="#ffd98a" opacity=".35"/><g fill="#8a5a3c"><path d="M470 352l-120 34v8l126-32z"/><rect x="372" y="384" width="6" height="26"/><rect x="418" y="372" width="6" height="26"/></g>${tree(60, 440, 190, '#0b2c38')}${tree(-8, 440, 240, '#092530')}${tree(130, 446, 120, '#0b2c38')}</svg>`;
};
function home() {
  const nx = C.lessons.find(L => ready(L) < STEPS.length) || C.lessons[0], ns = STEPS.find(s => !S.done[nx.id]?.[s[0]]) || STEPS[0], fresh = !Object.keys(S.done).length;
  const total = C.lessons.length * STEPS.length, dn = C.lessons.reduce((a, L) => a + ready(L), 0), known = Object.values(S.srs).filter(c => c[0] >= 3).length;
  app.innerHTML = `<header class="hero"><a class="gear" href="#options" aria-label="Настройки">${I.gear}</a>${HERO()}<div><h1>Финский<br>для жизни</h1><p>От «moi» до разговора с врачом, соседом и чиновником</p></div></header>
  <a class="next" href="#lesson-${nx.id}-${ns[0]}">${fresh ? 'Начать' : 'Продолжить'}<b>Урок ${nx.id}. ${nx.ru}</b>${ns[1]}</a>
  <section class="stats"><div><b>${Math.round(dn / total * 100)}%</b><span>курса пройдено</span></div><div><b>${known}</b><span>слов закрепилось из ${UNIQ.length}</span></div><div><b>${Object.keys(S.days).length}</b><span>дней с занятиями</span></div></section>
  ${fresh ? `<details><summary>Как заниматься</summary><p>20–30 минут в день лучше, чем три часа раз в неделю. Один урок рассчитан примерно на 4–6 дней.</p><ul><li>Начинайте с «Повторения»: слова возвращаются тогда, когда вот-вот забудутся.</li><li>Потом берите одну или две части урока.</li><li>Все фразы говорите вслух, даже если рядом никого нет.</li><li>Непонятно? Откройте «Помощник».</li></ul></details>` : ''}
  ${Object.entries(LV).map(([lv, [city, about]], li) => `<section class="leg"><h2>${lv} · ${city}</h2><p class="soft small" style="margin:0">${about}</p><ol>${C.lessons.filter(L => L.level === lv).map(L => { const r = ready(L); return `<li><a class="${r === STEPS.length ? 'full' : r ? 'part' : ''}" href="#lesson-${L.id}-words"><i>${L.id}</i><span><strong>${L.ru}</strong><small lang="fi" style="font-weight:400">${L.fi}</small></span><span class="pc">${r ? `${r}/${STEPS.length}` : ''}</span></a></li>`; }).join('')}<li><a class="exam ${S.best['x' + li] >= 70 ? 'full' : ''}" href="#exam-${li + 1}"><i>✓</i><span><strong>Проверка этапа ${lv}</strong><small>24 задания по всем темам этапа</small></span><span class="pc">${S.best['x' + li] != null ? S.best['x' + li] + '%' : ''}</span></a></li></ol></section>`).join('')}
  <p class="soft small">Голос синтезированный: для слов и фраз он разборчив, но живую речь слушайте ещё и по радио, например Yle Uutiset selkosuomeksi. Курс составлен с помощью ИИ и не проверялся преподавателем: если что-то расходится с учебником, верьте учебнику.</p>`;
}

function theory(L) {
  return L.theory.map((T, i) => `<section id="t${i}"><h2>${esc(T.h)}</h2>${T.b.map(b => {
    if (b[0] === 'p') return `<p>${md(b[1])}</p>`;
    if (b[0] === '+') return `<div class="eg">${say(b[1], grp(L))}<span><span lang="fi">${esc(b[1])}</span><small>${esc(b[2])}</small></span></div>`;
    if (b[0] === 'T') { const [h, ...r] = b[1]; return `<div class="scroll"><table><thead><tr>${h.map(c => `<th>${md(c)}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map(c => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
    const k = {'!': ['trap', 'Осторожно'], '?': ['tip', 'Подсказка'], '~': ['life', 'В жизни']}[b[0]]; return `<div class="${k[0]}"><b>${k[1]}</b>${md(b[1])}</div>`;
  }).join('')}</section>`).join('');
}

function lesson(id, st, sec) {
  const L = C.lessons[id - 1]; if (!L) return go('home'); const g = grp(L); load(g).catch(() => {});
  const si = STEPS.findIndex(s => s[0] === st), nx = STEPS[si + 1], back = () => go(`lesson-${id}-${st}`);
  const lines = p => p.lines.map(l => `<button class="ln ${l[0]}" data-say="${esc(plain(l[1]))}" data-g="${g}" data-v="${l[0]}"><i class="say">${I.say}</i><span><span lang="fi">${esc(l[1])}</span><small>${esc(l[2])}</small></span></button>`).join('');
  const body = {
    words: () => `<p>${L.words.length} слов. Послушайте каждое, повторите вслух, прочитайте пример. Потом закрепите карточками.</p><button class="btn" id="cards">Учить карточками</button>${slowB()}${L.words.map(w => `<div class="word">${say(w[0], g)}<div><b lang="fi">${esc(w[0])}</b> <span>${esc(w[1])}</span><p data-say="${esc(plain(w[2]))}" data-g="${g}" data-v="A"><span lang="fi">${esc(w[2])}</span><br><span class="soft">${esc(w[3])}</span></p></div></div>`).join('')}`,
    dialog: () => `<h2>${esc(L.dialog.t)}</h2><p>Сначала послушайте целиком. Потом читайте вместе с диктором. Потом возьмите роль: дойдёт очередь до вас, запись подождёт.</p><div class="row"><button class="btn" id="all">Слушать целиком</button><button class="btn alt" id="role">Моя роль: синий</button></div><div class="row" style="margin-top:10px">${slowB()}<button class="btn alt" id="tr">Скрыть перевод</button></div><div id="lines">${lines(L.dialog)}</div><div id="turn"></div>`,
    theory: () => `<ul class="small">${L.theory.map((T, i) => `<li><a href="#lesson-${id}-theory-${i + 1}">${esc(T.h)}</a></li>`).join('')}</ul>${theory(L)}`,
    practice: () => `<p>Идите сверху вниз: каждый следующий набор труднее. Ошибки вернутся в той же тренировке.</p><div class="sets">${sets(L).map((s, i) => { const b = S.best[`${id}-${s.id}`]; return `<button data-set="${i}"><b>${s.t}</b><em>${b != null ? (b === true ? '✓' : b + '%') : ''}</em><small>${s.d}</small></button>`; }).join('')}</div>`,
    listen: () => `<h2>${esc(L.listen.t)}</h2><p>Слушайте, не читая. Можно несколько раз. Ответьте на вопросы, после этого откроется текст.</p><button class="bigsay" id="all" aria-label="Слушать">${I.say}</button><div class="row">${slowB()}<button class="btn alt" id="stop">Остановить</button></div>${L.listen.q.map((q, i) => `<h3>${esc(q[0])}</h3><div class="opts" data-q="${i}">${shuffle(q[1]).map(o => `<button data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`).join('')}<div id="script" hidden><h2>Текст</h2>${lines(L.listen)}<button class="btn" id="dic">Диктант по этому тексту</button></div><button class="btn alt" id="open">Показать текст</button>`,
    write: () => `<h2>Задание</h2><p>${esc(L.write.task)}</p><h3>Проверьте себя</h3><ul>${L.write.check.map(c => `<li>${esc(c)}</li>`).join('')}</ul><textarea id="txt" lang="fi" autocapitalize="sentences" spellcheck="false" placeholder="Kirjoita tähän…" aria-label="Ваш текст">${esc(S.draft[id] || '')}</textarea>${keys('#txt')}<button class="btn" id="chkw">Проверить</button><div id="wr"></div>`,
    finish: () => `<h2>Идиомы урока</h2>${L.idioms.map(i => `<div class="eg" style="align-items:start">${say(i[0], g)}<span><span lang="fi" style="font-size:1.15rem">${esc(i[0])}</span><small>Дословно: ${esc(i[1])}</small>${esc(i[2])}</span></div><div class="eg">${say(i[3], g)}<span><span lang="fi">${esc(i[3])}</span><small>${esc(i[4])}</small></span></div>`).join('')}<h2>О Финляндии</h2><p>${esc(L.culture)}</p><h2>Теперь я умею</h2><ul>${L.goal.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>Если какой-то пункт вызывает сомнение, вернитесь к нему завтра.</p>`
  }[st];
  if (!body) return go(`lesson-${id}-words`);
  app.innerHTML = `<div class="top"><a href="#home" aria-label="К списку уроков">${I.back}</a><b>${id}. ${esc(L.ru)}</b></div><nav class="steps" aria-label="Части урока">${STEPS.map(s => `<a href="#lesson-${id}-${s[0]}" class="${S.done[id]?.[s[0]] ? 'ok' : ''}" ${s[0] === st ? 'aria-current="page"' : ''}>${s[1]}</a>`).join('')}</nav>
  ${st === 'words' ? `<h1>${esc(L.ru)}</h1><p class="soft">Вы научитесь: ${esc(L.goal.join('; '))}.</p>` : ''}${body()}<button class="btn" id="fin" style="margin-top:1.8em">${nx ? 'Готово, дальше: ' + nx[1].toLowerCase() : id < C.lessons.length ? 'Завершить урок' : 'Завершить курс'}</button>`;
  $('.steps [aria-current]').scrollIntoView({block: 'nearest', inline: 'center'});
  $('#fin').onclick = () => { if (st === 'words') learn(L.words); step(id, st); go(nx ? `lesson-${id}-${nx[0]}` : 'home'); if (!nx) toast(id < C.lessons.length ? 'Урок завершён. Hyvin tehty!' : 'Курс пройден. Onneksi olkoon! Поздравляем!'); };
  if (sec) $('#t' + (sec - 1))?.scrollIntoView();
  const el = $('#lines') || $('#script'), run = (p, i = 0, role) => { const l = p.lines[i]; if (!l) { $('#turn') && ($('#turn').innerHTML = ''); return; }
    const b = el.querySelectorAll('.ln')[i]; if (!b) return;
    if (role && l[0] === 'B') { b.classList.add('hide'); $('#turn').innerHTML = '<div class="fb n"><p>Ваша реплика. Скажите её вслух, потом проверьте.</p><button class="btn" id="mine">Готово, проверить</button></div>'; b.scrollIntoView({block: 'center', behavior: 'smooth'}); $('#mine').onclick = () => { b.classList.remove('hide'); $('#turn').innerHTML = ''; play(l[1], g, l[0], $('.say', b), () => run(p, i + 1, role)); }; return; }
    if (!el.hidden && st === 'dialog') b.scrollIntoView({block: 'nearest', behavior: 'smooth'}); play(l[1], g, l[0], $('.say', b), () => run(p, i + 1, role)); };
  if (st === 'words') $('#cards').onclick = () => cards(L.words.map(w => BY.get(w[0])), 'Урок ' + id, full => { if (full) step(id, 'words'); back(); });
  if (st === 'dialog') { $('#all').onclick = () => run(L.dialog); $('#role').onclick = () => { $('#lines').querySelectorAll('.B').forEach(b => b.classList.add('hide')); run(L.dialog, 0, 1); }; $('#tr').onclick = e => { e.target.textContent = $('#lines').classList.toggle('notr') ? 'Показать перевод' : 'Скрыть перевод'; }; }
  if (st === 'practice') $('.sets').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = sets(L)[b.dataset.set]; if (s.id === 'p') return pairs(L, () => { if (S.done[id]?.pairs) S.best[`${id}-p`] = true; save(); back(); }); session(s.t, s.make(), back, pc => { const k = `${id}-${s.id}`; S.best[k] = Math.max(S.best[k] || 0, pc); save(); }); };
  if (st === 'listen') { let left = L.listen.q.length; const open = () => { $('#script').hidden = false; $('#open')?.remove(); };
    $('#all').onclick = () => run(L.listen); $('#stop').onclick = stop; $('#open').onclick = open;
    document.querySelectorAll('.opts').forEach(o => o.onclick = e => { const b = e.target.closest('button'), r = L.listen.q[o.dataset.q][1][0]; if (!b || o.dataset.ok) return; o.dataset.ok = 1; b.classList.add(b.dataset.o === r ? 'r' : 'w'); [...o.children].find(x => x.dataset.o === r).classList.add('r'); mark(); if (!--left) open(); });
    $('#dic').onclick = () => session('Диктант', L.listen.lines.filter(l => l[1].split(' ').length < 10).map(l => dict(l[1], l[2], g)), back); }
  if (st === 'write') { const t = $('#txt'); t.oninput = () => { S.draft[id] = t.value; save(); }; $('#chkw').onclick = () => { const v = t.value.trim(); if (v.length < 15) return toast('Напишите хотя бы пару предложений'); step(id, 'write'); const w = review(v), m = L.write.model;
    $('#wr').innerHTML = `<div class="fb ${w.length ? 'n' : 'r'}"><b>${w.length ? 'Проверьте эти места' : 'Типичных ошибок не вижу'}</b>${w.length ? `<ul>${w.map(x => `<li>${md(x)}</li>`).join('')}</ul>` : ''}<p class="small">Автопроверка ловит только самые частые ошибки. Сравните свой текст с образцом или отправьте человеку, который знает финский.</p></div><button class="btn alt" id="send">Скопировать текст для проверки</button><h3>Образец</h3><div class="eg" style="align-items:start">${say(m[0], g)}<span><span lang="fi" style="font-weight:500">${esc(m[0])}</span><small>${esc(m[1])}</small></span></div>`;
    $('#send').onclick = () => copy(`Проверь, пожалуйста, мой текст на финском. Исправь ошибки и коротко объясни их по-русски.\n\nЗадание: ${L.write.task}\n\nМой текст:\n${t.value}`); }; }
}

function review(v) {
  const o = [], add = (re, f) => { for (const m of v.matchAll(re)) if (o.length < 8) o.push(typeof f === 'string' ? `«${m[0].trim()}»: ${f}` : f(m)); }, W = '[a-zäöå]+';
  add(/(?<![a-zäö])minä\s+ei(?![a-zäö])/gi, 'с minä нужно **en**, а не ei');
  add(/(?<![a-zäö])sinä\s+(ei|en)(?![a-zäö])/gi, 'с sinä нужно **et**');
  add(/(?<![a-zäö])hän\s+(en|et|olen|olet)(?![a-zäö])/gi, 'с hän нужны **ei** и **on**');
  add(/(?<![a-zäö])(minulla|sinulla|hänellä|meillä|teillä|heillä)\s+(olen|olet|olemme|olette|ovat|en|et|emme)(?![a-zäö])/gi, 'в «у меня есть» глагол всегда **on** или **ei ole**');
  add(/(?<![a-zäö])en\s+(puhun|asun|syön|juon|ymmärrän|tiedän|menen|tulen|olen|haluan|voin|osaan|pidän|käyn|teen|nukun|luen)(?![a-zäö])/gi, 'после en глагол без **-n**');
  add(/(?<![a-zäö])(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen)\s+[a-zäö]{3,}t(?![a-zäö])/gi, 'после числа нужен партитив единственного: kolme kirja**a**');
  add(/(?<![a-zäö])(minä|minun|sinun)\s+(täydyn|täydyt|pidän\s+[a-zäö]+[dt][aä])(?![a-zäö])/gi, '«мне нужно» — **minun täytyy** + инфинитив');
  add(/(?<![a-zäö])minä\s+(täytyy|pitää)(?![a-zäö])/gi, 'нужна форма на -n: **minun** täytyy');
  add(/(?<![a-zäö])haluan\s+[a-zäö]{2,}(maan|mään)(?![a-zäö])/gi, 'после haluan — инфинитив: haluan **uida**');
  add(/(?<![a-zäö])menen\s+(syödä|nukkua|uida|ostaa|kävellä|kalastaa|juoda)(?![a-zäö])/gi, 'после menen нужна форма **-maan/-mään**');
  add(/(?<=[a-zäö,] )(Maanantai|Tiistai|Keskiviikko|Torstai|Perjantai|Lauantai|Sunnuntai|Venäjää|Suomea)[a-zäö]*/g, m => `«${m[0]}»: дни недели и языки пишутся с маленькой буквы`);
  add(/[а-яё]+/gi, 'осталось русское слово');
  if (!/[.!?]\s*$/.test(v)) o.push('В конце нет точки.'); if (/^[a-zäö]/.test(v)) o.push('Начните с большой буквы.');
  if (v.length > 60 && !/[äö]/i.test(v)) o.push('Во всём тексте нет ни одной **ä** или **ö**. Проверьте, не пропущены ли точки.');
  return o;
}

function sets(L) {
  const g = grp(L), ex = n => () => shuffle(L.ex.filter(e => e[0] === n)).map(e => fromEx(e, g)), ws = L.words.map(w => BY.get(w[0])), sent = L.words.filter(w => { const n = w[2].split(' ').length; return n >= 3 && n <= 8; });
  return [
    {id: 'w', t: 'Слова: узнаю', d: 'Лёгкий. 15 заданий: перевод и на слух', make: () => shuffle(ws).slice(0, 15).map((w, i) => [wEx.fr, wEx.rf, wEx.ear][i % 3](w))},
    {id: 'p', t: 'Найди пары', d: 'Лёгкий. 18 слов', make: () => []},
    {id: '1', t: 'Грамматика: выбираю', d: 'Лёгкий. Выбрать верную форму', make: ex(1)},
    {id: '2', t: 'Грамматика: вписываю', d: 'Средний. Поставить слово в нужную форму', make: ex(2)},
    {id: 'o', t: 'Собери фразу', d: 'Средний. 8 фраз из слов урока', make: () => shuffle(sent).slice(0, 8).map(w => order(w[3], w[2], g))},
    {id: 's', t: 'Слова: пишу сам', d: 'Средний. 12 слов по памяти', make: () => shuffle(ws).slice(0, 12).map(wEx.ty)},
    {id: '3', t: 'Перевод фраз', d: 'Трудный. С русского на финский', make: ex(3)},
    {id: 'd', t: 'Диктант', d: 'Трудный. 8 фраз на слух', make: () => shuffle(L.words.filter(w => w[2].split(' ').length <= 6)).slice(0, 8).map(w => dict(w[2], w[3], g))}];
}

function exam(i) {
  const lv = Object.keys(LV)[i - 1]; if (!lv) return go('home'); const Ls = C.lessons.filter(L => L.level === lv), k = 'x' + (i - 1);
  app.innerHTML = `<div class="top"><a href="#home" aria-label="К списку уроков">${I.back}</a><b>Проверка этапа ${lv}</b></div><h1>Проверка этапа ${lv}</h1><p>24 задания: слова на слух, грамматика, перевод и диктант из уроков ${Ls[0].id}–${Ls.at(-1).id}. Каждый раз новый набор.</p><p>70% и выше: можно смело идти дальше. Меньше: повторите темы, которые покажет итог.</p>${S.best[k] != null ? `<p>Лучший результат: <b>${S.best[k]}%</b></p>` : ''}<button class="btn" id="st">Начать</button>`;
  $('#st').onclick = () => session('Проверка этапа ' + lv, shuffle(Ls.flatMap(L => { const g = grp(L), p = n => shuffle(L.ex.filter(e => e[0] === n)), w = shuffle(L.words); return [fromEx(p(1)[0], g), fromEx(p(2)[0], g), fromEx(p(2)[1], g), fromEx(p(3)[0], g), wEx.ear(BY.get(w[0][0])), dict(w[1][2], w[1][3], g)]; })), () => go('home'), pc => { S.best[k] = Math.max(S.best[k] || 0, pc); save(); });
}

const plur = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
function reviewPage() {
  const d = due(), all = Object.keys(S.srs).length, boxes = [0, 0, 0]; Object.values(S.srs).forEach(c => boxes[c[0] < 2 ? 0 : c[0] < 4 ? 1 : 2]++);
  const soon = Object.values(S.srs).filter(c => c[1] === day() + 1).length;
  app.innerHTML = `<h1>Повторение</h1>${!all ? '<p>Здесь появятся слова из пройденных уроков. Каждое вернётся через 1, 3, 7, 16, 35 и 90 дней: так оно переходит в долгую память.</p><a class="btn" href="#lesson-1-words">Перейти к первому уроку</a>' : `<p class="score">${d.length}</p><p>${d.length ? plur(d.length, 'слово ждёт', 'слова ждут', 'слов ждут') + ' повторения сегодня' : 'На сегодня всё повторено. Hyvä!'}${soon ? `. Завтра подойдёт ещё ${soon}` : ''}</p>${d.length ? '<button class="btn" id="go1">Повторить' + (d.length > 20 ? ' первые 20' : '') + '</button>' : ''}<button class="btn alt" id="mix">Смешанная тренировка по пройденному</button><h2>Как закрепляются слова</h2>${[['Новые', boxes[0]], ['Закрепляются', boxes[1]], ['Знаю уверенно', boxes[2]]].map(b => `<p style="display:grid;grid-template-columns:8.5em 1fr 2.5em;gap:10px;align-items:center"><span>${b[0]}</span><span class="bar"><i style="width:${b[1] / all * 100}%"></i></span><b>${b[1]}</b></p>`).join('')}`}`;
  const mk = w => { const b = S.srs[w[0]]?.[0] || 0; return (b < 1 ? wEx.fr : b < 2 ? wEx.ear : b < 3 ? wEx.rf : wEx.ty)(w); }, back = () => go('review');
  if ($('#go1')) $('#go1').onclick = () => session('Повторение', shuffle(d.slice(0, 20)).map(mk), back);
  if ($('#mix')) $('#mix').onclick = () => { const Ls = C.lessons.filter(L => S.done[L.id]); const pool = Ls.length ? Ls : [C.lessons[0]]; session('Смешанная тренировка', shuffle(pool.flatMap(L => L.ex.map(e => fromEx(e, grp(L))))).slice(0, 12).concat(shuffle(Object.keys(S.srs)).slice(0, 6).map(f => BY.get(f)).filter(Boolean).map(mk)), back); };
}

const wRow = w => `<div class="word">${say(w[0], w[4])}<div><b lang="fi">${esc(w[0])}</b> <span>${esc(w[1])}</span>${w[2] ? `<p><span lang="fi">${esc(w[2])}</span><br><span class="soft">${esc(w[3])}</span></p>` : ''}</div></div>`;
function dictionary() {
  const themes = [...new Set(UNIQ.map(w => w[5]))];
  app.innerHTML = `<h1>Словарь</h1><p class="soft">${UNIQ.length} слов и выражений с озвучкой</p><input id="find" type="search" autocomplete="off" autocapitalize="off" placeholder="Поиск по-фински или по-русски" aria-label="Поиск">${keys('#find')}<div id="list"></div>`;
  const draw = () => { const q = $('#find').value.toLowerCase().trim().replace(/ё/g, 'е');
    if (q) { const has = s => s.toLowerCase().replace(/ё/g, 'е'), r = UNIQ.filter(w => flat(has(w[0])).includes(flat(q)) || has(w[1]).includes(q)).sort((a, b) => (flat(has(b[0])).startsWith(flat(q)) || has(b[1]).startsWith(q)) - (flat(has(a[0])).startsWith(flat(q)) || has(a[1]).startsWith(q))); $('#list').innerHTML = r.length ? r.slice(0, 50).map(wRow).join('') : '<p>Не нашлось. Попробуйте начало слова или спросите помощника: он узнаёт формы слов.</p>'; }
    else { $('#list').innerHTML = themes.map((t, i) => `<details data-t="${i}"><summary>${esc(t)}</summary><div></div></details>`).join(''); $('#list').querySelectorAll('details').forEach(d => d.ontoggle = () => { if (!d.open || d.lastElementChild.innerHTML) return; const ws = UNIQ.filter(w => w[5] === themes[d.dataset.t]); d.lastElementChild.innerHTML = `<button class="btn">Учить карточками: ${ws.length}</button>` + ws.map(wRow).join(''); $('.btn', d).onclick = () => cards(ws, themes[d.dataset.t], () => go('words')); }); } };
  $('#find').oninput = draw; draw();
}

let chat = [], chatCtx = '';
function help() {
  const sug = shuffle(HELPER.FAQ).slice(0, 4).map(f => f[0]);
  app.innerHTML = `<h1>Помощник</h1><div id="log"><div class="msg"><p>Moi! Спросите о грамматике, пришлите непонятное слово в любой форме (например, <b lang="fi">kaupassa</b>) или русское слово для перевода.</p><p class="small">Я отвечаю по материалам этого курса и работаю без интернета. Свободно беседовать не умею: для этого под ответом есть кнопки.</p></div></div><div class="chips">${sug.map(s => `<button>${esc(s)}</button>`).join('')}</div><form class="ask"><input id="q" autocomplete="off" placeholder="Ваш вопрос" aria-label="Ваш вопрос" enterkeyhint="send"><button class="btn">Спросить</button></form>`;
  const log = $('#log'), put = (h, me) => { const d = document.createElement('div'); d.className = 'msg' + (me ? ' me' : ''); d.innerHTML = h; log.append(d); return d; };
  chat.forEach(m => put(m[0], m[1]));
  const ask = q => { q = q.trim(); if (!q) return; const r = HELPER.answer(q, C, UNIQ); let h = '';
    r.words.forEach(x => { h += x.irr ? `<p><b lang="fi">${esc(x.t)}</b> — ${esc(x.irr)}</p>` : x.end ? `<p><b lang="fi">${esc(x.t)}</b> похоже на форму слова <b lang="fi">${esc(x.w[0])}</b> (${esc(x.w[1])}).<br>${x.end[0] ? `Окончание <b>-${x.end[0]}</b>` : 'Форма без окончания'}: ${esc(x.end[1])}.</p>` : `<div class="eg">${say(x.w[0], x.w[4])}<span><span lang="fi">${esc(x.w[0])}</span> — ${esc(x.w[1])}${x.w[2] ? `<small>${esc(x.w[2])} — ${esc(x.w[3])}</small>` : ''}</span></div>`; });
    r.ru.forEach(w => h += `<div class="eg">${say(w[0], w[4])}<span><span lang="fi">${esc(w[0])}</span><small>${esc(w[1])}</small></span></div>`);
    const d = r.docs; if (d.length && !(r.words.length && !/[а-яё]{3}/i.test(q)) && !r.ru.length) { const f = d[0]; h += `<p><b>${esc(f.t)}</b></p>`; if (f.a) h += `<p>${md(f.a)}</p>`; else { const p = f.sec.b.find(b => b[0] === 'p'), e = f.sec.b.filter(b => b[0] === '+').slice(0, 2); if (p) h += `<p>${md(p[1])}</p>`; e.forEach(b => h += `<div class="eg">${say(b[1])}<span><span lang="fi">${esc(b[1])}</span><small>${esc(b[2])}</small></span></div>`); } }
    if (!h) h = '<p>В курсе я этого не нашёл. Спросите короче, например «партитив» или «прошедшее время», или воспользуйтесь кнопками ниже.</p>';
    const links = [...new Map(d.filter(x => x.l).map(x => [`${x.l}-${x.s}`, x])).values()]; if (links.length) h += `<p class="small">Подробнее: ${links.map(x => `<a href="#lesson-${x.l}-theory-${x.s + 1}">${esc(x.sec ? x.t : C.lessons[x.l - 1].theory[x.s].h)}</a>`).join(', ')}</p>`;
    h += `<details class="small"><summary>Не помогло?</summary><button class="btn alt" data-fam="${esc(q)}">Скопировать вопрос для близких</button><button class="btn alt" data-ai="${esc(q)}">Скопировать вопрос для ИИ-чата</button><p>Вставьте его в <a href="https://alice.yandex.ru" target="_blank" rel="noopener">Алису</a> или <a href="https://giga.chat" target="_blank" rel="noopener">GigaChat</a>. ИИ-чаты иногда ошибаются в финском, поэтому сверяйтесь с теорией урока.</p></details>`;
    chat.push([esc(q), 1], [h, 0]); chat = chat.slice(-30); $('.chips')?.remove(); put(esc(q), 1).scrollIntoView({block: 'start', behavior: 'smooth'}); put(h); };
  $('.ask').onsubmit = e => { e.preventDefault(); ask($('#q').value); $('#q').value = ''; };
  $('.chips').onclick = e => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
  log.onclick = e => { const f = e.target.closest('[data-fam]'), a = e.target.closest('[data-ai]'); if (f) copy(`Помоги с финским${chatCtx}: ${f.dataset.fam}`); if (a) copy(`Ты терпеливый преподаватель финского. Я взрослый русскоязычный ученик, уровень A1–A2${chatCtx}. Объясни просто, по-русски, с тремя жизненными примерами и переводом, потом дай одно упражнение и дождись моего ответа. Мой вопрос: ${a.dataset.ai}`); };
}

function options() {
  const code = () => btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  app.innerHTML = `<div class="top"><a href="#home" aria-label="Назад">${I.back}</a><b>Настройки</b></div><h2>Размер текста</h2><div class="row">${[[16, 'Обычный'], [18, 'Крупный'], [21, 'Очень крупный']].map(s => `<button class="btn ${S.size === s[0] ? '' : 'alt'}" data-size="${s[0]}">${s[1]}</button>`).join('')}</div><h2>Озвучка</h2>${slowB()}${say('Hauska tutustua!', 'l01')}<h2>Прогресс</h2><p>Хранится только в этом браузере на этом телефоне. Время от времени сохраняйте копию.</p><button class="btn alt" id="cp">Скопировать код прогресса</button><button class="btn alt" id="dl">Скачать файл прогресса</button><h3>Восстановить</h3><textarea id="code" placeholder="Вставьте сюда код" aria-label="Код прогресса" style="min-height:5em"></textarea><p><input type="file" id="file" accept=".txt" aria-label="Файл прогресса"></p><button class="btn" id="res">Восстановить</button><p class="soft small">Текущий прогресс на этом телефоне будет заменён.</p><h2>Ярлык на экране</h2><p>Android (Chrome, Яндекс): меню «⋮» → «Добавить на главный экран». iPhone (Safari): «Поделиться» → «На экран Домой».</p>`;
  app.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { S.size = +b.dataset.size; save(); size(); options(); });
  $('#cp').onclick = () => copy(code(), 'Код скопирован. Сохраните его в заметках');
  $('#dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code()], {type: 'text/plain'})); a.download = 'finskij-progress.txt'; a.click(); };
  $('#file').onchange = async e => { const f = e.target.files[0]; if (f) $('#code').value = await f.text(); };
  $('#res').onclick = () => { try { const n = JSON.parse(decodeURIComponent(escape(atob($('#code').value.trim())))); if (!n.done || !n.srs) throw 0; S = {...S, ...n}; save(); size(); badge(); toast('Прогресс восстановлен'); go('home'); } catch { toast('Код не подошёл. Скопируйте его целиком'); } };
}

const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
function route() {
  stop(); document.body.classList.remove('busy'); const h = location.hash.slice(1) || 'home', p = h.split('-');
  if (p[0] === 'lesson' && C.lessons[p[1] - 1]) chatCtx = `, урок «${C.lessons[p[1] - 1].ru}»`;
  scrollTo(0, 0);
  ({home, review: reviewPage, words: dictionary, help, options, lesson: () => lesson(+p[1], p[2] || 'words', +p[3]), exam: () => exam(+p[1])}[p[0]] || home)();
  const tab = {review: 1, words: 1, help: 1}[p[0]] ? p[0] : 'home'; document.querySelectorAll('#tabs a').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); badge();
}
addEventListener('hashchange', route); route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
