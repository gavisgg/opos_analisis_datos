// Compila fuentes/ -> teoria/*.pdf, ejercicios/*.pdf, soluciones/*.pdf y data/questions.json
//
//   node herramientas/build.mjs               -> todo
//   node herramientas/build.mjs 7 8           -> solo los temas 7 y 8
//   node herramientas/build.mjs 7 --teoria    -> solo el PDF de teoría del tema 7
//   node herramientas/build.mjs 7 --preguntas -> solo ejercicios + soluciones del tema 7
//   node herramientas/build.mjs 7 --check     -> valida las fuentes sin generar PDF
//   node herramientas/build.mjs 7 --figuras   -> además guarda cada <figure> como PNG en herramientas/.tmp/tema_07/
//   node herramientas/build.mjs --json        -> solo regenera data/questions.json y data/questions.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import katex from 'katex';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const FUENTES = path.join(RAIZ, 'fuentes');
const TMP = path.join(AQUI, '.tmp');
const TEMAS = JSON.parse(fs.readFileSync(path.join(FUENTES, 'temas.json'), 'utf8'));
const CSS_URL = pathToFileURL(path.join(AQUI, 'pdf.css')).href;
const KATEX_CSS_URL = pathToFileURL(path.join(AQUI, 'node_modules', 'katex', 'dist', 'katex.min.css')).href;
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(p => p && fs.existsSync(p));

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--')));
const nums = args.filter(a => /^\d+$/.test(a)).map(Number);
const temasSel = nums.length ? TEMAS.filter(t => nums.includes(t.n)) : TEMAS;
const soloCheck = flags.has('--check');
const soloJson = flags.has('--json');
const hacerTeoria = !soloJson && (flags.has('--teoria') || !flags.has('--preguntas'));
const hacerPreg = !soloJson && (flags.has('--preguntas') || !flags.has('--teoria'));

const dd = n => String(n).padStart(2, '0');
const dirTema = t => path.join(FUENTES, `tema_${dd(t.n)}`);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cssStr = s => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
let errores = 0, avisos = 0;
const error = m => { errores++; console.error('  ✖ ' + m); };
const aviso = m => { avisos++; console.warn('  ⚠ ' + m); };

// ---------------------------------------------------------------- Fórmulas
const desEnt = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ');
function mates(html, donde) {
  // No tocar <pre>, <code>, <svg>, <script>, <style>
  const partes = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<svg[\s\S]*?<\/svg>)/gi);
  return partes.map((p, i) => {
    if (i % 2) return p;
    const r = (tex, display) => {
      try {
        return katex.renderToString(desEnt(tex).trim(), { displayMode: display, throwOnError: true, strict: false, output: 'html' });
      } catch (e) {
        error(`${donde}: fórmula inválida  ${tex.slice(0, 90).replace(/\s+/g, ' ')}  →  ${e.message.replace(/^KaTeX parse error: /, '')}`);
        return `<code style="color:#b3261e">${esc(tex)}</code>`;
      }
    };
    return p.replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => r(t, true)).replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => r(t, false));
  }).join('');
}

