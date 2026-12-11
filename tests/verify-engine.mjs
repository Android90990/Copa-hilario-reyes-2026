import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const DATA = require('../js/tournament-data.js');
const ENGINE = require('../js/standings.js');
const XLSX_IMPORTER = require('../js/xlsx-importer.js');

// --- Helper: Minimal ZIP builder + XML DOM shim for Node testing ---
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [name, content] of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.from(content, 'utf8');
    const compressed = zlib.deflateRawSync(dataBuf);
    const crc = crc32(dataBuf);

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(8, 8);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compressed.length, 18);
    lfh.writeUInt32LE(dataBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, compressed);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0, 8);
    cdh.writeUInt16LE(8, 10);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compressed.length, 20);
    cdh.writeUInt32LE(dataBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt32LE(offset, 42);

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  const full = Buffer.concat([...localParts, centralDir, eocd]);
  return full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);
}

// Tiny XML parser shim implementing getElementsByTagName / getAttribute / textContent for OOXML tests
function parseXmlShim(xml) {
  const getElementsByTagName = function (name) {
    const res = [];
    const walk = (n) => {
      for (const ch of n.children) {
        if (ch.tag === name || ch.tag.endsWith(`:${name}`)) res.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return res;
  };
  const tagStack = [];
  const root = { tag: 'root', attrs: {}, children: [], textContent: '', getElementsByTagName };
  tagStack.push(root);

  const tokenRegex = /<(\/?)([\w:]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match;
  while ((match = tokenRegex.exec(xml)) !== null) {
    if (match[5] !== undefined) {
      const parent = tagStack[tagStack.length - 1];
      parent.textContent += match[5]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"');
      continue;
    }
    const isClose = match[1] === '/';
    const tag = match[2];
    const attrStr = match[3];
    const selfClose = match[4] === '/';

    if (isClose) {
      if (tagStack.length > 1) tagStack.pop();
      continue;
    }

    const attrs = {};
    const attrRegex = /([\w:]+)="([^"]*)"/g;
    let am;
    while ((am = attrRegex.exec(attrStr)) !== null) {
      attrs[am[1]] = am[2];
    }

    const node = {
      tag,
      attrs,
      children: [],
      textContent: '',
      getAttribute(k) {
        return this.attrs[k] ?? null;
      },
      getElementsByTagName
    };
    tagStack[tagStack.length - 1].children.push(node);
    if (!selfClose) {
      tagStack.push(node);
    }
  }
  return root;
}

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// --- 1. Verify totals match Resumen_General ---
assert.equal(DATA.DIVISIONS.length, 14, 'Expected 14 divisions');
const totalBoxers = DATA.DIVISIONS.reduce(
  (sum, d) => sum + d.groups.reduce((gSum, g) => gSum + g.boxers.length, 0),
  0
);
assert.equal(totalBoxers, 72, 'Expected 72 total boxers');

const snapEmpty = ENGINE.computeTournamentSnapshot(DATA, {});
assert.equal(snapEmpty.totalBouts, 139, 'Expected 139 total bouts');

const expectedPerDay = [33, 20, 20, 21, 23, 22];
snapEmpty.daySummaries.forEach((day, idx) => {
  assert.equal(day.total, expectedPerDay[idx], `Day ${idx + 1} (${day.id}) bout count mismatch`);
});

// --- 2. Verify FMB Anexo I scoring & tie-breakers ---
const w51 = DATA.DIVISIONS.find((d) => d.id === 'W51');
const w51Results = {
  'W51-1': { winner: 'red', method: 'DU (5-0)' },
  'W51-2': { winner: 'blue', method: 'KO' },
  'W51-3': { winner: 'red', method: 'DD (4-1)' },
  'W51-4': { winner: 'red', method: 'DD (3-2)' }
};
const w51State = ENGINE.computeDivisionState(w51, w51Results);
const w51Table = w51State.groupStandings.GENERAL;
assert.equal(w51Table[0].name, 'EVELYN ARELI HERNANDEZ');
assert.equal(w51Table[0].points, 6);
assert.equal(w51Table[1].name, 'PAMELA MARTINEZ');
assert.equal(w51Table[2].name, 'ESMERALDA PATIÑO');
assert.equal(w51Table[3].name, 'FATIMA HERRERA');

// --- 3. Verify 3-way tie broken by mini-league & W.O. rule ---
const woResults = {
  'W51-1': { winner: 'red', method: 'W.O.' },
  'W51-2': { winner: 'red', method: 'RSC' }
};
const woState = ENGINE.computeDivisionState(w51, woResults);
assert.equal(woState.groupStandings.GENERAL[0].name, 'FATIMA HERRERA');
assert.equal(woState.groupStandings.GENERAL[1].stoppages, 0);

// --- 4. Verify Day-by-Day snapshot filtering (maxDayId) ---
const snapDay1 = ENGINE.computeDivisionState(w51, w51Results, { maxDayId: '2026-12-12' });
assert.equal(snapDay1.totalCompleted, 2);

// --- 5. Verify Playoff seeding in 60 kg ---
const div60 = DATA.DIVISIONS.find((d) => d.id === '60');
const div60Results = {
  '60-1': { winner: 'red', method: 'DU (5-0)' },
  '60-2': { winner: 'red', method: 'KO' },
  '60-3': { winner: 'red', method: 'DU (5-0)' },
  '60-4': { winner: 'red', method: 'DD (4-1)' },
  '60-5': { winner: 'blue', method: 'DU (5-0)' },
  '60-6': { winner: 'blue', method: 'DU (5-0)' },
  '60-7': { winner: 'blue', method: 'DU (5-0)' },
  '60-8': { winner: 'blue', method: 'DU (5-0)' },
  '60-9': { winner: 'red', method: 'DU (5-0)' },
  '60-10': { winner: 'red', method: 'DU (5-0)' },
  '60-11': { winner: 'red', method: 'DU (5-0)' },
  '60-12': { winner: 'red', method: 'DU (5-0)' },
  '60-SF1': { winner: 'red', method: 'KO' },
  '60-SF2': { winner: 'blue', method: 'DD (3-2)' }
};
const div60State = ENGINE.computeDivisionState(div60, div60Results);
assert.equal(div60State.resolvedBoutsById['60-SF1'].red, 'MIGUEL ANGEL MORALES');
assert.equal(div60State.resolvedBoutsById['60-SF1'].blue, 'HAROLD SANTOS');
assert.equal(div60State.resolvedBoutsById['60-FINAL'].red, 'MIGUEL ANGEL MORALES');
assert.equal(div60State.resolvedBoutsById['60-FINAL'].blue, 'OMAR SOTO');

// --- 6. End-to-end XLSX Workbook Round-Trip Test (simulating afternoon real Excel upload) ---
const makeRowXml = (rowNum, colsObj) => {
  const cells = Object.entries(colsObj)
    .map(([col, val]) => `<c r="${col}${rowNum}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`)
    .join('');
  return `<row r="${rowNum}">${cells}</row>`;
};

const resumenXml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL REAL 2026', E: 'FEDERACIÓN MEXICANA DE BOXEO, A.C.' }),
  makeRowXml(2, { A: 'Sistema Oficial de Puntuación' }),
  makeRowXml(4, { A: 'Categoría', B: 'Pestaña', C: 'Sistema', D: 'Boxeadores', E: 'Peleas Totales', F: 'Peleas por Atleta', G: 'Días de Combate', H: 'Descanso Oficial' }),
  makeRowXml(5, { A: 'W51 kg Femenil Mosca', B: 'W51', C: 'Todos contra todos', D: '4', E: '6', F: '3 peleas', G: 'Sáb 12, Lun 14, Mié 16', H: 'Dom 13, Mar 15' }),
  makeRowXml(6, { A: '60 kg Ligero', B: '60', C: '2 Grupos + Finales', D: '8', E: '15', F: '3 grp + Finales', G: 'Sáb 12-Lun 14, Mar 15, Jue 17', H: 'Mié 16' }),
  makeRowXml(19, { A: 'TOTAL DEL TORNEO' }),
  makeRowXml(21, { A: 'Día de Competencia', B: 'Peleas', C: 'Programa de la Jornada' }),
  makeRowXml(22, { A: 'Día 1 · Sábado 12 Dic', B: '6', C: 'Sesión 1 (12:00 hrs) | Sesión 2 (17:00 hrs)' }),
  makeRowXml(23, { A: 'Día 2 · Domingo 13 Dic', B: '4', C: 'Función única' }),
  makeRowXml(24, { A: 'Día 3 · Lunes 14 Dic', B: '6', C: 'Cierre de Grupos' }),
  makeRowXml(25, { A: 'Día 4 · Martes 15 Dic', B: '2', C: 'Semifinales' }),
  makeRowXml(26, { A: 'Día 5 · Miércoles 16 Dic', B: '2', C: 'Finales W51' }),
  makeRowXml(27, { A: 'Día 6 · Jueves 17 Dic', B: '1', C: 'Gran Cierre' }),
  makeRowXml(28, { A: 'TOTAL COMBATES' })
].join('')}</sheetData></worksheet>`;

const w51Xml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL REAL 2026 · FEMENIL MOSCA (W51 KG)' }),
  makeRowXml(4, { A: 'TABLA GENERAL DE POSICIONES · FEMENIL MOSCA (W51 KG)' }),
  makeRowXml(5, { A: 'Posición', B: 'Boxeador', C: 'Estado' }),
  makeRowXml(6, { A: '1', B: 'BOXEADORA REAL 1', C: 'JAL' }),
  makeRowXml(7, { A: '1', B: 'BOXEADORA REAL 2', C: 'NL' }),
  makeRowXml(8, { A: '1', B: 'BOXEADORA REAL 3', C: 'CDMX' }),
  makeRowXml(9, { A: '1', B: 'BOXEADORA REAL 4', C: 'SIN' }),
  makeRowXml(11, { A: 'JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)' }),
  makeRowXml(12, { A: 'Pelea', B: 'Esquina Roja', C: 'Estado', D: 'Esquina Azul', E: 'Estado', F: 'Ganador', G: 'Vía / Decisión' }),
  makeRowXml(13, { A: '1', B: 'BOXEADORA REAL 1', C: 'JAL', D: 'BOXEADORA REAL 2', E: 'NL', F: 'BOXEADORA REAL 1', G: 'DU (5-0)' }),
  makeRowXml(14, { A: '2', B: 'BOXEADORA REAL 3', C: 'CDMX', D: 'BOXEADORA REAL 4', E: 'SIN', F: 'BOXEADORA REAL 4', G: 'RSC' }),
  makeRowXml(16, { A: 'JORNADA 2 · Lunes 14 de Diciembre' }),
  makeRowXml(17, { A: 'Pelea', B: 'Esquina Roja', C: 'Estado', D: 'Esquina Azul', E: 'Estado', F: 'Ganador', G: 'Vía / Decisión' }),
  makeRowXml(18, { A: '3', B: 'BOXEADORA REAL 2', C: 'NL', D: 'BOXEADORA REAL 3', E: 'CDMX' }),
  makeRowXml(19, { A: '4', B: 'BOXEADORA REAL 4', C: 'SIN', D: 'BOXEADORA REAL 1', E: 'JAL' })
].join('')}</sheetData></worksheet>`;

