(function (global) {
  'use strict';

  const STATE_FULL_NAMES = {
    AGS: 'Aguascalientes',
    BC: 'Baja California',
    BCS: 'Baja California Sur',
    CAMP: 'Campeche',
    CDMX: 'Ciudad de México',
    CHIH: 'Chihuahua',
    CHIS: 'Chiapas',
    COAH: 'Coahuila',
    COL: 'Colima',
    DGO: 'Durango',
    EMEX: 'Estado de México',
    GRO: 'Guerrero',
    GTO: 'Guanajuato',
    HGO: 'Hidalgo',
    JAL: 'Jalisco',
    MICH: 'Michoacán',
    MOR: 'Morelos',
    NAY: 'Nayarit',
    NL: 'Nuevo León',
    OAX: 'Oaxaca',
    PUE: 'Puebla',
    QRO: 'Querétaro',
    QROO: 'Quintana Roo',
    SIN: 'Sinaloa',
    SLP: 'San Luis Potosí',
    SON: 'Sonora',
    TAB: 'Tabasco',
    TAMS: 'Tamaulipas',
    TLAX: 'Tlaxcala',
    VER: 'Veracruz',
    YUC: 'Yucatán',
    ZAC: 'Zacatecas'
  };

  function formatStateLabel(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return '—';
    const full = STATE_FULL_NAMES[clean];
    return full ? `${full} (${clean})` : clean;
  }

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // --- Minimal zero-dependency ZIP (STORE method 0) for valid OOXML .docx ---
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(str, 'utf8'));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code < 0x80) out.push(code);
      else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      else out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
    return new Uint8Array(out);
  }

  function buildStoredZip(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const [name, content] of entries) {
      const nameBytes = encodeUtf8(name);
      const dataBytes = content instanceof Uint8Array ? content : encodeUtf8(content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lfh = new Uint8Array(30);
      const lfhView = new DataView(lfh.buffer);
      lfhView.setUint32(0, 0x04034b50, true); // local file header signature
      lfhView.setUint16(4, 20, true);         // version needed to extract
      lfhView.setUint16(6, 0x0800, true);     // UTF-8 filename flag
      lfhView.setUint16(8, 0, true);          // compression method: STORE
      lfhView.setUint16(10, 0, true);         // mod time
      lfhView.setUint16(12, 0x5990, true);    // mod date
      lfhView.setUint32(14, crc, true);
      lfhView.setUint32(18, size, true);
      lfhView.setUint32(22, size, true);
      lfhView.setUint16(26, nameBytes.length, true);
      lfhView.setUint16(28, 0, true);

      localParts.push(lfh, nameBytes, dataBytes);

      const cdh = new Uint8Array(46);
      const cdhView = new DataView(cdh.buffer);
      cdhView.setUint32(0, 0x02014b50, true); // central directory signature
      cdhView.setUint16(4, 20, true);         // version made by
      cdhView.setUint16(6, 20, true);         // version needed
      cdhView.setUint16(8, 0x0800, true);     // UTF-8 filename flag
      cdhView.setUint16(10, 0, true);         // method: STORE
      cdhView.setUint16(12, 0, true);
      cdhView.setUint16(14, 0x5990, true);
      cdhView.setUint32(16, crc, true);
      cdhView.setUint32(20, size, true);
      cdhView.setUint32(24, size, true);
      cdhView.setUint16(28, nameBytes.length, true);
      cdhView.setUint16(30, 0, true);
      cdhView.setUint16(32, 0, true);
      cdhView.setUint16(34, 0, true);
      cdhView.setUint16(36, 0, true);
      cdhView.setUint32(38, 0, true);
      cdhView.setUint32(42, offset, true);

      centralParts.push(cdh, nameBytes);
      offset += lfh.length + nameBytes.length + dataBytes.length;
    }

    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 0x06054b50, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, entries.length, true);
    eocdView.setUint16(10, entries.length, true);
    eocdView.setUint32(12, centralSize, true);
    eocdView.setUint32(16, offset, true);
    eocdView.setUint16(20, 0, true);

    const totalSize = offset + centralSize + eocd.length;
    const result = new Uint8Array(totalSize);
    let pos = 0;
    for (const part of localParts) {
      result.set(part, pos);
      pos += part.length;
    }
    for (const part of centralParts) {
      result.set(part, pos);
      pos += part.length;
    }
    result.set(eocd, pos);
    return result;
  }

  // --- Podium Computation (delegates to STANDINGS_ENGINE for 100% consistency with Medallero tab) ---
  function getEngine() {
    if (global.STANDINGS_ENGINE && global.STANDINGS_ENGINE.computeDivisionMedalStatus) {
      return global.STANDINGS_ENGINE;
    }
    if (typeof require === 'function') {
      try {
        return require('./standings.js');
      } catch (_) {}
    }
    return null;
  }

  function computeDivisionPodium(division, divState, resultsMap, sanctionsMap) {
    const engine = getEngine();
    if (engine && engine.computeDivisionMedalStatus) {
      const status = engine.computeDivisionMedalStatus(division, divState, resultsMap || {}, sanctionsMap || {});
      return {
        division: status.division,
        isComplete: status.isComplete,
        remaining: status.remaining,
        slots: status.slots.map((s) => ({
          placeLabel: s.placeLabel,
          medal: s.medal,
          medalKey: s.medalKey,
          name: s.confirmed ? s.name : s.provisionalName,
          state: s.confirmed ? s.state : s.provisionalState,
          confirmed: Boolean(s.confirmed),
          pending: !s.confirmed,
          tied: s.tied
        })),
        clinchedAny: status.clinchedAny,
        notes: status.notes
      };
    }

    // Fallback if engine not loaded
    const remaining = Math.max(0, (divState.totalBouts || 0) - (divState.totalCompleted || 0));
    return { division, isComplete: Boolean(divState.isComplete), remaining, slots: [], notes: [] };
  }

  function buildAwardsData(tournamentData, snapshot, resultsMap, sanctionsMap) {
    const femenino = [];
    const varonil = [];
    let closedDivisions = 0;

    for (const div of tournamentData.DIVISIONS) {
      const divState = snapshot.divisionsState[div.id];
      const podium = computeDivisionPodium(div, divState, resultsMap, sanctionsMap);
      if (podium.isComplete) closedDivisions += 1;
      if (div.gender === 'Femenil') femenino.push(podium);
      else varonil.push(podium);
    }

    return {
      tournament: tournamentData.TOURNAMENT_META,
      completedBouts: snapshot.completedBouts,
      totalBouts: snapshot.totalBouts,
      closedDivisions,
      totalDivisions: tournamentData.DIVISIONS.length,
      femenino,
      varonil
    };
  }

  // --- OOXML Document Builders ---
  const MEDAL_STYLES = {
    gold: {
      badgeFill: 'FDE68A',
      rowFill: 'FFFBEB',
      textColor: '92400E'
    },
    silver: {
      badgeFill: 'E2E8F0',
      rowFill: 'F8FAFC',
      textColor: '334155'
    },
    bronze: {
      badgeFill: 'FED7AA',
      rowFill: 'FFF7ED',
      textColor: '9A3412'
    }
  };

  function xmlParagraph(text, opts = {}) {
    const {
      bold = false,
      italic = false,
      sizeHalfPts = 20, // 10pt
      color = '0F172A',
      align = 'left',
      spaceBefore = 0,
      spaceAfter = 0,
      keepNext = false,
      pageBreakBefore = false
    } = opts;

    const pPrParts = [];
    if (keepNext) pPrParts.push('<w:keepNext/>');
    if (pageBreakBefore) pPrParts.push('<w:pageBreakBefore/>');
    pPrParts.push(
      `<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="240" w:lineRule="auto"/>`,
      `<w:jc w:val="${align}"/>`
    );

    const rPrParts = ['<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>'];
    if (bold) rPrParts.push('<w:b/>');
    if (italic) rPrParts.push('<w:i/>');
    rPrParts.push(
      `<w:color w:val="${color}"/>`,
      `<w:sz w:val="${sizeHalfPts}"/>`,
      `<w:szCs w:val="${sizeHalfPts}"/>`
    );

    return `<w:p><w:pPr>${pPrParts.join('')}</w:pPr><w:r><w:rPr>${rPrParts.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  }

  function xmlCell(contentXml, opts = {}) {
    const {
      widthDxa = 2000,
      fill = null,
      gridSpan = 1,
      vAlign = 'center',
      padTop = 75,
      padBottom = 75,
      padLeft = 110,
      padRight = 110,
      borderColor = 'CBD5E1'
    } = opts;

    const tcPr = [
      `<w:tcW w:w="${widthDxa}" w:type="dxa"/>`,
      gridSpan > 1 ? `<w:gridSpan w:val="${gridSpan}"/>` : '',
      `<w:tcBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="${borderColor}"/>
      </w:tcBorders>`,
      fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : '',
      `<w:tcMar>
        <w:top w:w="${padTop}" w:type="dxa"/>
        <w:bottom w:w="${padBottom}" w:type="dxa"/>
        <w:left w:w="${padLeft}" w:type="dxa"/>
        <w:right w:w="${padRight}" w:type="dxa"/>
      </w:tcMar>`,
      `<w:vAlign w:val="${vAlign}"/>`
    ].join('');

    return `<w:tc><w:tcPr>${tcPr}</w:tcPr>${contentXml}</w:tc>`;
  }

  function xmlBannerBox(title, subtitle, fillHex, pageBreakBefore = false) {
    const p1 = xmlParagraph(title, {
      bold: true,
      sizeHalfPts: 26, // 13pt
      color: 'FFFFFF',
      align: 'center',
      spaceAfter: subtitle ? 40 : 0,
      keepNext: true
    });
    const p2 = subtitle
      ? xmlParagraph(subtitle, {
          bold: false,
          sizeHalfPts: 19, // 9.5pt
          color: 'E2E8F0',
          align: 'center',
          keepNext: true
        })
      : '';

    const breakPara = pageBreakBefore
      ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
      : '';

    return `${breakPara}<w:tbl>
      <w:tblPr>
        <w:tblW w:w="10368" w:type="dxa"/>
        <w:tblLayout w:type="fixed"/>
      </w:tblPr>
      <w:tblGrid><w:gridCol w:w="10368"/></w:tblGrid>
      <w:tr>
        <w:trPr><w:cantSplit/></w:trPr>
        ${xmlCell(p1 + p2, {
          widthDxa: 10368,
          fill: fillHex,
          padTop: 120,
          padBottom: 120,
          padLeft: 180,
          padRight: 180,
          borderColor: fillHex
        })}
      </w:tr>
    </w:tbl>`;
  }

  function xmlDivisionTable(podium, branchHex) {
    // Total width: 10368 dxa (7.2 in)
    // Cols: Lugar (1050) | Medalla (1650) | Boxeador (4868) | Estado (2800)
    const c1 = 1050;
    const c2 = 1650;
    const c3 = 4868;
    const c4 = 2800;

    const statusText = podium.isComplete
      ? 'FINAL OFICIAL'
      : `PROVISIONAL · Faltan ${podium.remaining} ${podium.remaining === 1 ? 'combate' : 'combates'}`;

    const headerTitle = `${podium.division.divisionTitle}   —   ${statusText}`;
    const headerRow = `<w:tr>
      <w:trPr><w:cantSplit/></w:trPr>
      ${xmlCell(
        xmlParagraph(headerTitle, {
          bold: true,
          sizeHalfPts: 22, // 11pt
          color: 'FFFFFF',
          align: 'left',
          keepNext: true
        }),
        {
          widthDxa: 10368,
          gridSpan: 4,
          fill: branchHex,
          padTop: 85,
          padBottom: 85,
          padLeft: 130,
          padRight: 130,
          borderColor: branchHex
        }
      )}
    </w:tr>`;

    const colHeaderRow = `<w:tr>
      <w:trPr><w:cantSplit/></w:trPr>
      ${xmlCell(xmlParagraph('LUGAR', { bold: true, sizeHalfPts: 17, color: '475569', align: 'center', keepNext: true }), {
        widthDxa: c1,
        fill: 'F1F5F9',
        padTop: 55,
        padBottom: 55
      })}
      ${xmlCell(xmlParagraph('MEDALLA', { bold: true, sizeHalfPts: 17, color: '475569', align: 'center', keepNext: true }), {
        widthDxa: c2,
        fill: 'F1F5F9',
        padTop: 55,
        padBottom: 55
      })}
      ${xmlCell(
        xmlParagraph(podium.division.gender === 'Femenil' ? 'BOXEADORA' : 'BOXEADOR', {
          bold: true,
          sizeHalfPts: 17,
          color: '475569',
          align: 'left',
          keepNext: true
        }),
        {
          widthDxa: c3,
          fill: 'F1F5F9',
          padTop: 55,
          padBottom: 55
        }
      )}
      ${xmlCell(xmlParagraph('ESTADO', { bold: true, sizeHalfPts: 17, color: '475569', align: 'left', keepNext: true }), {
        widthDxa: c4,
        fill: 'F1F5F9',
        padTop: 55,
        padBottom: 55
      })}
    </w:tr>`;

    const bodyRows = podium.slots
      .map((slot, idx) => {
        const st = MEDAL_STYLES[slot.medalKey] || MEDAL_STYLES.bronze;
        const keepNext = idx < podium.slots.length - 1 || podium.notes.length > 0;
        const nameColor = slot.pending ? '64748B' : '0F172A';
        const stateText = slot.state ? formatStateLabel(slot.state) : '—';

        return `<w:tr>
          <w:trPr><w:cantSplit/></w:trPr>
          ${xmlCell(
            xmlParagraph(slot.placeLabel, {
              bold: true,
              sizeHalfPts: 22, // 11pt
              color: st.textColor,
              align: 'center',
              keepNext
            }),
            { widthDxa: c1, fill: st.badgeFill }
          )}
          ${xmlCell(
            xmlParagraph(slot.medal, {
              bold: true,
              sizeHalfPts: 21, // 10.5pt
              color: st.textColor,
              align: 'center',
              keepNext
            }),
            { widthDxa: c2, fill: st.badgeFill }
          )}
          ${xmlCell(
            xmlParagraph(slot.name, {
              bold: !slot.pending,
              italic: Boolean(slot.pending),
              sizeHalfPts: 22, // 11pt
              color: nameColor,
              align: 'left',
              keepNext
            }),
            { widthDxa: c3, fill: st.rowFill }
          )}
          ${xmlCell(
            xmlParagraph(stateText, {
              bold: false,
              sizeHalfPts: 20, // 10pt
              color: slot.pending ? '64748B' : '1E293B',
              align: 'left',
              keepNext
            }),
            { widthDxa: c4, fill: st.rowFill }
          )}
        </w:tr>`;
      })
      .join('');

    const notesRow =
      podium.notes.length > 0
        ? `<w:tr>
            <w:trPr><w:cantSplit/></w:trPr>
            ${xmlCell(
              podium.notes
                .map((n) =>
                  xmlParagraph(n, {
                    italic: true,
                    sizeHalfPts: 17,
                    color: '475569',
                    align: 'left'
                  })
                )
                .join(''),
              {
                widthDxa: 10368,
                gridSpan: 4,
                fill: 'F8FAFC',
                padTop: 55,
                padBottom: 55
              }
            )}
          </w:tr>`
        : '';

    return `<w:tbl>
      <w:tblPr>
        <w:tblW w:w="10368" w:type="dxa"/>
        <w:tblLayout w:type="fixed"/>
      </w:tblPr>
      <w:tblGrid>
        <w:gridCol w:w="${c1}"/>
        <w:gridCol w:w="${c2}"/>
        <w:gridCol w:w="${c3}"/>
        <w:gridCol w:w="${c4}"/>
      </w:tblGrid>
      ${headerRow}
      ${colHeaderRow}
      ${bodyRows}
      ${notesRow}
    </w:tbl>
    ${xmlParagraph('', { sizeHalfPts: 10, spaceAfter: 100 })}`;
  }

  function buildDocumentXml(awardsData, generatedDateLabel) {
    const parts = [];

    // Main title banner
    parts.push(
      xmlBannerBox(
        awardsData.tournament.name || 'COPA NACIONAL DE BOXEO HILARIO REYES 2026',
        'GUÍA OFICIAL DE PREMIACIÓN PARA EL ANUNCIADOR · CDOM',
        '162447',
        false
      )
    );

    // Subtitle / Legend summary
    parts.push(
      xmlParagraph(
        `Premiación oficial: 1.º ORO · 2.º PLATA · 3.º y 4.º BRONCE (dos terceros lugares)   |   Generado: ${generatedDateLabel}`,
        {
          bold: true,
          sizeHalfPts: 18,
          color: '334155',
          align: 'center',
          spaceBefore: 100,
          spaceAfter: 60
        }
      )
    );

    parts.push(
      xmlParagraph(
        `Avance registrado: ${awardsData.completedBouts} de ${awardsData.totalBouts} combates · ${awardsData.closedDivisions} de ${awardsData.totalDivisions} categorías cerradas`,
        {
          bold: false,
          sizeHalfPts: 18,
          color: '475569',
          align: 'center',
          spaceBefore: 0,
          spaceAfter: 120
        }
      )
    );

    if (awardsData.closedDivisions < awardsData.totalDivisions) {
      parts.push(
        `<w:tbl>
          <w:tblPr>
            <w:tblW w:w="10368" w:type="dxa"/>
            <w:tblLayout w:type="fixed"/>
          </w:tblPr>
          <w:tblGrid><w:gridCol w:w="10368"/></w:tblGrid>
          <w:tr>
            <w:trPr><w:cantSplit/></w:trPr>
            ${xmlCell(
              xmlParagraph(
                'AVISO PARA EL ORGANIZADOR: Algunas categorías todavía están en curso (marcadas como PROVISIONAL). Al finalizar todos los combates de la última función, vuelve a descargar este documento para imprimir la lista definitiva.',
                {
                  bold: true,
                  sizeHalfPts: 18,
                  color: '92400E',
                  align: 'left'
                }
              ),
              {
                widthDxa: 10368,
                fill: 'FEF3C7',
                borderColor: 'F59E0B',
                padTop: 80,
                padBottom: 80,
                padLeft: 140,
                padRight: 140
              }
            )}
          </w:tr>
        </w:tbl>`
      );
      parts.push(xmlParagraph('', { sizeHalfPts: 10, spaceAfter: 100 }));
    }

    // 1. RAMA FEMENIL
    parts.push(
      xmlBannerBox(
        `RAMA FEMENIL (${awardsData.femenino.length} CATEGORÍAS)`,
        'Orden por división de peso · 1.º Oro · 2.º Plata · 3.º y 4.º Bronce',
        '991B1B',
        false
      )
    );
    parts.push(xmlParagraph('', { sizeHalfPts: 10, spaceAfter: 80, keepNext: true }));

    for (const pod of awardsData.femenino) {
      parts.push(xmlDivisionTable(pod, '7F1D1D'));
    }

    // 2. RAMA VARONIL (starts cleanly on a new page)
    parts.push(
      xmlBannerBox(
        `RAMA VARONIL (${awardsData.varonil.length} CATEGORÍAS)`,
        'Orden por división de peso · 1.º Oro · 2.º Plata · 3.º y 4.º Bronce',
        '162447',
        true
      )
    );
    parts.push(xmlParagraph('', { sizeHalfPts: 10, spaceAfter: 80, keepNext: true }));

    for (const pod of awardsData.varonil) {
      parts.push(xmlDivisionTable(pod, '1E3A5F'));
    }

    const sectPr = `<w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="936" w:right="936" w:bottom="936" w:left="936" w:header="432" w:footer="432" w:gutter="0"/>
    </w:sectPr>`;

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${parts.join('\n')}
    ${sectPr}
  </w:body>
</w:document>`;
  }

  function generateAwardsDocxBytes(tournamentData, snapshot, options = {}) {
    const awardsData = buildAwardsData(tournamentData, snapshot, options.results, options.sanctions);
    const now = options.date || new Date();
    const generatedDateLabel =
      options.dateLabel ||
      now.toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="20"/>
        <w:szCs w:val="20"/>
        <w:lang w:val="es-MX"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

    const documentXml = buildDocumentXml(awardsData, generatedDateLabel);

    const bytes = buildStoredZip([
      ['[Content_Types].xml', contentTypesXml],
      ['_rels/.rels', rootRelsXml],
      ['word/_rels/document.xml.rels', docRelsXml],
      ['word/styles.xml', stylesXml],
      ['word/document.xml', documentXml]
    ]);

    return { bytes, awardsData, documentXml };
  }

  const api = {
    STATE_FULL_NAMES,
    formatStateLabel,
    computeDivisionPodium,
    buildAwardsData,
    generateAwardsDocxBytes
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.AWARDS_DOCX = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