// ---------------------------------------------------------------- Plantillas
function plantilla({ titulo, cabIzq, cabDer, cuerpo }) {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
<link rel="stylesheet" href="${KATEX_CSS_URL}">
<link rel="stylesheet" href="${CSS_URL}">
<style>
@page { @top-left { content: ${cssStr(cabIzq)}; } @top-right { content: ${cssStr(cabDer)}; } }
@page :first { @top-left { content: none; } @top-right { content: none; } }
</style></head><body>
${cuerpo}
</body></html>`;
}
function portada(t, tipo, sub) {
  return `<section class="portada"><div class="franja"></div><div class="contenido">
<div class="serie">Universitat de València · Bolsa A2 · A2_26116BOL</div>
<div class="tipo">${tipo}</div>
<div class="num"><small>Tema</small>${dd(t.n)}</div>
<h1>${esc(t.titulo)}</h1></div>
<div class="pie"><b>Escala técnica media de planificación, análisis y evaluación</b><br>Subescala de evaluación y análisis de datos (grupo A, subgrupo A2)<br>${sub}</div></section>`;
}

// ---------------------------------------------------------------- Teoría
const ETIQUETAS = { clave: 'Concepto clave', examen: 'Ojo en el examen', ejemplo: 'Ejemplo resuelto', resumen: 'Resumen visual', intuicion: 'Intuición', demo: 'Demostración paso a paso', ley: 'Texto normativo', error: 'Error frecuente' };

function leerTeoria(t) {
  const d = dirTema(t);
  if (!fs.existsSync(d)) return null;
  const fs_ = fs.readdirSync(d).filter(f => /^teoria.*\.html$/i.test(f)).sort();
  if (!fs_.length) return null;
  return fs_.map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('\n\n');
}

function montarTeoria(t, src) {
  const donde = `Tema ${t.n} teoría`;
  let html = src.replace(/<!--[\s\S]*?-->/g, '');
  if (/<(html|body|head)\b/i.test(html)) error(`${donde}: los ficheros de teoría deben ser fragmentos (sin <html>, <head> ni <body>)`);
  if (/\$\$/.test(html.replace(/<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>/gi, ''))) aviso(`${donde}: aparece "$$"; las fórmulas se escriben con \\( \\) y \\[ \\]`);
  // Cajas: añade el rótulo
  html = html.replace(/<div class="caja ([a-z]+)([^"]*)"([^>]*)>/g, (m, tipo, resto, attrs) => {
    if (!ETIQUETAS[tipo]) { error(`${donde}: tipo de caja desconocido "${tipo}"`); return m; }
    const mt = attrs.match(/data-titulo="([^"]*)"/);
    return `<div class="caja ${tipo}${resto}"${attrs}><div class="caja-tit">${ETIQUETAS[tipo]}${mt ? ` · <span>${mt[1]}</span>` : ''}</div>`;
  });
  // Numeración de secciones + índice
  let n2 = 0, n3 = 0; const indice = [];
  html = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (m, niv, attrs, txt) => {
    if (/sin-num/.test(attrs)) return m;
    let num;
    if (niv === '2') { n2++; n3 = 0; num = `${n2}`; } else { n3++; num = `${n2}.${n3}`; }
    const id = `sec-${num.replace('.', '-')}`;
    indice.push({ niv, num, txt: txt.replace(/<[^>]+>/g, '').trim(), id });
    return `<h${niv} id="${id}"${attrs}><span class="nsec">${num}</span>${txt}</h${niv}>`;
  });
  if (n2 === 0) error(`${donde}: no hay ningún <h2>`);
  html = mates(html, donde);
  const toc = `<nav class="indice"><h2 class="sin-num">Índice</h2><ol>${indice.map(e => `<li class="n${e.niv}"><a href="#${e.id}"><span class="nsec">${e.num}</span>${mates(e.txt, donde)}</a></li>`).join('')}</ol></nav>`;
  const nFig = (html.match(/<figure\b/g) || []).length;
  const palabras = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').split(/\s+/).length;
  console.log(`  teoría: ${n2} secciones, ${indice.length - n2} subsecciones, ${nFig} figuras SVG, ~${palabras} palabras`);
  return plantilla({
    titulo: `Tema ${dd(t.n)} · ${t.corto} · Teoría`,
    cabIzq: `Tema ${dd(t.n)} · ${t.corto}`, cabDer: 'Teoría',
    cuerpo: portada(t, 'Temario · Teoría completa', 'Material de estudio autosuficiente · Normativa vigente a la fecha de la convocatoria') + toc + `<main>${html}</main>`,
  });
}

// ---------------------------------------------------------------- Preguntas
const N_PREG = 400; // preguntas por tema (bloques de 100)
function leerPreguntas(t) {
  const d = dirTema(t);
  if (!fs.existsSync(d)) return null;
  const fs_ = fs.readdirSync(d).filter(f => /^preguntas.*\.txt$/i.test(f)).sort();
  if (!fs_.length) return null;
  const donde = `Tema ${t.n} preguntas`;
  const txt = fs_.map(f => fs.readFileSync(path.join(d, f), 'utf8')).join('\n').replace(/\r/g, '').replace(/^\uFEFF/, '');
  const bloques = txt.split(/^###\s*(\d+)\s*$/m);
  const out = [];
  for (let i = 1; i < bloques.length; i += 2) {
    const num = Number(bloques[i]);
    const campos = {}; let actual = null;
    for (const linea of bloques[i + 1].split('\n')) {
      const m = linea.match(/^(Q:|A\)|B\)|C\)|D\)|ANS:|EXP:)\s?(.*)$/);
      if (m) { actual = m[1].replace(/[:)]/, ''); if (campos[actual] !== undefined) error(`${donde} nº ${num}: campo ${m[1]} repetido`); campos[actual] = m[2]; }
      else if (actual) campos[actual] += '\n' + linea;
    }
    for (const k of Object.keys(campos)) campos[k] = campos[k].trim();
    const falta = ['Q', 'A', 'B', 'C', 'D', 'ANS', 'EXP'].filter(k => !campos[k]);
    if (falta.length) { error(`${donde} nº ${num}: faltan campos ${falta.join(', ')}`); continue; }
    const ans = campos.ANS.toUpperCase();
    if (!/^[ABCD]$/.test(ans)) { error(`${donde} nº ${num}: ANS debe ser A, B, C o D (es "${campos.ANS}")`); continue; }
    const ops = [campos.A, campos.B, campos.C, campos.D];
    if (new Set(ops.map(o => o.toLowerCase())).size < 4) error(`${donde} nº ${num}: hay opciones duplicadas`);
    if (campos.EXP.length < 120) aviso(`${donde} nº ${num}: explicación muy corta (${campos.EXP.length} caracteres)`);
    out.push({ id: `T${dd(t.n)}-${String(num).padStart(3, '0')}`, tema: t.n, num, enunciado: campos.Q, opciones: ops, correcta: 'ABCD'.indexOf(ans), explicacion: campos.EXP });
  }
  out.sort((a, b) => a.num - b.num);
  const numsVistos = out.map(p => p.num);
  for (let k = 1; k <= N_PREG; k++) if (!numsVistos.includes(k)) error(`${donde}: falta la pregunta nº ${k}`);
  if (new Set(numsVistos).size !== numsVistos.length) error(`${donde}: hay números de pregunta repetidos`);
  if (out.length !== N_PREG) error(`${donde}: hay ${out.length} preguntas válidas y deben ser exactamente ${N_PREG}`);
  const dist = [0, 1, 2, 3].map(i => out.filter(p => p.correcta === i).length);
  console.log(`  preguntas: ${out.length} · reparto de correctas A/B/C/D = ${dist.join('/')}`);
  for (let b = 0; b < N_PREG; b += 100) {
    const db = [0, 1, 2, 3].map(i => out.filter(p => p.num > b && p.num <= b + 100 && p.correcta === i).length);
    if (db.some(x => x < 18 || x > 32)) aviso(`${donde}: reparto de letras correctas desequilibrado en ${b + 1}-${b + 100} (${db.join('/')}); debe quedar entre 18 y 32 por letra`);
  }
  const vistos = new Map();
  for (const p of out) { const k = p.enunciado.toLowerCase().replace(/\s+/g, ' '); if (vistos.has(k)) aviso(`${donde}: enunciado duplicado en nº ${vistos.get(k)} y nº ${p.num}`); vistos.set(k, p.num); }
  return out;
}
const bloque = s => s.split(/\n\s*\n/).map(p => `<p>${p.trim()}</p>`).join('').replace(/<p>(\s*<(?:pre|table|ul|ol|div)[\s\S]*?<\/(?:pre|table|ul|ol|div)>\s*)<\/p>/g, '$1');
const enLinea = s => s.replace(/\n\s*\n/g, '<br>');

function montarEjercicios(t, ps) {
  const donde = `Tema ${t.n} ejercicios`;
  const cuerpo = ps.map(p => `<div class="preg"><div class="enun"><span class="np">${p.num}</span>${enLinea(p.enunciado)}</div><ol class="ops">${p.opciones.map((o, i) => `<li><span class="lt">${'ABCD'[i]})</span>${enLinea(o)}</li>`).join('')}</ol></div>`).join('\n');
  const instr = `<div class="instrucciones"><h2 class="sin-num">Instrucciones</h2>
<p>Este cuaderno contiene <b>${N_PREG} preguntas tipo test</b> del Tema ${t.n}, con cuatro respuestas alternativas (A, B, C, D) de las que <b>solo una es correcta</b>, con el mismo formato que la prueba de la convocatoria (Annex II).</p>
<p><b>Calificación oficial:</b> \\( N = \\dfrac{A - \\frac{E}{d-1}}{n} \\times 10 \\), con \\(d = 4\\): cada error descuenta \\(1/3\\) de acierto y las preguntas en blanco no puntúan. Se aprueba con \\(N \\ge 5{,}000\\).</p>
<p><b>Ritmo recomendado:</b> 1 min 30 s por pregunta (37 min 30 s cada tanda de 25 preguntas; el cuaderno completo son dieciséis tandas, 600 minutos en total). Las preguntas 1 a 100, 101 a 200, 201 a 300 y 301 a 400 forman cuatro vueltas completas al tema, de modo que puedes usar las tres últimas como repaso. Las soluciones razonadas están en el cuaderno <i>Tema_${dd(t.n)}_Soluciones.pdf</i>.</p></div>`;
  return plantilla({ titulo: `Tema ${dd(t.n)} · ${t.corto} · Ejercicios`, cabIzq: `Tema ${dd(t.n)} · ${t.corto}`, cabDer: 'Ejercicios tipo test',
    cuerpo: portada(t, `Cuaderno de ejercicios · ${N_PREG} preguntas tipo test`, 'Cuatro alternativas · una sola correcta · cada error descuenta 1/3') + mates(instr + cuerpo, donde) });
}
function montarSoluciones(t, ps) {
  const donde = `Tema ${t.n} soluciones`;
  let tablas = '';
  for (let b = 0; b < N_PREG; b += 100) {
    tablas += `<p class="nota"><b>Preguntas ${b + 1} a ${b + 100}</b></p><table class="plantilla"><tbody>`;
    for (let f = 0; f < 10; f++) { tablas += '<tr>'; for (let c = 0; c < 10; c++) { const p = ps[b + c * 10 + f]; tablas += p ? `<td>${p.num} · <b>${'ABCD'[p.correcta]}</b></td>` : '<td></td>'; } tablas += '</tr>'; }
    tablas += '</tbody></table>';
  }
  const plant = `<div class="instrucciones"><h2 class="sin-num">Plantilla de respuestas correctas</h2>${tablas}
<p class="nota">Corrige con la fórmula oficial: \\( N = \\dfrac{A - E/3}{n} \\times 10 \\)</p><p class="nota">Ejemplo con una vuelta de 100 preguntas (\\(n=100\\)): 70 aciertos, 21 errores y 9 en blanco dan \\( N = \\dfrac{70 - 21/3}{100}\\times 10 = 6{,}300 \\)</p></div>`;
  const cuerpo = ps.map(p => `<div class="sol"><div class="cab"><span class="np">${p.num}</span><span class="resp">Respuesta correcta: ${'ABCD'[p.correcta]}</span></div><div class="enun-mini">${enLinea(p.enunciado)}</div><div class="correcta-txt"><b>${'ABCD'[p.correcta]})</b> ${enLinea(p.opciones[p.correcta])}</div><div class="exp">${bloque(p.explicacion)}</div></div>`).join('\n');
  return plantilla({ titulo: `Tema ${dd(t.n)} · ${t.corto} · Soluciones`, cabIzq: `Tema ${dd(t.n)} · ${t.corto}`, cabDer: 'Soluciones razonadas',
    cuerpo: portada(t, `Soluciones razonadas · ${N_PREG} preguntas`, 'Letra correcta y explicación de por qué lo es y por qué fallan las otras tres') + mates(plant + cuerpo, donde) });
}

// ---------------------------------------------------------------- PDF
let navegador = null;
async function aPDF(html, nombreTmp, destino, figurasDir) {
  fs.mkdirSync(TMP, { recursive: true });
  const f = path.join(TMP, nombreTmp);
  fs.writeFileSync(f, html, 'utf8');
  if (soloCheck) return;
  if (!navegador) {
    if (!CHROME) throw new Error('No se encuentra Chrome/Edge. Define la variable CHROME_PATH.');
    const puppeteer = (await import('puppeteer-core')).default;
    navegador = await puppeteer.launch({ executablePath: CHROME, headless: true });
  }
  const page = await navegador.newPage();
  await page.goto(pathToFileURL(f).href, { waitUntil: 'load', timeout: 0 });
  await page.evaluate(() => document.fonts.ready);
  if (figurasDir) {
    fs.mkdirSync(figurasDir, { recursive: true });
    for (const v of fs.readdirSync(figurasDir)) if (/^fig_\d+\.png$/.test(v)) fs.unlinkSync(path.join(figurasDir, v));
    await page.setViewport({ width: 800, height: 1000, deviceScaleFactor: 2 });
    const figs = await page.$$('figure');
    for (let i = 0; i < figs.length; i++) await figs[i].screenshot({ path: path.join(figurasDir, `fig_${dd(i + 1)}.png`) });
    console.log(`  ${figs.length} figuras guardadas como PNG en ${path.relative(RAIZ, figurasDir)}`);
  }
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  await page.pdf({ path: destino, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true, timeout: 0 });
  await page.close();
  const buf = fs.readFileSync(destino);
  const pags = (buf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
  console.log(`  → ${path.relative(RAIZ, destino)}  (${pags} páginas, ${(buf.length / 1024).toFixed(0)} KB)`);
}

// ---------------------------------------------------------------- JSON
function escribirJSON() {
  const todas = [];
  const guardaErr = errores;
  for (const t of TEMAS) { const ps = leerPreguntasSilencioso(t); if (ps) todas.push(...ps); }
  errores = guardaErr;
  const datos = {
    meta: { convocatoria: 'A2_26116BOL · Universitat de València · Subescala de evaluación y análisis de datos', opciones: 4, penalizacion: '1/3', total: todas.length, generado: new Date().toISOString().slice(0, 10) },
    temas: TEMAS.map(t => ({ n: t.n, corto: t.corto, titulo: t.titulo, teoria: `teoria/Tema_${dd(t.n)}_${t.slug}.pdf`, ejercicios: `ejercicios/Tema_${dd(t.n)}_Ejercicios.pdf`, soluciones: `soluciones/Tema_${dd(t.n)}_Soluciones.pdf`, preguntas: todas.filter(p => p.tema === t.n).length })),
    preguntas: todas,
  };
  fs.mkdirSync(path.join(RAIZ, 'data'), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, 'data', 'questions.json'), JSON.stringify(datos, null, 1), 'utf8');
  fs.writeFileSync(path.join(RAIZ, 'data', 'questions.js'), '// Generado por herramientas/build.mjs (copia de questions.json para abrir la app sin servidor)\nwindow.BANCO = ' + JSON.stringify(datos) + ';\n', 'utf8');
  console.log(`data/questions.json: ${todas.length} preguntas (${datos.temas.map(x => x.preguntas).join(', ')})`);
}
function leerPreguntasSilencioso(t) {
  const l = console.log, w = console.warn, e = console.error;
  console.log = console.warn = console.error = () => {};
  try { return leerPreguntas(t); } finally { console.log = l; console.warn = w; console.error = e; }
}

// ---------------------------------------------------------------- Principal
for (const t of temasSel) {
  if (soloJson) break;
  console.log(`\nTema ${dd(t.n)} · ${t.corto}`);
  if (hacerTeoria) {
    const src = leerTeoria(t);
    if (!src) aviso(`Tema ${t.n}: no hay fuentes/tema_${dd(t.n)}/teoria*.html`);
    else await aPDF(montarTeoria(t, src), `tema_${dd(t.n)}_teoria.html`, path.join(RAIZ, 'teoria', `Tema_${dd(t.n)}_${t.slug}.pdf`), flags.has('--figuras') ? path.join(TMP, `tema_${dd(t.n)}`) : null);
  }
  if (hacerPreg) {
    const ps = leerPreguntas(t);
    if (!ps) aviso(`Tema ${t.n}: no hay fuentes/tema_${dd(t.n)}/preguntas*.txt`);
    else {
      await aPDF(montarEjercicios(t, ps), `tema_${dd(t.n)}_ejercicios.html`, path.join(RAIZ, 'ejercicios', `Tema_${dd(t.n)}_Ejercicios.pdf`));
      await aPDF(montarSoluciones(t, ps), `tema_${dd(t.n)}_soluciones.html`, path.join(RAIZ, 'soluciones', `Tema_${dd(t.n)}_Soluciones.pdf`));
    }
  }
}
if (navegador) await navegador.close();
if (!soloCheck && (hacerPreg || soloJson)) { console.log(''); escribirJSON(); }
console.log(`\n${errores} errores, ${avisos} avisos`);
process.exit(errores ? 1 : 0);
