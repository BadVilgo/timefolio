"use strict";
const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  view = $("#view"),
  tip = $("#tip");
const paths = {
  maps: "M2 3h7v6H2z M15 15h7v6h-7z M5 9v9h10 M12 15l3 3-3 3",
  time: "M3 5h10v3H3z M9 11h12v3H9z M5 17h9v3H5z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  stats: "M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z",
  plus: "M5 12h14M12 5v14",
  disk: "M4 13v6q0 2 2 2h12q2 0 2-2v-6 M12 3v12m-5-5 5 5 5-5",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.1",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  more: "M5 12h.2M12 12h.2M19 12h.2",
  heart:
    "M12 21 3.8 12.8C-1 7.7 5.6 1 10.5 5.5L12 7l1.5-1.5C18.4 1 25 7.7 20.2 12.8Z",
  money: "M12 2v20M17 7c-1-3-10-3-10 1 0 5 10 2 10 8 0 4-9 4-11 0",
  palm: "M10 21Q15 16 13 8M4 21h15M13 8Q9 0 3 6q6-1 10 2Q5 6 3 14q4-5 10-6Q14 1 21 4q-5 1-8 4 8-2 9 6-4-5-9-6Z",
  run: "M17 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 1 1 17 4ZM5 11l3-4 5 1 3 4h5M13 8l-3 6 5 2 1 6M10 14l-3 5H2",
  home: "M3 10l9-7 9 7v11h-7v-7h-4v7H3z",
  folder: "M3 5h7l3 3h8v12H3z",
  work: "M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0 M12 12v3",
  book: "M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
  tree: "M12 2l-7 9h3l-5 7h18l-5-7h3zM12 18v4",
  close: "M6 6l12 12M6 18 18 6",
  undo: "M9 5l-6 6 6 6M3 11h12q6 0 6 7",
  cal: "M3 5h18v16H3z M7 3v4M17 3v4M3 10h18",
};
const projectIcons = {
  folder: "Folder",
  home: "Dom",
  tree: "Drzewo",
  work: "Praca",
  book: "Książka",
  heart: "Serce",
  money: "Dolar",
  palm: "Palma",
  run: "Biegacz",
};
const ic = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k === "more" ? 3 : 1.8) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const palette = [
  "e5dfff 9980fa 5336ae",
  "ccf3e8 51c9aa 126952",
  "ffead0 f5ad57 915314",
  "dceaff 76a7fa 285ba7",
  "ffdfeb f284ae a33766",
  "d7f2fc 55bddc 1a6a87",
];
palette.push(
  "fff3bf e6ba32 846111",
  "ffe0df ed716c a03234",
  "eceef3 a7adba 4e5565",
);
function color(n) {
  let [b, e, f] = palette[n].split(" ");
  return "--bg:#" + b + ";--edge:#" + e + ";--fg:#" + f;
}
const MS = 86400000,
  day = (s) => Date.parse(s + "T00:00:00Z") / MS,
  iso = (d) => new Date(d * MS).toISOString().slice(0, 10),
  date = (d) => new Date(d * MS),
  first = day("1900-01-01"),
  last = day("9999-12-31");
function localDay() {
  let n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / MS;
}
let today = localDay();
const fmt = (d, y = false) =>
    date(d).toLocaleDateString("pl", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      ...(y ? { year: "numeric" } : {}),
    }),
  month = (d) =>
    date(d).toLocaleString("pl", { timeZone: "UTC", month: "long" }),
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  year = (d) => date(d).getUTCFullYear(),
  uid = () => crypto.randomUUID();
const titles = ["Oś czasu", "Projekty", "Przegląd", "Dzisiaj", "Mapy"],
  states = [
    "W trakcie",
    "Planowany",
    "Zakończony",
    "Oczekuje",
    "Wstrzymany",
    "Zablokowany",
    "Anulowany",
  ],
  scales = ["Dni", "Tygodnie", "Miesiące", "Lata", "Kwartały"];
let tab = 0,
  scale = 2,
  query = "",
  filter = "",
  collapsed = new Set(),
  historyStack = [],
  focus = today,
  offset = 0.69,
  drag = null;
