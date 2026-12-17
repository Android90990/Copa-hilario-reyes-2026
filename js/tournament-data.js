(function (global) {
  'use strict';

  const TOURNAMENT_META = {
    "title": "COPA NACIONAL DE BOXEO HILARIO REYES 2026",
    "venue": "Centro Deportivo Olímpico Mexicano (CDOM)",
    "organization": "FEDERACIÓN MEXICANA DE BOXEO, A.C.",
    "scoringSummary": "Programación Oficial Definitiva (Pesaje Viernes 11 Dic: 68 Boxeadores · 130 Combates) · Victoria = 3 pts | Derrota = 0 pts",
    "tiebreakerRule": "Desempate Oficial FMB / World Boxing: 1.º Resultado directo · 2.º Victorias por detención (KO/RSC/ABD/DQ/TKO; W.O. no cuenta) · 3.º Decisión unánime (5-0) · 4.º Decisión dividida (4-1 sobre 3-2) · 5.º Diferencial acumulado de tarjetas · 6.º Menor número de sanciones · 7.º Resolución Dirección Técnica FMB.",
    "totals": {
      "divisions": 14,
      "boxers": 68,
      "bouts": 130,
      "days": 6,
      "finalsOnClosingDay": 10
    }
  };

  const COMPETITION_DAYS = [
    {
      "id": "2026-12-12",
      "dayNumber": 1,
      "label": "Día 1 · Sábado 12 Dic",
      "shortLabel": "Sáb 12 Dic",
      "fullDate": "Sábado 12 de Diciembre",
      "plannedBouts": 31,
      "program": "Sesión 1 (12:00 hrs): 15 peleas | Sesión 2 (17:00 hrs): 16 peleas · Orden oficial del sorteo (Varonil primero, Femenil después)"
    },
    {
      "id": "2026-12-13",
      "dayNumber": 2,
      "label": "Día 2 · Domingo 13 Dic",
      "shortLabel": "Dom 13 Dic",
      "fullDate": "Domingo 13 de Diciembre",
      "plannedBouts": 14,
      "program": "Función única (15:00 hrs): 14 peleas · Femenil primero, Varonil después"
    },
    {
      "id": "2026-12-14",
      "dayNumber": 3,
      "label": "Día 3 · Lunes 14 Dic",
      "shortLabel": "Lun 14 Dic",
      "fullDate": "Lunes 14 de Diciembre",
      "plannedBouts": 22,
      "program": "Función única (15:00 hrs): 22 peleas · Categorías intercaladas (Femenil / Varonil) · Cierre de grupos 70 kg"
    },
    {
      "id": "2026-12-15",
      "dayNumber": 4,
      "label": "Día 4 · Martes 15 Dic",
      "shortLabel": "Mar 15 Dic",
      "fullDate": "Martes 15 de Diciembre",
      "plannedBouts": 17,
      "program": "Función única (15:00 hrs): 17 peleas · Categorías intercaladas (Femenil / Varonil) · Incluye Semifinales 70 kg"
    },
    {
      "id": "2026-12-16",
      "dayNumber": 5,
      "label": "Día 5 · Miércoles 16 Dic",
      "shortLabel": "Mié 16 Dic",
      "fullDate": "Miércoles 16 de Diciembre",
      "plannedBouts": 25,
      "program": "Función única (15:00 hrs): 25 peleas · Categorías intercaladas (Femenil / Varonil) · 4 finales Round Robin (W51, W60, W70 y 65 kg)"
    },
    {
      "id": "2026-12-17",
      "dayNumber": 6,
      "label": "Día 6 · Jueves 17 Dic",
      "shortLabel": "Jue 17 Dic",
      "fullDate": "Jueves 17 de Diciembre",
      "plannedBouts": 21,
      "program": "Gran Cierre · Función única (13:00 hrs): 21 peleas intercaladas · 1 Final Playoff (70 kg) + 9 Finales Round Robin (10 campeones)"
    }
  ];

  const DECISION_METHODS = [
    {
      "code": "DU (5-0)",
      "label": "DU (5-0) · Decisión Unánime",
      "category": "decision",
      "cardDiff": 5
    },
    {
      "code": "DM (4-0)",
      "label": "DM (4-0) · Decisión Mayoritaria",
      "category": "decision",
      "cardDiff": 4
    },
    {
      "code": "DD (4-1)",
      "label": "DD (4-1) · Decisión Dividida",
      "category": "decision",
      "cardDiff": 3
    },
    {
      "code": "DD (3-2)",
      "label": "DD (3-2) · Decisión Dividida",
      "category": "decision",
      "cardDiff": 1
    },
    {
      "code": "KO",
      "label": "KO · Nocaut",
      "category": "stoppage",
      "cardDiff": 0
    },
    {
      "code": "RSC",
      "label": "RSC · Réferi Suspende Combate",
      "category": "stoppage",
      "cardDiff": 0
    },
    {
      "code": "ABD",
      "label": "ABD · Abandono",
      "category": "stoppage",
      "cardDiff": 0
    },
    {
      "code": "DQ",
      "label": "DQ · Descalificación",
      "category": "stoppage",
      "cardDiff": 0
    },
    {
      "code": "TKO",
      "label": "TKO · Nocaut Técnico",
      "category": "stoppage",
      "cardDiff": 0
    },
    {
      "code": "W.O.",
      "label": "W.O. · Walkover (No cuenta detención)",
      "category": "wo",
      "cardDiff": 0
    },
    {
      "code": "DWO",
      "label": "DWO · Doble W.O. (0 pts ambos)",
      "category": "wo",
      "cardDiff": 0
    },
    {
      "code": "NC",
      "label": "NC · No Contest (Sin decisión · 0 pts ambos)",
      "category": "wo",
      "cardDiff": 0
    }
  ];

  const DIVISIONS = [
    {
      "id": "W51",
      "name": "W51 kg Femenil Mosca",
      "shortName": "W51 kg",
      "divisionTitle": "FEMENIL MOSCA · W51 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 4,
      "totalBouts": 6,
      "boutsPerAthlete": "3 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mié 16",
      "restDaysSummary": "Dom 13, Mar 15",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "ESMERALDA PATIÑO",
              "state": "SIN"
            },
            {
              "name": "EVELYN ARELI HERNANDEZ",
              "state": "EMEX"
            },
            {
              "name": "PAMELA MARTINEZ",
              "state": "GTO"
            },
            {
              "name": "FATIMA HERRERA",
              "state": "SLP"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W51-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W51-7",
              "number": 7,
              "group": "GENERAL",
              "red": "ESMERALDA PATIÑO",
              "redState": "SIN",
              "blue": "EVELYN ARELI HERNANDEZ",
              "blueState": "EMEX"
            },
            {
              "id": "W51-8",
              "number": 8,
              "group": "GENERAL",
              "red": "PAMELA MARTINEZ",
              "redState": "GTO",
              "blue": "FATIMA HERRERA",
              "blueState": "SLP"
            }
          ]
        },
        {
          "id": "W51-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W51-46",
              "number": 46,
              "group": "GENERAL",
              "red": "FATIMA HERRERA",
              "redState": "SLP",
              "blue": "ESMERALDA PATIÑO",
              "blueState": "SIN"
            },
            {
              "id": "W51-47",
              "number": 47,
              "group": "GENERAL",
              "red": "EVELYN ARELI HERNANDEZ",
              "redState": "EMEX",
              "blue": "PAMELA MARTINEZ",
              "blueState": "GTO"
            }
          ]
        },
        {
          "id": "W51-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "W51-85",
              "number": 85,
              "group": "GENERAL",
              "red": "ESMERALDA PATIÑO",
              "redState": "SIN",
              "blue": "PAMELA MARTINEZ",
              "blueState": "GTO"
            },
            {
              "id": "W51-86",
              "number": 86,
              "group": "GENERAL",
              "red": "EVELYN ARELI HERNANDEZ",
              "redState": "EMEX",
              "blue": "FATIMA HERRERA",
              "blueState": "SLP"
            }
          ]
        }
      ]
    },
    {
      "id": "W54",
      "name": "W54 kg Femenil Gallo",
      "shortName": "W54 kg",
      "divisionTitle": "FEMENIL GALLO · W54 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 5,
      "totalBouts": 10,
      "boutsPerAthlete": "4 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Dom 13",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "LUZ ADRIANA CAÑEDO",
              "state": "MOR"
            },
            {
              "name": "TABATA ALEXANDRA MORALES",
              "state": "MOR"
            },
            {
              "name": "AMY MARTINEZ",
              "state": "CDMX"
            },
            {
              "name": "INGRID GOMEZ",
              "state": "CDMX"
            },
            {
              "name": "ARIADNA GIL",
              "state": "JAL"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W54-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "ARIADNA GIL (JAL)",
          "bouts": [
            {
              "id": "W54-26",
              "number": 26,
              "group": "GENERAL",
              "red": "LUZ ADRIANA CAÑEDO",
              "redState": "MOR",
              "blue": "TABATA ALEXANDRA MORALES",
              "blueState": "MOR"
            },
            {
              "id": "W54-27",
              "number": 27,
              "group": "GENERAL",
              "red": "AMY MARTINEZ",
              "redState": "CDMX",
              "blue": "INGRID GOMEZ",
              "blueState": "CDMX"
            }
          ]
        },
        {
          "id": "W54-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "TABATA ALEXANDRA MORALES (MOR)",
          "bouts": [
            {
              "id": "W54-51",
              "number": 51,
              "group": "GENERAL",
              "red": "INGRID GOMEZ",
              "redState": "CDMX",
              "blue": "ARIADNA GIL",
              "blueState": "JAL"
            },
            {
              "id": "W54-52",
              "number": 52,
              "group": "GENERAL",
              "red": "AMY MARTINEZ",
              "redState": "CDMX",
              "blue": "LUZ ADRIANA CAÑEDO",
              "blueState": "MOR"
            }
          ]
        },
        {
          "id": "W54-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "INGRID GOMEZ (CDMX)",
          "bouts": [
            {
              "id": "W54-68",
              "number": 68,
              "group": "GENERAL",
              "red": "TABATA ALEXANDRA MORALES",
              "redState": "MOR",
              "blue": "AMY MARTINEZ",
              "blueState": "CDMX"
            },
            {
              "id": "W54-69",
              "number": 69,
              "group": "GENERAL",
              "red": "ARIADNA GIL",
              "redState": "JAL",
              "blue": "LUZ ADRIANA CAÑEDO",
              "blueState": "MOR"
            }
          ]
        },
        {
          "id": "W54-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "AMY MARTINEZ (CDMX)",
          "bouts": [
            {
              "id": "W54-90",
              "number": 90,
              "group": "GENERAL",
              "red": "LUZ ADRIANA CAÑEDO",
              "redState": "MOR",
              "blue": "INGRID GOMEZ",
              "blueState": "CDMX"
            },
            {
              "id": "W54-91",
              "number": 91,
              "group": "GENERAL",
              "red": "ARIADNA GIL",
              "redState": "JAL",
              "blue": "TABATA ALEXANDRA MORALES",
              "blueState": "MOR"
            }
          ]
        },
        {
          "id": "W54-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": "LUZ ADRIANA CAÑEDO (MOR)",
          "bouts": [
            {
              "id": "W54-110",
              "number": 110,
              "group": "GENERAL",
              "red": "ARIADNA GIL",
              "redState": "JAL",
              "blue": "AMY MARTINEZ",
              "blueState": "CDMX"
            },
            {
              "id": "W54-111",
              "number": 111,
              "group": "GENERAL",
              "red": "INGRID GOMEZ",
              "redState": "CDMX",
              "blue": "TABATA ALEXANDRA MORALES",
              "blueState": "MOR"
            }
          ]
        }
      ]
    },
    {
      "id": "W57",
      "name": "W57 kg Femenil Pluma",
      "shortName": "W57 kg",
      "divisionTitle": "FEMENIL PLUMA · W57 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 6,
      "totalBouts": 15,
      "boutsPerAthlete": "5 peleas",
      "combatDaysSummary": "Sáb 12, Dom 13, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Lun 14",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "MICHELLE ACOSTA",
              "state": "SIN"
            },
            {
              "name": "DEVANY RAMIREZ",
              "state": "MICH"
            },
            {
              "name": "PALOMA PEREZ",
              "state": "TLAX"
            },
            {
              "name": "TITA REYES",
              "state": "EMEX"
            },
            {
              "name": "GUADALUPE SHERLYN TORRES",
              "state": "CDMX"
            },
            {
              "name": "DEVANY ESTEPHANIA EGUIA",
              "state": "NL"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W57-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W57-9",
              "number": 9,
              "group": "GENERAL",
              "red": "MICHELLE ACOSTA",
              "redState": "SIN",
              "blue": "DEVANY RAMIREZ",
              "blueState": "MICH"
            },
            {
              "id": "W57-10",
              "number": 10,
              "group": "GENERAL",
              "red": "PALOMA PEREZ",
              "redState": "TLAX",
              "blue": "TITA REYES",
              "blueState": "EMEX"
            },
            {
              "id": "W57-11",
              "number": 11,
              "group": "GENERAL",
              "red": "GUADALUPE SHERLYN TORRES",
              "redState": "CDMX",
              "blue": "DEVANY ESTEPHANIA EGUIA",
              "blueState": "NL"
            }
          ]
        },
        {
          "id": "W57-J2",
          "number": 2,
          "title": "JORNADA 2 · Domingo 13 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-13",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W57-32",
              "number": 32,
              "group": "GENERAL",
              "red": "TITA REYES",
              "redState": "EMEX",
              "blue": "MICHELLE ACOSTA",
              "blueState": "SIN"
            },
            {
              "id": "W57-33",
              "number": 33,
              "group": "GENERAL",
              "red": "DEVANY RAMIREZ",
              "redState": "MICH",
              "blue": "DEVANY ESTEPHANIA EGUIA",
              "blueState": "NL"
            },
            {
              "id": "W57-34",
              "number": 34,
              "group": "GENERAL",
              "red": "GUADALUPE SHERLYN TORRES",
              "redState": "CDMX",
              "blue": "PALOMA PEREZ",
              "blueState": "TLAX"
            }
          ]
        },
        {
          "id": "W57-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W57-73",
              "number": 73,
              "group": "GENERAL",
              "red": "DEVANY ESTEPHANIA EGUIA",
              "redState": "NL",
              "blue": "MICHELLE ACOSTA",
              "blueState": "SIN"
            },
            {
              "id": "W57-74",
              "number": 74,
              "group": "GENERAL",
              "red": "TITA REYES",
              "redState": "EMEX",
              "blue": "GUADALUPE SHERLYN TORRES",
              "blueState": "CDMX"
            },
            {
              "id": "W57-75",
              "number": 75,
              "group": "GENERAL",
              "red": "DEVANY RAMIREZ",
              "redState": "MICH",
              "blue": "PALOMA PEREZ",
              "blueState": "TLAX"
            }
          ]
        },
        {
          "id": "W57-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W57-95",
              "number": 95,
              "group": "GENERAL",
              "red": "MICHELLE ACOSTA",
              "redState": "SIN",
              "blue": "GUADALUPE SHERLYN TORRES",
              "blueState": "CDMX"
            },
            {
              "id": "W57-96",
              "number": 96,
              "group": "GENERAL",
              "red": "DEVANY ESTEPHANIA EGUIA",
              "redState": "NL",
              "blue": "PALOMA PEREZ",
              "blueState": "TLAX"
            },
            {
              "id": "W57-97",
              "number": 97,
              "group": "GENERAL",
              "red": "DEVANY RAMIREZ",
              "redState": "MICH",
              "blue": "TITA REYES",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "W57-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "W57-115",
              "number": 115,
              "group": "GENERAL",
              "red": "PALOMA PEREZ",
              "redState": "TLAX",
              "blue": "MICHELLE ACOSTA",
              "blueState": "SIN"
            },
            {
              "id": "W57-116",
              "number": 116,
              "group": "GENERAL",
              "red": "DEVANY ESTEPHANIA EGUIA",
              "redState": "NL",
              "blue": "TITA REYES",
              "blueState": "EMEX"
            },
            {
              "id": "W57-117",
              "number": 117,
              "group": "GENERAL",
              "red": "GUADALUPE SHERLYN TORRES",
              "redState": "CDMX",
              "blue": "DEVANY RAMIREZ",
              "blueState": "MICH"
            }
          ]
        }
      ]
    },
    {
      "id": "W60",
      "name": "W60 kg Femenil Ligero",
      "shortName": "W60 kg",
      "divisionTitle": "FEMENIL LIGERO · W60 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 4,
      "totalBouts": 6,
      "boutsPerAthlete": "3 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mié 16",
      "restDaysSummary": "Dom 13, Mar 15",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "PAULA JAZMIN HERNANDEZ",
              "state": "NL"
            },
            {
              "name": "DULCE GOMEZ",
              "state": "CDMX"
            },
            {
              "name": "MAYUMI KIMURA TORRES",
              "state": "CDMX"
            },
            {
              "name": "MARIA ISABEL SAAVEDRA",
              "state": "CHIH"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W60-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W60-28",
              "number": 28,
              "group": "GENERAL",
              "red": "PAULA JAZMIN HERNANDEZ",
              "redState": "NL",
              "blue": "DULCE GOMEZ",
              "blueState": "CDMX"
            },
            {
              "id": "W60-29",
              "number": 29,
              "group": "GENERAL",
              "red": "MAYUMI KIMURA TORRES",
              "redState": "CDMX",
              "blue": "MARIA ISABEL SAAVEDRA",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "W60-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W60-55",
              "number": 55,
              "group": "GENERAL",
              "red": "MARIA ISABEL SAAVEDRA",
              "redState": "CHIH",
              "blue": "PAULA JAZMIN HERNANDEZ",
              "blueState": "NL"
            },
            {
              "id": "W60-56",
              "number": 56,
              "group": "GENERAL",
              "red": "DULCE GOMEZ",
              "redState": "CDMX",
              "blue": "MAYUMI KIMURA TORRES",
              "blueState": "CDMX"
            }
          ]
        },
        {
          "id": "W60-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "W60-100",
              "number": 100,
              "group": "GENERAL",
              "red": "PAULA JAZMIN HERNANDEZ",
              "redState": "NL",
              "blue": "MAYUMI KIMURA TORRES",
              "blueState": "CDMX"
            },
            {
              "id": "W60-101",
              "number": 101,
              "group": "GENERAL",
              "red": "DULCE GOMEZ",
              "redState": "CDMX",
              "blue": "MARIA ISABEL SAAVEDRA",
              "blueState": "CHIH"
            }
          ]
        }
      ]
    },
    {
      "id": "W65",
      "name": "W65 kg Femenil Welter",
      "shortName": "W65 kg",
      "divisionTitle": "FEMENIL WELTER · W65 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 5,
      "totalBouts": 10,
      "boutsPerAthlete": "4 peleas",
      "combatDaysSummary": "Sáb 12, Dom 13, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Lun 14",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "SUZETH RAMIREZ",
              "state": "CHIH"
            },
            {
              "name": "ALEXA TZUC",
              "state": "YUC"
            },
            {
              "name": "DORA PAOLA ROSALES",
              "state": "SLP"
            },
            {
              "name": "DARIANNE HERNANDEZ",
              "state": "SLP"
            },
            {
              "name": "CARLA MUÑOZ",
              "state": "JAL"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W65-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "CARLA MUÑOZ (JAL)",
          "bouts": [
            {
              "id": "W65-12",
              "number": 12,
              "group": "GENERAL",
              "red": "SUZETH RAMIREZ",
              "redState": "CHIH",
              "blue": "ALEXA TZUC",
              "blueState": "YUC"
            },
            {
              "id": "W65-13",
              "number": 13,
              "group": "GENERAL",
              "red": "DORA PAOLA ROSALES",
              "redState": "SLP",
              "blue": "DARIANNE HERNANDEZ",
              "blueState": "SLP"
            }
          ]
        },
        {
          "id": "W65-J2",
          "number": 2,
          "title": "JORNADA 2 · Domingo 13 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-13",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "ALEXA TZUC (YUC)",
          "bouts": [
            {
              "id": "W65-35",
              "number": 35,
              "group": "GENERAL",
              "red": "DARIANNE HERNANDEZ",
              "redState": "SLP",
              "blue": "CARLA MUÑOZ",
              "blueState": "JAL"
            },
            {
              "id": "W65-36",
              "number": 36,
              "group": "GENERAL",
              "red": "DORA PAOLA ROSALES",
              "redState": "SLP",
              "blue": "SUZETH RAMIREZ",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "W65-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "DARIANNE HERNANDEZ (SLP)",
          "bouts": [
            {
              "id": "W65-78",
              "number": 78,
              "group": "GENERAL",
              "red": "ALEXA TZUC",
              "redState": "YUC",
              "blue": "DORA PAOLA ROSALES",
              "blueState": "SLP"
            },
            {
              "id": "W65-79",
              "number": 79,
              "group": "GENERAL",
              "red": "CARLA MUÑOZ",
              "redState": "JAL",
              "blue": "SUZETH RAMIREZ",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "W65-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "DORA PAOLA ROSALES (SLP)",
          "bouts": [
            {
              "id": "W65-104",
              "number": 104,
              "group": "GENERAL",
              "red": "SUZETH RAMIREZ",
              "redState": "CHIH",
              "blue": "DARIANNE HERNANDEZ",
              "blueState": "SLP"
            },
            {
              "id": "W65-105",
              "number": 105,
              "group": "GENERAL",
              "red": "CARLA MUÑOZ",
              "redState": "JAL",
              "blue": "ALEXA TZUC",
              "blueState": "YUC"
            }
          ]
        },
        {
          "id": "W65-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": "SUZETH RAMIREZ (CHIH)",
          "bouts": [
            {
              "id": "W65-121",
              "number": 121,
              "group": "GENERAL",
              "red": "CARLA MUÑOZ",
              "redState": "JAL",
              "blue": "DORA PAOLA ROSALES",
              "blueState": "SLP"
            },
            {
              "id": "W65-122",
              "number": 122,
              "group": "GENERAL",
              "red": "DARIANNE HERNANDEZ",
              "redState": "SLP",
              "blue": "ALEXA TZUC",
              "blueState": "YUC"
            }
          ]
        }
      ]
    },
    {
      "id": "W70",
      "name": "W70 kg Femenil Medio Ligero",
      "shortName": "W70 kg",
      "divisionTitle": "FEMENIL MEDIO LIGERO · W70 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 4,
      "totalBouts": 6,
      "boutsPerAthlete": "3 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mié 16",
      "restDaysSummary": "Dom 13, Mar 15",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "CLARA GODOY",
              "state": "YUC"
            },
            {
              "name": "SIOMARA LIZETH FIGUEROA",
              "state": "EMEX"
            },
            {
              "name": "GENESIS SAN JUAN",
              "state": "VER"
            },
            {
              "name": "NAHOMI ESPARZA",
              "state": "ZAC"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W70-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W70-30",
              "number": 30,
              "group": "GENERAL",
              "red": "CLARA GODOY",
              "redState": "YUC",
              "blue": "SIOMARA LIZETH FIGUEROA",
              "blueState": "EMEX"
            },
            {
              "id": "W70-31",
              "number": 31,
              "group": "GENERAL",
              "red": "GENESIS SAN JUAN",
              "redState": "VER",
              "blue": "NAHOMI ESPARZA",
              "blueState": "ZAC"
            }
          ]
        },
        {
          "id": "W70-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W70-60",
              "number": 60,
              "group": "GENERAL",
              "red": "NAHOMI ESPARZA",
              "redState": "ZAC",
              "blue": "CLARA GODOY",
              "blueState": "YUC"
            },
            {
              "id": "W70-61",
              "number": 61,
              "group": "GENERAL",
              "red": "SIOMARA LIZETH FIGUEROA",
              "redState": "EMEX",
              "blue": "GENESIS SAN JUAN",
              "blueState": "VER"
            }
          ]
        },
        {
          "id": "W70-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "W70-108",
              "number": 108,
              "group": "GENERAL",
              "red": "CLARA GODOY",
              "redState": "YUC",
              "blue": "GENESIS SAN JUAN",
              "blueState": "VER"
            },
            {
              "id": "W70-109",
              "number": 109,
              "group": "GENERAL",
              "red": "SIOMARA LIZETH FIGUEROA",
              "redState": "EMEX",
              "blue": "NAHOMI ESPARZA",
              "blueState": "ZAC"
            }
          ]
        }
      ]
    },
    {
      "id": "W75",
      "name": "W75 kg Femenil Medio",
      "shortName": "W75 kg",
      "divisionTitle": "FEMENIL MEDIO · W75 KG",
      "gender": "Femenil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 4,
      "totalBouts": 6,
      "boutsPerAthlete": "3 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Jue 17",
      "restDaysSummary": "Dom 13, Mar 15, Mié 16",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "JOYCELYN GARCIA",
              "state": "COAH"
            },
            {
              "name": "FRIDA KARELI ACOSTA",
              "state": "CHIH"
            },
            {
              "name": "LORIEN ELIZABETH ALONSO",
              "state": "JAL"
            },
            {
              "name": "EMILIA QUINTANA",
              "state": "GTO"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "W75-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W75-14",
              "number": 14,
              "group": "GENERAL",
              "red": "JOYCELYN GARCIA",
              "redState": "COAH",
              "blue": "FRIDA KARELI ACOSTA",
              "blueState": "CHIH"
            },
            {
              "id": "W75-15",
              "number": 15,
              "group": "GENERAL",
              "red": "LORIEN ELIZABETH ALONSO",
              "redState": "JAL",
              "blue": "EMILIA QUINTANA",
              "blueState": "GTO"
            }
          ]
        },
        {
          "id": "W75-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "W75-64",
              "number": 64,
              "group": "GENERAL",
              "red": "EMILIA QUINTANA",
              "redState": "GTO",
              "blue": "JOYCELYN GARCIA",
              "blueState": "COAH"
            },
            {
              "id": "W75-65",
              "number": 65,
              "group": "GENERAL",
              "red": "FRIDA KARELI ACOSTA",
              "redState": "CHIH",
              "blue": "LORIEN ELIZABETH ALONSO",
              "blueState": "JAL"
            }
          ]
        },
        {
          "id": "W75-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "W75-124",
              "number": 124,
              "group": "GENERAL",
              "red": "JOYCELYN GARCIA",
              "redState": "COAH",
              "blue": "LORIEN ELIZABETH ALONSO",
              "blueState": "JAL"
            },
            {
              "id": "W75-125",
              "number": 125,
              "group": "GENERAL",
              "red": "FRIDA KARELI ACOSTA",
              "redState": "CHIH",
              "blue": "EMILIA QUINTANA",
              "blueState": "GTO"
            }
          ]
        }
      ]
    },
    {
      "id": "55",
      "name": "55 kg Gallo",
      "shortName": "55 kg",
      "divisionTitle": "GALLO · 55 KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 6,
      "totalBouts": 15,
      "boutsPerAthlete": "5 peleas",
      "combatDaysSummary": "Sáb 12, Dom 13, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Lun 14",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "BIONGIL MEZA",
              "state": "EMEX"
            },
            {
              "name": "FRANCISCO NEVARES",
              "state": "SON"
            },
            {
              "name": "JOSE MANUEL GONZALEZ",
              "state": "COL"
            },
            {
              "name": "CHRISTOPHER SANTOS",
              "state": "EMEX"
            },
            {
              "name": "BRYAN OWEN ORTIZ",
              "state": "OAX"
            },
            {
              "name": "SANDRO GAEL HERNANDEZ",
              "state": "EMEX"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "55-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "55-16",
              "number": 16,
              "group": "GENERAL",
              "red": "BIONGIL MEZA",
              "redState": "EMEX",
              "blue": "FRANCISCO NEVARES",
              "blueState": "SON"
            },
            {
              "id": "55-17",
              "number": 17,
              "group": "GENERAL",
              "red": "JOSE MANUEL GONZALEZ",
              "redState": "COL",
              "blue": "CHRISTOPHER SANTOS",
              "blueState": "EMEX"
            },
            {
              "id": "55-18",
              "number": 18,
              "group": "GENERAL",
              "red": "BRYAN OWEN ORTIZ",
              "redState": "OAX",
              "blue": "SANDRO GAEL HERNANDEZ",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "55-J2",
          "number": 2,
          "title": "JORNADA 2 · Domingo 13 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-13",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "55-37",
              "number": 37,
              "group": "GENERAL",
              "red": "CHRISTOPHER SANTOS",
              "redState": "EMEX",
              "blue": "BIONGIL MEZA",
              "blueState": "EMEX"
            },
            {
              "id": "55-38",
              "number": 38,
              "group": "GENERAL",
              "red": "FRANCISCO NEVARES",
              "redState": "SON",
              "blue": "SANDRO GAEL HERNANDEZ",
              "blueState": "EMEX"
            },
            {
              "id": "55-39",
              "number": 39,
              "group": "GENERAL",
              "red": "BRYAN OWEN ORTIZ",
              "redState": "OAX",
              "blue": "JOSE MANUEL GONZALEZ",
              "blueState": "COL"
            }
          ]
        },
        {
          "id": "55-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "55-70",
              "number": 70,
              "group": "GENERAL",
              "red": "SANDRO GAEL HERNANDEZ",
              "redState": "EMEX",
              "blue": "BIONGIL MEZA",
              "blueState": "EMEX"
            },
            {
              "id": "55-71",
              "number": 71,
              "group": "GENERAL",
              "red": "CHRISTOPHER SANTOS",
              "redState": "EMEX",
              "blue": "BRYAN OWEN ORTIZ",
              "blueState": "OAX"
            },
            {
              "id": "55-72",
              "number": 72,
              "group": "GENERAL",
              "red": "FRANCISCO NEVARES",
              "redState": "SON",
              "blue": "JOSE MANUEL GONZALEZ",
              "blueState": "COL"
            }
          ]
        },
        {
          "id": "55-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "55-87",
              "number": 87,
              "group": "GENERAL",
              "red": "BIONGIL MEZA",
              "redState": "EMEX",
              "blue": "BRYAN OWEN ORTIZ",
              "blueState": "OAX"
            },
            {
              "id": "55-88",
              "number": 88,
              "group": "GENERAL",
              "red": "SANDRO GAEL HERNANDEZ",
              "redState": "EMEX",
              "blue": "JOSE MANUEL GONZALEZ",
              "blueState": "COL"
            },
            {
              "id": "55-89",
              "number": 89,
              "group": "GENERAL",
              "red": "FRANCISCO NEVARES",
              "redState": "SON",
              "blue": "CHRISTOPHER SANTOS",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "55-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "55-112",
              "number": 112,
              "group": "GENERAL",
              "red": "JOSE MANUEL GONZALEZ",
              "redState": "COL",
              "blue": "BIONGIL MEZA",
              "blueState": "EMEX"
            },
            {
              "id": "55-113",
              "number": 113,
              "group": "GENERAL",
              "red": "BRYAN OWEN ORTIZ",
              "redState": "OAX",
              "blue": "FRANCISCO NEVARES",
              "blueState": "SON"
            },
            {
              "id": "55-114",
              "number": 114,
              "group": "GENERAL",
              "red": "SANDRO GAEL HERNANDEZ",
              "redState": "EMEX",
              "blue": "CHRISTOPHER SANTOS",
              "blueState": "EMEX"
            }
          ]
        }
      ]
    },
    {
      "id": "60",
      "name": "60 kg Ligero",
      "shortName": "60 kg",
      "divisionTitle": "LIGERO · 60 KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 6,
      "totalBouts": 15,
      "boutsPerAthlete": "5 peleas",
      "combatDaysSummary": "Sáb 12, Dom 13, Lun 14, Mié 16, Jue 17",
      "restDaysSummary": "Mar 15",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "MIGUEL ANGEL MORALES",
              "state": "SIN"
            },
            {
              "name": "OMAR SOTO",
              "state": "CHIH"
            },
            {
              "name": "HAROLD SANTOS",
              "state": "EMEX"
            },
            {
              "name": "BRYAN MENDOZA",
              "state": "BC"
            },
            {
              "name": "MARIO A. MELENDEZ",
              "state": "QROO"
            },
            {
              "name": "ANGEL VARGAS",
              "state": "HGO"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "60-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "60-1",
              "number": 1,
              "group": "GENERAL",
              "red": "MIGUEL ANGEL MORALES",
              "redState": "SIN",
              "blue": "OMAR SOTO",
              "blueState": "CHIH"
            },
            {
              "id": "60-2",
              "number": 2,
              "group": "GENERAL",
              "red": "HAROLD SANTOS",
              "redState": "EMEX",
              "blue": "BRYAN MENDOZA",
              "blueState": "BC"
            },
            {
              "id": "60-3",
              "number": 3,
              "group": "GENERAL",
              "red": "MARIO A. MELENDEZ",
              "redState": "QROO",
              "blue": "ANGEL VARGAS",
              "blueState": "HGO"
            }
          ]
        },
        {
          "id": "60-J2",
          "number": 2,
          "title": "JORNADA 2 · Domingo 13 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-13",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "60-40",
              "number": 40,
              "group": "GENERAL",
              "red": "BRYAN MENDOZA",
              "redState": "BC",
              "blue": "MIGUEL ANGEL MORALES",
              "blueState": "SIN"
            },
            {
              "id": "60-41",
              "number": 41,
              "group": "GENERAL",
              "red": "OMAR SOTO",
              "redState": "CHIH",
              "blue": "ANGEL VARGAS",
              "blueState": "HGO"
            },
            {
              "id": "60-42",
              "number": 42,
              "group": "GENERAL",
              "red": "MARIO A. MELENDEZ",
              "redState": "QROO",
              "blue": "HAROLD SANTOS",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "60-J3",
          "number": 3,
          "title": "JORNADA 3 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "60-48",
              "number": 48,
              "group": "GENERAL",
              "red": "ANGEL VARGAS",
              "redState": "HGO",
              "blue": "MIGUEL ANGEL MORALES",
              "blueState": "SIN"
            },
            {
              "id": "60-49",
              "number": 49,
              "group": "GENERAL",
              "red": "BRYAN MENDOZA",
              "redState": "BC",
              "blue": "MARIO A. MELENDEZ",
              "blueState": "QROO"
            },
            {
              "id": "60-50",
              "number": 50,
              "group": "GENERAL",
              "red": "OMAR SOTO",
              "redState": "CHIH",
              "blue": "HAROLD SANTOS",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "60-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "60-92",
              "number": 92,
              "group": "GENERAL",
              "red": "MIGUEL ANGEL MORALES",
              "redState": "SIN",
              "blue": "MARIO A. MELENDEZ",
              "blueState": "QROO"
            },
            {
              "id": "60-93",
              "number": 93,
              "group": "GENERAL",
              "red": "ANGEL VARGAS",
              "redState": "HGO",
              "blue": "HAROLD SANTOS",
              "blueState": "EMEX"
            },
            {
              "id": "60-94",
              "number": 94,
              "group": "GENERAL",
              "red": "OMAR SOTO",
              "redState": "CHIH",
              "blue": "BRYAN MENDOZA",
              "blueState": "BC"
            }
          ]
        },
        {
          "id": "60-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "60-118",
              "number": 118,
              "group": "GENERAL",
              "red": "HAROLD SANTOS",
              "redState": "EMEX",
              "blue": "MIGUEL ANGEL MORALES",
              "blueState": "SIN"
            },
            {
              "id": "60-119",
              "number": 119,
              "group": "GENERAL",
              "red": "MARIO A. MELENDEZ",
              "redState": "QROO",
              "blue": "OMAR SOTO",
              "blueState": "CHIH"
            },
            {
              "id": "60-120",
              "number": 120,
              "group": "GENERAL",
              "red": "ANGEL VARGAS",
              "redState": "HGO",
              "blue": "BRYAN MENDOZA",
              "blueState": "BC"
            }
          ]
        }
      ]
    },
    {
      "id": "65",
      "name": "65 kg Welter",
      "shortName": "65 kg",
      "divisionTitle": "WELTER · 65 KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 4,
      "totalBouts": 6,
      "boutsPerAthlete": "3 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mié 16",
      "restDaysSummary": "Dom 13, Mar 15",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "JOSE ANGEL OSOÑOS",
              "state": "EMEX"
            },
            {
              "name": "VLADIMIR SALAZAR",
              "state": "SON"
            },
            {
              "name": "LUIS VELASQUEZ",
              "state": "CDMX"
            },
            {
              "name": "ADRIAN HUMBERTO QUINTANA",
              "state": "CHIH"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "65-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "65-19",
              "number": 19,
              "group": "GENERAL",
              "red": "JOSE ANGEL OSOÑOS",
              "redState": "EMEX",
              "blue": "VLADIMIR SALAZAR",
              "blueState": "SON"
            },
            {
              "id": "65-20",
              "number": 20,
              "group": "GENERAL",
              "red": "LUIS VELASQUEZ",
              "redState": "CDMX",
              "blue": "ADRIAN HUMBERTO QUINTANA",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "65-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "65-53",
              "number": 53,
              "group": "GENERAL",
              "red": "ADRIAN HUMBERTO QUINTANA",
              "redState": "CHIH",
              "blue": "JOSE ANGEL OSOÑOS",
              "blueState": "EMEX"
            },
            {
              "id": "65-54",
              "number": 54,
              "group": "GENERAL",
              "red": "VLADIMIR SALAZAR",
              "redState": "SON",
              "blue": "LUIS VELASQUEZ",
              "blueState": "CDMX"
            }
          ]
        },
        {
          "id": "65-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "65-98",
              "number": 98,
              "group": "GENERAL",
              "red": "JOSE ANGEL OSOÑOS",
              "redState": "EMEX",
              "blue": "LUIS VELASQUEZ",
              "blueState": "CDMX"
            },
            {
              "id": "65-99",
              "number": 99,
              "group": "GENERAL",
              "red": "VLADIMIR SALAZAR",
              "redState": "SON",
              "blue": "ADRIAN HUMBERTO QUINTANA",
              "blueState": "CHIH"
            }
          ]
        }
      ]
    },
    {
      "id": "70",
      "name": "70 kg Medio Ligero",
      "shortName": "70 kg",
      "divisionTitle": "MEDIO LIGERO · 70 KG (GRUPOS A Y B + FINALES)",
      "gender": "Varonil",
      "system": "2 Grupos + Finales",
      "format": "groups-playoff",
      "boxerCount": 7,
      "totalBouts": 12,
      "boutsPerAthlete": "2-3 grp + Finales",
      "combatDaysSummary": "Sáb 12, Dom 13, Lun 14, Mar 15, Jue 17",
      "restDaysSummary": "Mié 16",
      "groups": [
        {
          "id": "A",
          "name": "Grupo A",
          "boxers": [
            {
              "name": "HUGO VALENTIN PADILLA",
              "state": "SIN"
            },
            {
              "name": "JORGE CARREÑO",
              "state": "EMEX"
            },
            {
              "name": "JORGE LUIS GARCIA",
              "state": "BC"
            }
          ]
        },
        {
          "id": "B",
          "name": "Grupo B",
          "boxers": [
            {
              "name": "MIGUEL DIAZ",
              "state": "PUE"
            },
            {
              "name": "MARCO FUERTE",
              "state": "EMEX"
            },
            {
              "name": "GUILLERMO CANDFIELD",
              "state": "NL"
            },
            {
              "name": "ANGEL DAVID LOPEZ",
              "state": "SIN"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "70-J1",
          "number": 1,
          "title": "JORNADA 1 (GRUPOS) · Sábado 12 de Diciembre (12:00 hrs)",
          "dayId": "2026-12-12",
          "session": "12:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "JORGE LUIS GARCIA (BC) · Grupo A",
          "bouts": [
            {
              "id": "70-4",
              "number": 4,
              "group": "A",
              "red": "HUGO VALENTIN PADILLA",
              "redState": "SIN",
              "blue": "JORGE CARREÑO",
              "blueState": "EMEX"
            },
            {
              "id": "70-5",
              "number": 5,
              "group": "B",
              "red": "MIGUEL DIAZ",
              "redState": "PUE",
              "blue": "MARCO FUERTE",
              "blueState": "EMEX"
            },
            {
              "id": "70-6",
              "number": 6,
              "group": "B",
              "red": "GUILLERMO CANDFIELD",
              "redState": "NL",
              "blue": "ANGEL DAVID LOPEZ",
              "blueState": "SIN"
            }
          ]
        },
        {
          "id": "70-J2",
          "number": 2,
          "title": "JORNADA 2 (GRUPOS) · Domingo 13 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-13",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "JORGE CARREÑO (EMEX) · Grupo A",
          "bouts": [
            {
              "id": "70-43",
              "number": 43,
              "group": "A",
              "red": "JORGE LUIS GARCIA",
              "redState": "BC",
              "blue": "HUGO VALENTIN PADILLA",
              "blueState": "SIN"
            },
            {
              "id": "70-44",
              "number": 44,
              "group": "B",
              "red": "ANGEL DAVID LOPEZ",
              "redState": "SIN",
              "blue": "MIGUEL DIAZ",
              "blueState": "PUE"
            },
            {
              "id": "70-45",
              "number": 45,
              "group": "B",
              "red": "MARCO FUERTE",
              "redState": "EMEX",
              "blue": "GUILLERMO CANDFIELD",
              "blueState": "NL"
            }
          ]
        },
        {
          "id": "70-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE DE GRUPOS) · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "Define clasificados a Semifinales",
          "isClosing": false,
          "resting": "HUGO VALENTIN PADILLA (SIN) · Grupo A",
          "bouts": [
            {
              "id": "70-57",
              "number": 57,
              "group": "A",
              "red": "JORGE CARREÑO",
              "redState": "EMEX",
              "blue": "JORGE LUIS GARCIA",
              "blueState": "BC"
            },
            {
              "id": "70-58",
              "number": 58,
              "group": "B",
              "red": "MIGUEL DIAZ",
              "redState": "PUE",
              "blue": "GUILLERMO CANDFIELD",
              "blueState": "NL"
            },
            {
              "id": "70-59",
              "number": 59,
              "group": "B",
              "red": "MARCO FUERTE",
              "redState": "EMEX",
              "blue": "ANGEL DAVID LOPEZ",
              "blueState": "SIN"
            }
          ]
        },
        {
          "id": "70-SF",
          "number": 4,
          "title": "FASE FINAL · SEMIFINALES (Martes 15 de Diciembre · 15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "Descansa Mié 16",
          "isPlayoff": true,
          "isClosing": false,
          "resting": null,
          "bouts": [
            {
              "id": "70-SF1",
              "number": 76,
              "phaseLabel": "Semifinal 1 · #76",
              "group": "PLAYOFF",
              "redPlaceholder": "1.º Lugar Grupo A",
              "bluePlaceholder": "2.º Lugar Grupo B",
              "redSource": {
                "type": "groupRank",
                "group": "A",
                "rank": 1
              },
              "blueSource": {
                "type": "groupRank",
                "group": "B",
                "rank": 2
              }
            },
            {
              "id": "70-SF2",
              "number": 77,
              "phaseLabel": "Semifinal 2 · #77",
              "group": "PLAYOFF",
              "isBye": true,
              "byeNote": "En el Grupo A solo se presentó Jorge Carreño; el 1.º del Grupo B no pelea en semifinales y avanza directo a la Gran Final.",
              "redPlaceholder": "1.º Lugar Grupo B",
              "bluePlaceholder": "Sin rival (Grupo A)",
              "redSource": {
                "type": "groupRank",
                "group": "B",
                "rank": 1
              },
              "blueSource": {
                "type": "bye",
                "label": "Sin rival (Grupo A)"
              }
            }
          ]
        },
        {
          "id": "70-F",
          "number": 5,
          "title": "FASE FINAL · GRAN FINAL (Jueves 17 de Diciembre · 13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Gran Cierre",
          "isPlayoff": true,
          "isClosing": true,
          "resting": null,
          "bouts": [
            {
              "id": "70-FINAL",
              "number": 123,
              "phaseLabel": "Gran Final · #123",
              "group": "PLAYOFF",
              "redPlaceholder": "Ganador Semifinal 1",
              "bluePlaceholder": "1.º Lugar Grupo B (Pase directo)",
              "redSource": {
                "type": "boutWinner",
                "boutId": "70-SF1"
              },
              "blueSource": {
                "type": "boutWinner",
                "boutId": "70-SF2"
              }
            }
          ]
        }
      ]
    },
    {
      "id": "80",
      "name": "80 kg Semipesado",
      "shortName": "80 kg",
      "divisionTitle": "SEMIPESADO · 80 KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 5,
      "totalBouts": 10,
      "boutsPerAthlete": "4 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Dom 13",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "HECTOR ALBERTO SANTANA",
              "state": "CHIH"
            },
            {
              "name": "ABUNDIO TERAN",
              "state": "GTO"
            },
            {
              "name": "GERARDO TREVIÑO SOLIS",
              "state": "NL"
            },
            {
              "name": "EMILIANO REDUCINDO",
              "state": "BCS"
            },
            {
              "name": "BRANDON FERNANDEZ",
              "state": "DGO"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "80-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "BRANDON FERNANDEZ (DGO)",
          "bouts": [
            {
              "id": "80-21",
              "number": 21,
              "group": "GENERAL",
              "red": "HECTOR ALBERTO SANTANA",
              "redState": "CHIH",
              "blue": "ABUNDIO TERAN",
              "blueState": "GTO"
            },
            {
              "id": "80-22",
              "number": 22,
              "group": "GENERAL",
              "red": "GERARDO TREVIÑO SOLIS",
              "redState": "NL",
              "blue": "EMILIANO REDUCINDO",
              "blueState": "BCS"
            }
          ]
        },
        {
          "id": "80-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "ABUNDIO TERAN (GTO)",
          "bouts": [
            {
              "id": "80-62",
              "number": 62,
              "group": "GENERAL",
              "red": "EMILIANO REDUCINDO",
              "redState": "BCS",
              "blue": "BRANDON FERNANDEZ",
              "blueState": "DGO"
            },
            {
              "id": "80-63",
              "number": 63,
              "group": "GENERAL",
              "red": "GERARDO TREVIÑO SOLIS",
              "redState": "NL",
              "blue": "HECTOR ALBERTO SANTANA",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "80-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "EMILIANO REDUCINDO (BCS)",
          "bouts": [
            {
              "id": "80-80",
              "number": 80,
              "group": "GENERAL",
              "red": "ABUNDIO TERAN",
              "redState": "GTO",
              "blue": "GERARDO TREVIÑO SOLIS",
              "blueState": "NL"
            },
            {
              "id": "80-81",
              "number": 81,
              "group": "GENERAL",
              "red": "BRANDON FERNANDEZ",
              "redState": "DGO",
              "blue": "HECTOR ALBERTO SANTANA",
              "blueState": "CHIH"
            }
          ]
        },
        {
          "id": "80-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "GERARDO TREVIÑO SOLIS (NL)",
          "bouts": [
            {
              "id": "80-102",
              "number": 102,
              "group": "GENERAL",
              "red": "HECTOR ALBERTO SANTANA",
              "redState": "CHIH",
              "blue": "EMILIANO REDUCINDO",
              "blueState": "BCS"
            },
            {
              "id": "80-103",
              "number": 103,
              "group": "GENERAL",
              "red": "BRANDON FERNANDEZ",
              "redState": "DGO",
              "blue": "ABUNDIO TERAN",
              "blueState": "GTO"
            }
          ]
        },
        {
          "id": "80-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": "HECTOR ALBERTO SANTANA (CHIH)",
          "bouts": [
            {
              "id": "80-126",
              "number": 126,
              "group": "GENERAL",
              "red": "BRANDON FERNANDEZ",
              "redState": "DGO",
              "blue": "GERARDO TREVIÑO SOLIS",
              "blueState": "NL"
            },
            {
              "id": "80-127",
              "number": 127,
              "group": "GENERAL",
              "red": "EMILIANO REDUCINDO",
              "redState": "BCS",
              "blue": "ABUNDIO TERAN",
              "blueState": "GTO"
            }
          ]
        }
      ]
    },
    {
      "id": "90",
      "name": "90 kg Pesado",
      "shortName": "90 kg",
      "divisionTitle": "PESADO · 90 KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 5,
      "totalBouts": 10,
      "boutsPerAthlete": "4 peleas",
      "combatDaysSummary": "Sáb 12, Lun 14, Mar 15, Mié 16, Jue 17",
      "restDaysSummary": "Dom 13",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "AXEL EFRAIN MORALES",
              "state": "OAX"
            },
            {
              "name": "CARLOS ANTONIO RODRIGUEZ",
              "state": "JAL"
            },
            {
              "name": "VICTOR ANAYA",
              "state": "PUE"
            },
            {
              "name": "EDGAR LOPEZ",
              "state": "SON"
            },
            {
              "name": "JESUS TALAMANTES",
              "state": "COAH"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "90-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "JESUS TALAMANTES (COAH)",
          "bouts": [
            {
              "id": "90-23",
              "number": 23,
              "group": "GENERAL",
              "red": "AXEL EFRAIN MORALES",
              "redState": "OAX",
              "blue": "CARLOS ANTONIO RODRIGUEZ",
              "blueState": "JAL"
            },
            {
              "id": "90-24",
              "number": 24,
              "group": "GENERAL",
              "red": "VICTOR ANAYA",
              "redState": "PUE",
              "blue": "EDGAR LOPEZ",
              "blueState": "SON"
            }
          ]
        },
        {
          "id": "90-J2",
          "number": 2,
          "title": "JORNADA 2 · Lunes 14 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-14",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "CARLOS ANTONIO RODRIGUEZ (JAL)",
          "bouts": [
            {
              "id": "90-66",
              "number": 66,
              "group": "GENERAL",
              "red": "EDGAR LOPEZ",
              "redState": "SON",
              "blue": "JESUS TALAMANTES",
              "blueState": "COAH"
            },
            {
              "id": "90-67",
              "number": 67,
              "group": "GENERAL",
              "red": "VICTOR ANAYA",
              "redState": "PUE",
              "blue": "AXEL EFRAIN MORALES",
              "blueState": "OAX"
            }
          ]
        },
        {
          "id": "90-J3",
          "number": 3,
          "title": "JORNADA 3 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "EDGAR LOPEZ (SON)",
          "bouts": [
            {
              "id": "90-82",
              "number": 82,
              "group": "GENERAL",
              "red": "CARLOS ANTONIO RODRIGUEZ",
              "redState": "JAL",
              "blue": "VICTOR ANAYA",
              "blueState": "PUE"
            },
            {
              "id": "90-83",
              "number": 83,
              "group": "GENERAL",
              "red": "JESUS TALAMANTES",
              "redState": "COAH",
              "blue": "AXEL EFRAIN MORALES",
              "blueState": "OAX"
            }
          ]
        },
        {
          "id": "90-J4",
          "number": 4,
          "title": "JORNADA 4 · Miércoles 16 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-16",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "VICTOR ANAYA (PUE)",
          "bouts": [
            {
              "id": "90-106",
              "number": 106,
              "group": "GENERAL",
              "red": "AXEL EFRAIN MORALES",
              "redState": "OAX",
              "blue": "EDGAR LOPEZ",
              "blueState": "SON"
            },
            {
              "id": "90-107",
              "number": 107,
              "group": "GENERAL",
              "red": "JESUS TALAMANTES",
              "redState": "COAH",
              "blue": "CARLOS ANTONIO RODRIGUEZ",
              "blueState": "JAL"
            }
          ]
        },
        {
          "id": "90-J5",
          "number": 5,
          "title": "JORNADA 5 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": "AXEL EFRAIN MORALES (OAX)",
          "bouts": [
            {
              "id": "90-128",
              "number": 128,
              "group": "GENERAL",
              "red": "JESUS TALAMANTES",
              "redState": "COAH",
              "blue": "VICTOR ANAYA",
              "blueState": "PUE"
            },
            {
              "id": "90-129",
              "number": 129,
              "group": "GENERAL",
              "red": "EDGAR LOPEZ",
              "redState": "SON",
              "blue": "CARLOS ANTONIO RODRIGUEZ",
              "blueState": "JAL"
            }
          ]
        }
      ]
    },
    {
      "id": "90+",
      "name": "90+ kg Super Pesado",
      "shortName": "90+ kg",
      "divisionTitle": "SUPER PESADO · 90+ KG",
      "gender": "Varonil",
      "system": "Todos contra todos",
      "format": "round-robin",
      "boxerCount": 3,
      "totalBouts": 3,
      "boutsPerAthlete": "2 peleas",
      "combatDaysSummary": "Sáb 12, Mar 15, Jue 17",
      "restDaysSummary": "Dom 13, Lun 14, Mié 16",
      "groups": [
        {
          "id": "GENERAL",
          "name": "Tabla General de Posiciones",
          "boxers": [
            {
              "name": "CARLOS GOMEZ",
              "state": "CDMX"
            },
            {
              "name": "EDUARDO CONTRERAS",
              "state": "EMEX"
            },
            {
              "name": "JAVIER CRUZ",
              "state": "HGO"
            }
          ]
        }
      ],
      "jornadas": [
        {
          "id": "90+-J1",
          "number": 1,
          "title": "JORNADA 1 · Sábado 12 de Diciembre (17:00 hrs)",
          "dayId": "2026-12-12",
          "session": "17:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "JAVIER CRUZ (HGO)",
          "bouts": [
            {
              "id": "90+-25",
              "number": 25,
              "group": "GENERAL",
              "red": "CARLOS GOMEZ",
              "redState": "CDMX",
              "blue": "EDUARDO CONTRERAS",
              "blueState": "EMEX"
            }
          ]
        },
        {
          "id": "90+-J2",
          "number": 2,
          "title": "JORNADA 2 · Martes 15 de Diciembre (15:00 hrs)",
          "dayId": "2026-12-15",
          "session": "15:00 hrs",
          "note": "",
          "isClosing": false,
          "resting": "EDUARDO CONTRERAS (EMEX)",
          "bouts": [
            {
              "id": "90+-84",
              "number": 84,
              "group": "GENERAL",
              "red": "JAVIER CRUZ",
              "redState": "HGO",
              "blue": "CARLOS GOMEZ",
              "blueState": "CDMX"
            }
          ]
        },
        {
          "id": "90+-J3",
          "number": 3,
          "title": "JORNADA 3 (CIERRE) · Jueves 17 de Diciembre (13:00 hrs)",
          "dayId": "2026-12-17",
          "session": "13:00 hrs",
          "note": "Cierre de categoría",
          "isClosing": true,
          "resting": "CARLOS GOMEZ (CDMX)",
          "bouts": [
            {
              "id": "90+-130",
              "number": 130,
              "group": "GENERAL",
              "red": "EDUARDO CONTRERAS",
              "redState": "EMEX",
              "blue": "JAVIER CRUZ",
              "blueState": "HGO"
            }
          ]
        }
      ]
    }
  ];

  global.TOURNAMENT_DATA = {
    TOURNAMENT_META,
    COMPETITION_DAYS,
    DECISION_METHODS,
    DIVISIONS
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.TOURNAMENT_DATA;
  }
})(typeof window !== 'undefined' ? window : globalThis);
