# Guía de redacción de un tema (teoría + 400 preguntas)

Proyecto: material de estudio **completo y único** para la bolsa de trabajo de la **Universitat de València (UV)**,
grupo A, subgrupo A2, escala técnica media de planificación, análisis y evaluación, **subescala de evaluación y
análisis de datos** (convocatoria `A2_26116BOL`, resolución de 09/11/2026). Hoy es diciembre de 2026.

- **Examen:** test de 4 alternativas, una sola correcta; blanco no puntúa; cada error resta 1/3.
  Nota = ((A − E/3) / n) × 10, aprobado con 5,000.
- **Normativa aplicable:** la vigente en la fecha de publicación de la convocatoria en el DOGV (noviembre de 2026).
- **El opositor solo estudiará con este material.** No se resume ni se remite a bibliografía: todo lo que pueda
  preguntarse debe estar explicado dentro del PDF.
- **Idioma:** castellano. Los nombres oficiales en valenciano (órganos, programas, siglas como SAIQ) se dan también
  la primera vez con `<span class="val">…</span>`, porque el examen puede usarlos.

## Reglas de trabajo

1. **Prohibido ejecutar cualquier comando de git.**
2. Escribe solo dentro de `fuentes/tema_XX/` (XX = tu tema con dos cifras). No modifiques `herramientas/` ni otros
   temas: otros agentes trabajan a la vez en ellos. Si necesitas algo del sistema de compilación, dilo en tu informe final.
3. Scripts auxiliares de cálculo o ficheros temporales: en `herramientas/.tmp/tema_XX/` (bórralos o déjalos ahí, no en la raíz).
4. Escribe los ficheros **por partes** (cada `Write` de unas 4.000–7.000 palabras como mucho) para no perder trabajo.
5. Compila **solo tu tema**: `node herramientas/build.mjs XX --figuras` (desde la raíz del proyecto).

## Fase 1 · Investigación (antes de redactar)

- Busca en la web las **fuentes oficiales** del tema (texto consolidado de la norma en BOE/DOGV, guías y manuales
  oficiales de la UV, ANECA, AVAP, documentación oficial del producto…) y léelas. Trabaja con el texto real: números de
  artículo, plazos, mayorías, composiciones de órganos, denominaciones exactas.
- **No inventes** números de artículo, plazos, porcentajes ni composiciones. Si un dato no puedes verificarlo, o bien
  no lo afirmes con esa precisión, o bien dilo en tu informe final. Un dato legal erróneo en este material hace
  suspender a quien lo estudia.
- En temas estadísticos (7, 8, 9) comprueba la coincidencia con el temario oficial del **INE** (Cuerpo Superior de
  Estadísticos del Estado y Cuerpo de Diplomados en Estadística del Estado) y adopta su enfoque, rigor y estructura.
- Busca **exámenes anteriores** de la UV (PTGAS/PAS, grupos A2 y A1, escalas técnicas, bolsas) y de otras universidades
  públicas valencianas sobre la materia, para imitar estilo, dificultad y trampas. Si no hay, usa el estilo estándar de
  oposición universitaria (preguntas de literalidad normativa, de «señale la incorrecta», casos prácticos, cálculo).

## Fase 2 · Teoría → `fuentes/tema_XX/teoria_NN_nombre.html`

Varios ficheros que se concatenan en orden alfabético (`teoria_01_…html`, `teoria_02_…html`, …). Son **fragmentos HTML**
(sin `<html>`, `<head>`, `<body>`). Formato exacto y clases disponibles: lee `herramientas/EJEMPLO_teoria.html`
y `herramientas/pdf.css`. La portada, el índice interactivo, la numeración de secciones y figuras y los rótulos de las
cajas los pone el compilador.

**Extensión y profundidad:** tema de oposición completo, de referencia. Orientación: **14.000–22.000 palabras** y
**al menos 10–12 figuras SVG** (más en los temas cuantitativos). Es preferible pasarse que quedarse corto, pero sin
relleno: cada párrafo debe enseñar algo preguntable.

