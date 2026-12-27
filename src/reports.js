let reportYear = year(today),
  reportMonth = 0;
const countBy = (list, key) => {
  const counts = new Map();
  for (const p of list) {
    const k = key(p);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
};
function bars(label, values) {
  const max = Math.max(1, ...values.map((v) => v[1]));
  return `<section class="tile"><h3>${label}</h3>${values.map(([k, n]) => `<div class="meter"><span>${esc(k)}</span><meter min="0" max="${max}" value="${n}"></meter><b>${n}</b></div>`).join("")}</section>`;
}
function dashboard(list) {
  const events = entries(list),
    y = reportYear,
    m = reportMonth;
  const at = (year, month) => Date.UTC(year, month, 1) / MS;
  function period(a, z) {
    const inside = (d) => d != null && d >= a && d < z;
    const done = list.filter((p) => status(p) === 2 && inside(p.e));
    return {
      started: list.filter((p) => inside(p.s)).length,
      done,
      events: events.filter((e) => inside(e.d)),
      overlap: list.filter((p) => p.s < z && end(p) >= a),
    };
  }
  const stats = period(at(y, m ? m - 1 : 0), at(y, m || 12)),
    prev = period(at(y - 1, m ? m - 1 : 0), at(y - 1, m || 12));
  const months = Array.from({ length: 12 }, (_, i) => [
    cap(month(at(y, i)).slice(0, 3)),
    period(at(y, i), at(y, i + 1)),
  ]);
  const days = countBy(events, (e) => e.d),
    start = at(y, 0),
    stop = at(y + 1, 0);
  const peak = months.map(([name], i) => {
    const deltas = new Map();
    const add = (d, n) => deltas.set(d, (deltas.get(d) || 0) + n);
    for (const p of list) {
      if (status(p) === 6) continue;
      const a = Math.max(p.s, at(y, i)),
        z = Math.min(end(p) + 1, at(y, i + 1));
      if (a >= z) continue;
      add(a, 1);
      add(z, -1);
      for (const [from, to] of p.pauses || []) {
        const l = Math.max(a, from),
          r = Math.min(z, to ?? today + 1);
        if (l < r) {
          add(l, -1);
          add(r, 1);
        }
      }
    }
    let max = 0,
      n = 0;
    for (const d of [...deltas.keys()].sort((a, b) => a - b)) {
      n += deltas.get(d);
      max = Math.max(n, max);
    }
    return [name, max];
  });
  const longest = [...stats.overlap]
    .sort((a, b) => durations(b).total - durations(a).total)
    .slice(0, 5);
  const durationsOf = stats.done.map((p) => durations(p).total);
  const fmtStats = (label, v) =>
    `<div class="tile"><small>${label}</small><h2>${v}</h2></div>`;
  const weekly = period(today - 6, today + 1),
    monthly = period(at(year(today), date(today).getUTCMonth()), today + 1);
  return `<div class="insights">
 <div class="flex wrap"><h2>Raport</h2><input aria-label="Rok raportu" style="width:95px" type="number" min="1900" max="9999" value="${y}" onchange="if(this.value&&this.checkValidity()){reportYear=+this.value;draw()}"><select aria-label="Miesiąc raportu" onchange="reportMonth=+this.value;draw()">${options(["Cały rok", ...months.map((v, i) => cap(month(at(y, i))))], m)}</select></div>
 <div class="columns">
 ${fmtStats("Projekty w okresie", stats.overlap.length)}
 ${fmtStats("Rozpoczęte / zakończone", stats.started + " / " + stats.done.length)}
 ${fmtStats("Średni czas zakończonych", durationsOf.length ? Math.round(durationsOf.reduce((a, b) => a + b) / durationsOf.length) + " dni" : "—")}
 ${fmtStats("Po terminie / dni opóźnienia", stats.overlap.filter((p) => delayDays(p) && status(p) !== 6).length + " / " + stats.overlap.reduce((a, p) => a + (status(p) === 6 ? 0 : delayDays(p)), 0))}
 ${fmtStats("Aktywności · " + y + " / " + (y - 1), stats.events.length + " / " + prev.events.length)}
 ${fmtStats("Ukończone rok wcześniej", prev.done.length)}
 </div>
 <section class="tile"><h3>Aktywność · ${y}</h3><p class="muted">Wybierz dzień, aby zobaczyć wpisy. Ciemniejsze pola oznaczają więcej wpisów.</p>
 <div style="overflow:auto"><div class="heat">${"<i></i>".repeat((date(start).getUTCDay() + 6) % 7)}${Array.from(
   { length: stop - start },
   (_, i) => {
     const d = start + i,
       n = days.get(d) || 0;
     return `<button title="${fmt(d, true)} · ${n}" aria-label="${fmt(d, true)}, wpisy: ${n}" style="--level:${Math.min(n, 4) * 23}%" onclick="dayReport(${d})"></button>`;
   },
 ).join("")}</div></div></section>
 <div class="columns">
 ${bars(
   "Starty · " + y,
   months.map(([n, v]) => [n, v.started]),
 )}
 ${bars(
   "Zakończenia · " + y,
   months.map(([n, v]) => [n, v.done.length]),
 )}
 ${bars("Najwięcej równoległych · " + y, peak)}
 ${bars("Kategorie", [...countBy(stats.overlap, (p) => p.category || "Bez kategorii")])}
 ${bars(
   "Najdłuższe projekty · dni",
   longest.map((p) => [p.name, durations(p).total]),
 )}
 ${bars(
   "Dni aktywne / przerw",
   ["active", "paused"].map((key, i) => [
     i ? "Przerwy" : "Aktywne",
     stats.overlap.reduce((n, p) => n + durations(p)[key], 0),
   ]),
 )}
 </div><small>Czas to dni kalendarzowe projektów z wybranego okresu, łącznie z podprojektami. Przerwy wynikają z zarejestrowanych wstrzymań.</small>
 <p>Ostatnie 7 dni · ${weekly.events.length} wpisów, ukończone projekty: ${weekly.done.length}. Bieżący miesiąc · ${monthly.events.length} wpisów, ukończone projekty: ${monthly.done.length}.</p>
 <h3>Historia działań</h3>${feed(stats.events.slice(0, 30))}</div>`;
}
function dayReport(d) {
  modal(
    fmt(d, true),
    feed(entries(tree.ordered.filter(matchesProject)).filter((l) => l.d === d)),
  );
}