const div60Xml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL REAL 2026 · LIGERO (60 KG) · FASE DE GRUPOS Y FINALES' }),
  makeRowXml(4, { A: 'GRUPO A · LIGERO (60 KG)' }),
  makeRowXml(5, { A: 'Posición', B: 'Boxeador', C: 'Estado' }),
  makeRowXml(6, { A: '1', B: 'A1', C: 'SIN' }),
  makeRowXml(7, { A: '1', B: 'A2', C: 'CHIH' }),
  makeRowXml(11, { A: 'GRUPO B · LIGERO (60 KG)' }),
  makeRowXml(12, { A: 'Posición', B: 'Boxeador', C: 'Estado' }),
  makeRowXml(13, { A: '1', B: 'B1', C: 'EMEX' }),
  makeRowXml(14, { A: '1', B: 'B2', C: 'BC' }),
  makeRowXml(18, { A: 'JORNADA 1 (GRUPOS) · Sábado 12 de Diciembre (17:00 hrs)' }),
  makeRowXml(19, { A: 'Pelea', B: 'Esquina Roja', C: 'Estado', D: 'Esquina Azul', E: 'Estado', F: 'Ganador', G: 'Vía / Decisión' }),
  makeRowXml(20, { A: '1', B: 'A1', C: 'SIN', D: 'A2', E: 'CHIH', F: 'A1', G: 'KO' }),
  makeRowXml(21, { A: '2', B: 'B1', C: 'EMEX', D: 'B2', E: 'BC' }),
  makeRowXml(39, { A: 'FASE FINAL · SEMIFINALES (Martes 15 Dic) Y GRAN FINAL (Jueves 17 Dic)' }),
  makeRowXml(40, { A: 'Fase', B: 'Esquina Roja', C: 'Estado', D: 'Esquina Azul', E: 'Estado', F: 'Ganador', G: 'Vía / Decisión' }),
  makeRowXml(41, { A: 'Semifinal 1 (Mar 15)', B: '1.º Lugar Grupo A', C: '—', D: '2.º Lugar Grupo B', E: '—', F: 'Roja', G: 'DU (5-0)' }),
  makeRowXml(42, { A: 'Semifinal 2 (Mar 15)', B: '1.º Lugar Grupo B', C: '—', D: '2.º Lugar Grupo A', E: '—' }),
  makeRowXml(43, { A: 'Gran Final (Jue 17)', B: 'Ganador Semifinal 1', C: '—', D: 'Ganador Semifinal 2', E: '—' })
].join('')}</sheetData></worksheet>`;

const workbookXml = `<workbook><sheets><sheet name="Resumen_General" r:id="rId1"/><sheet name="W51" r:id="rId2"/><sheet name="60" r:id="rId3"/></sheets></workbook>`;
const relsXml = `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Target="worksheets/sheet3.xml"/></Relationships>`;

const zipBuf = buildZip([
  ['xl/workbook.xml', workbookXml],
  ['xl/_rels/workbook.xml.rels', relsXml],
  ['xl/worksheets/sheet1.xml', resumenXml],
  ['xl/worksheets/sheet2.xml', w51Xml],
  ['xl/worksheets/sheet3.xml', div60Xml]
]);

const importedBundle = await XLSX_IMPORTER.parseWorkbookBundle(zipBuf, DATA, {
  inflateRaw: async (bytes) => new Uint8Array(zlib.inflateRawSync(bytes)),
  parseXml: parseXmlShim
});

assert.equal(importedBundle.sheetsMatched, 2);
assert.equal(importedBundle.matchedCount, 4);
assert.equal(importedBundle.tournamentData.DIVISIONS[0].groups[0].boxers[0].name, 'BOXEADORA REAL 1');
assert.equal(importedBundle.tournamentData.DIVISIONS[1].format, 'groups-playoff');
assert.deepEqual(importedBundle.results['W51-1'], { winner: 'red', method: 'DU (5-0)' });
assert.deepEqual(importedBundle.results['W51-2'], { winner: 'blue', method: 'RSC' });
assert.deepEqual(importedBundle.results['60-1'], { winner: 'red', method: 'KO' });
assert.deepEqual(importedBundle.results['60-SF1'], { winner: 'red', method: 'DU (5-0)' });

const importedSnap = ENGINE.computeTournamentSnapshot(importedBundle.tournamentData, importedBundle.results);
assert.equal(importedSnap.divisionsState.W51.groupStandings.GENERAL[0].name, 'BOXEADORA REAL 4'); // RSC stoppage > DU(5-0)
assert.equal(importedSnap.divisionsState['60'].resolvedBoutsById['60-SF1'].red, 'A1');
assert.equal(importedSnap.divisionsState['60'].resolvedBoutsById['60-SF1'].winnerName, 'A1');
assert.equal(importedSnap.divisionsState['60'].resolvedBoutsById['60-FINAL'].red, 'A1');

console.log('ALL ENGINE & FULL XLSX ROUND-TRIP TESTS PASSED!');