**Estructura:**
- `<h2>` = apartado principal (empieza página nueva y se numera solo); `<h3>` = subapartado numerado; `<h4>` sin numerar.
- Primer `<h2>`: introducción y mapa del tema (qué entra, cómo se pregunta). Último `<h2>`: síntesis final con
  esquema-resumen, tabla de «datos que hay que saberse de memoria» y lista de trampas típicas de examen.
- Cajas (`<div class="caja TIPO" data-titulo="opcional">`): `clave` (Concepto clave), `examen` (Ojo en el examen),
  `ejemplo` (Ejemplo resuelto), `resumen` (Resumen visual), `intuicion` (Intuición), `demo` (Demostración paso a paso),
  `ley` (cita literal de norma), `error` (Error frecuente). Úsalas con frecuencia: cada subapartado importante debería
  tener al menos una caja `clave` o `examen`, y cada apartado un `resumen`.
- Tablas comparativas abundantes (`<table>` con `<thead>`), listas, `ol.pasos` para procedimientos.
- Código: `<pre><code>…</code></pre>` con `<span class="k|s|c|n">` para resaltar; `<pre class="salida">` para salidas.
  Escapa `<`, `>` y `&` como `&lt;`, `&gt;`, `&amp;` en todo el texto y el código.

**Fórmulas:** KaTeX con `\( … \)` en línea y `\[ … \]` en bloque (nunca `$`). Dentro de una fórmula se puede escribir `<`
directamente. El compilador avisa de las fórmulas inválidas: hay que corregirlas todas. Decimales con coma: `7{,}5`.

**Rigor matemático desde cero (temas 7, 8, 9 y donde proceda en 4, 5, 6):** el lector tiene **poca base matemática**.
- Explica cada símbolo la primera vez (qué es Σ, un subíndice, una matriz, un vector propio…).
- Antes de cada fórmula, caja `intuicion` o párrafo con la idea en lenguaje llano; después, qué significa el resultado.
- **Deduce y demuestra paso a paso todas las fórmulas**, sin saltarte pasos algebraicos (caja `demo` con `ol.pasos`).
- Ejemplo numérico **resuelto a mano** tras cada técnica, con tabla de cálculos intermedios. **Verifica todos los
  números ejecutando código** (python o node) antes de escribirlos.

**Figuras SVG propias** (`<figure><svg viewBox="0 0 W H" width="W" …>…</svg><figcaption>…</figcaption></figure>`):
- Ancho útil de página ≈ 174 mm: usa `viewBox` de 640–700 de ancho y tipografía de 11–14 px.
- Nítidas y detalladas: ejes con marcas y rótulos, leyendas, unidades, flechas con `<marker>`, colores de la paleta
  (`#1f3a5f` azul, `#2f5d8a` azul medio, `#0f766e` teal, `#b45309` ámbar, `#b3261e` rojo, `#5b3f8c` violeta, `#4a5a6a`
  gris, fondos claros `#e8f0f8`, `#e3f4f1`, `#fdf1dc`, `#f4f6f8`).
- En gráficos de datos, **calcula las coordenadas con código** (curvas normales, nubes de puntos, dendrogramas…) a
  partir de datos reales del ejemplo; no las dibujes «a ojo».
- Texto dentro del SVG en Unicode (x̄, σ², Σ, ≤), sin LaTeX. Evita que los textos se solapen o se salgan del `viewBox`.
- **Revisa cada figura**: `--figuras` guarda `herramientas/.tmp/tema_XX/fig_NN.png`; ábrelas con Read y corrige
  solapes, textos cortados o errores.

## Fase 3 · 400 preguntas → `fuentes/tema_XX/preguntas_01.txt` … `preguntas_16.txt`

Dieciséis ficheros de 25 preguntas (1–25, 26–50, …, 376–400). Formato exacto: `herramientas/EJEMPLO_preguntas.txt`.

```
### 37
Q: Enunciado (puede ocupar varias líneas y llevar <code>, <pre>, <table>, <b>, <i>, <sub>, <sup>, fórmulas \( \))
A) …
B) …
C) …
D) …
ANS: C
EXP: Explicación. Párrafos separados por línea en blanco.
```

