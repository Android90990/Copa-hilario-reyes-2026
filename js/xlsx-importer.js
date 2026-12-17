(function (global) {
  'use strict';

  async function defaultInflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Tu navegador no soporta DecompressionStream para leer .xlsx directamente.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const response = await new Response(ds.readable);
    const buf = await response.arrayBuffer();
    return new Uint8Array(buf);
  }

  function readUint16LE(view, offset) {
    return view.getUint16(offset, true);
  }

  function readUint32LE(view, offset) {
    return view.getUint32(offset, true);
  }

  async function unzipEntries(arrayBuffer, inflateFn = defaultInflateRaw) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const decoder = new TextDecoder('utf-8');

    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (readUint32LE(view, i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('El archivo no parece ser un .xlsx (ZIP) válido.');
    }

    const totalEntries = readUint16LE(view, eocdOffset + 10);
    const centralDirOffset = readUint32LE(view, eocdOffset + 16);

    const files = new Map();
    let ptr = centralDirOffset;

    for (let i = 0; i < totalEntries; i++) {
      if (readUint32LE(view, ptr) !== 0x02014b50) break;
      const compressionMethod = readUint16LE(view, ptr + 10);
      const compressedSize = readUint32LE(view, ptr + 20);
      const fileNameLen = readUint16LE(view, ptr + 28);
      const extraLen = readUint16LE(view, ptr + 30);
      const commentLen = readUint16LE(view, ptr + 32);
      const localHeaderOffset = readUint32LE(view, ptr + 42);
      const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));

      ptr += 46 + fileNameLen + extraLen + commentLen;

      if (readUint32LE(view, localHeaderOffset) !== 0x04034b50) continue;
      const lfhNameLen = readUint16LE(view, localHeaderOffset + 26);
      const lfhExtraLen = readUint16LE(view, localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

      let contentBytes;
      if (compressionMethod === 0) {
        contentBytes = compressedData;
      } else if (compressionMethod === 8) {
        contentBytes = await inflateFn(compressedData);
      } else {
        continue;
      }
      files.set(fileName, decoder.decode(contentBytes));
    }

    return files;
  }

  function defaultParseXml(xmlText) {
    const parser = new DOMParser();
    return parser.parseFromString(xmlText, 'application/xml');
  }

  function parseSharedStrings(xmlText, parseXmlFn) {
    if (!xmlText) return [];
    const doc = parseXmlFn(xmlText);
    const sis = doc.getElementsByTagName('si');
    const strings = [];
    for (let i = 0; i < sis.length; i++) {
      const tNodes = sis[i].getElementsByTagName('t');
      let text = '';
      for (let j = 0; j < tNodes.length; j++) {
        text += tNodes[j].textContent || '';
      }
      strings.push(text);
    }
    return strings;
  }

  function colFromRef(ref) {
    const match = /^([A-Z]+)(\d+)$/.exec(ref || '');
    return match ? { col: match[1], row: Number(match[2]) } : null;
  }

  function parseSheetRows(xmlText, sharedStrings, parseXmlFn) {
    const doc = parseXmlFn(xmlText);
    const rowNodes = doc.getElementsByTagName('row');
    const rows = new Map();

    for (let i = 0; i < rowNodes.length; i++) {
      const rNode = rowNodes[i];
      const rNum = Number(rNode.getAttribute('r'));
      const cells = {};
      const cNodes = rNode.getElementsByTagName('c');
      for (let j = 0; j < cNodes.length; j++) {
        const c = cNodes[j];
        const refInfo = colFromRef(c.getAttribute('r'));
        if (!refInfo) continue;
        const type = c.getAttribute('t');
        let value = '';
        if (type === 'inlineStr') {
          const tNodes = c.getElementsByTagName('t');
          let inlineVal = '';
          for (let k = 0; k < tNodes.length; k++) {
            inlineVal += tNodes[k].textContent || '';
          }
          value = inlineVal;
        } else {
          const v = c.getElementsByTagName('v')[0];
          const raw = v ? v.textContent || '' : '';
          if (type === 's') {
            value = sharedStrings[Number(raw)] ?? '';
          } else {
            value = raw;
          }
        }
        cells[refInfo.col] = String(value).trim();
      }
      rows.set(rNum, cells);
    }
    return rows;
  }

  function normalizeText(str) {
    return String(str || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ');
  }

  function normalizeMethod(rawMethod) {
    const m = normalizeText(rawMethod);
    if (!m) return '';
    if (m === 'DWO' || m === 'DOB. W.O.' || m === 'DOB W.O.' || m === 'DOBLE W.O.' || m === 'DOBLE WO' || m === 'DOUBLE WO' || m === 'DOUBLE W.O.') return 'DWO';
    if (m === 'NC' || m === 'NO CONTEST' || m === 'SIN DECISION' || m === 'SIN DECISIÓN') return 'NC';
    if (m === 'WO' || m === 'W.O' || m === 'W.O.') return 'W.O.';
    if (m === 'RSC-I' || m === 'RSCI' || m === 'RSC I' || m === 'RSC-INJURY') return 'RSC';
    if (m.includes('5-0') || m.includes('5:0') || m === 'DU' || m === 'WP 5-0') return 'DU (5-0)';
    if (m.includes('4-0') || m.includes('4:0') || m === 'DM') return 'DM (4-0)';
    if (m.includes('4-1') || m.includes('4:1')) return 'DD (4-1)';
    if (m.includes('3-2') || m.includes('3:2')) return 'DD (3-2)';
    if (['KO', 'TKO', 'RSC', 'ABD', 'DQ'].includes(m)) return m;
    return String(rawMethod).trim();
  }

  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function inferDayIdFromLabel(label, competitionDays) {
    const clean = stripAccents(label)
      .replace(/#\s*\d+/g, ' ')
      .replace(/\bjornada\s*\d+\b/g, ' ')
      .replace(/\b(?:semifinal|sf)\s*\d+\b/g, ' ')
      .replace(/\(\s*\d{1,2}:\d{2}[^)]*\)/g, ' ')
      .replace(/\b\d{1,2}:\d{2}\s*hrs?\b/g, ' ');

    const matches = Array.from(clean.matchAll(/\b(\d{1,2})\b/g));
    for (const m of matches) {
      const dayNum = m[1].padStart(2, '0');
      const byDayNum = competitionDays.find((d) => d.id.endsWith(`-${dayNum}`));
      if (byDayNum) return byDayNum.id;
    }

    for (const d of competitionDays) {
      const shortClean = stripAccents(d.shortLabel);
      const token = shortClean.split(' ').slice(0, 2).join(' ');
      if (token && clean.includes(token)) return d.id;
      const weekdayStem = stripAccents(d.fullDate || d.shortLabel).slice(0, 3);
      if (weekdayStem && clean.includes(weekdayStem)) return d.id;
    }
    return competitionDays[0]?.id || '2026-12-12';
  }

  function normalizeSessionTime(raw) {
    const text = String(raw || '').trim();
    if (!text) return '';
    const match = /(\d{1,2}:\d{2})/.exec(text);
    if (match) return `${match[1]} hrs`;
    return text.replace(/\s+/g, ' ');
  }

  function buildDayNameMeta(colHeader, index) {
    const clean = stripAccents(colHeader);
    const numMatch = /\b(\d{1,2})\b/.exec(clean);
    const dayOfMonth = numMatch ? Number(numMatch[1]) : 12 + index;
    const dayStr = String(dayOfMonth).padStart(2, '0');
    const dayNames = [
      { stem: 'sab', full: 'Sábado', abbr: 'Sáb' },
      { stem: 'dom', full: 'Domingo', abbr: 'Dom' },
      { stem: 'lun', full: 'Lunes', abbr: 'Lun' },
      { stem: 'mar', full: 'Martes', abbr: 'Mar' },
      { stem: 'mie', full: 'Miércoles', abbr: 'Mié' },
      { stem: 'jue', full: 'Jueves', abbr: 'Jue' },
      { stem: 'vie', full: 'Viernes', abbr: 'Vie' }
    ];
    const matched = dayNames.find((d) => clean.includes(d.stem)) || dayNames[index % dayNames.length];
    return {
      id: `2026-12-${dayStr}`,
      dayNumber: index + 1,
      label: `Día ${index + 1} · ${matched.full} ${dayOfMonth} Dic`,
      shortLabel: `${matched.abbr} ${dayOfMonth} Dic`,
      shortDay: `${matched.abbr} ${dayOfMonth}`,
      fullDate: `${matched.full} ${dayOfMonth} de Diciembre`
    };
  }

  function parseDayIdFromSummaryLabel(label, index) {
    const clean = stripAccents(label);
    const numMatch = /\b(\d{1,2})\b(?!\s*·)/.exec(clean.replace(/dia\s*\d+/i, ''));
    const dayOfMonth = numMatch ? numMatch[1].padStart(2, '0') : String(12 + index).padStart(2, '0');
    const months = {
      ene: '01', feb: '02', mar: '03', abr: '04', may: '05', jun: '06',
      jul: '07', ago: '08', sep: '09', oct: '10', nov: '11', dic: '12'
    };
    let month = '12';
    for (const [abbr, mm] of Object.entries(months)) {
      if (clean.includes(abbr)) {
        month = mm;
        break;
      }
    }
    return `2026-${month}-${dayOfMonth}`;
  }

  function parseDivisionSheet(sheetId, metaRow, rowsMap, competitionDays) {
    const sortedRowNums = Array.from(rowsMap.keys()).sort((a, b) => a - b);
    const titleCell = rowsMap.get(1)?.A || '';

    const groups = [];
    const jornadas = [];
    const results = {};

    let idx = 0;
    while (idx < sortedRowNums.length) {
      const rNum = sortedRowNums[idx];
      const cells = rowsMap.get(rNum);
      const colA = cells.A || '';
      const colANorm = normalizeText(colA);

      // Standings block: row with Pos./Posición in A and Boxeador in B
      if (colANorm.startsWith('POS') && normalizeText(cells.B).startsWith('BOXEADOR')) {
        const prevRowA = rowsMap.get(rNum - 1)?.A || '';
        let groupId = 'GENERAL';
        let groupName = 'Tabla General de Posiciones';
        const grpMatch = /GRUPO\s+([A-Z0-9]+)/i.exec(prevRowA);
        if (grpMatch) {
          groupId = grpMatch[1].toUpperCase();
          groupName = `Grupo ${groupId}`;
        }

        const boxers = [];
        let j = idx + 1;
        while (j < sortedRowNums.length) {
          const bRowNum = sortedRowNums[j];
          const bCells = rowsMap.get(bRowNum);
          const bANorm = normalizeText(bCells.A);
          if (
            !bCells.B ||
            bANorm.startsWith('JORNADA') ||
            bANorm.startsWith('FASE FINAL') ||
            bANorm.startsWith('POS') ||
            bANorm.startsWith('GRUPO') ||
            bANorm.startsWith('TABLA')
          ) {
            break;
          }
          boxers.push({
            name: bCells.B.trim(),
            state: (bCells.C || '—').trim()
          });
          j++;
        }
        groups.push({ id: groupId, name: groupName, boxers });
        idx = j;
        continue;
      }

      // Jornada / Fase Final block
      if (colANorm.startsWith('JORNADA') || colANorm.startsWith('FASE FINAL')) {
        const jTitle = colA.trim();
        const isPlayoffBlock = colANorm.startsWith('FASE FINAL');
        const sessionInTitle = /\(?(\d{1,2}:\d{2}\s*hrs?)\)?/i.exec(jTitle);
        const sessionInRightCell = !isPlayoffBlock
          ? normalizeSessionTime(cells.I || cells.H || cells.J || '')
          : '';
        const defaultSession = sessionInTitle
          ? normalizeSessionTime(sessionInTitle[1])
          : sessionInRightCell || (isPlayoffBlock ? 'Fase Final' : 'Función única');

        let j = idx + 1;
        // Detect column mapping from header row ("Pelea" / "Fase" / "Combate #")
        let blueStateCol = 'E';
        let winnerCol = 'F';
        let methodCol = 'G';
        if (j < sortedRowNums.length) {
          const hdrRow = rowsMap.get(sortedRowNums[j]) || {};
          const hdrA = normalizeText(hdrRow.A);
          if (hdrA === 'PELEA' || hdrA === 'FASE' || hdrA.startsWith('COMBATE')) {
            const entries = Object.entries(hdrRow);
            const edoCols = entries
              .filter(([, val]) => {
                const n = normalizeText(val);
                return n === 'ESTADO' || n === 'EDO.' || n === 'EDO';
              })
              .map(([col]) => col);
            if (edoCols.length >= 2) blueStateCol = edoCols[1];
            const winEntry = entries.find(([, val]) => normalizeText(val).startsWith('GANADOR'));
            if (winEntry) winnerCol = winEntry[0];
            const viaEntry = entries.find(([, val]) => {
              const n = stripAccents(val);
              return n.startsWith('via') || n.includes('decision');
            });
            if (viaEntry) methodCol = viaEntry[0];
            j++;
          }
        }

        const blockBouts = [];
        let resting = null;

        while (j < sortedRowNums.length) {
          const bRowNum = sortedRowNums[j];
          const bCells = rowsMap.get(bRowNum);
          const aVal = (bCells.A || '').trim();
          const aNorm = normalizeText(aVal);

          if (
            !aVal ||
            aNorm.startsWith('JORNADA') ||
            aNorm.startsWith('FASE FINAL') ||
            aNorm.startsWith('DESEMPATE') ||
            aNorm.startsWith('CLASIFICAC')
          ) {
            break;
          }

          if (aNorm.startsWith('DESCANSA')) {
            const parts = aVal.split(':');
            let restText = parts.length > 1 ? parts.slice(1).join(':').trim() : aVal;
            const restGrpMatch = /GRUPO\s+([A-Z0-9]+)/i.exec(aVal);
            if (restGrpMatch && !/GRUPO\s+[A-Z0-9]+/i.test(restText)) {
              restText = `${restText} · Grupo ${restGrpMatch[1].toUpperCase()}`;
            }
            resting = restText;
            j++;
            continue;
          }

          const red = (bCells.B || '').trim();
          const redState = (bCells.C || '—').trim();
          const blue = (bCells.D || '').trim();
          const blueState = (bCells[blueStateCol] || '—').trim();
          const winnerRaw = (bCells[winnerCol] || '').trim();
          const methodRaw = normalizeMethod(bCells[methodCol] || '');

          if (isPlayoffBlock) {
            const isSF1 = aNorm.includes('SEMIFINAL 1') || /\bSF\s*1\b/i.test(aNorm);
            const isSF2 = aNorm.includes('SEMIFINAL 2') || /\bSF\s*2\b/i.test(aNorm);
            const isFinal = aNorm.includes('FINAL') && !aNorm.includes('SEMIFINAL');
            const boutCode = isSF1 ? 'SF1' : isSF2 ? 'SF2' : isFinal ? 'FINAL' : `P${blockBouts.length + 1}`;
            const boutId = `${sheetId}-${boutCode}`;
            const dayId = inferDayIdFromLabel(aVal, competitionDays);
            const numMatch = /#\s*(\d+)/.exec(aVal);
            const boutNumber = numMatch ? Number(numMatch[1]) : boutCode;
            const rowSessionMatch = /\((\d{1,2}:\d{2}(?:\s*hrs?)?)\)/i.exec(aVal);
            const rowSession = rowSessionMatch ? normalizeSessionTime(rowSessionMatch[1]) : '';
            const cleanPhaseLabel = numMatch
              ? isSF1
                ? `Semifinal 1 · #${boutNumber}`
                : isSF2
                ? `Semifinal 2 · #${boutNumber}`
                : isFinal
                ? `Gran Final · #${boutNumber}`
                : aVal
              : aVal;

            const boutObj = {
              id: boutId,
              number: boutNumber,
              phaseLabel: cleanPhaseLabel,
              group: 'PLAYOFF',
              dayIdOverride: dayId,
              sessionOverride: rowSession,
              redPlaceholder: red || (isSF1 ? '1.º Lugar Grupo A' : isSF2 ? '1.º Lugar Grupo B' : 'Ganador Semifinal 1'),
              bluePlaceholder: blue || (isSF1 ? '2.º Lugar Grupo B' : isSF2 ? '2.º Lugar Grupo A' : 'Ganador Semifinal 2'),
              redSource: isSF1
                ? { type: 'groupRank', group: 'A', rank: 1 }
                : isSF2
                ? { type: 'groupRank', group: 'B', rank: 1 }
                : { type: 'boutWinner', boutId: `${sheetId}-SF1` },
              blueSource: isSF1
                ? { type: 'groupRank', group: 'B', rank: 2 }
                : isSF2
                ? { type: 'groupRank', group: 'A', rank: 2 }
                : { type: 'boutWinner', boutId: `${sheetId}-SF2` }
            };
            blockBouts.push(boutObj);

            if (methodRaw === 'DWO' || methodRaw === 'NC') {
              results[boutId] = { winner: 'none', method: methodRaw };
            } else if (winnerRaw) {
              const wNorm = normalizeText(winnerRaw);
              let winnerVal = winnerRaw.trim();
              if (wNorm === 'ROJA' || wNorm === 'ESQUINA ROJA') {
                winnerVal = 'red';
              } else if (wNorm === 'AZUL' || wNorm === 'ESQUINA AZUL') {
                winnerVal = 'blue';
              }
              results[boutId] = { winner: winnerVal, method: methodRaw };
            }
          } else {
            const num = Number(aVal.replace(/^#/, '')) || blockBouts.length + 1;
            const boutId = `${sheetId}-${num}`;
            // Determine group membership if division has A/B groups
            let groupId = groups[0]?.id || 'GENERAL';
            if (groups.length > 1) {
              const foundGrp =
                groups.find((g) => g.boxers.some((bx) => normalizeText(bx.name) === normalizeText(red))) ||
                groups.find((g) => g.boxers.some((bx) => normalizeText(bx.name) === normalizeText(blue)));
              if (foundGrp) groupId = foundGrp.id;
            }
            blockBouts.push({
              id: boutId,
              number: num,
              group: groupId,
              red,
              redState,
              blue,
              blueState
            });

            if (methodRaw === 'DWO' || methodRaw === 'NC') {
              results[boutId] = { winner: 'none', method: methodRaw };
            } else if (winnerRaw) {
              const wNorm = normalizeText(winnerRaw);
              let winnerSide = null;
              if (wNorm === 'ROJA' || wNorm === 'ESQUINA ROJA' || wNorm === normalizeText(red)) {
                winnerSide = 'red';
              } else if (wNorm === 'AZUL' || wNorm === 'ESQUINA AZUL' || wNorm === normalizeText(blue)) {
                winnerSide = 'blue';
              }
              if (winnerSide) {
                results[boutId] = { winner: winnerSide, method: methodRaw };
              }
            }
          }

          j++;
        }

        if (isPlayoffBlock) {
          // Split playoff bouts by dayId (Semifinals vs Gran Final)
          const byDay = new Map();
          for (const pb of blockBouts) {
            const dId = pb.dayIdOverride;
            const sessOvr = pb.sessionOverride;
            delete pb.dayIdOverride;
            delete pb.sessionOverride;
            if (!byDay.has(dId)) byDay.set(dId, { bouts: [], session: sessOvr });
            const bucket = byDay.get(dId);
            bucket.bouts.push(pb);
            if (!bucket.session && sessOvr) bucket.session = sessOvr;
          }
          for (const [dId, bucket] of byDay.entries()) {
            const dBouts = bucket.bouts;
            const isClosingDay = dBouts.some((b) => b.id.endsWith('-FINAL') || b.number === 'FINAL');
            const dayObj = competitionDays.find((d) => d.id === dId);
            const dayTag = dayObj ? ` (${dayObj.shortLabel})` : '';
            jornadas.push({
              id: `${sheetId}-${isClosingDay ? 'F' : 'SF'}`,
              number: jornadas.length + 1,
              title: isClosingDay ? `FASE FINAL · GRAN FINAL${dayTag}` : `FASE FINAL · SEMIFINALES${dayTag}`,
              dayId: dId,
              session: bucket.session || (isClosingDay ? 'Gran Final Playoff' : 'Semifinales'),
              note: isClosingDay ? 'Gran Cierre' : metaRow?.restDaysSummary ? `Descansa ${metaRow.restDaysSummary}` : '',
              isPlayoff: true,
              isClosing: isClosingDay,
              resting: null,
              bouts: dBouts
            });
          }
        } else {
          const dayId = inferDayIdFromLabel(jTitle, competitionDays);
          const jNumMatch = /JORNADA\s*(\d+)/i.exec(jTitle);
          jornadas.push({
            id: `${sheetId}-J${jNumMatch ? jNumMatch[1] : jornadas.length + 1}`,
            number: jNumMatch ? Number(jNumMatch[1]) : jornadas.length + 1,
            title: jTitle,
            dayId,
            session: defaultSession,
            note: '',
            isClosing: /CIERRE/i.test(jTitle),
            resting,
            bouts: blockBouts
          });
        }

        idx = j;
        continue;
      }

      idx++;
    }

    // Mark the final jornada of a Round Robin division as closing if not explicitly tagged
    if (groups.length === 1 && jornadas.length > 0 && !jornadas.some((j) => j.isClosing)) {
      jornadas[jornadas.length - 1].isClosing = true;
      if (!jornadas[jornadas.length - 1].note) {
        jornadas[jornadas.length - 1].note = 'Cierre de categoría';
      }
    }

    const totalBouts = jornadas.reduce((sum, j) => sum + j.bouts.length, 0);
    const boxerCount = groups.reduce((sum, g) => sum + g.boxers.length, 0);
    const isFemenil = /^W/i.test(sheetId) || /FEMENIL/i.test(metaRow?.name || titleCell);
    const divTitle = titleCell.includes('·')
      ? titleCell.split('·').slice(1).join('·').trim()
      : (metaRow?.name || sheetId).toUpperCase();

    return {
      division: {
        id: sheetId,
        name: metaRow?.name || `${sheetId} kg`,
        shortName: `${sheetId} kg`,
        divisionTitle: divTitle,
        gender: isFemenil ? 'Femenil' : 'Varonil',
        system: metaRow?.system || (groups.length > 1 ? '2 Grupos + Finales' : 'Todos contra todos'),
        format: groups.length > 1 ? 'groups-playoff' : 'round-robin',
        boxerCount: metaRow?.boxerCount || boxerCount,
        totalBouts: metaRow?.totalBouts || totalBouts,
        boutsPerAthlete: metaRow?.boutsPerAthlete || '',
        combatDaysSummary: metaRow?.combatDaysSummary || '',
        restDaysSummary: metaRow?.restDaysSummary || '',
        groups,
        jornadas
      },
      results
    };
  }

  async function parseWorkbookBundle(arrayBuffer, fallbackData, options = {}) {
    const parseXmlFn = options.parseXml || defaultParseXml;
    const inflateFn = options.inflateRaw || defaultInflateRaw;

    const files = await unzipEntries(arrayBuffer, inflateFn);
    const workbookXml = files.get('xl/workbook.xml');
    const relsXml = files.get('xl/_rels/workbook.xml.rels');
    if (!workbookXml || !relsXml) {
      throw new Error('Estructura interna de Excel (.xlsx) no encontrada.');
    }

    const sharedStrings = parseSharedStrings(files.get('xl/sharedStrings.xml'), parseXmlFn);
    const wbDoc = parseXmlFn(workbookXml);
    const relsDoc = parseXmlFn(relsXml);

    const relTargets = new Map();
    const relNodes = relsDoc.getElementsByTagName('Relationship');
    for (let i = 0; i < relNodes.length; i++) {
      const id = relNodes[i].getAttribute('Id');
      const target = relNodes[i].getAttribute('Target');
      if (id && target) {
        const normalizedTarget = target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : `xl/${target}`;
        relTargets.set(id, normalizedTarget);
      }
    }

    const sheetNodes = wbDoc.getElementsByTagName('sheet');
    const orderedSheetNames = [];
    const sheetRowsByName = new Map();
    for (let i = 0; i < sheetNodes.length; i++) {
      const s = sheetNodes[i];
      const name = s.getAttribute('name');
      const rId =
        s.getAttribute('r:id') ||
        (s.getAttributeNS ? s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') : '');
      const targetPath = relTargets.get(rId);
      if (name && targetPath && files.has(targetPath)) {
        orderedSheetNames.push(name);
        sheetRowsByName.set(name, parseSheetRows(files.get(targetPath), sharedStrings, parseXmlFn));
      }
    }

    // Parse Resumen_General if present
    let meta = { ...fallbackData.TOURNAMENT_META, totals: { ...fallbackData.TOURNAMENT_META.totals } };
    let competitionDays = fallbackData.COMPETITION_DAYS.map((d) => ({ ...d }));
    const divMetaByTab = new Map();

    const resumenRows = sheetRowsByName.get('Resumen_General');
    if (resumenRows) {
      const r1 = resumenRows.get(1);
      const r2 = resumenRows.get(2);
      if (r1?.A) {
        const titleParts = r1.A.split('·').map((s) => s.trim());
        meta.title = titleParts[0] || r1.A;
        if (titleParts[1]) meta.venue = titleParts[1];
      }
      if (r1?.E) meta.organization = r1.E;
      if (r2?.A) meta.scoringSummary = r2.A;

      const sortedNums = Array.from(resumenRows.keys()).sort((a, b) => a - b);
      const parsedDays = [];
      let inDivTable = false;
      let isMatrixResumen = false;
      let matrixDayCols = [];
      let inDayTable = false;
      let morningCounts = {};
      let afternoonCounts = {};

      for (const rNum of sortedNums) {
        const c = resumenRows.get(rNum);
        const aNorm = normalizeText(c.A);
        if (aNorm.startsWith('CATEGOR')) {
          inDivTable = true;
          inDayTable = false;
          isMatrixResumen = normalizeText(c.B).startsWith('BOXEADOR');
          if (isMatrixResumen) {
            matrixDayCols = ['C', 'D', 'E', 'F', 'G', 'H']
              .filter((col) => c[col] && !normalizeText(c[col]).startsWith('TOTAL'))
              .map((col, idx) => ({ col, ...buildDayNameMeta(c[col], idx) }));
          }
          continue;
        }
        if (aNorm.startsWith('TOTAL DEL TORNEO') || aNorm.startsWith('TOTAL GENERAL')) {
          if (isMatrixResumen && matrixDayCols.length > 0) {
            for (const dc of matrixDayCols) {
              parsedDays.push({
                id: dc.id,
                dayNumber: dc.dayNumber,
                label: dc.label,
                shortLabel: dc.shortLabel,
                fullDate: dc.fullDate,
                plannedBouts: Number(c[dc.col]) || 0,
                program: ''
              });
            }
          }
          inDivTable = false;
          continue;
        }
        if (aNorm.startsWith('DÍA DE COMPETENCIA') || aNorm.startsWith('DIA DE COMPETENCIA')) {
          inDayTable = true;
          inDivTable = false;
          continue;
        }
        if (aNorm.startsWith('TOTAL COMBATES')) {
          inDayTable = false;
          continue;
        }
        if (isMatrixResumen && aNorm.includes('MATUTINA')) {
          for (const dc of matrixDayCols) morningCounts[dc.id] = Number(c[dc.col]) || 0;
          continue;
        }
        if (isMatrixResumen && aNorm.includes('VESPERTINA')) {
          for (const dc of matrixDayCols) afternoonCounts[dc.id] = Number(c[dc.col]) || 0;
          continue;
        }

        if (inDivTable && isMatrixResumen && c.A) {
          const parts = c.A.split('·').map((s) => s.trim());
          const tabId = parts[0];
          const labelPart = (parts.slice(1).join(' · ') || '').replace(/\s*\((?:Round Robin|Grp\+PO)\)\s*/gi, '').trim();
          const isPlayoff = /GRP\+PO/i.test(c.A);
          const boxersNum = Number(c.B) || 0;
          const totalNum = Number(c.I) || matrixDayCols.reduce((s, dc) => s + (Number(c[dc.col]) || 0), 0);
          const activeIndices = matrixDayCols
            .map((dc, idx) => (Number(c[dc.col]) > 0 ? idx : -1))
            .filter((idx) => idx >= 0);
          const lastActiveIdx = activeIndices.length > 0 ? activeIndices[activeIndices.length - 1] : -1;
          const activeDays = activeIndices.map((idx) => matrixDayCols[idx].shortDay);
          const restDays = matrixDayCols
            .filter((dc, idx) => idx < lastActiveIdx && !(Number(c[dc.col]) > 0))
            .map((dc) => dc.shortDay);
          divMetaByTab.set(tabId, {
            name: labelPart ? `${tabId} kg ${labelPart}` : `${tabId} kg`,
            system: isPlayoff ? '2 Grupos + Finales' : 'Todos contra todos',
            boxerCount: boxersNum,
            totalBouts: totalNum,
            boutsPerAthlete: isPlayoff ? '2-3 grp + Finales' : `${Math.max(1, boxersNum - 1)} peleas`,
            combatDaysSummary: activeDays.join(', '),
            restDaysSummary: restDays.join(', ')
          });
        } else if (inDivTable && c.B) {
          divMetaByTab.set(c.B.trim(), {
            name: c.A.trim(),
            system: (c.C || '').trim(),
            boxerCount: Number(c.D) || 0,
            totalBouts: Number(c.E) || 0,
            boutsPerAthlete: (c.F || '').trim(),
            combatDaysSummary: (c.G || '').trim(),
            restDaysSummary: (c.H || '').trim()
          });
        } else if (inDayTable && c.A) {
          const idx = parsedDays.length;
          const dayId = parseDayIdFromSummaryLabel(c.A, idx);
          const parts = c.A.split('·');
          const shortLabel = parts.length > 1 ? parts[1].trim() : c.A.trim();
          parsedDays.push({
            id: dayId,
            dayNumber: idx + 1,
            label: c.A.trim(),
            shortLabel,
            fullDate: shortLabel,
            plannedBouts: Number(c.B) || 0,
            program: (c.C || '').trim()
          });
        }
      }

      if (parsedDays.length > 0) {
        if (isMatrixResumen) {
          for (const d of parsedDays) {
            const mCnt = morningCounts[d.id] || 0;
            const aCnt = afternoonCounts[d.id] || 0;
            if (!d.plannedBouts && (mCnt > 0 || aCnt > 0)) {
              d.plannedBouts = mCnt + aCnt;
            }
            if (mCnt === 0 && aCnt > 0) {
              d.program = `Función única (15:00 hrs): ${aCnt} peleas`;
            } else if (mCnt > 0 || aCnt > 0) {
              d.program = `Sesión 1 (12:00 hrs): ${mCnt} peleas | Sesión 2 (17:00 hrs): ${aCnt} peleas`;
            }
          }
        }
        competitionDays = parsedDays;
      }
    }

    const divisions = [];
    const results = {};

    const divisionSheetNames = orderedSheetNames.filter(
      (n) => n !== 'Resumen_General' && n !== 'Programa_Diario'
    );
    for (const sheetName of divisionSheetNames) {
      const rowsMap = sheetRowsByName.get(sheetName);
      if (!rowsMap) continue;
      const parsed = parseDivisionSheet(sheetName, divMetaByTab.get(sheetName), rowsMap, competitionDays);
      if (parsed.division.groups.length > 0 && parsed.division.jornadas.length > 0) {
        divisions.push(parsed.division);
        Object.assign(results, parsed.results);
      }
    }

    if (divisions.length === 0) {
      throw new Error('No se detectaron hojas de categorías válidas en el archivo Excel.');
    }

    // Backfill day plannedBouts if Excel formulas had empty cached values
    for (const day of competitionDays) {
      const actualDayBouts = divisions.reduce(
        (sum, d) => sum + d.jornadas.filter((j) => j.dayId === day.id).reduce((s, j) => s + j.bouts.length, 0),
        0
      );
      if (!day.plannedBouts || actualDayBouts > 0) {
        day.plannedBouts = actualDayBouts;
      }
    }

    const totalBoxers = divisions.reduce((s, d) => s + d.groups.reduce((gs, g) => gs + g.boxers.length, 0), 0);
    const totalBouts = divisions.reduce((s, d) => s + d.jornadas.reduce((js, j) => js + j.bouts.length, 0), 0);
    const closingDayId = competitionDays[competitionDays.length - 1]?.id;
    const finalsOnClosingDay = closingDayId
      ? divisions.filter((d) => d.jornadas.some((j) => j.isClosing && j.dayId === closingDayId)).length
      : 0;
    meta.totals = {
      ...meta.totals,
      divisions: divisions.length,
      boxers: totalBoxers,
      bouts: totalBouts,
      days: competitionDays.length,
      finalsOnClosingDay
    };

    return {
      tournamentData: {
        TOURNAMENT_META: meta,
        COMPETITION_DAYS: competitionDays,
        DECISION_METHODS: fallbackData.DECISION_METHODS,
        DIVISIONS: divisions
      },
      results,
      matchedCount: Object.keys(results).length,
      sheetsMatched: divisions.length
    };
  }

  const IMPORTER = {
    unzipEntries,
    parseWorkbookBundle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = IMPORTER;
  } else {
    global.XLSX_IMPORTER = IMPORTER;
  }
})(typeof window !== 'undefined' ? window : globalThis);
