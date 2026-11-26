window.DayPerceptionSettings = {
  "enabled": true,
  "scenes": [
    {
      "enabled": true,
      "id": "july-start",
      "mode": "single-interpretation",
      "profile": "trail",
      "title": "16 июля. Начало пути",
      "documentaryId": "field-walk",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "16 июля. Начало пути",
        "sceneId": "field"
      },
      "display": {
        "placement": "episode",
        "width": 1200,
        "height": 1600
      },
      "spread": {
        "enabled": true,
        "composition": "july-path",
        "motif": "pearl-clouds",
        "date": "16 июля 2026",
        "headerFirst": true,
        "initialVersion": "original",
        "transition": "perception",
        "palette": {
          "paper": "#efeee5",
          "ink": "#293938",
          "muted": "#51605b",
          "environment": "#e1e6dd",
          "river": "#24463f",
          "line": "#91aaa3",
          "pearl": "#f4f0e6"
        },
        "text": {
          "level": 3,
          "heading": "16 июля. Начало пути",
          "nextHeading": "Бесконечный рендер природы"
        }
      },
      "perception": {
        "profile": "july-path",
        "palette": {
          "left": "#dce6de",
          "sheet": "#f1f0e6",
          "edge": "#91b6af"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v1:july-path",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/trail/nachalo-puti.png?v=e4faa68358a3",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Художественная интерпретация воспоминания о прогулке по тропе",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "nature-render",
      "mode": "single-interpretation",
      "profile": "field",
      "title": "Бесконечный рендер природы",
      "documentaryId": "field-horizon",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Бесконечный рендер природы",
        "sceneId": "trail"
      },
      "display": {
        "placement": "episode",
        "width": 1200,
        "height": 1600
      },
      "spread": {
        "enabled": true,
        "composition": "render-sky",
        "motif": "cloud-terraces",
        "date": "16 июля 2026",
        "headerFirst": true,
        "initialVersion": "original",
        "transition": "perception",
        "palette": {
          "paper": "#efeee5",
          "ink": "#293938",
          "muted": "#51605b",
          "environment": "#e1e6dd",
          "river": "#24463f",
          "line": "#91aaa3",
          "pearl": "#f4f0e6"
        },
        "text": {
          "level": 3,
          "heading": "Бесконечный рендер природы",
          "nextHeading": "Потерянный под Миши"
        }
      },
      "perception": {
        "profile": "render-sky",
        "palette": {
          "left": "#dce2df",
          "sheet": "#eef0eb",
          "edge": "#98abae"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v1:render-sky",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/nature-render/culmination.jpg?v=8ec1a3bfad79",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Иридентное небо над неподвижным ландшафтом — художественная интерпретация",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "observer-memory",
      "mode": "documentary-views",
      "profile": "portrait",
      "title": "Точка наблюдателя",
      "documentaryId": "field-portrait",
      "documentaryLabel": "Документальный снимок — 16 июля 2026 года",
      "switchMs": 450,
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Точка наблюдателя",
        "sceneId": "portrait"
      },
      "display": {
        "placement": "episode",
        "width": 960,
        "height": 1280
      },
      "spread": {
        "enabled": true,
        "composition": "observer-horizon",
        "motif": "open-horizon",
        "date": "16 июля 2026",
        "initialVersion": "documentary",
        "transition": "quiet-horizon",
        "palette": {
          "paper": "#eeeee5",
          "ink": "#293b3c",
          "muted": "#4b605d",
          "environment": "#dce4df",
          "sky": "#cbd9dd",
          "line": "#748f8b",
          "pearl": "#f3f2e9"
        },
        "text": {
          "level": 3,
          "heading": "Точка наблюдателя",
          "nextHeading": "Плотина"
        }
      },
      "views": [
        {
          "photoId": "field-portrait",
          "label": "Первый взгляд",
          "alt": "Человек в тёмной одежде сидит в траве с поднятыми коленями; корпус обращён к камере, взгляд — влево. За спиной поле и облака."
        },
        {
          "photoId": "field-portrait-side",
          "label": "Другой ракурс",
          "alt": "Тот же человек сидит в траве, повернув голову вправо; за спиной широкое поле и облачное небо."
        }
      ]
    },
    {
      "enabled": true,
      "id": "dam-memory",
      "mode": "single-interpretation",
      "profile": "water",
      "title": "Плотина",
      "documentaryId": "dam",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Плотина",
        "sceneId": "dam"
      },
      "display": {
        "placement": "photo",
        "width": 1200,
        "height": 1600
      },
      "motion": {
        "reduced": "instant"
      },
      "spread": {
        "enabled": true,
        "composition": "dam-depth",
        "motif": "receding-bays",
        "date": "16 июля 2026",
        "headerFirst": true,
        "headerOrder": "date-title",
        "initialVersion": "original",
        "transition": "quiet-entry",
        "palette": {
          "paper": "#efeee5",
          "ink": "#293938",
          "muted": "#51605b",
          "environment": "#293d40",
          "river": "#24463f",
          "line": "#a5c2bd",
          "pearl": "#c6d3c7"
        },
        "text": {
          "level": 3,
          "heading": "Плотина",
          "nextHeading": "Деревня, бараны и аист"
        }
      },
      "perception": {
        "profile": "dam-depth",
        "palette": {
          "left": "#254740",
          "sheet": "#e9eee6",
          "edge": "#719c90"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v1:dam-depth",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/dam/beskonechnaya-plotina.png?v=67a4bec78f09",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Художественная интерпретация воспоминания о плотине",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "water-memory",
      "mode": "single-interpretation",
      "profile": "riverside",
      "title": "Возле воды",
      "documentaryId": "riverside-sitting",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "companionIds": [
        "riverside-group"
      ],
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Плотина",
        "sceneId": "water"
      },
      "display": {
        "placement": "episode",
        "width": 1086,
        "height": 1448,
        "frameRatio": 0.75
      },
      "perception": {
        "profile": "river-pause",
        "palette": {
          "left": "#284741",
          "sheet": "#ebf0e6",
          "edge": "#91aaa3"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v2:river-pause",
        "envelope": "episode",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/2026-07-16/иридесцентный_берег_под_слоистыми_облаками.png?v=1e48a3da075d",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Возле воды — художественная интерпретация воспоминания",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "village-memory",
      "mode": "single-interpretation",
      "profile": "field",
      "title": "Деревня, бараны и аист",
      "documentaryId": "goats",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Деревня, бараны и аист",
        "sceneId": "village"
      },
      "display": {
        "placement": "episode",
        "width": 1086,
        "height": 1448,
        "frameRatio": 0.75
      },
      "spread": {
        "enabled": true,
        "composition": "village-margin",
        "motif": "field-notes",
        "date": "16 июля 2026",
        "headerFirst": true,
        "initialVersion": "original",
        "transition": "perception",
        "palette": {
          "paper": "#efeee5",
          "ink": "#293938",
          "muted": "#51605b",
          "environment": "#e1e6dd",
          "river": "#24463f",
          "line": "#91aaa3",
          "pearl": "#f4f0e6"
        },
        "text": {
          "level": 3,
          "heading": "Деревня, бараны и аист",
          "nextHeading": "Брат Никиты"
        }
      },
      "perception": {
        "profile": "village-margin",
        "palette": {
          "left": "#e2e8d6",
          "sheet": "#f0eddf",
          "edge": "#9ba989"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v2:village-margin",
        "envelope": "episode",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/2026-07-16/радужная_пастораль_в_опаловом_сиянии.png?v=7bcaf706fb16",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Деревня, бараны и аист — художественная интерпретация воспоминания",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "stork-memory",
      "mode": "single-interpretation",
      "profile": "field",
      "title": "Аист",
      "documentaryId": "stork",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Деревня, бараны и аист",
        "sceneId": "stork"
      },
      "display": {
        "placement": "episode",
        "width": 1086,
        "height": 1448,
        "frameRatio": 0.75
      },
      "perception": {
        "profile": "stork-sky",
        "palette": {
          "left": "#dce3e6",
          "sheet": "#efeee5",
          "edge": "#a59db4"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v2:stork-sky",
        "envelope": "episode",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "images": {
        "artistic": {
          "src": "assets/artistic/2026-07-16/ирисовый_страж_над_облачным_вихрем.png?v=8d3349c826c3",
          "label": "Художественная интерпретация воспоминания",
          "alt": "Аист — художественная интерпретация воспоминания",
          "width": 1086,
          "height": 1448
        }
      }
    },
    {
      "enabled": true,
      "id": "last-day-memory",
      "mode": "paired-interpretation",
      "profile": "field",
      "title": "Последний и первый день на Земле",
      "documentaryId": "open-field",
      "documentaryLabel": "Документальный оригинал — 16 июля 2026 года",
      "episode": {
        "chapterId": "chapter-6",
        "heading": "Последний и первый день на Земле",
        "sceneId": "last-day"
      },
      "display": {
        "placement": "episode",
        "width": 720,
        "height": 1280
      },
      "spread": {
        "enabled": true,
        "composition": "evening-field",
        "motif": "quiet-horizon",
        "date": "16 июля 2026",
        "headerFirst": true,
        "initialVersion": "original",
        "transition": "perception",
        "palette": {
          "paper": "#efeee5",
          "ink": "#293938",
          "muted": "#51605b",
          "environment": "#e1e6dd",
          "river": "#24463f",
          "line": "#91aaa3",
          "pearl": "#f4f0e6"
        },
        "text": {
          "level": 3,
          "heading": "Последний и первый день на Земле",
          "nextHeading": "17 июля. Первая прогулка вдвоём"
        }
      },
      "perception": {
        "profile": "evening-field",
        "palette": {
          "left": "#e6e8d9",
          "sheet": "#f2ecdf",
          "edge": "#b4b49a"
        },
        "layers": [
          "full-spread-wave"
        ],
        "durationMs": 600,
        "hasArtisticImage": true,
        "initial": "original",
        "storageKey": "v-polyah:perception:v1:evening-field",
        "mobile": {
          "composition": "heading-photo-controls-text",
          "motion": "opacity"
        }
      },
      "pairs": [
        {
          "documentaryId": "open-field",
          "artistic": {
            "src": "assets/artistic/last-day/open-field.png?v=fb36c91c904b",
            "label": "Художественная интерпретация воспоминания",
            "alt": "Поле с тропинкой и иридесцентными облачными слоями — художественная интерпретация",
            "width": 941,
            "height": 1672
          }
        },
        {
          "documentaryId": "field-horizon",
          "artistic": {
            "src": "assets/artistic/last-day/field-horizon.png?v=24ee4e29113c",
            "label": "Художественная интерпретация воспоминания",
            "alt": "Открытое поле и многослойное небо — художественная интерпретация",
            "width": 1086,
            "height": 1448
          }
        }
      ]
    }
  ]
};