- Los marcadores `Q:`, `A)`, `B)`, `C)`, `D)`, `ANS:`, `EXP:` van **al principio de línea**; ninguna otra línea puede
  empezar por ellos. `###` + número en su propia línea.
- **Exactamente 400**, numeradas 1–400, 4 opciones, **una sola correcta e indiscutible**. Revisa que ninguna otra
  opción pueda defenderse como correcta.
- **Reparto de letras correctas equilibrado** (≈25 por letra en cada centena, sin patrón reconocible; el compilador exige 18–32).
- **Mezcla** (orientativa): ~35 % teoría/conceptos, ~25 % literalidad (norma, manual o definición exacta), ~20 % casos
  prácticos aplicados al trabajo en la unidad de calidad/análisis de datos de una universidad, ~20 % cálculo o
  interpretación de salidas, tablas, código o gráficos (en los temas en que proceda, esta parte debe pesar más).
  Incluye preguntas de «señale la INCORRECTA», de excepción, de plazos/mayorías/números y de pares de conceptos que se confunden.
- **Dificultad** de oposición A2 real: aprox. 25 % fáciles, 50 % medias, 25 % difíciles. Distractores verosímiles
  (cambios de un plazo, de un órgano, de un «podrá» por un «deberá», errores de cálculo típicos). Evita «todas las
  anteriores»/«ninguna de las anteriores» salvo de forma excepcional. Opciones de longitud parecida.
- **Explicación (EXP)**: debe permitir aprender el contenido aunque no se haya visto antes, yendo al grano. Tres
  bloques separados por una línea en blanco:
  1. `<b>Teoría.</b>` El mínimo de teoría necesario para entender la pregunta (definición, regla, artículo, fórmula),
     con los términos clave en `<i>…</i>`. Puede llevar líneas de lista del tipo `concepto: explicación;`.
  2. `<b>Por qué la X.</b>` Una o dos frases que conectan esa teoría con la opción correcta. En preguntas de cálculo,
     `<b>Resolución (→ X).</b>` con el cálculo en línea o, si hay varios pasos, `<b>Resolución paso a paso (→ X).</b>`
     seguido de una línea en blanco y `<ol><li>…</li></ol>` con cada paso. Verifica el resultado con código.
  3. `<ul><li><b>A:</b> …</li>…</ul>` con **exactamente las tres letras incorrectas, en orden**, y el motivo de cada
     una en una frase (el error típico que lleva a ella).
  En preguntas de gráficos o de resultados que se entienden mejor dibujados (cajas, histogramas, sectores, curva
  normal, Lorenz, regresión, sedimentación…), añade entre los bloques 2 y 3 un gráfico SVG en una sola línea:
  `<div class="graf"><svg viewBox="…" width="…" …>…</svg></div>` (fondo blanco, sin líneas en blanco dentro). Para dos
  gráficos lado a lado, `<div class="graf graf-par">` con los dos `<svg>`.
  Solo datos que estén en la teoría del tema; si un distractor menciona algo que no está, descártalo sin añadir datos
  nuevos («no figura en…», «no es el artículo que…»). Mínimo 120 caracteres.
- **Todo lo que se pregunta debe estar explicado en tu teoría.** Si una pregunta necesita un dato que no está, añádelo a la teoría.
- Cubre **todos** los apartados del tema de forma proporcional; no repitas la misma pregunta con otras palabras.

## Fase 4 · Compilar y revisar

1. `node herramientas/build.mjs XX --figuras` → debe terminar con **0 errores y 0 avisos** de tu tema.
2. Abre con Read las figuras PNG y varias páginas de `teoria/Tema_XX_*.pdf` (parámetro `pages`) para comprobar
   maquetación: nada cortado, tablas que caben, fórmulas legibles. Mira también alguna página de ejercicios y soluciones.
3. Relee las 400 preguntas comprobando clave y explicación (que la letra de `ANS` coincida con lo que dice `EXP`).

## Informe final (breve)

Palabras y páginas de la teoría, nº de figuras, fuentes oficiales realmente consultadas (URL), exámenes anteriores
encontrados o no, y **lista explícita de cualquier dato que no hayas podido verificar** en fuente oficial.