const labels = [
  "Fioletowy",
  "Zielony",
  "Pomarańczowy",
  "Niebieski",
  "Różowy",
  "Turkusowy",
];
let data = [];
const get = (id) => data.find((p) => p.id === id),
  end = (p) => (p.derived ? p.until : null) ?? p.e ?? Math.max(today, p.s),
  status = (p) =>
    p.state ?? (p.s > today ? 1 : end(p) > today || p.e === null ? 0 : 2),
  range = (p) =>
    fmt(p.s, true) +
    " – " +
    (p.derived && p.until > today
      ? fmt(p.until, true)
      : p.e !== null
        ? fmt(p.e, true)
        : p.s > today
          ? "bez terminu"
          : "dziś"),
  activity = (p) => (p.log.length ? Math.max(...p.log.map((l) => l.d)) : p.s);
function options(arr, val) {
  return arr
    .map(
      (s, i) =>
        '<option value="' +
        i +
        '" ' +
        (i == val ? "selected" : "") +
        ">" +
        s +
        "</option>",
    )
    .join("");
}
$("#backup").innerHTML = ic("disk") + '<span class="wide">Kopia danych</span>';
$("#help").innerHTML = ic("help");
$("#add").innerHTML = ic("plus") + "Nowy projekt";
$("#add").onclick = () => edit();
function render() {
  applyLook();
  $("#axisOpts")?.remove();
  tree = buildTree(data);
  $("nav").innerHTML = titles
    .map(
      (t, i) =>
        '<button class="' +
        (tab === i ? "on" : "") +
        '" onclick="tab=' +
        i +
        ';render()">' +
        ic(["time", "list", "stats", "cal", "maps"][i]) +
        t +
        "</button>",
    )
    .join("");
  $("main").classList.toggle("mapMode", tab === 4);
  if (tab === 4) {
    rememberView();
    mapDesk.open();
    return;
  }
  $("main h1").textContent = [
    "Moje projekty",
    "Lista projektów",
    "Przegląd",
    "Dzisiaj",
  ][tab];
  $(".tag").textContent =
    tree.ordered.filter((p) => !p.parent && !p.bin).length +
    " " +
    (tree.ordered.filter((p) => !p.parent && !p.bin).length === 1
      ? "główny"
      : "głównych");
  $("main").classList.toggle("timeView", !tab);
  $(".tools").innerHTML =
    (!tab
      ? '<button onclick="go(today)">' +
        ic("cal") +
        'Dzisiaj</button><button class="plain" title="Wstecz" onclick="shiftView(-1)">' +
        ic("left") +
        '</button><button class="plain" title="Dalej" onclick="shiftView(1)">' +
        ic("right") +
        '</button><span class="range"></span>'
      : "") +
    '<div class="push"></div><div class="box">' +
    ic("search") +
    '<input type="search" placeholder="Szukaj" aria-label="Szukaj projektu" value="' +
    esc(query) +
    '" oninput="query=this.value;draw()"></div><select aria-label="Status" onchange="filter=this.value;draw()"><option value="">Wszystkie statusy</option>' +
    options(states, filter === "" ? -1 : filter) +
    "</select>" +
    (!tab
      ? '<select aria-label="Skala" onchange="scale=+this.value;settings.zoom=1;delete settings.fit;draw()">' +
        options(scales, scale) +
        "</select>"
      : "");
  $(".tools").insertAdjacentHTML(
    "beforeend",
    `<select aria-label="Lista" onchange="criteria.folder=+this.value;draw()">${options(folders, criteria.folder)}</select><button id="filtersBtn" onclick="filterPanel()">Filtry<span> i widoki</span>${criteria.folder || filter || criteria.category || criteria.tag || criteria.year || criteria.priority !== "" ? " •" : ""}</button>`,
  );
  if (!tab)
    $(".top .tag").insertAdjacentHTML(
      "afterend",
      `<button id="axisOpts" title="Ustawienia osi" onclick="axisOptions()">Oś ±</button>`,
    );
  if (!tab)
    $(".tools").insertAdjacentHTML(
      "beforeend",
      '<button id="lockBars" title="Blokada przeciągania" aria-pressed="' +
        !!settings.lock +
        '" onclick="settings.lock=!settings.lock;render()">' +
        (settings.lock ? "🔒" : "🔓") +
        "</button>",
    );
  $(".foot").innerHTML =
    '<button id="undo" title="Cofnij (Ctrl+Z)" class="plain" onclick="undo()" ' +
    (!historyStack.length ? "disabled" : "") +
    ">" +
    ic("undo") +
    " Cofnij</button>" +
    (!tab
      ? '<span><b></b> W trakcie</span><span><b class="dash"></b> Planowany</span><span>✓ Zakończony</span><span><b class="activityKey"></b> Aktywność</span>'
      : "") +
    '<div class="push"></div>' +
    '<span id="syncState"></span>';
  syncText();
  draw();
}
function draw() {
  if (tab === 4) return;
  rememberView();
  tree = buildTree(data);
  let a = tree.ordered.filter(matchesProject);
  $("#cards").innerHTML =
    tab === 2
      ? '<div class="cards">' +
        ["W trakcie", "Bez wpisu od 30 dni", "Bez następnego kroku"]
          .map(
            (t, i) =>
              '<div class="panel">' +
              t +
              "<strong>" +
              a.filter(
                (p) =>
                  !status(p) &&
                  (!i || (i === 1 ? today - activity(p) >= 30 : !p.step)),
              ).length +
              "</strong></div>",
          )
          .join("") +
        "</div>"
      : "";
  if (tab === 2) {
    view.innerHTML = dashboard(a);
    return;
  }
  if (tab === 3) {
    view.innerHTML = todayPanel(a);
    return;
  }
  if (!a.length) {
    view.innerHTML =
      '<div class="empty"><h3>' +
      (data.length ? "Brak wyników" : "Dodaj swój pierwszy projekt") +
      '</h3><button onclick="' +
      (data.length ? "clearFilters();render()" : "edit()") +
      '">' +
      (data.length ? "Wyczyść filtry" : "+ Nowy projekt") +
      "</button></div>";
    if (!data.length)
      view
        .querySelector(".empty")
        .insertAdjacentHTML(
          "beforeend",
          '<button onclick="guide()">Pierwsze kroki i przykłady</button>',
        );
    if ($(".range")) $(".range").textContent = year(focus);
    return;
  }
  if (tab) {
    if (tab === 2)
      a.sort((p, q) => status(p) - status(q) || activity(p) - activity(q));
    view.innerHTML = a
      .map(
        (p) =>
          '<button data-project="' +
          p.id +
          '" class="listrow" style="' +
          projectColor(p) +
          '" onclick="edit(\'' +
          p.id +
          '\')"><div class="flex">' +
          grip(p) +
          '<i class="icon">' +
          ic(p.icon) +
          "</i><div>" +
          (p.parent
            ? "<small>" + esc(tree.byId.get(p.parent).name) + "</small><br>"
            : "") +
          (p.favorite ? "★ " : "") +
          esc(p.name) +
          "<br><small>" +
          esc(
            [
              p.category,
              ...(p.tags || []).map((t) => "#" + t),
              p.priority ? priorities[p.priority] : "",
              !settings.noProgress && p.progress != null
                ? p.progress + "%"
                : "",
            ]
              .filter(Boolean)
              .join(" · "),
          ) +
          "</small>" +
          '</div></div><span class="status">' +
          states[status(p)] +
          "</span><small>" +
          (tab === 2 && !status(p)
            ? today -
              activity(p) +
              " dni od " +
              (p.log.length ? "wpisu" : "startu")
            : range(p)) +
          "</small><span>" +
          esc(p.step || "—") +
          (!settings.noProgress
            ? `<i class="mini"><i style="width:${p.progress || 0}%"></i></i>`
            : "") +
          "</span></button>",
      )
      .join("");
    return;
  }
  timeline(a);
}
