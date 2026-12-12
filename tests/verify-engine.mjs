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
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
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

// --- 1. Verify totals match official Resumen_General (68 boxers, 130 bouts) ---
assert.equal(DATA.DIVISIONS.length, 14, 'Expected 14 divisions');
const totalBoxers = DATA.DIVISIONS.reduce(
  (sum, d) => sum + d.groups.reduce((gSum, g) => gSum + g.boxers.length, 0),
  0
);
assert.equal(totalBoxers, 68, 'Expected 68 total boxers');

const playoffDivs = DATA.DIVISIONS.filter((d) => d.format === 'groups-playoff');
assert.deepEqual(
  playoffDivs.map((d) => d.id),
  ['70'],
  'Only 70 kg Varonil must use groups-playoff; all other divisions including 60 kg must be round-robin'
);
assert.equal(DATA.DIVISIONS.find((d) => d.id === '60').format, 'round-robin');

const snapEmpty = ENGINE.computeTournamentSnapshot(DATA, {});
assert.equal(snapEmpty.totalBouts, 130, 'Expected 130 total bouts');

const expectedPerDay = [31, 14, 22, 17, 25, 21];
snapEmpty.daySummaries.forEach((day, idx) => {
  assert.equal(day.total, expectedPerDay[idx], `Day ${idx + 1} (${day.id}) bout count mismatch`);
});

// Verify chronological ring order per day & session:
// Day 1: Men first, then Women in each session (#1-#15 @ 12:00, #16-#31 @ 17:00)
// Days 2-6: Women first, then Men in each session (#32-#130)
snapEmpty.daySummaries.forEach((day) => {
  const sessions = [...new Set(day.bouts.map((b) => b.session))];
  for (const sess of sessions) {
    const sb = day.bouts.filter((b) => b.session === sess);
    const genders = sb.map((b) => b.gender);
    if (day.dayNumber === 1) {
      const firstF = genders.indexOf('Femenil');
      const lastV = genders.lastIndexOf('Varonil');
      assert.ok(firstF === -1 || lastV < firstF, `Day 1 ${sess} must place Varonil before Femenil`);
    } else {
      const firstV = genders.indexOf('Varonil');
      const lastF = genders.lastIndexOf('Femenil');
      assert.ok(firstV === -1 || lastF < firstV, `Day ${day.dayNumber} ${sess} must place Femenil before Varonil`);
    }
  }
});

// Verify Day 2 is single 15:00 hrs session
assert.deepEqual(
  [...new Set(snapEmpty.daySummaries[1].bouts.map((b) => b.session))],
  ['15:00 hrs'],
  'Domingo 13 must be a single 15:00 hrs session'
);

// Verify closing day division counts (4 on Day 5, 10 on Day 6)
const closingDay5 = DATA.DIVISIONS.filter((d) => d.jornadas.some((j) => j.dayId === '2026-12-16' && j.isClosing));
const closingDay6 = DATA.DIVISIONS.filter((d) => d.jornadas.some((j) => j.dayId === '2026-12-17' && j.isClosing));
assert.equal(closingDay5.length, 4, 'Expected 4 closing RR divisions on Mié 16');
assert.equal(closingDay6.length, 10, 'Expected 10 closing divisions on Jue 17 (1 PO + 9 RR)');

// --- 2. Verify FMB Anexo I scoring & tie-breakers on W51 ---
const w51 = DATA.DIVISIONS.find((d) => d.id === 'W51');
// W51 bouts: W51-7 (Esmeralda vs Evelyn), W51-8 (Pamela vs Fatima),
//            W51-46 (Fatima vs Esmeralda), W51-47 (Evelyn vs Pamela)
const w51Results = {
  'W51-7': { winner: 'blue', method: 'DU (5-0)' },   // Evelyn beats Esmeralda
  'W51-8': { winner: 'red', method: 'KO' },          // Pamela beats Fatima
  'W51-46': { winner: 'blue', method: 'DD (4-1)' },  // Esmeralda beats Fatima
  'W51-47': { winner: 'red', method: 'DD (3-2)' }    // Evelyn beats Pamela
};
const w51State = ENGINE.computeDivisionState(w51, w51Results);
const w51Table = w51State.groupStandings.GENERAL;
assert.equal(w51Table[0].name, 'EVELYN ARELI HERNANDEZ');
assert.equal(w51Table[0].points, 6);
assert.equal(w51Table[1].name, 'PAMELA MARTINEZ');
assert.equal(w51Table[2].name, 'ESMERALDA PATIÑO');
assert.equal(w51Table[3].name, 'FATIMA HERRERA');

