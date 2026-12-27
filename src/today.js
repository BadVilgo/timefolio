const eventTypes = [
  "Notatka",
  "Zadanie",
  "Telefon",
  "Wiadomość",
  "Spotkanie",
  "Wydatek",
  "Pomysł",
  "Problem",
  "Osiągnięcie",
  "Zdjęcie",
  "Status",
];
function reminders(p) {
  return `<details><summary>Przypomnienia i aktywność</summary>
 <div class="pair"><label>Przypomnij<input type="date" min="${iso(first)}" max="9999-12-31" id="remind" value="${p.remind == null ? "" : iso(p.remind)}"></label>
 <label>Powtarzaj co (dni)<input id="repeat" type="number" min="0" max="3650" value="${p.repeat || 0}"></label></div>
 <label>Brak aktywności (dni)<input id="idleDays" type="number" min="1" max="3650" placeholder="Domyślnie 7" value="${p.idle || ""}"></label>
 <label class="check"><input id="mute" type="checkbox" ${p.mute ? "checked" : ""}> Wycisz powiadomienia</label>
 <small>Przypomnienia pojawiają się w zakładce Dzisiaj. Powtarzanie liczymy od potwierdzenia.</small></details>`;
}
function readReminders(p, q) {
  q.remind = $("#remind").value ? day($("#remind").value) : null;
  q.repeat = +$("#repeat").value;
  q.idle = +$("#idleDays").value;
  q.mute = $("#mute").checked;
  if (status(q) !== status(p) && get(q.id))
    q.log.unshift({
      d: today,
      t: states[status(p)] + " → " + states[status(q)],
      type: "Status",
    });
}
function quick(id = "", d = today) {
  const active = tree.ordered.filter((p) => !p.bin);
  if (!active.length) return edit();
  modal(
    "Dodaj aktywność",
    `<form id="quick"><label>Projekt<select id="quickProject">${active.map((q) => `<option value="${q.id}" ${q.id === id ? "selected" : ""}>${esc(q.name)}</option>`).join("")}</select></label>
 <div class="pair"><label>Data<input id="quickDay" type="date" required min="${iso(first)}" max="${iso(today)}" value="${iso(Math.min(d, today))}"></label><label>Rodzaj<select id="quickKind">${options(eventTypes, 0)}</select></label></div>
 <label>Co się wydarzyło?<textarea required id="quickText" rows="3" autofocus></textarea></label>
 <label class="check"><input type="checkbox" id="quickPin">Przypnij wpis</label><button class="primary">Zapisz wpis</button></form>`,
  );
  $("#quick").oninput = markDirty;
  $("#quick").onsubmit = (e) => {
    e.preventDefault();
    const p = get($("#quickProject").value);
    const entry = {
      t: $("#quickText").value.trim(),
      d: day($("#quickDay").value),
      type: eventTypes[$("#quickKind").value],
      pin: $("#quickPin").checked,
    };
    if (!entry.t) return;
    focus = entry.d;
    save(data.map((v) => (v === p ? { ...p, log: [entry, ...p.log] } : v)));
  };
}
function patchProject(id, patch) {
  return save(data.map((p) => (p.id === id ? { ...p, ...patch } : p)));
}
function snooze(id, days) {
  const p = get(id);
  patchProject(id, {
    snooze: today + days,
    ...(p.remind != null && p.remind <= today ? { remind: today + days } : {}),
  });
}
function todayPanel(list) {
  const current = list.filter((p) => !p.bin && ![2, 6].includes(status(p)));
  const audible = (p) => !p.mute && !(p.snooze > today);
  const idle = (p) => today - activity(p);
  const groups = [
    [
      "Przypomnienia",
      (p) => audible(p) && p.remind != null && p.remind <= today,
      (p) => "Od " + fmt(p.remind, true),
    ],
    [
      "Po terminie",
      (p) => audible(p) && delayDays(p),
      (p) => delayDays(p) + " dni po terminie",
    ],
    [
      "Wymagają mojej reakcji",
      (p) =>
        audible(p) &&
        (status(p) === 5 ||
          (status(p) === 0 && idle(p) >= (p.idle || settings.idle || 7))),
      (p) => (status(p) === 5 ? "Blokada" : idle(p) + " dni bez wpisu"),
    ],
    [
      "Czekam na kogoś",
      (p) => status(p) === 3,
      (p) =>
        p.stateSince != null ? "Od " + fmt(p.stateSince, true) : "Oczekuje",
    ],
    ["Następne kroki", (p) => p.step && status(p) === 0, (p) => p.step],
    [
      "W ciągu tygodnia",
      (p) =>
        audible(p) &&
        ((p.s > today && p.s <= today + 7) ||
          (p.plan != null && p.plan >= today && p.plan <= today + 7)),
      (p) => (p.s > today ? "Start " + fmt(p.s) : "Termin " + fmt(p.plan)),
    ],
  ];
  const events = entries(list).filter((e) => e.d > today - 7);
  return `<div class="insights"><div class="flex wrap"><strong>${fmt(today, true)} · ${events.length} wpisów w ostatnich 7 dniach</strong><label class="push">Próg braku aktywności<select onchange="settings.idle=+this.value;draw()">${[7, 30, 60].map((n) => `<option ${n === (settings.idle || 7) ? "selected" : ""} value="${n}">${n} dni</option>`).join("")}</select></label></div>
 <div class="columns">${groups
   .map(([label, filter, caption], i) => {
     const rows = current.filter(filter);
     return `<section class="tile"><h3>${label} · ${rows.length}</h3>${rows.map((p) => `<div class="notice"><button class="plain" onclick="edit('${p.id}')">${esc(p.name)}</button><small>${esc(caption(p))}</small><div class="flex wrap"><button onclick="quick('${p.id}')">+ Wpis</button>${i === 0 ? `<button onclick="patchProject('${p.id}',{remind:${p.repeat ? today + p.repeat : "null"}})">Wykonano</button>` : ""}${i < 3 ? `<button onclick="snooze('${p.id}',7)">Za tydzień</button>` : ""}<button onclick="edit('${p.id}')">Szczegóły</button></div></div>`).join("") || "<p class=muted>Brak spraw w tej grupie.</p>"}</section>`;
   })
   .join(
     "",
   )}</div><h3>Ostatnie działania</h3>${feed(entries(list).slice(0, 10))}</div>`;
}
function entries(list) {
  return list
    .flatMap((p) => p.log.map((l, i) => ({ ...l, i, p })))
    .sort((a, b) => b.d - a.d);
}
function feed(events) {
  return (
    events
      .map(
        (l) =>
          `<button class="feed" onclick="edit('${l.p.id}','',today,new Set([${l.i}]))"><small>${fmt(l.d, true)} · ${esc(l.type || "Notatka")}</small><b>${esc(l.p.name)}</b> ${esc(l.t)}</button>`,
      )
      .join("") || "<p>Brak wpisów.</p>"
  );
}
function searchLog() {
  const text = $("#logQuery").value.toLowerCase(),
    kind = $("#logKind").value;
  dialog.querySelectorAll(".log").forEach((row) => {
    row.classList.toggle(
      "filtered",
      !row.textContent.toLowerCase().includes(text) ||
        (!!kind && kind !== row.dataset.kind),
    );
  });
}
