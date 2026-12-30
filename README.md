# Oposición UV · A2 Evaluación y análisis de datos (A2_26116BOL)

Material de estudio completo para la bolsa de trabajo de la Universitat de València, escala técnica media de
planificación, análisis y evaluación, subescala de evaluación y análisis de datos:

- **11 PDF de teoría** (`teoria/`), **11 cuadernos de 400 ejercicios** (`ejercicios/`) y **11 cuadernos de soluciones
  razonadas** (`soluciones/`).
- **Banco de 4.400 preguntas** en `data/questions.json`.
- **Aplicación web estática** (`index.html`, `css/`, `js/`) con biblioteca de PDF, simulacro de examen, práctica por
  temas, cronómetro por pregunta, corrección con la fórmula oficial e historial en `localStorage`.

## Usarla en tu ordenador

Abre `index.html` con doble clic. No necesita servidor ni conexión a internet.

## Publicarla en GitHub Pages

1. Sube el contenido de esta carpeta a un repositorio de GitHub (la app está en la raíz, lista para Pages).
2. En el repositorio: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`, y **Save**.
3. En uno o dos minutos estará en `https://TU_USUARIO.github.io/NOMBRE_DEL_REPOSITORIO/`.

El fichero `.nojekyll` hace que Pages sirva los archivos tal cual. `herramientas/node_modules/` no hace falta subirlo.

## Puntuación (Annex II)

`N = ((A − E/3) / n) × 10` — 4 alternativas, cada error descuenta 1/3, los blancos no puntúan; nota con tres
decimales y aprobado con 5,000. El examen tiene 75 preguntas en 75 minutos: es la configuración por defecto
del simulacro (1 minuto por pregunta, también en la práctica por temas), modificable en la app.

## Regenerar los PDF y el banco de preguntas

Las fuentes están en `fuentes/tema_XX/` (teoría en HTML, preguntas en texto). Requiere Node.js y Chrome o Edge.

```
cd herramientas
npm install
node build.mjs            # todo
node build.mjs 7          # solo el tema 7
node build.mjs --json     # solo data/questions.json
```

El formato de las fuentes está descrito en `herramientas/GUIA_REDACCION.md`.
