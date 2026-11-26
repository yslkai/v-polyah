// One editorial source for titles and atmosphere. No literary text is changed.
// Empty primaryTitle is intentional: the author has not named chapter VI yet.
window.BookSettings = {
  transitionMs: 760,
  defaultTheme: "book",
  palettes: {
    book: {
      edge: "#202622", core: "#454c3e", light: "rgba(191,176,122,.08)",
      paper: "#f2ecdf", ink: "#3f443b", muted: "#626759", accent: "#536044",
      warm: "#89724d", sky: "rgba(143,171,170,0)", glow: 0,
      texture: .24, shadow: .5, fold: .29,
      shadowTint: "13,18,13", edgeTone: "#b8ad95", patina: "rgba(154,125,72,.1)",
      lightX: "40%", lightY: "18%", vignette: .34, turnDuration: 760, bend: .65
    },
    "early-memory": { edge: "#25271c", core: "#514a35", paper: "#f5ecd8", accent: "#78613c", light: "rgba(220,190,115,.19)", shadow: .45, texture: .28, edgeTone: "#b7a17a", turnDuration: 790 },
    "amber-company": { edge: "#29271b", core: "#554329", paper: "#f3e5ca", accent: "#805c32", light: "rgba(208,160,77,.18)", shadow: .49, lightX: "35%", edgeTone: "#b09a70", turnDuration: 720, bend: .85 },
    "summer-memory": { edge: "#202c22", core: "#4d542e", paper: "#f4ecd4", accent: "#62663a", warm: "#98723d", light: "rgba(216,185,103,.18)", texture: .21, lightX: "66%", lightY: "14%", edgeTone: "#b8ac7d", turnDuration: 740 },
    "earth-ink": { edge: "#191f25", core: "#353e40", paper: "#eae5db", ink: "#3b3e3d", muted: "#62645e", accent: "#615952", light: "rgba(153,158,143,.1)", shadow: .61, shadowTint: "9,16,25", fold: .34, vignette: .43, edgeTone: "#a4a092", patina: "rgba(99,105,110,.08)", turnDuration: 810, bend: .5 },
    "sea-memory": { core: "#414b49", paper: "#f0eadf", accent: "#526766", light: "rgba(176,180,152,.1)", shadow: .48 },
    "graphite-year": { edge: "#181c29", core: "#303c4d", paper: "#e7e8e4", ink: "#373d47", muted: "#5b626c", accent: "#77545c", warm: "#917153", light: "rgba(129,148,179,.12)", sky: "rgba(142,94,113,.06)", shadow: .64, shadowTint: "8,13,30", texture: .21, fold: .34, lightX: "68%", vignette: .44, edgeTone: "#a3a5a6", patina: "rgba(97,109,137,.08)", turnDuration: 810, bend: .45 },
    "quiet-warmth": { edge: "#29282d", core: "#48434a", paper: "#eeebe3", ink: "#3e3d44", accent: "#76535b", warm: "#99734a", light: "rgba(182,153,119,.1)", shadow: .5 },
    "winter-26": { edge: "#18262f", core: "#304b57", paper: "#e7eeeb", ink: "#37454a", muted: "#5a6668", accent: "#526c75", light: "rgba(153,190,201,.14)", shadow: .59, shadowTint: "9,22,32", texture: .19, patina: "rgba(110,137,148,.07)", edgeTone: "#a3b1ae", lightX: "65%", turnDuration: 790 },
    "spring-26": { edge: "#292831", core: "#484345", paper: "#eee8df", ink: "#414447", muted: "#626562", accent: "#71656b", light: "rgba(193,173,139,.14)", sky: "rgba(129,162,177,.06)", shadow: .53, edgeTone: "#b4a69b" },
    "thaw-26": { edge: "#252c34", core: "#424b50", paper: "#ecebe4", ink: "#3d454a", muted: "#62656a", accent: "#70616c", light: "rgba(178,161,136,.12)", sky: "rgba(132,163,180,.08)", shadow: .56 },
    "quiet-26": {edge:"#30393a",core:"#424c50",paper:"#e6e5d9",ink:"#343d3a",accent:"#506051",muted:"#525d54"},
    "june-return": { edge: "#203025", core: "#3d5238", paper: "#eef1df", ink: "#3b493f", muted: "#5b6959", accent: "#596f4b", light: "rgba(183,202,141,.16)", shadow: .46, texture: .2, lightX: "37%", edgeTone: "#b1b58f", turnDuration: 740 },
    "july-light": { edge: "#253229", core: "#4c5937", paper: "#f2efdc", ink: "#3c493e", muted: "#5f6857", accent: "#526d50", light: "rgba(199,209,153,.14)", shadow: .44, texture: .19, lightX: "32%", turnDuration: 730 },
    "july-renewal": { edge: "#20332f", core: "#3d5751", paper: "#f0f2e5", ink: "#3b4942", muted: "#5d6a60", accent: "#4d6d64", light: "rgba(194,210,164,.14)", sky: "rgba(144,181,201,.12)", glow: .09, shadow: .43, texture: .18, edgeTone: "#a9bbb0", lightX: "42%", vignette: .29, turnDuration: 740, bend: .8 },
    "summer-calm": { edge: "#2b3021", core: "#4d5033", paper: "#f5ecd7", ink: "#41483b", muted: "#64694f", accent: "#5b6b42", light: "rgba(210,190,129,.16)", shadow: .45, texture: .22, lightX: "60%", turnDuration: 770 },
    "autumn-ink": { edge: "#292326", core: "#4b3f34", paper: "#f1e7d5", ink: "#42413f", muted: "#696257", accent: "#7b5b44", light: "rgba(195,155,103,.15)", shadow: .54, texture: .27, edgeTone: "#b39d81", turnDuration: 800 }
  },
  chapters: {
    "chapter-1": { theme: "early-memory" },
    "chapter-2": { theme: "amber-company" },
    "chapter-3": { theme: "summer-memory" },
    "chapter-4": {
      theme: "earth-ink",
      episodes: [{ from: { level: 2, text: "Август. Море с Семёном" },
        until: { level: 2, text: "22 августа. Пирсинг губы" }, theme: "sea-memory" }]
    },
    "chapter-5": {
      theme: "graphite-year",
      episodes: [{ from: { level: 3, text: "17 апреля. Встреча с Ксюшей и концерт" },
        until: { level: 2, text: "Май. Когда шесть дней могли превратиться в один" }, theme: "quiet-warmth" }]
    },
    "chapter-6": {
      primaryTitle: "По ту сторону себя",
      subtitle: "The Last Day On Earth",
      theme: "winter-26",
      transitions: [
        { at: { level: 2, text: "Февраль. Друзья по разуму" }, theme: "thaw-26" },
        { at: { level: 2, text: "Март. В тепле, в любви, в заботе" }, theme: "spring-26" },
        { at: { level: 2, text: "Апрель. То, что хотелось сохранить" }, theme: "quiet-26" },
        { at: { level: 2, text: "Июнь. Возвращение к жизни" }, theme: "june-return" },
        { at: { level: 2, text: "Июль. Природа рождается снова" }, theme: "july-light" },
        { at: { level: 3, text: "16 июля. Начало пути" }, theme: "july-renewal" },
        { at: { level: 2, text: "Август. Жизнь становится лучше" }, theme: "summer-calm" },
        { at: { level: 2, text: "Сентябрь. Смотреть на мир по-другому" }, theme: "autumn-ink" }
      ]
    }
  }
};