// --- 3. Verify W.O. rule (no stoppage credit) vs RSC stoppage & DECISION_METHODS parity with Excel ---
assert.equal(
  DATA.DECISION_METHODS.some((m) => m.code === 'RSC-I'),
  false,
  'RSC-I must not appear in DECISION_METHODS so web matches Excel dropdown'
);
const woResults = {
  'W51-7': { winner: 'red', method: 'W.O.' },   // Esmeralda wins via W.O.
  'W51-8': { winner: 'blue', method: 'RSC' }    // Fatima wins via RSC
};
const woState = ENGINE.computeDivisionState(w51, woResults);
assert.equal(woState.groupStandings.GENERAL[0].name, 'FATIMA HERRERA');
assert.equal(woState.groupStandings.GENERAL[0].stoppages, 1);
assert.equal(woState.groupStandings.GENERAL[0].methodCounts.RSC, 1);
assert.equal(woState.groupStandings.GENERAL[1].name, 'ESMERALDA PATIÑO');
assert.equal(woState.groupStandings.GENERAL[1].stoppages, 0);
assert.equal(woState.groupStandings.GENERAL[1].methodCounts['W.O.'], 1);

// --- 4. Verify Day-by-Day snapshot filtering (maxDayId) ---
const snapDay1 = ENGINE.computeDivisionState(w51, w51Results, { maxDayId: '2026-12-12' });
assert.equal(snapDay1.totalCompleted, 2);

// --- 5. Verify Playoff seeding in 70 kg (only groups-playoff division) ---
const div70 = DATA.DIVISIONS.find((d) => d.id === '70');
// Grupo A: Hugo Valentin Padilla, Jorge Carreño, Jorge Luis Garcia
//   70-4: Hugo vs Jorge Carreño -> red (Hugo)
//   70-43: Jorge Luis Garcia vs Hugo -> blue (Hugo, 6 pts #1A)
//   70-63: Jorge Carreño vs Jorge Luis Garcia -> red (Jorge Carreño, 3 pts #2A)
// Grupo B: Miguel Diaz, Marco Fuerte, Guillermo Candfield, Angel David Lopez
//   70-5: Miguel vs Marco -> red (Miguel)
//   70-6: Guillermo vs Angel -> red (Guillermo)
//   70-44: Angel vs Miguel -> blue (Miguel)
//   70-45: Marco vs Guillermo -> blue (Guillermo)
//   70-64: Miguel vs Guillermo -> red (Miguel, 9 pts #1B; Guillermo, 6 pts #2B)
//   70-65: Marco vs Angel -> red (Marco, 3 pts #3B)
const div70Results = {
  '70-4': { winner: 'red', method: 'DU (5-0)' },
  '70-5': { winner: 'red', method: 'KO' },
  '70-6': { winner: 'red', method: 'DU (5-0)' },
  '70-43': { winner: 'blue', method: 'DD (4-1)' },
  '70-44': { winner: 'blue', method: 'DU (5-0)' },
  '70-45': { winner: 'blue', method: 'DU (5-0)' },
  '70-63': { winner: 'red', method: 'DU (5-0)' },
  '70-64': { winner: 'red', method: 'DU (5-0)' },
  '70-65': { winner: 'red', method: 'DU (5-0)' },
  '70-SF1': { winner: 'red', method: 'KO' },        // Hugo (#1A) beats Guillermo (#2B)
  '70-SF2': { winner: 'blue', method: 'DD (3-2)' }   // Jorge Carreño (#2A) upsets Miguel (#1B)
};
const div70State = ENGINE.computeDivisionState(div70, div70Results);
assert.equal(div70State.resolvedBoutsById['70-SF1'].red, 'HUGO VALENTIN PADILLA');
assert.equal(div70State.resolvedBoutsById['70-SF1'].blue, 'GUILLERMO CANDFIELD');
assert.equal(div70State.resolvedBoutsById['70-SF2'].red, 'MIGUEL DIAZ');
assert.equal(div70State.resolvedBoutsById['70-SF2'].blue, 'JORGE CARREÑO');
assert.equal(div70State.resolvedBoutsById['70-FINAL'].red, 'HUGO VALENTIN PADILLA');
assert.equal(div70State.resolvedBoutsById['70-FINAL'].blue, 'JORGE CARREÑO');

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

