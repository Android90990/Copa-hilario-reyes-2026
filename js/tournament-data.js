(function (global) {
  'use strict';

  const TOURNAMENT_META = {
    title: 'COPA NACIONAL DE BOXEO HILARIO REYES 2026',
    organization: 'FEDERACIÓN MEXICANA DE BOXEO, A.C.',
    scoringSummary: 'Sistema Oficial de Puntuación (Victoria = 3 pts | Derrota = 0 pts) y Criterios de Desempate Anexo I FMB',
    tiebreakerRule: 'Desempate Oficial FMB / World Boxing: 1.º Resultado directo · 2.º Victorias por detención (KO/RSC/RSC-I/ABD/DQ/TKO; W.O. no cuenta) · 3.º Decisión unánime (5-0) · 4.º Decisión dividida (4-1 sobre 3-2) · 5.º Diferencial acumulado de tarjetas · 6.º Menor número de sanciones · 7.º Resolución Dirección Técnica FMB.',
    totals: {
      divisions: 14,
      boxers: 72,
      bouts: 139,
      days: 6,
      finalsOnClosingDay: 10
    }
  };

  const COMPETITION_DAYS = [
    {
      id: '2026-12-12',
      dayNumber: 1,
      label: 'Día 1 · Sábado 12 Dic',
      shortLabel: 'Sáb 12 Dic',
      fullDate: 'Sábado 12 de Diciembre',
      plannedBouts: 33,
      program: 'Sesión 1 (12:00 hrs): 16 peleas | Sesión 2 (17:00 hrs): 17 peleas'
    },
    {
      id: '2026-12-13',
      dayNumber: 2,
      label: 'Día 2 · Domingo 13 Dic',
      shortLabel: 'Dom 13 Dic',
      fullDate: 'Domingo 13 de Diciembre',
      plannedBouts: 20,
      program: 'Función única · Mujeres (6) y Hombres (14)'
    },
    {
      id: '2026-12-14',
      dayNumber: 3,
      label: 'Día 3 · Lunes 14 Dic',
      shortLabel: 'Lun 14 Dic',
      fullDate: 'Lunes 14 de Diciembre',
      plannedBouts: 20,
      program: 'Cierre de Grupos 60 y 70 kg · Mujeres (10) y Hombres (10)'
    },
    {
      id: '2026-12-15',
      dayNumber: 4,
      label: 'Día 4 · Martes 15 Dic',
      shortLabel: 'Mar 15 Dic',
      fullDate: 'Martes 15 de Diciembre',
      plannedBouts: 21,
      program: 'Semifinales 60 y 70 kg · Mujeres (8) y Hombres (13)'
    },
    {
      id: '2026-12-16',
      dayNumber: 5,
      label: 'Día 5 · Miércoles 16 Dic',
      shortLabel: 'Mié 16 Dic',
      fullDate: 'Miércoles 16 de Diciembre',
      plannedBouts: 23,
      program: 'Finales W51, W60 y W70 kg · Mujeres (14) y Hombres (9)'
    },
    {
      id: '2026-12-17',
      dayNumber: 6,
      label: 'Día 6 · Jueves 17 Dic',
      shortLabel: 'Jue 17 Dic',
      fullDate: 'Jueves 17 de Diciembre',
      plannedBouts: 22,
      program: 'Gran Cierre: 2 Finales Playoff + 8 Finales Round Robin'
    }
  ];

  const DECISION_METHODS = [
    { code: 'DU (5-0)', label: 'DU (5-0) · Decisión Unánime', category: 'decision', cardDiff: 5 },
    { code: 'DD (4-1)', label: 'DD (4-1) · Decisión Dividida', category: 'decision', cardDiff: 3 },
    { code: 'DD (3-2)', label: 'DD (3-2) · Decisión Dividida', category: 'decision', cardDiff: 1 },
    { code: 'KO', label: 'KO · Nocaut', category: 'stoppage', cardDiff: 0 },
    { code: 'RSC', label: 'RSC · Réferi Suspende Combate', category: 'stoppage', cardDiff: 0 },
    { code: 'RSC-I', label: 'RSC-I · Réferi Suspende por Lesión', category: 'stoppage', cardDiff: 0 },
    { code: 'ABD', label: 'ABD · Abandono', category: 'stoppage', cardDiff: 0 },
    { code: 'DQ', label: 'DQ · Descalificación', category: 'stoppage', cardDiff: 0 },
    { code: 'TKO', label: 'TKO · Nocaut Técnico', category: 'stoppage', cardDiff: 0 },
    { code: 'W.O.', label: 'W.O. · Walkover (No cuenta detención)', category: 'wo', cardDiff: 0 }
  ];

  const DIVISIONS = [
    {
      id: 'W51',
      name: 'W51 kg Femenil Mosca',
      shortName: 'W51 kg',
      divisionTitle: 'FEMENIL MOSCA (W51 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 4,
      totalBouts: 6,
      boutsPerAthlete: '3 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14, Mié 16',
      restDaysSummary: 'Dom 13, Mar 15',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'PAMELA MARTINEZ', state: 'GTO' },
            { name: 'ESMERALDA PATIÑO', state: 'SIN' },
            { name: 'FATIMA HERRERA', state: 'SLP' },
            { name: 'EVELYN ARELI HERNANDEZ', state: 'EMEX' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W51-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W51-1', number: 1, group: 'GENERAL', red: 'PAMELA MARTINEZ', redState: 'GTO', blue: 'ESMERALDA PATIÑO', blueState: 'SIN' },
            { id: 'W51-2', number: 2, group: 'GENERAL', red: 'FATIMA HERRERA', redState: 'SLP', blue: 'EVELYN ARELI HERNANDEZ', blueState: 'EMEX' }
          ]
        },
        {
          id: 'W51-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Descansa Domingo 13',
          resting: null,
          bouts: [
            { id: 'W51-3', number: 3, group: 'GENERAL', red: 'ESMERALDA PATIÑO', redState: 'SIN', blue: 'FATIMA HERRERA', blueState: 'SLP' },
            { id: 'W51-4', number: 4, group: 'GENERAL', red: 'EVELYN ARELI HERNANDEZ', redState: 'EMEX', blue: 'PAMELA MARTINEZ', blueState: 'GTO' }
          ]
        },
        {
          id: 'W51-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (Descansa Martes 15)',
          dayId: '2026-12-16',
          session: 'Finales / Cierre',
          note: 'Cierre de categoría · Descansa Martes 15',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W51-5', number: 5, group: 'GENERAL', red: 'PAMELA MARTINEZ', redState: 'GTO', blue: 'FATIMA HERRERA', blueState: 'SLP' },
            { id: 'W51-6', number: 6, group: 'GENERAL', red: 'ESMERALDA PATIÑO', redState: 'SIN', blue: 'EVELYN ARELI HERNANDEZ', blueState: 'EMEX' }
          ]
        }
      ]
    },
    {
      id: 'W54',
      name: 'W54 kg Femenil Gallo',
      shortName: 'W54 kg',
      divisionTitle: 'FEMENIL GALLO (W54 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 5,
      totalBouts: 10,
      boutsPerAthlete: '4 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14 a Jue 17',
      restDaysSummary: 'Dom 13',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'TABATA ALEXANDRA MORALES', state: 'MOR' },
            { name: 'ARIADNA GIL', state: 'JAL' },
            { name: 'LUZ ADRIANA CAÑEDO', state: 'MOR' },
            { name: 'INGRID GOMEZ', state: 'CDMX' },
            { name: 'AMY MARTINEZ', state: 'CDMX' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W54-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: 'AMY MARTINEZ (CDMX)',
          bouts: [
            { id: 'W54-1', number: 1, group: 'GENERAL', red: 'TABATA ALEXANDRA MORALES', redState: 'MOR', blue: 'ARIADNA GIL', blueState: 'JAL' },
            { id: 'W54-2', number: 2, group: 'GENERAL', red: 'LUZ ADRIANA CAÑEDO', redState: 'MOR', blue: 'INGRID GOMEZ', blueState: 'CDMX' }
          ]
        },
        {
          id: 'W54-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Toda la categoría descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Toda la categoría descansa Domingo 13',
          resting: 'INGRID GOMEZ (CDMX)',
          bouts: [
            { id: 'W54-3', number: 3, group: 'GENERAL', red: 'AMY MARTINEZ', redState: 'CDMX', blue: 'TABATA ALEXANDRA MORALES', blueState: 'MOR' },
            { id: 'W54-4', number: 4, group: 'GENERAL', red: 'ARIADNA GIL', redState: 'JAL', blue: 'LUZ ADRIANA CAÑEDO', blueState: 'MOR' }
          ]
        },
        {
          id: 'W54-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre',
          dayId: '2026-12-15',
          session: 'Función única',
          note: '',
          resting: 'ARIADNA GIL (JAL)',
          bouts: [
            { id: 'W54-5', number: 5, group: 'GENERAL', red: 'INGRID GOMEZ', redState: 'CDMX', blue: 'AMY MARTINEZ', blueState: 'CDMX' },
            { id: 'W54-6', number: 6, group: 'GENERAL', red: 'TABATA ALEXANDRA MORALES', redState: 'MOR', blue: 'LUZ ADRIANA CAÑEDO', blueState: 'MOR' }
          ]
        },
        {
          id: 'W54-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: 'TABATA ALEXANDRA MORALES (MOR)',
          bouts: [
            { id: 'W54-7', number: 7, group: 'GENERAL', red: 'ARIADNA GIL', redState: 'JAL', blue: 'INGRID GOMEZ', blueState: 'CDMX' },
            { id: 'W54-8', number: 8, group: 'GENERAL', red: 'LUZ ADRIANA CAÑEDO', redState: 'MOR', blue: 'AMY MARTINEZ', blueState: 'CDMX' }
          ]
        },
        {
          id: 'W54-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: 'LUZ ADRIANA CAÑEDO (MOR)',
          bouts: [
            { id: 'W54-9', number: 9, group: 'GENERAL', red: 'INGRID GOMEZ', redState: 'CDMX', blue: 'TABATA ALEXANDRA MORALES', blueState: 'MOR' },
            { id: 'W54-10', number: 10, group: 'GENERAL', red: 'AMY MARTINEZ', redState: 'CDMX', blue: 'ARIADNA GIL', blueState: 'JAL' }
          ]
        }
      ]
    },
    {
      id: 'W57',
      name: 'W57 kg Femenil Pluma',
      shortName: 'W57 kg',
      divisionTitle: 'FEMENIL PLUMA (W57 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 6,
      totalBouts: 15,
      boutsPerAthlete: '5 peleas',
      combatDaysSummary: 'Sáb 12, Dom 13, Mar 15 a Jue 17',
      restDaysSummary: 'Lun 14',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'MICHELLE ACOSTA', state: 'SIN' },
            { name: 'TITA REYES', state: 'EMEX' },
            { name: 'GUADALUPE SHERLYN TORRES', state: 'CDMX' },
            { name: 'PALOMA PEREZ', state: 'TLAX' },
            { name: 'DEVANY RAMIREZ', state: 'MICH' },
            { name: 'DEVANY ESTEPHANIA EGUIA', state: 'NL' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W57-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W57-1', number: 1, group: 'GENERAL', red: 'MICHELLE ACOSTA', redState: 'SIN', blue: 'TITA REYES', blueState: 'EMEX' },
            { id: 'W57-2', number: 2, group: 'GENERAL', red: 'GUADALUPE SHERLYN TORRES', redState: 'CDMX', blue: 'PALOMA PEREZ', blueState: 'TLAX' },
            { id: 'W57-3', number: 3, group: 'GENERAL', red: 'DEVANY RAMIREZ', redState: 'MICH', blue: 'DEVANY ESTEPHANIA EGUIA', blueState: 'NL' }
          ]
        },
        {
          id: 'W57-J2',
          number: 2,
          title: 'JORNADA 2 · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: 'W57-4', number: 4, group: 'GENERAL', red: 'TITA REYES', redState: 'EMEX', blue: 'GUADALUPE SHERLYN TORRES', blueState: 'CDMX' },
            { id: 'W57-5', number: 5, group: 'GENERAL', red: 'PALOMA PEREZ', redState: 'TLAX', blue: 'DEVANY RAMIREZ', blueState: 'MICH' },
            { id: 'W57-6', number: 6, group: 'GENERAL', red: 'DEVANY ESTEPHANIA EGUIA', redState: 'NL', blue: 'MICHELLE ACOSTA', blueState: 'SIN' }
          ]
        },
        {
          id: 'W57-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre (Toda la categoría descansa Lunes 14)',
          dayId: '2026-12-15',
          session: 'Función única',
          note: 'Toda la categoría descansa Lunes 14',
          resting: null,
          bouts: [
            { id: 'W57-7', number: 7, group: 'GENERAL', red: 'GUADALUPE SHERLYN TORRES', redState: 'CDMX', blue: 'MICHELLE ACOSTA', blueState: 'SIN' },
            { id: 'W57-8', number: 8, group: 'GENERAL', red: 'DEVANY RAMIREZ', redState: 'MICH', blue: 'TITA REYES', blueState: 'EMEX' },
            { id: 'W57-9', number: 9, group: 'GENERAL', red: 'DEVANY ESTEPHANIA EGUIA', redState: 'NL', blue: 'PALOMA PEREZ', blueState: 'TLAX' }
          ]
        },
        {
          id: 'W57-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: 'W57-10', number: 10, group: 'GENERAL', red: 'PALOMA PEREZ', redState: 'TLAX', blue: 'MICHELLE ACOSTA', blueState: 'SIN' },
            { id: 'W57-11', number: 11, group: 'GENERAL', red: 'TITA REYES', redState: 'EMEX', blue: 'DEVANY ESTEPHANIA EGUIA', blueState: 'NL' },
            { id: 'W57-12', number: 12, group: 'GENERAL', red: 'DEVANY RAMIREZ', redState: 'MICH', blue: 'GUADALUPE SHERLYN TORRES', blueState: 'CDMX' }
          ]
        },
        {
          id: 'W57-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W57-13', number: 13, group: 'GENERAL', red: 'MICHELLE ACOSTA', redState: 'SIN', blue: 'DEVANY RAMIREZ', blueState: 'MICH' },
            { id: 'W57-14', number: 14, group: 'GENERAL', red: 'PALOMA PEREZ', redState: 'TLAX', blue: 'TITA REYES', blueState: 'EMEX' },
            { id: 'W57-15', number: 15, group: 'GENERAL', red: 'GUADALUPE SHERLYN TORRES', redState: 'CDMX', blue: 'DEVANY ESTEPHANIA EGUIA', blueState: 'NL' }
          ]
        }
      ]
    },
    {
      id: 'W60',
      name: 'W60 kg Femenil Ligero',
      shortName: 'W60 kg',
      divisionTitle: 'FEMENIL LIGERO (W60 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 4,
      totalBouts: 6,
      boutsPerAthlete: '3 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14, Mié 16',
      restDaysSummary: 'Dom 13, Mar 15',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'MARIA ISABEL SAAVEDRA', state: 'CHIH' },
            { name: 'PAULA JAZMIN HERNANDEZ', state: 'NL' },
            { name: 'MAYUMI KIMURA TORRES', state: 'CDMX' },
            { name: 'DULCE GOMEZ', state: 'CDMX' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W60-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W60-1', number: 1, group: 'GENERAL', red: 'MARIA ISABEL SAAVEDRA', redState: 'CHIH', blue: 'PAULA JAZMIN HERNANDEZ', blueState: 'NL' },
            { id: 'W60-2', number: 2, group: 'GENERAL', red: 'MAYUMI KIMURA TORRES', redState: 'CDMX', blue: 'DULCE GOMEZ', blueState: 'CDMX' }
          ]
        },
        {
          id: 'W60-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Descansa Domingo 13',
          resting: null,
          bouts: [
            { id: 'W60-3', number: 3, group: 'GENERAL', red: 'PAULA JAZMIN HERNANDEZ', redState: 'NL', blue: 'MAYUMI KIMURA TORRES', blueState: 'CDMX' },
            { id: 'W60-4', number: 4, group: 'GENERAL', red: 'DULCE GOMEZ', redState: 'CDMX', blue: 'MARIA ISABEL SAAVEDRA', blueState: 'CHIH' }
          ]
        },
        {
          id: 'W60-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (Descansa Martes 15)',
          dayId: '2026-12-16',
          session: 'Finales / Cierre',
          note: 'Cierre de categoría · Descansa Martes 15',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W60-5', number: 5, group: 'GENERAL', red: 'MARIA ISABEL SAAVEDRA', redState: 'CHIH', blue: 'MAYUMI KIMURA TORRES', blueState: 'CDMX' },
            { id: 'W60-6', number: 6, group: 'GENERAL', red: 'PAULA JAZMIN HERNANDEZ', redState: 'NL', blue: 'DULCE GOMEZ', blueState: 'CDMX' }
          ]
        }
      ]
    },
    {
      id: 'W65',
      name: 'W65 kg Femenil Welter',
      shortName: 'W65 kg',
      divisionTitle: 'FEMENIL WELTER (W65 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 6,
      totalBouts: 15,
      boutsPerAthlete: '5 peleas',
      combatDaysSummary: 'Sáb 12, Dom 13, Mar 15 a Jue 17',
      restDaysSummary: 'Lun 14',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'SUZETH RAMIREZ', state: 'CHIH' },
            { name: 'JESSICA AMADOR', state: 'JAL' },
            { name: 'DORA PAOLA ROSALES', state: 'SLP' },
            { name: 'DARIANNE HERNANDEZ', state: 'SLP' },
            { name: 'ALEXA TZUC', state: 'YUC' },
            { name: 'CARLA MUÑOZ', state: 'JAL' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W65-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W65-1', number: 1, group: 'GENERAL', red: 'SUZETH RAMIREZ', redState: 'CHIH', blue: 'JESSICA AMADOR', blueState: 'JAL' },
            { id: 'W65-2', number: 2, group: 'GENERAL', red: 'DORA PAOLA ROSALES', redState: 'SLP', blue: 'DARIANNE HERNANDEZ', blueState: 'SLP' },
            { id: 'W65-3', number: 3, group: 'GENERAL', red: 'ALEXA TZUC', redState: 'YUC', blue: 'CARLA MUÑOZ', blueState: 'JAL' }
          ]
        },
        {
          id: 'W65-J2',
          number: 2,
          title: 'JORNADA 2 · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: 'W65-4', number: 4, group: 'GENERAL', red: 'JESSICA AMADOR', redState: 'JAL', blue: 'DORA PAOLA ROSALES', blueState: 'SLP' },
            { id: 'W65-5', number: 5, group: 'GENERAL', red: 'DARIANNE HERNANDEZ', redState: 'SLP', blue: 'ALEXA TZUC', blueState: 'YUC' },
            { id: 'W65-6', number: 6, group: 'GENERAL', red: 'CARLA MUÑOZ', redState: 'JAL', blue: 'SUZETH RAMIREZ', blueState: 'CHIH' }
          ]
        },
        {
          id: 'W65-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre (Toda la categoría descansa Lunes 14)',
          dayId: '2026-12-15',
          session: 'Función única',
          note: 'Toda la categoría descansa Lunes 14',
          resting: null,
          bouts: [
            { id: 'W65-7', number: 7, group: 'GENERAL', red: 'DORA PAOLA ROSALES', redState: 'SLP', blue: 'SUZETH RAMIREZ', blueState: 'CHIH' },
            { id: 'W65-8', number: 8, group: 'GENERAL', red: 'ALEXA TZUC', redState: 'YUC', blue: 'JESSICA AMADOR', blueState: 'JAL' },
            { id: 'W65-9', number: 9, group: 'GENERAL', red: 'CARLA MUÑOZ', redState: 'JAL', blue: 'DARIANNE HERNANDEZ', blueState: 'SLP' }
          ]
        },
        {
          id: 'W65-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: 'W65-10', number: 10, group: 'GENERAL', red: 'DARIANNE HERNANDEZ', redState: 'SLP', blue: 'SUZETH RAMIREZ', blueState: 'CHIH' },
            { id: 'W65-11', number: 11, group: 'GENERAL', red: 'JESSICA AMADOR', redState: 'JAL', blue: 'CARLA MUÑOZ', blueState: 'JAL' },
            { id: 'W65-12', number: 12, group: 'GENERAL', red: 'ALEXA TZUC', redState: 'YUC', blue: 'DORA PAOLA ROSALES', blueState: 'SLP' }
          ]
        },
        {
          id: 'W65-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W65-13', number: 13, group: 'GENERAL', red: 'SUZETH RAMIREZ', redState: 'CHIH', blue: 'ALEXA TZUC', blueState: 'YUC' },
            { id: 'W65-14', number: 14, group: 'GENERAL', red: 'DARIANNE HERNANDEZ', redState: 'SLP', blue: 'JESSICA AMADOR', blueState: 'JAL' },
            { id: 'W65-15', number: 15, group: 'GENERAL', red: 'DORA PAOLA ROSALES', redState: 'SLP', blue: 'CARLA MUÑOZ', blueState: 'JAL' }
          ]
        }
      ]
    },
    {
      id: 'W70',
      name: 'W70 kg Femenil Medio Ligero',
      shortName: 'W70 kg',
      divisionTitle: 'FEMENIL MEDIO LIGERO (W70 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 4,
      totalBouts: 6,
      boutsPerAthlete: '3 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14, Mié 16',
      restDaysSummary: 'Dom 13, Mar 15',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'SIOMARA LIZETH FIGUEROA', state: 'EMEX' },
            { name: 'CLARA GODOY', state: 'YUC' },
            { name: 'GENESIS SAN JUAN', state: 'VER' },
            { name: 'NAHOMI ESPARZA', state: 'ZAC' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W70-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W70-1', number: 1, group: 'GENERAL', red: 'SIOMARA LIZETH FIGUEROA', redState: 'EMEX', blue: 'CLARA GODOY', blueState: 'YUC' },
            { id: 'W70-2', number: 2, group: 'GENERAL', red: 'GENESIS SAN JUAN', redState: 'VER', blue: 'NAHOMI ESPARZA', blueState: 'ZAC' }
          ]
        },
        {
          id: 'W70-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Descansa Domingo 13',
          resting: null,
          bouts: [
            { id: 'W70-3', number: 3, group: 'GENERAL', red: 'CLARA GODOY', redState: 'YUC', blue: 'GENESIS SAN JUAN', blueState: 'VER' },
            { id: 'W70-4', number: 4, group: 'GENERAL', red: 'NAHOMI ESPARZA', redState: 'ZAC', blue: 'SIOMARA LIZETH FIGUEROA', blueState: 'EMEX' }
          ]
        },
        {
          id: 'W70-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (Descansa Martes 15)',
          dayId: '2026-12-16',
          session: 'Finales / Cierre',
          note: 'Cierre de categoría · Descansa Martes 15',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W70-5', number: 5, group: 'GENERAL', red: 'SIOMARA LIZETH FIGUEROA', redState: 'EMEX', blue: 'GENESIS SAN JUAN', blueState: 'VER' },
            { id: 'W70-6', number: 6, group: 'GENERAL', red: 'CLARA GODOY', redState: 'YUC', blue: 'NAHOMI ESPARZA', blueState: 'ZAC' }
          ]
        }
      ]
    },
    {
      id: 'W75',
      name: 'W75 kg Femenil Medio',
      shortName: 'W75 kg',
      divisionTitle: 'FEMENIL MEDIO (W75 KG)',
      gender: 'Femenil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 4,
      totalBouts: 6,
      boutsPerAthlete: '3 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14, Jue 17',
      restDaysSummary: 'Dom 13, Mar 15, Mié 16',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'FRIDA KARELI ACOSTA', state: 'CHIH' },
            { name: 'JOYCELYN GARCIA', state: 'COAH' },
            { name: 'LORIEN ELIZABETH ALONSO', state: 'JAL' },
            { name: 'EMILIA QUINTANA', state: 'GTO' }
          ]
        }
      ],
      jornadas: [
        {
          id: 'W75-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: 'W75-1', number: 1, group: 'GENERAL', red: 'FRIDA KARELI ACOSTA', redState: 'CHIH', blue: 'JOYCELYN GARCIA', blueState: 'COAH' },
            { id: 'W75-2', number: 2, group: 'GENERAL', red: 'LORIEN ELIZABETH ALONSO', redState: 'JAL', blue: 'EMILIA QUINTANA', blueState: 'GTO' }
          ]
        },
        {
          id: 'W75-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Descansa Domingo 13',
          resting: null,
          bouts: [
            { id: 'W75-3', number: 3, group: 'GENERAL', red: 'JOYCELYN GARCIA', redState: 'COAH', blue: 'LORIEN ELIZABETH ALONSO', blueState: 'JAL' },
            { id: 'W75-4', number: 4, group: 'GENERAL', red: 'EMILIA QUINTANA', redState: 'GTO', blue: 'FRIDA KARELI ACOSTA', blueState: 'CHIH' }
          ]
        },
        {
          id: 'W75-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE) · Jueves 17 de Diciembre (Descansa Martes 15 y Miércoles 16)',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría · Descansa Martes 15 y Miércoles 16',
          isClosing: true,
          resting: null,
          bouts: [
            { id: 'W75-5', number: 5, group: 'GENERAL', red: 'FRIDA KARELI ACOSTA', redState: 'CHIH', blue: 'LORIEN ELIZABETH ALONSO', blueState: 'JAL' },
            { id: 'W75-6', number: 6, group: 'GENERAL', red: 'JOYCELYN GARCIA', redState: 'COAH', blue: 'EMILIA QUINTANA', blueState: 'GTO' }
          ]
        }
      ]
    },
    {
      id: '55',
      name: '55 kg Gallo',
      shortName: '55 kg',
      divisionTitle: 'GALLO (55 KG)',
      gender: 'Varonil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 6,
      totalBouts: 15,
      boutsPerAthlete: '5 peleas',
      combatDaysSummary: 'Sáb 12, Dom 13, Mar 15 a Jue 17',
      restDaysSummary: 'Lun 14',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'SANDRO GAEL HERNANDEZ', state: 'EMEX' },
            { name: 'BIONGIL MEZA', state: 'EMEX' },
            { name: 'CHRISTOPHER SANTOS', state: 'EMEX' },
            { name: 'FRANCISCO NEVARES', state: 'SON' },
            { name: 'JOSE MANUEL GONZALEZ', state: 'COL' },
            { name: 'BRYAN OWEN ORTIZ', state: 'OAX' }
          ]
        }
      ],
      jornadas: [
        {
          id: '55-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: '55-1', number: 1, group: 'GENERAL', red: 'SANDRO GAEL HERNANDEZ', redState: 'EMEX', blue: 'BIONGIL MEZA', blueState: 'EMEX' },
            { id: '55-2', number: 2, group: 'GENERAL', red: 'CHRISTOPHER SANTOS', redState: 'EMEX', blue: 'FRANCISCO NEVARES', blueState: 'SON' },
            { id: '55-3', number: 3, group: 'GENERAL', red: 'JOSE MANUEL GONZALEZ', redState: 'COL', blue: 'BRYAN OWEN ORTIZ', blueState: 'OAX' }
          ]
        },
        {
          id: '55-J2',
          number: 2,
          title: 'JORNADA 2 · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: '55-4', number: 4, group: 'GENERAL', red: 'BIONGIL MEZA', redState: 'EMEX', blue: 'CHRISTOPHER SANTOS', blueState: 'EMEX' },
            { id: '55-5', number: 5, group: 'GENERAL', red: 'FRANCISCO NEVARES', redState: 'SON', blue: 'JOSE MANUEL GONZALEZ', blueState: 'COL' },
            { id: '55-6', number: 6, group: 'GENERAL', red: 'BRYAN OWEN ORTIZ', redState: 'OAX', blue: 'SANDRO GAEL HERNANDEZ', blueState: 'EMEX' }
          ]
        },
        {
          id: '55-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre (Toda la categoría descansa Lunes 14)',
          dayId: '2026-12-15',
          session: 'Función única',
          note: 'Toda la categoría descansa Lunes 14',
          resting: null,
          bouts: [
            { id: '55-7', number: 7, group: 'GENERAL', red: 'CHRISTOPHER SANTOS', redState: 'EMEX', blue: 'SANDRO GAEL HERNANDEZ', blueState: 'EMEX' },
            { id: '55-8', number: 8, group: 'GENERAL', red: 'JOSE MANUEL GONZALEZ', redState: 'COL', blue: 'BIONGIL MEZA', blueState: 'EMEX' },
            { id: '55-9', number: 9, group: 'GENERAL', red: 'BRYAN OWEN ORTIZ', redState: 'OAX', blue: 'FRANCISCO NEVARES', blueState: 'SON' }
          ]
        },
        {
          id: '55-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: '55-10', number: 10, group: 'GENERAL', red: 'FRANCISCO NEVARES', redState: 'SON', blue: 'SANDRO GAEL HERNANDEZ', blueState: 'EMEX' },
            { id: '55-11', number: 11, group: 'GENERAL', red: 'BIONGIL MEZA', redState: 'EMEX', blue: 'BRYAN OWEN ORTIZ', blueState: 'OAX' },
            { id: '55-12', number: 12, group: 'GENERAL', red: 'JOSE MANUEL GONZALEZ', redState: 'COL', blue: 'CHRISTOPHER SANTOS', blueState: 'EMEX' }
          ]
        },
        {
          id: '55-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: null,
          bouts: [
            { id: '55-13', number: 13, group: 'GENERAL', red: 'SANDRO GAEL HERNANDEZ', redState: 'EMEX', blue: 'JOSE MANUEL GONZALEZ', blueState: 'COL' },
            { id: '55-14', number: 14, group: 'GENERAL', red: 'FRANCISCO NEVARES', redState: 'SON', blue: 'BIONGIL MEZA', blueState: 'EMEX' },
            { id: '55-15', number: 15, group: 'GENERAL', red: 'CHRISTOPHER SANTOS', redState: 'EMEX', blue: 'BRYAN OWEN ORTIZ', blueState: 'OAX' }
          ]
        }
      ]
    },
    {
      id: '60',
      name: '60 kg Ligero',
      shortName: '60 kg',
      divisionTitle: 'LIGERO (60 KG) · FASE DE GRUPOS Y FINALES',
      gender: 'Varonil',
      system: '2 Grupos + Finales',
      format: 'groups-playoff',
      boxerCount: 8,
      totalBouts: 15,
      boutsPerAthlete: '3 grp + Finales',
      combatDaysSummary: 'Sáb 12-Lun 14, Mar 15, Jue 17',
      restDaysSummary: 'Mié 16',
      groups: [
        {
          id: 'A',
          name: 'Grupo A',
          boxers: [
            { name: 'MIGUEL ANGEL MORALES', state: 'SIN' },
            { name: 'LUIS FLORES', state: 'CHIH' },
            { name: 'OMAR SOTO', state: 'CHIH' },
            { name: 'ANGEL VARGAS', state: 'HGO' }
          ]
        },
        {
          id: 'B',
          name: 'Grupo B',
          boxers: [
            { name: 'SANTIAGO MONTALVO', state: 'EMEX' },
            { name: 'MARIO A. MELENDEZ', state: 'QROO' },
            { name: 'HAROLD SANTOS', state: 'EMEX' },
            { name: 'BRYAN MENDOZA', state: 'BC' }
          ]
        }
      ],
      jornadas: [
        {
          id: '60-J1',
          number: 1,
          title: 'JORNADA 1 (GRUPOS) · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: null,
          bouts: [
            { id: '60-1', number: 1, group: 'A', red: 'MIGUEL ANGEL MORALES', redState: 'SIN', blue: 'LUIS FLORES', blueState: 'CHIH' },
            { id: '60-2', number: 2, group: 'A', red: 'OMAR SOTO', redState: 'CHIH', blue: 'ANGEL VARGAS', blueState: 'HGO' },
            { id: '60-3', number: 3, group: 'B', red: 'SANTIAGO MONTALVO', redState: 'EMEX', blue: 'MARIO A. MELENDEZ', blueState: 'QROO' },
            { id: '60-4', number: 4, group: 'B', red: 'HAROLD SANTOS', redState: 'EMEX', blue: 'BRYAN MENDOZA', blueState: 'BC' }
          ]
        },
        {
          id: '60-J2',
          number: 2,
          title: 'JORNADA 2 (GRUPOS) · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: null,
          bouts: [
            { id: '60-5', number: 5, group: 'A', red: 'LUIS FLORES', redState: 'CHIH', blue: 'OMAR SOTO', blueState: 'CHIH' },
            { id: '60-6', number: 6, group: 'A', red: 'ANGEL VARGAS', redState: 'HGO', blue: 'MIGUEL ANGEL MORALES', blueState: 'SIN' },
            { id: '60-7', number: 7, group: 'B', red: 'MARIO A. MELENDEZ', redState: 'QROO', blue: 'HAROLD SANTOS', blueState: 'EMEX' },
            { id: '60-8', number: 8, group: 'B', red: 'BRYAN MENDOZA', redState: 'BC', blue: 'SANTIAGO MONTALVO', blueState: 'EMEX' }
          ]
        },
        {
          id: '60-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE DE GRUPOS) · Lunes 14 de Diciembre',
          dayId: '2026-12-14',
          session: 'Cierre de Grupos',
          note: 'Define clasificados a Semifinales',
          resting: null,
          bouts: [
            { id: '60-9', number: 9, group: 'A', red: 'MIGUEL ANGEL MORALES', redState: 'SIN', blue: 'OMAR SOTO', blueState: 'CHIH' },
            { id: '60-10', number: 10, group: 'A', red: 'LUIS FLORES', redState: 'CHIH', blue: 'ANGEL VARGAS', blueState: 'HGO' },
            { id: '60-11', number: 11, group: 'B', red: 'SANTIAGO MONTALVO', redState: 'EMEX', blue: 'HAROLD SANTOS', blueState: 'EMEX' },
            { id: '60-12', number: 12, group: 'B', red: 'MARIO A. MELENDEZ', redState: 'QROO', blue: 'BRYAN MENDOZA', blueState: 'BC' }
          ]
        },
        {
          id: '60-SF',
          number: 4,
          title: 'FASE FINAL · SEMIFINALES (Martes 15 Dic)',
          dayId: '2026-12-15',
          session: 'Semifinales',
          note: 'Descansa Miércoles 16',
          isPlayoff: true,
          resting: null,
          bouts: [
            {
              id: '60-SF1',
              number: 'SF1',
              phaseLabel: 'Semifinal 1 (Mar 15)',
              group: 'PLAYOFF',
              redPlaceholder: '1.º Lugar Grupo A',
              bluePlaceholder: '2.º Lugar Grupo B',
              redSource: { type: 'groupRank', group: 'A', rank: 1 },
              blueSource: { type: 'groupRank', group: 'B', rank: 2 }
            },
            {
              id: '60-SF2',
              number: 'SF2',
              phaseLabel: 'Semifinal 2 (Mar 15)',
              group: 'PLAYOFF',
              redPlaceholder: '1.º Lugar Grupo B',
              bluePlaceholder: '2.º Lugar Grupo A',
              redSource: { type: 'groupRank', group: 'B', rank: 1 },
              blueSource: { type: 'groupRank', group: 'A', rank: 2 }
            }
          ]
        },
        {
          id: '60-F',
          number: 5,
          title: 'FASE FINAL · GRAN FINAL (Jueves 17 Dic)',
          dayId: '2026-12-17',
          session: 'Gran Final Playoff',
          note: 'Gran Cierre',
          isPlayoff: true,
          isClosing: true,
          resting: null,
          bouts: [
            {
              id: '60-FINAL',
              number: 'FINAL',
              phaseLabel: 'Gran Final (Jue 17)',
              group: 'PLAYOFF',
              redPlaceholder: 'Ganador Semifinal 1',
              bluePlaceholder: 'Ganador Semifinal 2',
              redSource: { type: 'boutWinner', boutId: '60-SF1' },
              blueSource: { type: 'boutWinner', boutId: '60-SF2' }
            }
          ]
        }
      ]
    },
    {
      id: '65',
      name: '65 kg Welter',
      shortName: '65 kg',
      divisionTitle: 'WELTER (65 KG)',
      gender: 'Varonil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 5,
      totalBouts: 10,
      boutsPerAthlete: '4 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14 a Jue 17',
      restDaysSummary: 'Dom 13',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'ADRIAN HUMBERTO QUINTANA', state: 'CHIH' },
            { name: 'VLADIMIR SALAZAR', state: 'SON' },
            { name: 'JOSE ANGEL OSOÑOS', state: 'EMEX' },
            { name: 'CARLOS JOSNETH MARTINEZ', state: 'EMEX' },
            { name: 'LUIS VELASQUEZ', state: 'CDMX' }
          ]
        }
      ],
      jornadas: [
        {
          id: '65-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: 'LUIS VELASQUEZ (CDMX)',
          bouts: [
            { id: '65-1', number: 1, group: 'GENERAL', red: 'ADRIAN HUMBERTO QUINTANA', redState: 'CHIH', blue: 'VLADIMIR SALAZAR', blueState: 'SON' },
            { id: '65-2', number: 2, group: 'GENERAL', red: 'JOSE ANGEL OSOÑOS', redState: 'EMEX', blue: 'CARLOS JOSNETH MARTINEZ', blueState: 'EMEX' }
          ]
        },
        {
          id: '65-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Toda la categoría descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Toda la categoría descansa Domingo 13',
          resting: 'CARLOS JOSNETH MARTINEZ (EMEX)',
          bouts: [
            { id: '65-3', number: 3, group: 'GENERAL', red: 'LUIS VELASQUEZ', redState: 'CDMX', blue: 'ADRIAN HUMBERTO QUINTANA', blueState: 'CHIH' },
            { id: '65-4', number: 4, group: 'GENERAL', red: 'VLADIMIR SALAZAR', redState: 'SON', blue: 'JOSE ANGEL OSOÑOS', blueState: 'EMEX' }
          ]
        },
        {
          id: '65-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre',
          dayId: '2026-12-15',
          session: 'Función única',
          note: '',
          resting: 'VLADIMIR SALAZAR (SON)',
          bouts: [
            { id: '65-5', number: 5, group: 'GENERAL', red: 'CARLOS JOSNETH MARTINEZ', redState: 'EMEX', blue: 'LUIS VELASQUEZ', blueState: 'CDMX' },
            { id: '65-6', number: 6, group: 'GENERAL', red: 'ADRIAN HUMBERTO QUINTANA', redState: 'CHIH', blue: 'JOSE ANGEL OSOÑOS', blueState: 'EMEX' }
          ]
        },
        {
          id: '65-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: 'ADRIAN HUMBERTO QUINTANA (CHIH)',
          bouts: [
            { id: '65-7', number: 7, group: 'GENERAL', red: 'VLADIMIR SALAZAR', redState: 'SON', blue: 'CARLOS JOSNETH MARTINEZ', blueState: 'EMEX' },
            { id: '65-8', number: 8, group: 'GENERAL', red: 'JOSE ANGEL OSOÑOS', redState: 'EMEX', blue: 'LUIS VELASQUEZ', blueState: 'CDMX' }
          ]
        },
        {
          id: '65-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: 'JOSE ANGEL OSOÑOS (EMEX)',
          bouts: [
            { id: '65-9', number: 9, group: 'GENERAL', red: 'CARLOS JOSNETH MARTINEZ', redState: 'EMEX', blue: 'ADRIAN HUMBERTO QUINTANA', blueState: 'CHIH' },
            { id: '65-10', number: 10, group: 'GENERAL', red: 'LUIS VELASQUEZ', redState: 'CDMX', blue: 'VLADIMIR SALAZAR', blueState: 'SON' }
          ]
        }
      ]
    },
    {
      id: '70',
      name: '70 kg Medio Ligero',
      shortName: '70 kg',
      divisionTitle: 'MEDIO LIGERO (70 KG) · FASE DE GRUPOS Y FINALES',
      gender: 'Varonil',
      system: '2 Grupos + Finales',
      format: 'groups-playoff',
      boxerCount: 7,
      totalBouts: 12,
      boutsPerAthlete: '2-3 grp + Finales',
      combatDaysSummary: 'Sáb 12-Lun 14, Mar 15, Jue 17',
      restDaysSummary: 'Mié 16',
      groups: [
        {
          id: 'A',
          name: 'Grupo A',
          boxers: [
            { name: 'GUILLERMO CANDFIELD', state: 'NL' },
            { name: 'JORGE CARREÑO', state: 'EMEX' },
            { name: 'JORGE LUIS GARCIA', state: 'BC' }
          ]
        },
        {
          id: 'B',
          name: 'Grupo B',
          boxers: [
            { name: 'HUGO VALENTIN PADILLA', state: 'SIN' },
            { name: 'MIGUEL DIAZ', state: 'PUE' },
            { name: 'MARCO FUERTE', state: 'EMEX' },
            { name: 'ANGEL DAVID LOPEZ', state: 'SIN' }
          ]
        }
      ],
      jornadas: [
        {
          id: '70-J1',
          number: 1,
          title: 'JORNADA 1 (GRUPOS) · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: 'GUILLERMO CANDFIELD (NL) · Grupo A',
          bouts: [
            { id: '70-1', number: 1, group: 'A', red: 'JORGE CARREÑO', redState: 'EMEX', blue: 'JORGE LUIS GARCIA', blueState: 'BC' },
            { id: '70-2', number: 2, group: 'B', red: 'HUGO VALENTIN PADILLA', redState: 'SIN', blue: 'MIGUEL DIAZ', blueState: 'PUE' },
            { id: '70-3', number: 3, group: 'B', red: 'MARCO FUERTE', redState: 'EMEX', blue: 'ANGEL DAVID LOPEZ', blueState: 'SIN' }
          ]
        },
        {
          id: '70-J2',
          number: 2,
          title: 'JORNADA 2 (GRUPOS) · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: 'JORGE LUIS GARCIA (BC) · Grupo A',
          bouts: [
            { id: '70-4', number: 4, group: 'A', red: 'GUILLERMO CANDFIELD', redState: 'NL', blue: 'JORGE CARREÑO', blueState: 'EMEX' },
            { id: '70-5', number: 5, group: 'B', red: 'MIGUEL DIAZ', redState: 'PUE', blue: 'MARCO FUERTE', blueState: 'EMEX' },
            { id: '70-6', number: 6, group: 'B', red: 'ANGEL DAVID LOPEZ', redState: 'SIN', blue: 'HUGO VALENTIN PADILLA', blueState: 'SIN' }
          ]
        },
        {
          id: '70-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE DE GRUPOS) · Lunes 14 de Diciembre',
          dayId: '2026-12-14',
          session: 'Cierre de Grupos',
          note: 'Define clasificados a Semifinales',
          resting: 'JORGE CARREÑO (EMEX) · Grupo A',
          bouts: [
            { id: '70-7', number: 7, group: 'A', red: 'JORGE LUIS GARCIA', redState: 'BC', blue: 'GUILLERMO CANDFIELD', blueState: 'NL' },
            { id: '70-8', number: 8, group: 'B', red: 'MARCO FUERTE', redState: 'EMEX', blue: 'HUGO VALENTIN PADILLA', blueState: 'SIN' },
            { id: '70-9', number: 9, group: 'B', red: 'MIGUEL DIAZ', redState: 'PUE', blue: 'ANGEL DAVID LOPEZ', blueState: 'SIN' }
          ]
        },
        {
          id: '70-SF',
          number: 4,
          title: 'FASE FINAL · SEMIFINALES (Martes 15 Dic)',
          dayId: '2026-12-15',
          session: 'Semifinales',
          note: 'Descansa Miércoles 16',
          isPlayoff: true,
          resting: null,
          bouts: [
            {
              id: '70-SF1',
              number: 'SF1',
              phaseLabel: 'Semifinal 1 (Mar 15)',
              group: 'PLAYOFF',
              redPlaceholder: '1.º Lugar Grupo A',
              bluePlaceholder: '2.º Lugar Grupo B',
              redSource: { type: 'groupRank', group: 'A', rank: 1 },
              blueSource: { type: 'groupRank', group: 'B', rank: 2 }
            },
            {
              id: '70-SF2',
              number: 'SF2',
              phaseLabel: 'Semifinal 2 (Mar 15)',
              group: 'PLAYOFF',
              redPlaceholder: '1.º Lugar Grupo B',
              bluePlaceholder: '2.º Lugar Grupo A',
              redSource: { type: 'groupRank', group: 'B', rank: 1 },
              blueSource: { type: 'groupRank', group: 'A', rank: 2 }
            }
          ]
        },
        {
          id: '70-F',
          number: 5,
          title: 'FASE FINAL · GRAN FINAL (Jueves 17 Dic)',
          dayId: '2026-12-17',
          session: 'Gran Final Playoff',
          note: 'Gran Cierre',
          isPlayoff: true,
          isClosing: true,
          resting: null,
          bouts: [
            {
              id: '70-FINAL',
              number: 'FINAL',
              phaseLabel: 'Gran Final (Jue 17)',
              group: 'PLAYOFF',
              redPlaceholder: 'Ganador Semifinal 1',
              bluePlaceholder: 'Ganador Semifinal 2',
              redSource: { type: 'boutWinner', boutId: '70-SF1' },
              blueSource: { type: 'boutWinner', boutId: '70-SF2' }
            }
          ]
        }
      ]
    },
    {
      id: '80',
      name: '80 kg Semipesado',
      shortName: '80 kg',
      divisionTitle: 'SEMIPESADO (80 KG)',
      gender: 'Varonil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 5,
      totalBouts: 10,
      boutsPerAthlete: '4 peleas',
      combatDaysSummary: 'Sáb 12, Dom 13, Mar 15 a Jue 17',
      restDaysSummary: 'Lun 14',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'ABUNDIO TERAN', state: 'GTO' },
            { name: 'BRANDON FERNANDEZ', state: 'DGO' },
            { name: 'EMILIANO REDUCINDO', state: 'BC' },
            { name: 'HECTOR ALBERTO SANTANA', state: 'CHIH' },
            { name: 'GERARDO TREVIÑO SOLIS', state: 'NL' }
          ]
        }
      ],
      jornadas: [
        {
          id: '80-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: 'GERARDO TREVIÑO SOLIS (NL)',
          bouts: [
            { id: '80-1', number: 1, group: 'GENERAL', red: 'ABUNDIO TERAN', redState: 'GTO', blue: 'BRANDON FERNANDEZ', blueState: 'DGO' },
            { id: '80-2', number: 2, group: 'GENERAL', red: 'EMILIANO REDUCINDO', redState: 'BC', blue: 'HECTOR ALBERTO SANTANA', blueState: 'CHIH' }
          ]
        },
        {
          id: '80-J2',
          number: 2,
          title: 'JORNADA 2 · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: 'HECTOR ALBERTO SANTANA (CHIH)',
          bouts: [
            { id: '80-3', number: 3, group: 'GENERAL', red: 'GERARDO TREVIÑO SOLIS', redState: 'NL', blue: 'ABUNDIO TERAN', blueState: 'GTO' },
            { id: '80-4', number: 4, group: 'GENERAL', red: 'BRANDON FERNANDEZ', redState: 'DGO', blue: 'EMILIANO REDUCINDO', blueState: 'BC' }
          ]
        },
        {
          id: '80-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre (Toda la categoría descansa Lunes 14)',
          dayId: '2026-12-15',
          session: 'Función única',
          note: 'Toda la categoría descansa Lunes 14',
          resting: 'BRANDON FERNANDEZ (DGO)',
          bouts: [
            { id: '80-5', number: 5, group: 'GENERAL', red: 'HECTOR ALBERTO SANTANA', redState: 'CHIH', blue: 'GERARDO TREVIÑO SOLIS', blueState: 'NL' },
            { id: '80-6', number: 6, group: 'GENERAL', red: 'ABUNDIO TERAN', redState: 'GTO', blue: 'EMILIANO REDUCINDO', blueState: 'BC' }
          ]
        },
        {
          id: '80-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: 'ABUNDIO TERAN (GTO)',
          bouts: [
            { id: '80-7', number: 7, group: 'GENERAL', red: 'BRANDON FERNANDEZ', redState: 'DGO', blue: 'HECTOR ALBERTO SANTANA', blueState: 'CHIH' },
            { id: '80-8', number: 8, group: 'GENERAL', red: 'EMILIANO REDUCINDO', redState: 'BC', blue: 'GERARDO TREVIÑO SOLIS', blueState: 'NL' }
          ]
        },
        {
          id: '80-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: 'EMILIANO REDUCINDO (BC)',
          bouts: [
            { id: '80-9', number: 9, group: 'GENERAL', red: 'HECTOR ALBERTO SANTANA', redState: 'CHIH', blue: 'ABUNDIO TERAN', blueState: 'GTO' },
            { id: '80-10', number: 10, group: 'GENERAL', red: 'GERARDO TREVIÑO SOLIS', redState: 'NL', blue: 'BRANDON FERNANDEZ', blueState: 'DGO' }
          ]
        }
      ]
    },
    {
      id: '90',
      name: '90 kg Pesado',
      shortName: '90 kg',
      divisionTitle: 'PESADO (90 KG)',
      gender: 'Varonil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 5,
      totalBouts: 10,
      boutsPerAthlete: '4 peleas',
      combatDaysSummary: 'Sáb 12, Dom 13, Mar 15 a Jue 17',
      restDaysSummary: 'Lun 14',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'AXEL EFRAIN MORALES', state: 'OAX' },
            { name: 'JESUS TALAMANTES', state: 'COAH' },
            { name: 'EDGAR LOPEZ', state: 'SON' },
            { name: 'VICTOR ANAYA', state: 'PUE' },
            { name: 'CARLOS ANTONIO RODRIGUEZ', state: 'JAL' }
          ]
        }
      ],
      jornadas: [
        {
          id: '90-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)',
          dayId: '2026-12-12',
          session: '17:00 hrs',
          note: '',
          resting: 'CARLOS ANTONIO RODRIGUEZ (JAL)',
          bouts: [
            { id: '90-1', number: 1, group: 'GENERAL', red: 'AXEL EFRAIN MORALES', redState: 'OAX', blue: 'JESUS TALAMANTES', blueState: 'COAH' },
            { id: '90-2', number: 2, group: 'GENERAL', red: 'EDGAR LOPEZ', redState: 'SON', blue: 'VICTOR ANAYA', blueState: 'PUE' }
          ]
        },
        {
          id: '90-J2',
          number: 2,
          title: 'JORNADA 2 · Domingo 13 de Diciembre',
          dayId: '2026-12-13',
          session: 'Función única',
          note: '',
          resting: 'VICTOR ANAYA (PUE)',
          bouts: [
            { id: '90-3', number: 3, group: 'GENERAL', red: 'CARLOS ANTONIO RODRIGUEZ', redState: 'JAL', blue: 'AXEL EFRAIN MORALES', blueState: 'OAX' },
            { id: '90-4', number: 4, group: 'GENERAL', red: 'JESUS TALAMANTES', redState: 'COAH', blue: 'EDGAR LOPEZ', blueState: 'SON' }
          ]
        },
        {
          id: '90-J3',
          number: 3,
          title: 'JORNADA 3 · Martes 15 de Diciembre (Toda la categoría descansa Lunes 14)',
          dayId: '2026-12-15',
          session: 'Función única',
          note: 'Toda la categoría descansa Lunes 14',
          resting: 'JESUS TALAMANTES (COAH)',
          bouts: [
            { id: '90-5', number: 5, group: 'GENERAL', red: 'VICTOR ANAYA', redState: 'PUE', blue: 'CARLOS ANTONIO RODRIGUEZ', blueState: 'JAL' },
            { id: '90-6', number: 6, group: 'GENERAL', red: 'AXEL EFRAIN MORALES', redState: 'OAX', blue: 'EDGAR LOPEZ', blueState: 'SON' }
          ]
        },
        {
          id: '90-J4',
          number: 4,
          title: 'JORNADA 4 · Miércoles 16 de Diciembre',
          dayId: '2026-12-16',
          session: 'Función única',
          note: '',
          resting: 'EDGAR LOPEZ (SON)',
          bouts: [
            { id: '90-7', number: 7, group: 'GENERAL', red: 'CARLOS ANTONIO RODRIGUEZ', redState: 'JAL', blue: 'JESUS TALAMANTES', blueState: 'COAH' },
            { id: '90-8', number: 8, group: 'GENERAL', red: 'VICTOR ANAYA', redState: 'PUE', blue: 'AXEL EFRAIN MORALES', blueState: 'OAX' }
          ]
        },
        {
          id: '90-J5',
          number: 5,
          title: 'JORNADA 5 (CIERRE) · Jueves 17 de Diciembre',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría',
          isClosing: true,
          resting: 'AXEL EFRAIN MORALES (OAX)',
          bouts: [
            { id: '90-9', number: 9, group: 'GENERAL', red: 'EDGAR LOPEZ', redState: 'SON', blue: 'CARLOS ANTONIO RODRIGUEZ', blueState: 'JAL' },
            { id: '90-10', number: 10, group: 'GENERAL', red: 'JESUS TALAMANTES', redState: 'COAH', blue: 'VICTOR ANAYA', blueState: 'PUE' }
          ]
        }
      ]
    },
    {
      id: '90+',
      name: '90+ kg Super Pesado',
      shortName: '90+ kg',
      divisionTitle: 'SUPER PESADO (90+ KG)',
      gender: 'Varonil',
      system: 'Todos contra todos',
      format: 'round-robin',
      boxerCount: 3,
      totalBouts: 3,
      boutsPerAthlete: '2 peleas',
      combatDaysSummary: 'Sáb 12, Lun 14, Jue 17',
      restDaysSummary: 'Dom 13, Mar 15, Mié 16',
      groups: [
        {
          id: 'GENERAL',
          name: 'Tabla General de Posiciones',
          boxers: [
            { name: 'CARLOS GOMEZ', state: 'CDMX' },
            { name: 'JAVIER CRUZ', state: 'HGO' },
            { name: 'EDUARDO CONTRERAS', state: 'EMEX' }
          ]
        }
      ],
      jornadas: [
        {
          id: '90+-J1',
          number: 1,
          title: 'JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)',
          dayId: '2026-12-12',
          session: '12:00 hrs',
          note: '',
          resting: 'EDUARDO CONTRERAS (EMEX)',
          bouts: [
            { id: '90+-1', number: 1, group: 'GENERAL', red: 'CARLOS GOMEZ', redState: 'CDMX', blue: 'JAVIER CRUZ', blueState: 'HGO' }
          ]
        },
        {
          id: '90+-J2',
          number: 2,
          title: 'JORNADA 2 · Lunes 14 de Diciembre (Descansa Domingo 13)',
          dayId: '2026-12-14',
          session: 'Función única',
          note: 'Descansa Domingo 13',
          resting: 'JAVIER CRUZ (HGO)',
          bouts: [
            { id: '90+-2', number: 2, group: 'GENERAL', red: 'EDUARDO CONTRERAS', redState: 'EMEX', blue: 'CARLOS GOMEZ', blueState: 'CDMX' }
          ]
        },
        {
          id: '90+-J3',
          number: 3,
          title: 'JORNADA 3 (CIERRE) · Jueves 17 de Diciembre (Descansa Martes 15 y Miércoles 16)',
          dayId: '2026-12-17',
          session: 'Gran Cierre',
          note: 'Cierre de categoría · Descansa Martes 15 y Miércoles 16',
          isClosing: true,
          resting: 'CARLOS GOMEZ (CDMX)',
          bouts: [
            { id: '90+-3', number: 3, group: 'GENERAL', red: 'JAVIER CRUZ', redState: 'HGO', blue: 'EDUARDO CONTRERAS', blueState: 'EMEX' }
          ]
        }
      ]
    }
  ];

  const DATA = {
    TOURNAMENT_META,
    COMPETITION_DAYS,
    DECISION_METHODS,
    DIVISIONS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DATA;
  } else {
    global.TOURNAMENT_DATA = DATA;
  }
})(typeof window !== 'undefined' ? window : globalThis);
