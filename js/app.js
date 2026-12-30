/* Oposición UV · A2 Evaluación y análisis de datos — aplicación de estudio (sin backend) */
(function () {
  'use strict';

  // ------------------------------------------------------------------ Utilidades
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const app = $('#app');
  const LETRAS = 'ABCD';
  const D = 4;                                   // nº de alternativas (Annex II)
  const CLAVES = { hist: 'opoUV.historial', tema: 'opoUV.tema', cfg: 'opoUV.config', ses: 'opoUV.sesion', fallos: 'opoUV.fallos' };
  const DEF = { simN: 75, simMin: 75, simVer: true, pracN: 20, pracSeg: 60, pracLimite: true, pracTemas: [], cfgV: 2 };

  const leer = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento lleno o bloqueado */ } };
  const borrar = k => { try { localStorage.removeItem(k); } catch (e) {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dd = n => String(n).padStart(2, '0');
  const reloj = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + dd(m) : m) + ':' + dd(x); };
  const duracion = s => { s = Math.round(s); const m = Math.floor(s / 60), x = s % 60; return m ? `${m} min ${dd(x)} s` : `${x} s`; };
  const n3 = x => x.toFixed(3).replace('.', ',');
  const barajar = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const parrafos = s => s.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => /^<(pre|table|ul|ol|div)/.test(p) ? p : `<p>${p}</p>`).join('');
  const enLinea = s => s.replace(/\n\s*\n/g, '<br>');
  const mates = el => { if (window.renderMathInElement) { try { window.renderMathInElement(el, { delimiters: [{ left: '\\(', right: '\\)', display: false }, { left: '\\[', right: '\\]', display: true }], throwOnError: false }); } catch (e) {} } };
  const fechaTxt = iso => new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  /** Nota oficial (Annex II): N = ((A − E/(d−1)) / n) × 10 */
  function notaOficial(A, E, n) { return n ? ((A - E / (D - 1)) / n) * 10 : 0; }

  // ------------------------------------------------------------------ Datos
  let BANCO = null, PORID = new Map();
  let cfg = Object.assign({}, DEF, leer(CLAVES.cfg, {}));
  // Configuración guardada con los valores por defecto antiguos (50 preguntas, 90 s): pasa al formato oficial 75 preguntas / 75 min
  if ((cfg.cfgV || 1) < DEF.cfgV) { cfg.simN = DEF.simN; cfg.simMin = DEF.simMin; cfg.pracSeg = DEF.pracSeg; cfg.cfgV = DEF.cfgV; guardar(CLAVES.cfg, cfg); }
  let ses = null;          // sesión de examen en curso
  let tick = null;         // intervalo del cronómetro
  let ultimoResultado = null;

  function cargarBanco() {
    const viaScript = () => new Promise((ok, ko) => {
      if (window.BANCO) return ok(window.BANCO);
      const s = document.createElement('script'); s.src = 'data/questions.js';
      s.onload = () => window.BANCO ? ok(window.BANCO) : ko(new Error('questions.js vacío'));
      s.onerror = () => ko(new Error('No se pudo cargar data/questions.js'));
      document.head.appendChild(s);
    });
    if (location.protocol === 'file:') return viaScript();     // sin servidor, fetch no funciona
    return fetch('data/questions.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(viaScript);
  }

  // ------------------------------------------------------------------ Tema claro/oscuro
  $('#btn-tema').addEventListener('click', () => {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(CLAVES.tema, t); } catch (e) {}
  });

  // ------------------------------------------------------------------ Enrutado
  const RUTAS = { inicio: vistaInicio, biblioteca: vistaBiblioteca, simulacro: vistaSimulacro, practica: vistaPractica, examen: vistaExamen, resultados: vistaResultados, historial: vistaHistorial };
  function ruta() { return (location.hash.replace(/^#\/?/, '') || 'inicio').split('?')[0]; }
  function ir(r) { if (ruta() === r) pintar(); else location.hash = '#/' + r; }
  function pintar() {
    let r = ruta(); if (!RUTAS[r]) r = 'inicio';
    if (r !== 'examen') pararReloj();
    if (r === 'examen' && !ses) { r = 'inicio'; history.replaceState(null, '', '#/inicio'); }
    if (r === 'resultados' && !ultimoResultado) { r = 'inicio'; history.replaceState(null, '', '#/inicio'); }
    $$('.nav a').forEach(a => a.classList.toggle('activo', a.dataset.nav === r));
    document.body.classList.toggle('en-examen', r === 'examen');
    RUTAS[r]();
    if (r !== 'examen') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', pintar);

  // ------------------------------------------------------------------ Inicio
  function vistaInicio() {
    const hist = leer(CLAVES.hist, []);
    const sims = hist.filter(h => h.modo === 'simulacro');
    const media = sims.length ? sims.reduce((a, h) => a + h.nota, 0) / sims.length : null;
    const mejor = sims.length ? Math.max(...sims.map(h => h.nota)) : null;
    const fallos = leer(CLAVES.fallos, []).filter(id => PORID.has(id));
    const pendiente = leer(CLAVES.ses, null);
    app.innerHTML = `
      <section class="hero">
        <p class="sobre">Universitat de València · Bolsa A2 · A2_26116BOL</p>
        <h1>Evaluación y análisis de datos</h1>
        <p class="lema">Temario completo, ${BANCO.preguntas.length.toLocaleString('es-ES')} preguntas tipo test explicadas y simulacros con la puntuación oficial del Annex II.</p>
      </section>
      ${pendiente ? `<div class="aviso"><div><b>Tienes un ${pendiente.modo === 'simulacro' ? 'simulacro' : 'ejercicio'} sin terminar</b> (${pendiente.ids.length} preguntas, ${pendiente.resp.filter(x => x !== null).length} respondidas).</div><div class="fila"><button class="btn primario" data-acc="reanudar">Continuar</button><button class="btn" data-acc="descartar">Descartar</button></div></div>` : ''}
      <section class="rejilla tarjetas">
        <a class="tarjeta" href="#/simulacro"><span class="t-ico" aria-hidden="true">⏱</span><h2>Simulacro de examen</h2><p>Preguntas aleatorias de los 11 temas con el tiempo total del examen y cronómetro por pregunta.</p><span class="t-ir">Configurar →</span></a>
        <a class="tarjeta" href="#/practica"><span class="t-ico" aria-hidden="true">🎯</span><h2>Práctica por temas</h2><p>Elige uno o varios temas y el número de preguntas. Corrección inmediata con explicación.</p><span class="t-ir">Elegir temas →</span></a>
        <a class="tarjeta" href="#/biblioteca"><span class="t-ico" aria-hidden="true">📚</span><h2>Temario en PDF</h2><p>Teoría, cuaderno de 400 ejercicios y soluciones razonadas de cada uno de los 11 temas.</p><span class="t-ir">Abrir biblioteca →</span></a>
        <button class="tarjeta" type="button" data-acc="fallos" ${fallos.length ? '' : 'disabled'}><span class="t-ico" aria-hidden="true">🔁</span><h2>Repasar mis fallos</h2><p>${fallos.length ? `Tienes <b>${fallos.length}</b> preguntas falladas pendientes de acertar.` : 'Aquí aparecerán las preguntas que falles para repetirlas hasta acertarlas.'}</p><span class="t-ir">${fallos.length ? 'Empezar →' : 'Sin fallos pendientes'}</span></button>
      </section>
      <section class="rejilla dos">
        <div class="panel">
          <h2>Tu progreso</h2>
          <div class="cifras">
            <div><b>${hist.length}</b><span>ejercicios realizados</span></div>
            <div><b>${sims.length}</b><span>simulacros</span></div>
            <div><b>${media === null ? '—' : n3(media)}</b><span>nota media en simulacros</span></div>
            <div><b>${mejor === null ? '—' : n3(mejor)}</b><span>mejor simulacro</span></div>
          </div>
          <p><a href="#/historial">Ver historial completo →</a></p>
        </div>
        <div class="panel">
          <h2>Cómo se puntúa</h2>
          <p class="formula-box">\\[ N = \\left( \\frac{A - \\dfrac{E}{d-1}}{n} \\right) \\times 10 \\]</p>
          <ul class="lista">
            <li><b>A</b> aciertos, <b>E</b> errores, <b>n</b> preguntas, <b>d = 4</b> alternativas.</li>
            <li>Cada error descuenta <b>1/3</b> de acierto; las preguntas en blanco no puntúan.</li>
            <li>Nota de 0 a 10 con tres decimales. <b>Apto con 5,000 o más.</b></li>
            <li>El examen tiene <b>75 preguntas en 75 minutos</b>: es la configuración por defecto del simulacro (modificable).</li>
          </ul>
        </div>
      </section>`;
    mates(app);
    app.onclick = e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      if (b.dataset.acc === 'reanudar') { ses = pendiente; ses.ultimo = Date.now(); ir('examen'); }
      if (b.dataset.acc === 'descartar') { borrar(CLAVES.ses); pintar(); }
      if (b.dataset.acc === 'fallos') { const ids = barajar(fallos).slice(0, 50); empezar({ modo: 'fallos', ids, totalSeg: ids.length * cfg.pracSeg, sinLimite: !cfg.pracLimite, permitirVer: true }); }
    };
  }

  // ------------------------------------------------------------------ Biblioteca
  function vistaBiblioteca() {
    app.onclick = null;
    const pdf = (href, txt, cls) => `<span class="doc ${cls}"><a class="doc-ver" href="${href}" target="_blank" rel="noopener">${txt}</a><a class="doc-desc" href="${href}" download title="Descargar ${txt} (PDF)" aria-label="Descargar ${txt} (PDF)">⭳</a></span>`;
    app.innerHTML = `
      <h1>Temario</h1>
      <p class="entrada">Los 11 temas del Annex IV. Cada tema tiene su PDF de <b>teoría</b>, un cuaderno de <b>400 ejercicios</b> tipo test y sus <b>soluciones razonadas</b>. Pulsa el nombre para verlo en el navegador o ⭳ para descargarlo.</p>
      <div class="temas">
        ${BANCO.temas.map(t => `
        <article class="tema">
          <div class="tema-num">${dd(t.n)}</div>
          <div class="tema-cuerpo">
            <h2>${esc(t.corto)}</h2>
            <p>${esc(t.titulo)}</p>
            <div class="docs">
              ${pdf(t.teoria, 'Teoría', 'd-teo')}${pdf(t.ejercicios, 'Ejercicios', 'd-eje')}${pdf(t.soluciones, 'Soluciones', 'd-sol')}
              <a class="btn mini" href="#/practica" data-tema="${t.n}">Practicar este tema</a>
            </div>
          </div>
        </article>`).join('')}
      </div>`;
    app.onclick = e => { const a = e.target.closest('[data-tema]'); if (a) { cfg.pracTemas = [Number(a.dataset.tema)]; guardar(CLAVES.cfg, cfg); } };
  }

  // ------------------------------------------------------------------ Configuración de simulacro
  function vistaSimulacro() {
    const total = BANCO.preguntas.length;
    app.innerHTML = `
      <h1>Simulacro de examen completo</h1>
      <p class="entrada">Preguntas elegidas al azar y repartidas de forma equilibrada entre los 11 temas, con el tiempo total del examen. Por defecto, el formato del examen: 75 preguntas en 75 minutos (1 minuto por pregunta). Puedes cambiarlo si quieres practicar otra duración.</p>
      <form class="panel form" id="f-sim" novalidate>
        <div class="campos">
          <label>Número de preguntas (n)<input type="number" name="n" min="5" max="${total}" step="1" value="${Math.min(cfg.simN, total)}" required inputmode="numeric"></label>
          <label>Duración total (minutos)<input type="number" name="min" min="1" max="600" step="1" value="${cfg.simMin}" required inputmode="numeric"></label>
        </div>
        <p class="calc" id="sim-calc" aria-live="polite"></p>
        <label class="check"><input type="checkbox" name="ver" ${cfg.simVer ? 'checked' : ''}> Permitir el botón <b>«Ver resultado»</b> durante el simulacro <small>(desmárcalo para condiciones reales de examen: solo verás la corrección al final)</small></label>
        <p class="error" id="sim-err" role="alert"></p>
        <div class="fila"><button class="btn primario grande" type="submit">Empezar simulacro</button></div>
      </form>`;
    const f = $('#f-sim');
    const calc = () => {
      const n = Number(f.n.value), min = Number(f.min.value);
      $('#sim-calc').innerHTML = n > 0 && min > 0 ? `Tiempo disponible por pregunta: <b>${duracion(min * 60 / n)}</b> · Para aprobar necesitas, por ejemplo, <b>${Math.ceil(n / 2)}</b> aciertos sin ningún error.` : '';
    };
    f.oninput = calc; calc();
    f.onsubmit = e => {
      e.preventDefault();
      const n = Math.floor(Number(f.n.value)), min = Number(f.min.value);
      if (!(n >= 5 && n <= total)) return void ($('#sim-err').textContent = `El número de preguntas debe estar entre 5 y ${total}.`);
      if (!(min >= 1 && min <= 600)) return void ($('#sim-err').textContent = 'La duración debe estar entre 1 y 600 minutos.');
      cfg.simN = n; cfg.simMin = min; cfg.simVer = f.ver.checked; guardar(CLAVES.cfg, cfg);
      empezar({ modo: 'simulacro', ids: elegir(BANCO.temas.map(t => t.n), n), totalSeg: Math.round(min * 60), sinLimite: false, permitirVer: cfg.simVer });
    };
    app.onclick = null;
  }

  // ------------------------------------------------------------------ Configuración de práctica
  function vistaPractica() {
    const sel = new Set(cfg.pracTemas);
    app.innerHTML = `
      <h1>Práctica por temas</h1>
      <p class="entrada">Elige uno o varios temas y cuántas preguntas quieres. El cronómetro por pregunta usa el mismo ritmo que el examen.</p>
      <form class="panel form" id="f-pra" novalidate>
        <fieldset>
          <legend>Temas <span class="fila-mini"><button type="button" class="enlace" data-acc="todos">Todos</button> · <button type="button" class="enlace" data-acc="ninguno">Ninguno</button></span></legend>
          <div class="chips">
            ${BANCO.temas.map(t => `<label class="chip"><input type="checkbox" name="tema" value="${t.n}" ${sel.has(t.n) ? 'checked' : ''} ${t.preguntas ? '' : 'disabled'}><span><b>${dd(t.n)}</b> ${esc(t.corto)} <small>${t.preguntas}</small></span></label>`).join('')}
          </div>
        </fieldset>
        <div class="campos">
          <label>Número de preguntas<input type="number" name="n" min="1" step="1" value="${cfg.pracN}" required inputmode="numeric"></label>
          <label>Segundos por pregunta<input type="number" name="seg" min="10" max="900" step="5" value="${cfg.pracSeg}" required inputmode="numeric"></label>
        </div>
        <label class="check"><input type="checkbox" name="limite" ${cfg.pracLimite ? 'checked' : ''}> Con límite de tiempo total <small>(si lo desmarcas, el cronómetro solo informa y no termina el ejercicio)</small></label>
        <p class="calc" id="pra-calc" aria-live="polite"></p>
        <p class="error" id="pra-err" role="alert"></p>
        <div class="fila"><button class="btn primario grande" type="submit">Empezar práctica</button></div>
      </form>`;
    const f = $('#f-pra');
    const temasSel = () => $$('input[name=tema]:checked', f).map(i => Number(i.value));
    const disp = () => temasSel().reduce((a, n) => a + BANCO.temas.find(t => t.n === n).preguntas, 0);
    const calc = () => {
      const d = disp(), n = Number(f.n.value), s = Number(f.seg.value);
      $('#pra-calc').innerHTML = d ? `Preguntas disponibles en los temas elegidos: <b>${d}</b>${n > 0 && s > 0 ? ` · Tiempo total: <b>${duracion(Math.min(n, d) * s)}</b>` : ''}` : 'Selecciona al menos un tema.';
    };
    f.oninput = calc; calc();
    app.onclick = e => {
      const b = e.target.closest('[data-acc]'); if (!b) return;
      $$('input[name=tema]', f).forEach(i => { if (!i.disabled) i.checked = b.dataset.acc === 'todos'; }); calc();
    };
    f.onsubmit = e => {
      e.preventDefault();
      const ts = temasSel(), d = disp(); let n = Math.floor(Number(f.n.value)); const s = Number(f.seg.value);
      if (!ts.length) return void ($('#pra-err').textContent = 'Selecciona al menos un tema.');
      if (!(n >= 1)) return void ($('#pra-err').textContent = 'Indica cuántas preguntas quieres practicar.');
      if (!(s >= 10 && s <= 900)) return void ($('#pra-err').textContent = 'Los segundos por pregunta deben estar entre 10 y 900.');
      n = Math.min(n, d);
      cfg.pracTemas = ts; cfg.pracN = n; cfg.pracSeg = s; cfg.pracLimite = f.limite.checked; guardar(CLAVES.cfg, cfg);
      empezar({ modo: 'practica', ids: elegir(ts, n), totalSeg: Math.round(n * s), sinLimite: !cfg.pracLimite, permitirVer: true, temas: ts });
    };
  }

  /** Elige n preguntas al azar repartidas de forma equilibrada entre los temas indicados. */
  function elegir(temas, n) {
    const porTema = temas.map(t => barajar(BANCO.preguntas.filter(p => p.tema === t).map(p => p.id))).filter(a => a.length);
    const out = [];
    let orden = barajar(porTema.map((_, i) => i));
    while (out.length < n && porTema.some(a => a.length)) {
      for (const i of orden) { if (out.length >= n) break; if (porTema[i].length) out.push(porTema[i].pop()); }
      orden = barajar(orden);
    }
    return barajar(out);
  }

  // ------------------------------------------------------------------ Examen
  function empezar(o) {
    if (!o.ids.length) return;
    const n = o.ids.length;
    ses = { modo: o.modo, ids: o.ids, temas: o.temas || null, permitirVer: o.permitirVer, sinLimite: !!o.sinLimite,
      totalSeg: o.totalSeg, usado: 0, resp: Array(n).fill(null), revelada: Array(n).fill(false), marcada: Array(n).fill(false),
      tq: Array(n).fill(0), i: 0, inicio: new Date().toISOString(), ultimo: Date.now() };
    guardar(CLAVES.ses, ses);
    ir('examen');
  }
  function pararReloj() { if (tick) { clearInterval(tick); tick = null; } if (ses) guardar(CLAVES.ses, ses); }

  function vistaExamen() {
    const n = ses.ids.length, porPreg = ses.totalSeg / n;
    const titulo = { simulacro: 'Simulacro de examen', practica: 'Práctica por temas', fallos: 'Repaso de fallos' }[ses.modo];
    app.innerHTML = `
      <div class="examen">
        <div class="crono" id="crono">
          <div class="crono-bloque">
            <span class="crono-rot">${ses.sinLimite ? 'Tiempo transcurrido' : 'Tiempo total restante'}</span>
            <span class="crono-num" id="c-total" role="timer">0:00</span>
          </div>
          <div class="crono-bloque crono-preg" id="c-preg-caja">
            <span class="crono-rot">Esta pregunta · disponible <b>${reloj(porPreg)}</b></span>
            <span class="crono-linea"><span class="crono-num peq" id="c-preg">0:00</span><span class="crono-estado" id="c-estado"></span></span>
            <span class="barra-t"><span id="c-barra"></span></span>
          </div>
          <div class="crono-bloque crono-ritmo">
            <span class="crono-rot">Ritmo</span>
            <span class="crono-ritmo-txt" id="c-ritmo">—</span>
          </div>
        </div>
        <div class="ex-cab">
          <span class="ex-modo">${titulo}</span>
          <span class="ex-pos" id="ex-pos"></span>
        </div>
        <div id="ex-preg"></div>
        <div class="ex-botones">
          <button class="btn" type="button" data-acc="ant">← Anterior</button>
          <button class="btn" type="button" data-acc="blanco" title="Quita tu respuesta: la pregunta queda en blanco (no puntúa ni resta)">Dejar en blanco</button>
          <button class="btn" type="button" data-acc="marcar" id="b-marcar">⚑ Marcar para revisar</button>
          ${ses.permitirVer ? '<button class="btn acento" type="button" data-acc="ver" id="b-ver">Ver resultado</button>' : ''}
          <button class="btn primario" type="button" data-acc="sig" id="b-sig">Siguiente →</button>
        </div>
        <details class="mapa" open>
          <summary>Mapa de preguntas <span id="mapa-res"></span></summary>
          <div class="mapa-rej" id="mapa"></div>
          <p class="leyenda"><span class="m resp"></span> respondida <span class="m"></span> en blanco <span class="m marc"></span> marcada <span class="m ok"></span> acertada <span class="m ko"></span> fallada</p>
        </details>
        <div class="fila fin"><button class="btn peligro" type="button" data-acc="fin">Finalizar y corregir</button></div>
      </div>`;
    pintarPregunta();
    ses.ultimo = Date.now();
    pararReloj();
    tick = setInterval(latido, 250);
    latido();
    app.onclick = e => {
      const op = e.target.closest('.opcion');
      if (op && !op.disabled) return responder(Number(op.dataset.i));
      const m = e.target.closest('[data-ir]');
      if (m) return saltar(Number(m.dataset.ir));
      const b = e.target.closest('[data-acc]'); if (!b) return;
      const a = b.dataset.acc;
      if (a === 'ant') saltar(ses.i - 1);
      if (a === 'sig') ses.i === n - 1 ? finalizar(false) : saltar(ses.i + 1);
      if (a === 'blanco') { if (!ses.revelada[ses.i]) { ses.resp[ses.i] = null; pintarPregunta(); } }
      if (a === 'marcar') { ses.marcada[ses.i] = !ses.marcada[ses.i]; pintarPregunta(); }
      if (a === 'ver') { ses.revelada[ses.i] = true; pintarPregunta(); }
      if (a === 'fin') finalizar(false);
    };
  }

  function latido() {
    if (!ses) return;
    const ahora = Date.now(); let dt = (ahora - ses.ultimo) / 1000; ses.ultimo = ahora;
    if (dt < 0 || dt > 120) dt = 0;                     // equipo suspendido o reloj cambiado: no se cuenta
    const n = ses.ids.length, porPreg = ses.totalSeg / n;
    ses.usado += dt; ses.tq[ses.i] += dt;
    const rest = ses.totalSeg - ses.usado;
    const cTotal = $('#c-total'); if (!cTotal) return;
    cTotal.textContent = ses.sinLimite ? reloj(ses.usado) : reloj(rest);
    const crono = $('#crono');
    crono.classList.toggle('poco', !ses.sinLimite && rest <= Math.max(60, ses.totalSeg * 0.1));
    crono.classList.toggle('critico', !ses.sinLimite && rest <= 30);
    // Cronómetro de la pregunta actual
    const t = ses.tq[ses.i], frac = t / porPreg, caja = $('#c-preg-caja');
    $('#c-preg').textContent = reloj(t);
    $('#c-barra').style.width = Math.min(100, frac * 100) + '%';
    const est = frac >= 1 ? 'pasado' : frac >= 0.75 ? 'aviso' : 'bien';
    caja.dataset.estado = est;
    $('#c-estado').textContent = est === 'pasado' ? `Tiempo superado (+${reloj(t - porPreg)})` : est === 'aviso' ? `Quedan ${reloj(porPreg - t)}` : '';
    // Ritmo global: tiempo ideal consumido al llegar a esta pregunta frente al real
    const hechas = ses.resp.filter((r, i) => r !== null || ses.revelada[i]).length;
    const dif = hechas * porPreg - ses.usado, ri = $('#c-ritmo');
    ri.textContent = Math.abs(dif) < 5 ? 'En el ritmo previsto' : dif > 0 ? `${reloj(dif)} de ventaja` : `${reloj(-dif)} de retraso`;
    ri.dataset.estado = dif >= -5 ? 'bien' : dif > -porPreg * 2 ? 'aviso' : 'pasado';
    if (Math.floor(ses.usado) % 5 === 0) guardar(CLAVES.ses, ses);
    if (!ses.sinLimite && rest <= 0) finalizar(true);
  }

  function saltar(i) { const n = ses.ids.length; if (i < 0 || i >= n) return; ses.i = i; pintarPregunta(); const c = $('#ex-preg'); if (c && c.getBoundingClientRect().top < 0) $('.ex-cab').scrollIntoView({ block: 'start' }); }
  function responder(k) { const i = ses.i; if (ses.revelada[i]) return; ses.resp[i] = ses.resp[i] === k ? null : k; pintarPregunta(); }

  function htmlPregunta(p, resp, revelada, num, total) {
    const tema = BANCO.temas.find(t => t.n === p.tema);
    let h = `<article class="preg"><div class="preg-meta"><span class="etq">Tema ${dd(p.tema)} · ${esc(tema.corto)}</span>${num ? `<span class="etq gris">Pregunta ${num}${total ? ' de ' + total : ''}</span>` : ''}</div>
      <div class="enun">${enLinea(p.enunciado)}</div><div class="opciones">`;
    p.opciones.forEach((o, k) => {
      let cls = 'opcion';
      if (resp === k) cls += ' elegida';
      if (revelada) { if (k === p.correcta) cls += ' correcta'; else if (resp === k) cls += ' incorrecta'; }
      const marca = revelada ? (k === p.correcta ? '<span class="op-marca">✔ Correcta</span>' : resp === k ? '<span class="op-marca">✘ Tu respuesta</span>' : '') : '';
      h += `<button type="button" class="${cls}" data-i="${k}" ${revelada ? 'disabled' : ''} aria-pressed="${resp === k}"><span class="op-letra">${LETRAS[k]}</span><span class="op-txt">${enLinea(o)}</span>${marca}</button>`;
    });
    h += '</div>';
    if (revelada) {
      const est = resp === null ? ['blanco', 'En blanco', 'No puntúa ni resta.'] : resp === p.correcta ? ['ok', '¡Correcto!', 'Suma 1 acierto.'] : ['ko', 'Incorrecto', 'Resta 1/3 de acierto.'];
      h += `<div class="veredicto ${est[0]}"><b>${est[1]}</b> ${est[2]} La respuesta correcta es la <b>${LETRAS[p.correcta]}</b>.</div>
        <div class="explicacion"><h3>Explicación</h3>${parrafos(p.explicacion)}</div>`;
    }
    return h + '</article>';
  }

  function pintarPregunta() {
    const n = ses.ids.length, i = ses.i, p = PORID.get(ses.ids[i]);
    $('#ex-pos').textContent = `Pregunta ${i + 1} de ${n}`;
    const caja = $('#ex-preg');
    caja.innerHTML = htmlPregunta(p, ses.resp[i], ses.revelada[i]);
    mates(caja);
    const bm = $('#b-marcar'); bm.classList.toggle('activo', ses.marcada[i]); bm.textContent = ses.marcada[i] ? '⚑ Marcada' : '⚑ Marcar para revisar';
    const bv = $('#b-ver'); if (bv) bv.disabled = ses.revelada[i];
    $('[data-acc=ant]').disabled = i === 0;
    $('[data-acc=blanco]').disabled = ses.revelada[i] || ses.resp[i] === null;
    $('#b-sig').textContent = i === n - 1 ? 'Terminar →' : 'Siguiente →';
    const resp = ses.resp.filter(x => x !== null).length;
    $('#mapa-res').textContent = `· ${resp} respondidas · ${n - resp} en blanco`;
    $('#mapa').innerHTML = ses.ids.map((id, k) => {
      let c = 'm';
      if (ses.revelada[k]) c += ses.resp[k] === null ? ' rev' : ses.resp[k] === PORID.get(id).correcta ? ' ok' : ' ko';
      else if (ses.resp[k] !== null) c += ' resp';
      if (ses.marcada[k]) c += ' marc';
      if (k === i) c += ' act';
      return `<button type="button" class="${c}" data-ir="${k}" aria-label="Ir a la pregunta ${k + 1}">${k + 1}</button>`;
    }).join('');
    guardar(CLAVES.ses, ses);
  }

  document.addEventListener('keydown', e => {
    if (ruta() !== 'examen' || !ses || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (k.length === 1 && idx >= 0) { responder(idx); e.preventDefault(); }
    else if (k === 'arrowright') saltar(ses.i + 1);
    else if (k === 'arrowleft') saltar(ses.i - 1);
    else if (k === 'r' && ses.permitirVer) { ses.revelada[ses.i] = true; pintarPregunta(); }
  });

  function finalizar(porTiempo) {
    const n = ses.ids.length, blancas = ses.resp.filter(x => x === null).length;
    if (!porTiempo && !confirm(blancas ? `Vas a finalizar con ${blancas} pregunta${blancas === 1 ? '' : 's'} en blanco de ${n}. ¿Corregir ahora?` : '¿Finalizar y corregir ahora?')) return;
    pararReloj();
    let A = 0, E = 0; const porTema = {}; const detalle = [];
    ses.ids.forEach((id, k) => {
      const p = PORID.get(id), r = ses.resp[k];
      const t = porTema[p.tema] || (porTema[p.tema] = { a: 0, e: 0, b: 0 });
      if (r === null) t.b++; else if (r === p.correcta) { A++; t.a++; } else { E++; t.e++; }
      detalle.push({ id, r, seg: Math.round(ses.tq[k]) });
    });
    const nota = notaOficial(A, E, n);
    const res = { fecha: new Date().toISOString(), modo: ses.modo, n, A, E, B: n - A - E, nota, seg: Math.round(ses.usado), totalSeg: ses.totalSeg, sinLimite: ses.sinLimite, porTiempo: !!porTiempo, porTema, temas: Object.keys(porTema).map(Number).sort((a, b) => a - b) };
    const hist = leer(CLAVES.hist, []); hist.push(res); guardar(CLAVES.hist, hist.slice(-300));
    // Registro de fallos pendientes: entra lo fallado, sale lo acertado
    const f = new Set(leer(CLAVES.fallos, []));
    detalle.forEach(d => { const p = PORID.get(d.id); if (d.r === null) return; if (d.r === p.correcta) f.delete(d.id); else f.add(d.id); });
    guardar(CLAVES.fallos, Array.from(f));
    ultimoResultado = Object.assign({ detalle }, res);
    ses = null; borrar(CLAVES.ses);
    ir('resultados');
  }

  // ------------------------------------------------------------------ Resultados
  function vistaResultados() {
    const r = ultimoResultado, apto = r.nota >= 5, mostrada = Math.max(0, r.nota);
    const fallos = r.detalle.filter(d => d.r !== null && d.r !== PORID.get(d.id).correcta);
    const blancos = r.detalle.filter(d => d.r === null);
    const titulo = { simulacro: 'Simulacro de examen', practica: 'Práctica por temas', fallos: 'Repaso de fallos' }[r.modo];
    const pct = x => (r.n ? (x / r.n * 100).toFixed(0) : 0) + ' %';
    app.innerHTML = `
      <h1>Resultado · ${titulo}</h1>
      ${r.porTiempo ? '<div class="aviso"><div><b>Se agotó el tiempo.</b> Se han corregido las respuestas que tenías marcadas; el resto cuentan como preguntas en blanco.</div></div>' : ''}
      <section class="resultado ${apto ? 'apto' : 'noapto'}">
        <div class="nota-caja">
          <span class="nota-rot">Nota oficial (Annex II)</span>
          <span class="nota-num">${n3(mostrada)}</span>
          <span class="nota-apto">${apto ? 'APTO' : 'NO APTO'}</span>
          <span class="nota-sub">${apto ? 'Igual o superior a 5,000' : 'Inferior a 5,000'}</span>
        </div>
        <div class="nota-det">
          <p class="formula-box">\\[ N = \\frac{A - \\frac{E}{3}}{n} \\times 10 = \\frac{${r.A} - \\frac{${r.E}}{3}}{${r.n}} \\times 10 = ${n3(r.nota).replace(',', '{,}')} \\]</p>
          ${r.nota < 0 ? '<p class="nota-peq">La fórmula da un valor negativo; como la escala es de 0 a 10, la nota es 0,000.</p>' : ''}
          <div class="cifras">
            <div class="c-ok"><b>${r.A}</b><span>aciertos · ${pct(r.A)}</span></div>
            <div class="c-ko"><b>${r.E}</b><span>errores · ${pct(r.E)} · restan ${n3(r.E / 3)}</span></div>
            <div class="c-bl"><b>${r.B}</b><span>en blanco · ${pct(r.B)}</span></div>
            <div><b>${duracion(r.seg)}</b><span>tiempo empleado${r.sinLimite ? '' : ' de ' + duracion(r.totalSeg)} · ${duracion(r.seg / r.n)} por pregunta</span></div>
          </div>
          <div class="barra-res" role="img" aria-label="${r.A} aciertos, ${r.E} errores, ${r.B} en blanco"><span class="ok" style="width:${r.A / r.n * 100}%"></span><span class="ko" style="width:${r.E / r.n * 100}%"></span><span class="bl" style="width:${r.B / r.n * 100}%"></span></div>
        </div>
      </section>
      <section class="panel">
        <h2>Desglose por tema</h2>
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th>Tema</th><th class="num">Preg.</th><th class="num">Aciertos</th><th class="num">Errores</th><th class="num">Blanco</th><th class="num">Nota del tema</th></tr></thead>
          <tbody>${r.temas.map(t => { const x = r.porTema[t], nt = x.a + x.e + x.b, nn = notaOficial(x.a, x.e, nt); const tm = BANCO.temas.find(y => y.n === t); return `<tr><td><b>${dd(t)}</b> ${esc(tm.corto)}</td><td class="num">${nt}</td><td class="num">${x.a}</td><td class="num">${x.e}</td><td class="num">${x.b}</td><td class="num"><span class="pild ${nn >= 5 ? 'ok' : 'ko'}">${n3(Math.max(0, nn))}</span></td></tr>`; }).join('')}</tbody>
        </table></div>
      </section>
      <section class="panel">
        <h2>Revisión</h2>
        <div class="pestanas" role="tablist">
          <button type="button" class="pest activo" data-rev="fallos" role="tab">Fallos (${fallos.length})</button>
          <button type="button" class="pest" data-rev="blancos" role="tab">En blanco (${blancos.length})</button>
          <button type="button" class="pest" data-rev="todas" role="tab">Todas (${r.n})</button>
        </div>
        <div id="revision"></div>
      </section>
      <div class="fila fin">
        <a class="btn primario" href="#/${r.modo === 'simulacro' ? 'simulacro' : 'practica'}">Hacer otro</a>
        <a class="btn" href="#/historial">Ver historial</a>
        <a class="btn" href="#/inicio">Inicio</a>
      </div>`;
    const pintarRev = cual => {
      const lista = cual === 'fallos' ? fallos : cual === 'blancos' ? blancos : r.detalle;
      const caja = $('#revision');
      caja.innerHTML = lista.length ? lista.map(d => {
        const p = PORID.get(d.id), num = r.detalle.indexOf(d) + 1;
        return `<div class="rev-item">${htmlPregunta(p, d.r, true, num, r.n)}<p class="rev-res">Tu respuesta: <b>${d.r === null ? 'en blanco' : LETRAS[d.r]}</b> · Respuesta correcta: <b>${LETRAS[p.correcta]}</b> · Tiempo dedicado: ${duracion(d.seg)}</p></div>`;
      }).join('') : `<p class="vacio">${cual === 'fallos' ? '¡Ningún fallo! 🎉' : 'No hay preguntas en este apartado.'}</p>`;
      mates(caja);
      $$('.pest').forEach(b => b.classList.toggle('activo', b.dataset.rev === cual));
    };
    pintarRev('fallos');
    mates(app);
    app.onclick = e => { const b = e.target.closest('[data-rev]'); if (b) pintarRev(b.dataset.rev); };
  }

  // ------------------------------------------------------------------ Historial
  function vistaHistorial() {
    const hist = leer(CLAVES.hist, []);
    const nombre = { simulacro: 'Simulacro', practica: 'Práctica', fallos: 'Repaso de fallos' };
    const sims = hist.filter(h => h.modo === 'simulacro');
    const todosA = hist.reduce((a, h) => a + h.A, 0), todosN = hist.reduce((a, h) => a + h.n, 0);
    // Rendimiento acumulado por tema
    const acum = {}; hist.forEach(h => Object.keys(h.porTema || {}).forEach(t => { const x = h.porTema[t], y = acum[t] || (acum[t] = { a: 0, e: 0, b: 0 }); y.a += x.a; y.e += x.e; y.b += x.b; }));
    let grafico = '';
    if (hist.length >= 2) {
      const W = 640, H = 180, mi = 36, md = 12, ms = 12, mb = 26, ult = hist.slice(-30);
      const x = i => mi + (ult.length === 1 ? 0 : i * (W - mi - md) / (ult.length - 1)), y = v => ms + (10 - Math.max(0, Math.min(10, v))) * (H - ms - mb) / 10;
      grafico = `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución de las últimas ${ult.length} notas">
        ${[0, 2.5, 5, 7.5, 10].map(v => `<line x1="${mi}" x2="${W - md}" y1="${y(v)}" y2="${y(v)}" class="${v === 5 ? 'g-corte' : 'g-rej'}"/><text x="${mi - 6}" y="${y(v) + 4}" text-anchor="end" class="g-txt">${String(v).replace('.', ',')}</text>`).join('')}
        <text x="${W - md}" y="${y(5) - 5}" text-anchor="end" class="g-txt g-apto">aprobado 5,000</text>
        <polyline fill="none" class="g-linea" points="${ult.map((h, i) => `${x(i).toFixed(1)},${y(h.nota).toFixed(1)}`).join(' ')}"/>
        ${ult.map((h, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(h.nota).toFixed(1)}" r="${h.modo === 'simulacro' ? 5 : 3.5}" class="g-pto ${h.nota >= 5 ? 'ok' : 'ko'}"><title>${nombre[h.modo]} · ${fechaTxt(h.fecha)} · ${n3(Math.max(0, h.nota))}</title></circle>`).join('')}
        <text x="${mi}" y="${H - 6}" class="g-txt">más antiguo</text><text x="${W - md}" y="${H - 6}" text-anchor="end" class="g-txt">más reciente</text>
      </svg><p class="nota-peq">Últimos ${ult.length} ejercicios. Los puntos grandes son simulacros completos.</p>`;
    }
    app.innerHTML = `
      <h1>Historial</h1>
      <p class="entrada">Tus resultados se guardan solo en este navegador (<code>localStorage</code>); no se envían a ningún servidor.</p>
      ${hist.length ? `
      <section class="panel"><div class="cifras">
        <div><b>${hist.length}</b><span>ejercicios</span></div>
        <div><b>${sims.length ? n3(sims.reduce((a, h) => a + h.nota, 0) / sims.length) : '—'}</b><span>media de simulacros</span></div>
        <div><b>${sims.length ? n3(Math.max(...sims.map(h => h.nota))) : '—'}</b><span>mejor simulacro</span></div>
        <div><b>${todosN ? (todosA / todosN * 100).toFixed(1).replace('.', ',') + ' %' : '—'}</b><span>aciertos sobre ${todosN} preguntas</span></div>
      </div>${grafico}</section>
      <section class="panel"><h2>Rendimiento acumulado por tema</h2>
        <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Tema</th><th class="num">Respondidas</th><th class="num">% acierto</th><th class="num">Nota equivalente</th></tr></thead><tbody>
        ${BANCO.temas.map(t => { const a = acum[t.n]; if (!a) return `<tr><td><b>${dd(t.n)}</b> ${esc(t.corto)}</td><td class="num">0</td><td class="num">—</td><td class="num">—</td></tr>`; const nt = a.a + a.e + a.b, nn = notaOficial(a.a, a.e, nt); return `<tr><td><b>${dd(t.n)}</b> ${esc(t.corto)}</td><td class="num">${a.a + a.e}</td><td class="num">${a.a + a.e ? (a.a / (a.a + a.e) * 100).toFixed(0) + ' %' : '—'}</td><td class="num"><span class="pild ${nn >= 5 ? 'ok' : 'ko'}">${n3(Math.max(0, nn))}</span></td></tr>`; }).join('')}
        </tbody></table></div></section>
      <section class="panel"><h2>Todos los ejercicios</h2>
        <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Fecha</th><th>Modo</th><th class="num">n</th><th class="num">A</th><th class="num">E</th><th class="num">B</th><th class="num">Tiempo</th><th class="num">Nota</th><th></th></tr></thead><tbody>
        ${hist.map((h, i) => `<tr><td>${fechaTxt(h.fecha)}</td><td>${nombre[h.modo] || h.modo}${h.modo === 'practica' && h.temas ? ` <small>(temas ${h.temas.join(', ')})</small>` : ''}</td><td class="num">${h.n}</td><td class="num">${h.A}</td><td class="num">${h.E}</td><td class="num">${h.B}</td><td class="num">${reloj(h.seg)}</td><td class="num"><span class="pild ${h.nota >= 5 ? 'ok' : 'ko'}">${n3(Math.max(0, h.nota))}</span></td><td class="num"><button type="button" class="enlace" data-del="${i}" aria-label="Eliminar este resultado">Eliminar</button></td></tr>`).reverse().join('')}
        </tbody></table></div>
        <div class="fila"><button type="button" class="btn" data-acc="exportar">Exportar historial (JSON)</button><button type="button" class="btn peligro" data-acc="vaciar">Borrar todo el historial</button></div>
      </section>` : '<p class="vacio">Todavía no has terminado ningún ejercicio. <a href="#/simulacro">Haz tu primer simulacro</a>.</p>'}`;
    app.onclick = e => {
      const d = e.target.closest('[data-del]');
      if (d) { const h = leer(CLAVES.hist, []); h.splice(Number(d.dataset.del), 1); guardar(CLAVES.hist, h); return pintar(); }
      const b = e.target.closest('[data-acc]'); if (!b) return;
      if (b.dataset.acc === 'vaciar' && confirm('¿Borrar todo el historial y la lista de fallos pendientes? No se puede deshacer.')) { borrar(CLAVES.hist); borrar(CLAVES.fallos); pintar(); }
      if (b.dataset.acc === 'exportar') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(hist, null, 2)], { type: 'application/json' }));
        a.download = 'historial_oposicion_uv.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    };
  }

  // ------------------------------------------------------------------ Arranque
  window.addEventListener('beforeunload', () => { if (ses) guardar(CLAVES.ses, ses); });
  document.addEventListener('visibilitychange', () => { if (ses) guardar(CLAVES.ses, ses); });

  cargarBanco().then(b => {
    BANCO = b; b.preguntas.forEach(p => PORID.set(p.id, p));
    const pend = leer(CLAVES.ses, null);
    if (pend && !pend.ids.every(id => PORID.has(id))) borrar(CLAVES.ses);
    cfg.pracTemas = (cfg.pracTemas || []).filter(n => b.temas.some(t => t.n === n));
    if (!cfg.pracTemas.length) cfg.pracTemas = [b.temas[0].n];
    pintar();
  }).catch(err => {
    app.innerHTML = `<div class="aviso"><div><b>No se ha podido cargar el banco de preguntas.</b> Comprueba que existen <code>data/questions.json</code> y <code>data/questions.js</code> (se generan con <code>node herramientas/build.mjs</code>). Detalle: ${esc(err.message)}</div></div>`;
  });
})();