// --- 7. Official Maestro Excel Format Round-Trip Test (matrix Resumen_General, Programa_Diario skipped, cols I/L) ---
const maestroResumenXml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL DE BOXEO HILARIO REYES 2026 · CENTRO DEPORTIVO OLÍMPICO MEXICANO' }),
  makeRowXml(2, { A: 'Programación Oficial Definitiva (68 Boxeadores · 130 Combates)' }),
  makeRowXml(4, { A: 'Categoría', B: 'Boxeadores', C: 'Sábado 12', D: 'Domingo 13', E: 'Lunes 14', F: 'Martes 15', G: 'Miércoles 16', H: 'Jueves 17', I: 'Total Combates' }),
  makeRowXml(5, { A: 'W51 · Femenil Mosca', B: '4', C: '2', E: '2', I: '4' }),
  makeRowXml(6, { A: '70 · Medio Ligero (Grp+PO)', B: '4', C: '2', F: '2', H: '1', I: '5' }),
  makeRowXml(7, { A: 'TOTAL GENERAL', B: '8', C: '4', E: '2', F: '2', H: '1', I: '9' }),
  makeRowXml(9, { A: 'Turno / Sesión', C: 'Sábado 12', D: 'Domingo 13', E: 'Lunes 14', F: 'Martes 15', G: 'Miércoles 16', H: 'Jueves 17' }),
  makeRowXml(10, { A: 'Sesión Matutina (12:00 hrs · Rojo)', C: '4', D: '0', E: '2', F: '2', G: '0', H: '0' }),
  makeRowXml(11, { A: 'Sesión Vespertina (17:00 / Dom 15:00)', C: '0', D: '0', E: '0', F: '0', G: '0', H: '1' })
].join('')}</sheetData></worksheet>`;

const maestroProgramaXml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'PROGRAMA GENERAL POR JORNADA Y SESIÓN' })
].join('')}</sheetData></worksheet>`;

