# Copa Nacional de Boxeo Hilario Reyes 2026 — Sitio Web Oficial

Página web interactiva para consultar **día a día** los combates, resultados y tablas de posiciones de las **14 divisiones** (72 boxeadores, 139 peleas, del 12 al 17 de diciembre de 2026) conforme al **Sistema Oficial de Puntuación y Criterios de Desempate Anexo I FMB**.

## Qué incluye
- **Resumen General**: Avance global del torneo, calendario de los 6 días de competencia, líderes actuales de las 14 divisiones y resumen por estado.
- **Vista Día a Día**: Consulta las peleas de cada jornada (Sábado 12 a Jueves 17), filtra por rama (Femenil/Varonil), sesión (12:00 / 17:00 hrs) o estado, y revisa **cómo iban quedando las tablas al cierre de ese día**.
- **Categorías (14 Divisiones)**: Tablas oficiales con puntos, desempates Anexo I (Resultado directo, Detenciones KO/TKO/RSC/ABD/DQ, DU 5-0, DD 4-1, DD 3-2, Dif. Tarjetas), matriz Round Robin, llave de Semifinales/Final en 60 kg y 70 kg, e historial por jornada.
- **Boxeadores y Estados**: Buscador rápido por atleta, categoría o delegación estatal.
- **Modo Organizador**: Captura resultados directamente haciendo clic en cada pelea, o importa tu archivo Excel (`.xlsx`) actualizado.

## Cómo actualizar los resultados día a día para que todo el público los vea
1. Abre la página y haz clic en **⚙ Modo Organizador** (arriba a la derecha).
2. Registra los resultados de dos maneras:
   - **En la página**: Haz clic en cualquier pelea, elige el ganador (Esquina Roja o Azul) y la vía/decisión (`DU (5-0)`, `DD (4-1)`, `DD (3-2)`, `KO`, `TKO`, `RSC`, `ABD`, `DQ` o `W.O.`).
   - **Desde tu Excel**: Haz clic en **📥 Importar Excel (.xlsx)** y selecciona tu libro de Excel definitivo o actualizado; la página lee automáticamente `Resumen_General` y todas las pestañas de categorías (`W51` a `90+`), actualizando boxeadores, fechas, jornadas y resultados ya capturados.
3. Para publicar los cambios a todos los visitantes (si hospedas la página en GitHub Pages, Netlify, Vercel o tu servidor):
   - Haz clic en **💾 Exportar results.json** (incluye los resultados y, si importaste un Excel nuevo, también la estructura actualizada del torneo).
   - Reemplaza el archivo `data/results.json` en tu repositorio/servidor con el archivo descargado.

## Cómo probarlo localmente
Puedes abrir `index.html` directamente en tu navegador, o servir la carpeta con cualquier servidor estático (por ejemplo `npx serve .`).
