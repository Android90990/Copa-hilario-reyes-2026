# Copa Nacional de Boxeo Hilario Reyes 2026 — Sitio Web Oficial

Página web interactiva para consultar **día a día** los combates, resultados y tablas de posiciones de las **14 divisiones** (**68 boxeadores**, **130 combates**, del sábado 12 al jueves 17 de diciembre de 2026 en el Centro Deportivo Olímpico Mexicano) conforme al **Sistema Oficial de Puntuación y Criterios de Desempate Anexo I FMB**.

## Qué incluye
- **Resumen**: Avance global del torneo, tarjetas KPI con detalle desplegable, calendario de los 6 días de competencia y guía rápida del reglamento.
- **Posiciones**: Tablas resumidas por rama (Femenil y Varonil) y división, con buscador por categoría o boxeador.
- **Categorías (14 Divisiones)**: Selector de división con tabla oficial de posiciones (puntos y desempates: resultado directo, detenciones `KO/TKO/RSC/ABD/DQ`, `DU 5-0`, `DD 4-1`, `DD 3-2`, diferencial de tarjetas), tabla de cruces Round Robin, llave de Semifinales/Final en **70 kg Varonil** (única categoría en grupos) y calendario completo de jornadas.
- **Día a Día**: Combates por jornada en el orden oficial del ring (Sábado 12: Varonil primero y Femenil después; Domingo 13: Femenil primero y Varonil después; Lunes 14 a Jueves 17: categorías intercaladas Femenil / Varonil), con filtros por rama, sesión y estado, además de la vista de cómo quedaron las tablas al cierre de ese día.
- **Horarios**: Programa completo por día y sesión (`12:00 hrs` y `17:00 hrs` el sábado 12; función única `15:00 hrs` del domingo 13 al miércoles 16; función única `13:00 hrs` el jueves 17) con buscador por boxeador o categoría.
- **Boxeadores**: Directorio agrupado por rama y división de peso con récord y combates programados de cada participante.
- **Modo Organizador (oculto al público)**: Accesible únicamente agregando `?admin=1` a la URL para capturar resultados pelea por pelea o importar el archivo Excel (`.xlsx`) actualizado.

## Cómo actualizar los resultados día a día para el público
1. Abre la página con `?admin=1` al final de la URL y haz clic en **⚙ Modo Organizador**.
2. Registra los resultados de dos maneras:
   - **En la página**: Haz clic en cualquier pelea, elige al ganador (Esquina Roja o Azul) y la vía/decisión oficial (`DU (5-0)`, `DD (4-1)`, `DD (3-2)`, `KO`, `RSC`, `ABD`, `DQ`, `TKO` o `W.O.`).
   - **Desde tu Excel**: Haz clic en **📥 Importar Excel (.xlsx)** y selecciona tu libro maestro actualizado; la página lee `Resumen_General` y todas las pestañas de categorías (`W51` a `90+`).
3. Para publicar los cambios en GitHub Pages:
   - Haz clic en **💾 Exportar results.json**.
   - Reemplaza el archivo `data/results.json` en tu repositorio con el archivo descargado.

## Cómo probarlo localmente
Puedes servir la carpeta con Node (`node server.mjs`) o cualquier servidor estático (por ejemplo `npx serve .`), y ejecutar las pruebas automatizadas con:
- `node tests/verify-engine.mjs`
- `node tests/verify-ui.mjs`