const maestroW51Xml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL HILARIO REYES 2026 · FEMENIL MOSCA · W51 KG' }),
  makeRowXml(5, { A: 'Pos.', B: 'Boxeador', C: 'Edo.' }),
  makeRowXml(6, { A: '1', B: 'ATLETA W1', C: 'SIN' }),
  makeRowXml(7, { A: '1', B: 'ATLETA W2', C: 'EMEX' }),
  makeRowXml(8, { A: '1', B: 'ATLETA W3', C: 'GTO' }),
  makeRowXml(9, { A: '1', B: 'ATLETA W4', C: 'SLP' }),
  makeRowXml(11, { A: 'JORNADA 1 · SÁBADO 12 DIC', I: 'SESIÓN 12:00 HRS' }),
  makeRowXml(12, { A: 'Combate #', B: 'Esquina Roja', C: 'Edo.', D: 'Esquina Azul', H: 'Edo.', I: 'Ganador', L: 'Vía' }),
  makeRowXml(13, { A: '7', B: 'ATLETA W1', C: 'SIN', D: 'ATLETA W2', H: 'EMEX', I: 'ATLETA W1', L: 'DU (5-0)' }),
  makeRowXml(14, { A: '8', B: 'ATLETA W3', C: 'GTO', D: 'ATLETA W4', H: 'SLP', I: 'ATLETA W4', L: 'KO' }),
  makeRowXml(16, { A: 'JORNADA 2 · LUNES 14 DIC', I: 'SESIÓN 12:00 HRS' }),
  makeRowXml(17, { A: 'Combate #', B: 'Esquina Roja', C: 'Edo.', D: 'Esquina Azul', H: 'Edo.', I: 'Ganador', L: 'Vía' }),
  makeRowXml(18, { A: '46', B: 'ATLETA W4', C: 'SLP', D: 'ATLETA W1', H: 'SIN' }),
  makeRowXml(19, { A: '47', B: 'ATLETA W2', C: 'EMEX', D: 'ATLETA W3', H: 'GTO' }),
  makeRowXml(22, { A: 'Clasificación por Puntos (Victoria = 3 pts / Derrota = 0 pts).' })
].join('')}</sheetData></worksheet>`;

const maestro70Xml = `<worksheet><sheetData>${[
  makeRowXml(1, { A: 'COPA NACIONAL HILARIO REYES 2026 · MEDIO LIGERO · 70 KG (GRUPOS A Y B + FINALES)' }),
  makeRowXml(4, { A: 'GRUPO A (2 BOXEADORES) · MEDIO LIGERO · 70 KG' }),
  makeRowXml(5, { A: 'Pos.', B: 'Boxeador', C: 'Edo.' }),
  makeRowXml(6, { A: '1', B: 'M1', C: 'SIN' }),
  makeRowXml(7, { A: '1', B: 'M2', C: 'EMEX' }),
  makeRowXml(10, { A: 'GRUPO B (2 BOXEADORES) · MEDIO LIGERO · 70 KG' }),
  makeRowXml(11, { A: 'Pos.', B: 'Boxeador', C: 'Edo.' }),
  makeRowXml(12, { A: '1', B: 'M3', C: 'PUE' }),
  makeRowXml(13, { A: '1', B: 'M4', C: 'NL' }),
  makeRowXml(17, { A: 'JORNADA 1 · SÁBADO 12 DIC', I: 'SESIÓN 12:00 HRS' }),
  makeRowXml(18, { A: 'Combate #', B: 'Esquina Roja', C: 'Edo.', D: 'Esquina Azul', H: 'Edo.', I: 'Ganador', L: 'Vía' }),
  makeRowXml(19, { A: '4', B: 'M1', C: 'SIN', D: 'M2', H: 'EMEX', I: 'M1', L: 'RSC' }),
  makeRowXml(20, { A: '5', B: 'M3', C: 'PUE', D: 'M4', H: 'NL', I: 'M3', L: 'DU (5-0)' }),
  makeRowXml(38, { A: 'FASE FINAL · SEMIFINALES Y GRAN FINAL', I: 'SF: 12:00 HRS | FINAL: 17:00 HRS' }),
  makeRowXml(39, { A: 'Combate #', B: 'Esquina Roja', C: 'Edo.', D: 'Esquina Azul', H: 'Edo.', I: 'Ganador', L: 'Vía' }),
  makeRowXml(40, { A: '#72 · SF 1 · Mar 15 (12:00)', B: '1.º Lugar Grupo A', C: '—', D: '2.º Lugar Grupo B', H: '—', I: 'Roja', L: 'DU (5-0)' }),
  makeRowXml(41, { A: '#73 · SF 2 · Mar 15 (12:00)', B: '1.º Lugar Grupo B', C: '—', D: '2.º Lugar Grupo A', H: '—' }),
  makeRowXml(42, { A: '#126 · FINAL · Jue 17 (17:00)', B: 'Ganador Semifinal 1', C: '—', D: 'Ganador Semifinal 2', H: '—' })
].join('')}</sheetData></worksheet>`;

const maestroWbXml = `<workbook><sheets><sheet name="Resumen_General" r:id="rId1"/><sheet name="Programa_Diario" r:id="rId2"/><sheet name="W51" r:id="rId3"/><sheet name="70" r:id="rId4"/></sheets></workbook>`;
const maestroRelsXml = `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Target="worksheets/sheet4.xml"/></Relationships>`;
const maestroZipBuf = buildZip([
  ['xl/workbook.xml', maestroWbXml],
  ['xl/_rels/workbook.xml.rels', maestroRelsXml],
  ['xl/worksheets/sheet1.xml', maestroResumenXml],
  ['xl/worksheets/sheet2.xml', maestroProgramaXml],
  ['xl/worksheets/sheet3.xml', maestroW51Xml],
  ['xl/worksheets/sheet4.xml', maestro70Xml]
]);

const maestroBundle = await XLSX_IMPORTER.parseWorkbookBundle(maestroZipBuf, DATA, {
  inflateRaw: async (bytes) => new Uint8Array(zlib.inflateRawSync(bytes)),
  parseXml: parseXmlShim
});
assert.equal(maestroBundle.sheetsMatched, 2, 'Programa_Diario must be skipped; expected 2 division sheets');
assert.equal(maestroBundle.matchedCount, 5);
assert.equal(maestroBundle.tournamentData.DIVISIONS[0].jornadas[0].dayId, '2026-12-12');
assert.equal(maestroBundle.tournamentData.DIVISIONS[0].jornadas[1].dayId, '2026-12-14');
assert.equal(maestroBundle.tournamentData.DIVISIONS[0].jornadas[1].isClosing, true);
assert.equal(maestroBundle.tournamentData.DIVISIONS[1].jornadas[1].session, '12:00 hrs');
assert.equal(maestroBundle.tournamentData.DIVISIONS[1].jornadas[2].session, '17:00 hrs');
assert.equal(maestroBundle.tournamentData.DIVISIONS[1].jornadas[2].bouts[0].number, 126);
assert.deepEqual(maestroBundle.results['W51-7'], { winner: 'red', method: 'DU (5-0)' });
assert.deepEqual(maestroBundle.results['70-SF1'], { winner: 'red', method: 'DU (5-0)' });

console.log('ALL ENGINE & FULL XLSX ROUND-TRIP TESTS PASSED!');
