(function () {
'use strict';
var app = document.getElementById('app');
var Q = [], BY = {}, S = null, TM = null;
var K = { err: 'mtc_errores', hist: 'mtc_historial', prog: 'mtc_progreso' };
var PASA = 35, TOTAL_SIM = 40, SEGS = 40 * 60;

function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fmt(s) { s = Math.max(0, s); var m = Math.floor(s / 60), x = s % 60; return (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function errs() { return load(K.err, []).filter(function (id) { return BY[id]; }); }
function addErr(id) { var e = load(K.err, []); if (e.indexOf(id) < 0) { e.push(id); save(K.err, e); } }
function delErr(id) { save(K.err, load(K.err, []).filter(function (x) { return x !== id; })); }
function stopTimer() { if (TM) { clearInterval(TM); TM = null; } }
function put(html, keep) { var y = window.scrollY; app.innerHTML = html; window.scrollTo(0, keep ? y : 0); }

function dlg(title, text, btns) {
  var m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog');
  m.innerHTML = '<div><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p></div>';
  btns.forEach(function (b) {
    var el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.t;
    el.onclick = function () { document.body.removeChild(m); if (b.fn) b.fn(); };
    m.firstChild.appendChild(el);
  });
  document.body.appendChild(m);
}

/* ---------- Inicio ---------- */
function home() {
  stopTimer(); S = null;
  var ne = errs().length, hist = load(K.hist, []).slice(-5).reverse(), prog = load(K.prog, 0);
  var ns = Q.filter(function (q) { return q.imagen; }).length;
  var h = '<h1>Práctica Examen MTC</h1><p class="sub">Licencia clase A · categoría II-B</p>' +
    '<button class="menu-btn" data-act="sim"><b>1. Simulacro Oficial</b><span>40 preguntas · 40 minutos</span></button>' +
    '<button class="menu-btn" data-act="full"><b>2. Balotario Completo</b><span>' + (prog > 0 && prog < Q.length ? 'Vas en la pregunta ' + (prog + 1) + ' de ' + Q.length : Q.length + ' preguntas · sin límite de tiempo') + '</span></button>' +
    '<button class="menu-btn" data-act="err"' + (ne ? '' : ' disabled') + '><b>3. Repasar Mis Errores</b><span>' + (ne ? ne + ' pendientes' : 'Aún no tienes errores') + '</span></button>' +
    '<button class="menu-btn" data-act="sen"><b>4. Practicar Solo Señales</b><span>' + ns + ' preguntas con imagen</span></button>';
  if (hist.length) {
    h += '<section class="hist"><h2>Últimos simulacros</h2>';
    hist.forEach(function (r) { h += '<div class="row"><span>' + esc(r.fecha) + ' · ' + r.puntaje + '/' + r.total + '</span><span class="tag ' + (r.aprobado ? 'ok' : 'bad') + '">' + (r.aprobado ? 'Aprobado' : 'Desaprobado') + '</span></div>'; });
    h += '</section>';
  }
  put(h);
}

/* ---------- Arranque de modos ---------- */
function start(mode, list, i) {
  S = { mode: mode, list: list, i: i || 0, ans: {}, ok: 0, t0: Date.now(), warned: false };
  if (mode === 'sim') {
    S.deadline = S.t0 + SEGS * 1000;
    stopTimer(); TM = setInterval(tick, 1000);
  }
  quiz();
}
function startSim() {
  var g = shuffle(Q.filter(function (q) { return q.parte === 'generales'; })).slice(0, 20);
  var e = shuffle(Q.filter(function (q) { return q.parte === 'especificas'; })).slice(0, TOTAL_SIM - g.length);
  start('sim', g.concat(e));
}
function startFull() {
  var p = load(K.prog, 0);
  if (p > 0 && p < Q.length) {
    dlg('Balotario Completo', 'Vas en la pregunta ' + (p + 1) + ' de ' + Q.length + '. ¿Qué deseas hacer?', [
      { t: 'Continuar donde me quedé', fn: function () { start('full', Q, p); } },
      { t: 'Empezar desde el inicio', cls: 'sec', fn: function () { save(K.prog, 0); start('full', Q, 0); } }
    ]);
  } else start('full', Q, 0);
}

/* ---------- Pregunta ---------- */
function quiz(keep) {
  var q = S.list[S.i], sim = S.mode === 'sim', a = S.ans[q.id], done = !sim && a;
  var h = '<div class="top"><button class="back" data-act="exit">← Inicio</button><div class="count">Pregunta ' + (S.i + 1) + ' de ' + S.list.length + '</div>' +
    (sim ? '<div class="timer" id="timer">' + fmt(Math.round((S.deadline - Date.now()) / 1000)) + '</div>' : '') + '</div>' +
    '<div class="bar"><span style="width:' + Math.round((S.i + 1) / S.list.length * 100) + '%"></span></div>' +
    '<div class="aviso" id="aviso" role="status">Quedan 5 minutos. Tómate tu tiempo, aún puedes terminar.</div>' +
    '<div class="card"><div class="tema">' + esc(q.tema) + '</div><h2 class="q">' + esc(q.pregunta) + '</h2>' +
    (q.imagen ? '<div class="imgbox"><img src="' + esc(q.imagen) + '" alt="Imagen de la pregunta"></div>' : '') + '</div><div class="opts">';
  ['a', 'b', 'c', 'd'].forEach(function (l) {
    if (!q.opciones[l]) return;
    var c = '', mark = '';
    if (sim && a === l) c = ' sel';
    if (done) { if (l === q.respuesta_correcta) { c = ' ok'; mark = ' ✔'; } else if (l === a) { c = ' bad'; mark = ' ✖'; } }
    h += '<button class="opt' + c + '" data-l="' + l + '"' + (done ? ' disabled' : '') + '><i>' + l.toUpperCase() + '</i><span>' + esc(q.opciones[l]) + mark + '</span></button>';
  });
  h += '</div>';
  if (done) h += a === q.respuesta_correcta ? '<div class="fb ok">✔ ¡Correcto!</div>' : '<div class="fb bad">✖ Incorrecto. La respuesta correcta es la ' + q.respuesta_correcta.toUpperCase() + '.</div>';
  var last = S.i === S.list.length - 1;
  h += '<div class="spacer"></div><div class="bottom">' +
    (sim && S.i > 0 ? '<button class="btn sec" data-act="prev">← Anterior</button>' : '') +
    (sim ? '<button class="btn' + (last ? ' red' : '') + '" data-act="' + (last ? 'finish' : 'next') + '">' + (last ? 'Terminar' : 'Siguiente →') + '</button>'
         : '<button class="btn"' + (done ? '' : ' disabled') + ' data-act="next">' + (last ? 'Ver resultado' : 'Siguiente →') + '</button>') + '</div>';
  put(h, keep);
  var img = app.querySelector('.imgbox img');
  if (img) img.onerror = function () { img.parentNode.style.display = 'none'; };
  if (sim) tick(true);
}
function pick(l) {
  var q = S.list[S.i];
  if (S.mode === 'sim') { S.ans[q.id] = l; quiz(true); return; }
  if (S.ans[q.id]) return;
  S.ans[q.id] = l;
  if (l === q.respuesta_correcta) { S.ok++; if (S.mode === 'err') delErr(q.id); } else addErr(q.id);
  if (S.mode === 'full') save(K.prog, S.i + 1 >= S.list.length ? 0 : S.i + 1);
  quiz(true);
}
function go(d) {
  if (d > 0 && S.i === S.list.length - 1) { endPractice(); return; }
  S.i += d; quiz();
}
function tick(first) {
  if (!S || S.mode !== 'sim') return;
  var rem = Math.round((S.deadline - Date.now()) / 1000), t = document.getElementById('timer');
  if (t) { t.textContent = fmt(rem); t.classList.toggle('warn', rem <= 300); }
  if (rem <= 300 && !S.warned && first !== true) { S.warned = true; var a = document.getElementById('aviso'); if (a) a.style.display = 'block'; setTimeout(function () { var x = document.getElementById('aviso'); if (x) x.style.display = 'none'; }, 8000); }
  if (rem <= 0) finish(true);
}

/* ---------- Final ---------- */
function finishAsk() {
  var n = S.list.filter(function (q) { return !S.ans[q.id]; }).length;
  if (!n) { finish(); return; }
  dlg('¿Terminar el simulacro?', 'Te faltan ' + n + ' preguntas sin responder. Contarán como incorrectas.', [
    { t: 'Seguir respondiendo', cls: 'sec' }, { t: 'Terminar ahora', cls: 'red', fn: finish }]);
}
function finish() {
  stopTimer();
  var wrong = [], score = 0;
  S.list.forEach(function (q) { if (S.ans[q.id] === q.respuesta_correcta) score++; else { wrong.push(q.id); addErr(q.id); } });
  var secs = Math.min(SEGS, Math.round((Date.now() - S.t0) / 1000)), pass = score >= PASA, d = new Date();
  var hist = load(K.hist, []); hist.push({ fecha: ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2), puntaje: score, total: S.list.length, aprobado: pass, segundos: secs });
  save(K.hist, hist.slice(-20));
  S.res = { score: score, pass: pass, secs: secs, wrong: wrong };
  result();
}
function result() {
  var r = S.res;
  put('<div class="res ' + (r.pass ? 'ok' : 'bad') + '"><h1>' + (r.pass ? 'APROBADO' : 'DESAPROBADO') + '</h1><div class="big">' + r.score + ' / ' + S.list.length + '</div>' +
    '<p>Tiempo usado: <b>' + fmt(r.secs) + '</b></p><p>Para aprobar se necesitan ' + PASA + ' respuestas correctas.</p></div><div class="stack">' +
    (r.wrong.length ? '<button class="btn red" data-act="review">Revisar mis errores (' + r.wrong.length + ')</button>' : '<p style="text-align:center;font-weight:700">¡Sin errores! Muy bien.</p>') +
    '<button class="btn sec" data-act="home">Volver al inicio</button></div>');
}
function review() {
  var h = '<div class="top"><button class="back" data-act="result">← Resultado</button><div class="count">Mis errores</div></div><div class="rev">';
  S.res.wrong.forEach(function (id) {
    var q = BY[id], a = S.ans[id];
    h += '<div class="card"><h2 class="q">' + esc(q.pregunta) + '</h2>' + (q.imagen ? '<div class="imgbox"><img src="' + esc(q.imagen) + '" alt="Imagen de la pregunta"></div>' : '') +
      '<p class="mia">✖ Tu respuesta: ' + (a ? a.toUpperCase() + ') ' + esc(q.opciones[a]) : 'Sin responder') + '</p>' +
      '<p class="bien">✔ Correcta: ' + q.respuesta_correcta.toUpperCase() + ') ' + esc(q.opciones[q.respuesta_correcta]) + '</p></div>';
  });
  put(h + '</div><div class="bottom"><button class="btn" data-act="home">Volver al inicio</button></div>');
  app.querySelectorAll('.imgbox img').forEach(function (im) { im.onerror = function () { im.parentNode.style.display = 'none'; }; });
}
function endPractice() {
  var n = S.list.length, left = errs().length;
  put('<div class="res ok"><h1>¡Terminaste!</h1><div class="big">' + S.ok + ' / ' + n + '</div><p>respuestas correctas</p>' +
    (S.mode === 'err' ? '<p>Te quedan <b>' + left + '</b> errores por repasar.</p>' : '') + '</div><div class="stack"><button class="btn" data-act="home">Volver al inicio</button></div>');
}

/* ---------- Eventos ---------- */
app.addEventListener('click', function (e) {
  var o = e.target.closest('.opt'); if (o && !o.disabled) { pick(o.getAttribute('data-l')); return; }
  var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  var a = b.getAttribute('data-act');
  if (a === 'sim') startSim();
  else if (a === 'full') startFull();
  else if (a === 'err') start('err', errs().map(function (id) { return BY[id]; }));
  else if (a === 'sen') start('sen', Q.filter(function (q) { return q.imagen; }));
  else if (a === 'next') go(1);
  else if (a === 'prev') go(-1);
  else if (a === 'finish') finishAsk();
  else if (a === 'review') review();
  else if (a === 'result') result();
  else if (a === 'home') home();
  else if (a === 'exit') {
    if (S && S.mode === 'sim') dlg('¿Salir del simulacro?', 'Perderás lo que llevas respondido.', [{ t: 'Seguir en el simulacro', cls: 'sec' }, { t: 'Salir', cls: 'red', fn: home }]);
    else home();
  }
});

fetch('preguntas.json').then(function (r) { return r.json(); }).then(function (d) {
  Q = d; d.forEach(function (q) { BY[q.id] = q; }); home();
}).catch(function () {
  app.innerHTML = '<p class="cargando" style="margin-top:20vh">No se pudieron cargar las preguntas. Abre la app con internet una vez.</p>';
});
if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
