<img src="public/favicon.svg" width="72" height="72" alt="">

# Fracción

**Buscador de la Tarifa de la LIGIE (TIGIE) de México.** Escribe «café tostado» o «8471.30» y en un momento tienes la fracción arancelaria con su NICO, unidad de medida, arancel de importación y de exportación, y las regulaciones y programas que le aplican, con un enlace propio para compartirla.

🔗 **Probar:** https://christianivandev.github.io/fraccion/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/ficha-oscuro.png">
  <img alt="Ficha de la fracción 6403.99.99, NICO 01: la jerarquía desde la partida 64.03, arancel de importación de 35 %, exportación exenta, unidad Par y la lista de NICO" src="docs/ficha-claro.png">
</picture>

## Qué tiene

- **Toda la Tarifa vigente:** 22 secciones, 97 capítulos, 1,235 partidas, 5,621 subpartidas y 8,183 fracciones con sus más de 11 mil NICO.
- **Búsqueda instantánea por texto o por código.** Sin acentos, en plural o singular y por el principio de la palabra («motoc» encuentra motocicletas). Una fracción que solo dice «Los demás.» se encuentra por lo que dicen su partida y su subpartida, y si la palabra está en un NICO, el resultado lleva directo a ese NICO. Algunas palabras de uso común se traducen al nombre de la Tarifa («zapatos» busca también calzado; «computadora», máquinas de procesamiento de datos).
- **Ficha de cada fracción:** la cadena completa desde la partida, aranceles, unidad, NICO, regulaciones y restricciones no arancelarias (permisos, NOM, Salud, Agricultura, Medio Ambiente, Defensa, embargos, cuotas compensatorias…) y programas (PROSEC, IMMEX, franja fronteriza, cupos, PACIC). Cuando una clave solo aplica a ciertos NICO, lo dice.
- **Recorrer la Tarifa:** cada capítulo se ve como en la ley, con sus partidas, los niveles de guiones y las subpartidas.
- **Enlaces compartibles:** `#/fraccion/8471.30.01`, `#/fraccion/6403.99.99.01` (con NICO), `#/capitulo/84` o `#/buscar/tornillos`.
- **Llevarla a [Arancel](https://christianivandev.github.io/arancel/):** el botón «Simular el pedimento en Arancel» abre el simulador con la fracción, su descripción y su tasa ya capturadas.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/busqueda-oscuro.png">
  <img alt="Resultados de buscar «tornillos»: la partida 73.18 y sus subpartidas y fracciones, cada una con el contexto de sus niveles de arriba y el arancel de importación" src="docs/busqueda-claro.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/capitulo-oscuro.png">
  <img alt="Capítulo 84 abierto en la subpartida 8471.41: partidas, grupos con guiones, subpartidas y fracciones con unidad y aranceles" src="docs/capitulo-claro.png">
</picture>

<img alt="Fracción en el teléfono: la ficha del Café Veracruz tostado sin descafeinar, 0901.21.02, con arancel de 45 %" src="docs/movil.png" width="300">

## De dónde salen los datos

Todo viene de la Secretaría de Economía, del [SNICE](https://www.snice.gob.mx/cs/avi/snice/ligie.info22.html) (Sistema Nacional de Información de Comercio Exterior):

| Dato | Archivo | Edición |
| --- | --- | --- |
| Fracciones, descripción, unidad de medida, arancel de importación y de exportación, NICO | [Fracciones arancelarias](https://www.snice.gob.mx/~oracle/SNICE_DOCS/FRACCIONESARANCELARIAS-LIGIE_20261014-20261014.xlsx) (Excel) | 14 de octubre de 2026 |
| Secciones, capítulos, partidas, subpartidas y claves REG/PROG de regulaciones y programas | [LIGIE unificada](https://www.snice.gob.mx/~oracle/SNICE_DOCS/LIGIE-UNIFICADA-LIGIE_20250728-20250728.pdf) (PDF, documento referencial) | 28 de julio de 2025 |

La fecha de la edición se ve siempre en la barra de arriba y en cada ficha. El texto de las leyes y sus tarifas no es objeto de derechos de autor (Ley Federal del Derecho de Autor, art. 14, fracción VIII), así que se puede redistribuir; Fracción cita la fuente y la fecha de cada dato.

**Lo que no trae:**

- **Preferencias por tratado.** La Secretaría de Economía no publica las tasas preferenciales del T-MEC, el TLCUE, el CPTPP y los demás tratados en un archivo procesable; están en el anexo de desgravación de cada tratado, en el DOF. En vez de darlas a medias, la ficha lo explica.
- **Regulaciones de 7 fracciones nuevas.** Las que se crearon después de la LIGIE unificada de julio de 2025 (como las de totoaba de manejo intensivo) tienen arancel y unidad, pero no claves de regulación: la ficha lo avisa.
- Las claves de regulación son las del documento referencial; antes de operar hay que confirmar en el acuerdo correspondiente. Fracción es una consulta informativa: lo que obliga es lo publicado en el DOF.

### Actualizar a una edición nueva

```bash
npm run datos
```

`scripts/datos.mjs` descarga los dos archivos del SNICE a `.fuentes/`, lee el Excel con un lector propio de `.xlsx` (un zip con XML; `scripts/xlsx.mjs`), pasa el PDF a texto con `pdftotext` (Poppler, viene con Git para Windows) y `scripts/ligie.mjs` reconstruye la estructura: partidas, renglones de guiones, subpartidas y la columna REG/PROG de cada fracción, uniendo los renglones que el PDF corta y descartando los encabezados de página. Al final verifica que todas las fracciones del Excel quedaron en algún capítulo y que cada clave tiene su descripción. Para una edición nueva basta cambiar los nombres de archivo y las fechas en `FUENTES`.

## Descargo de responsabilidad

Fracción es una consulta informativa; no es asesoría aduanera ni clasifica mercancías. Los datos pueden tener errores o no reflejar la última publicación. Lo que obliga es lo publicado en el Diario Oficial de la Federación; confirma siempre ahí o con tu agente aduanal. Se usa bajo tu responsabilidad, tal cual y sin garantía. La página pide aceptar este aviso antes de usarla.

## Cómo está hecho

- **Primera carga ligera.** La página trae solo el índice de secciones y capítulos (17 KB). Cada capítulo es un archivo aparte que se descarga al abrirlo (el más grande, el 84, pesa 44 KB comprimido).
- **Búsqueda en un Web Worker con índice propio.** El índice (≈21 mil renglones, 300 KB comprimido) se descarga la primera vez que se enfoca el buscador y se arma en el Worker en unos 100 ms; cada búsqueda tarda pocos milisegundos y no traba el campo de texto. Cada renglón apunta a su padre, así el contexto de «Los demás.» se arma subiendo por el árbol sin repetir texto.
- **Sin nada de terceros.** Fuentes en el propio sitio, política de seguridad del contenido que solo permite el propio origen y nada se guarda: todo corre en el navegador.
- **Rutas en el hash**, para que cada fracción tenga su enlace en GitHub Pages sin servidor.

**Pruebas (Vitest):** el analizador del PDF (claves cortadas entre renglones, claves por NICO, grupos de guiones), el índice de búsqueda (contexto, NICO, prefijos, códigos), las rutas, los niveles de una fracción y el enlace a Arancel.

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
npm run datos         # regenera public/datos/ desde el SNICE
npm run screenshots   # con el servidor de desarrollo encendido
```

React 18, TypeScript estricto y Vite. Se publica en GitHub Pages con GitHub Actions.

---

Hecho por [Christian Ivan Espinoza Gaytan](https://github.com/ChristianIvanDev). Licencia MIT.
