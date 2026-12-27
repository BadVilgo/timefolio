// The original end is retained so a user can correct the inferred meaning.
function dates(p) {
  if (Object.hasOwn(p, "plan") || p.e === null) return p;
  return {
    ...p,
    legacyEnd: p.e,
    plan: p.e > day("2026-12-27") || p.state != null ? p.e : null,
    e: p.e > day("2026-12-27") || p.state != null ? null : p.e,
  };
}
function delayDays(p) {
  return p.plan == null ? 0 : Math.max(0, (p.e ?? today) - p.plan);
}
function durations(p) {
  const stop = Math.min(today, p.e ?? today),
    total = Math.max(0, stop - p.s + 1);
  const paused = (p.pauses || []).reduce(
    (n, [a, b]) =>
      n + Math.max(0, Math.min(stop + 1, b ?? today + 1) - Math.max(p.s, a)),
    0,
  );
  return { total, paused, active: Math.max(0, total - paused) };
}
function timing(p) {
  const t = durations(tree.byId.get(p.id) || p);
  return `<label>Planowany koniec<input type="date" id="plan" min="${iso(first)}" max="9999-12-31" value="${p.plan == null ? "" : iso(p.plan)}"></label>
 ${p.legacyEnd != null ? `<small>Poprzednia data końca: ${fmt(p.legacyEnd, true)}. Możesz skorygować przypisanie dat.</small>` : ""}
 <details><summary>Przerwy, kamienie milowe i zależności</summary>
 <p>${t.total} dni · aktywne ${t.active} · przerwy ${t.paused} · opóźnienie ${delayDays(p)} dni</p>
 ${(p.pauses || []).map(([a, b]) => `<p>${fmt(a, true)} – ${b === null ? "trwa" : fmt(b, true)}</p>`).join("")}
 <button type="button" id="pauseProject">${p.state === 4 ? "Wznów" : "Wstrzymaj"} przy zapisie</button>
 <label>Wymaga zakończenia<select id="depends"><option value="">Brak zależności</option>${data
   .filter((q) => q.id !== p.id && !tree.byId.get(q.id).bin)
   .map(
     (q) =>
       `<option value="${q.id}" ${q.id === p.depends ? "selected" : ""}>${esc(q.name)}</option>`,
   )
   .join("")}</select></label>
 <div id="milestones">${(p.milestones || []).map((m) => milestoneFields(m)).join("")}</div><button type="button" onclick="$('#milestones').insertAdjacentHTML('beforeend',milestoneFields())">+ Kamień milowy</button></details>`;
}
function milestoneFields(m = { d: today, t: "" }) {
  return `<div class="milestoneForm"><input aria-label="Kamień milowy" placeholder="Nazwa wydarzenia" required value="${esc(m.t)}"><input type="date" aria-label="Data wydarzenia" required min="${iso(first)}" max="9999-12-31" value="${iso(m.d)}"><button type="button" onclick="markDirty();this.parentNode.remove()">×</button></div>`;
}
function readTiming(p, q) {
  q.plan = $("#plan").value ? day($("#plan").value) : null;
  if (q.plan != null && q.plan < q.s)
    return "Planowany koniec poprzedza rozpoczęcie.";
  if (q.e != null && q.e > today)
    return "Przyszły termin wpisz w polu Planowany koniec.";
  q.depends = $("#depends").value;
  const seen = new Set([q.id]);
  for (let v = get(q.depends); v; v = get(v.depends)) {
    if (seen.has(v.id)) return "Zależności tworzą pętlę.";
    seen.add(v.id);
  }
  q.milestones = [...dialog.querySelectorAll(".milestoneForm")].map((r) => ({
    t: r.children[0].value,
    d: day(r.children[1].value),
  }));
  q.pauses = structuredClone(p.pauses || []);
  if (q.state === 4 && p.state !== 4) {
    if (q.s > today || q.e != null)
      return "Wstrzymać można rozpoczęty, niezakończony projekt.";
    q.pauses.push([today, null]);
  }
  if (q.state !== 4 && q.pauses.at(-1)?.[1] === null)
    q.pauses.at(-1)[1] = today;
  if (q.state !== p.state) q.stateSince = today;
}
function validTiming(p, valid) {
  return (
    (p.plan == null || valid(p.plan)) &&
    (p.legacyEnd == null || valid(p.legacyEnd)) &&
    (p.depends == null ||
      (typeof p.depends === "string" &&
        (!p.depends || /^[a-f0-9-]{36}$/.test(p.depends)))) &&
    (p.pauses == null ||
      (Array.isArray(p.pauses) &&
        p.pauses.every(
          (pair) =>
            Array.isArray(pair) &&
            valid(pair[0]) &&
            (pair[1] === null || (valid(pair[1]) && pair[1] >= pair[0])),
        ))) &&
    (p.milestones == null ||
      (Array.isArray(p.milestones) &&
        p.milestones.every((m) => valid(m.d) && typeof m.t === "string")))
  );
}
function decorateBar(b, p) {
  const row = b.parentNode;
  function stripe(cls, start, stop, title) {
    const el = document.createElement("span");
    el.className = cls;
    el.title = title;
    el.style.left = x(start) + "px";
    el.style.width = Math.max(3, px * (stop - start + 1)) + "px";
    row.append(el);
    return el;
  }
  if (p.plan != null)
    stripe("planned", p.s, p.plan, "Plan do " + fmt(p.plan, true));
  if (delayDays(p) && status(p) !== 6)
    stripe("late", p.plan + 1, p.e ?? today, delayDays(p) + " dni opóźnienia");
  for (const [a, z] of p.pauses || [])
    if ((z ?? today + 1) > a)
      stripe("breakStripe", a, (z ?? today + 1) - 1, "Przerwa");
  for (const m of p.milestones || []) {
    const el = document.createElement("button");
    el.className = "diamond";
    el.textContent = "◆";
    el.title = fmt(m.d, true) + " · " + m.t;
    el.style.left = x(m.d + 0.5) + "px";
    el.onclick = () => {
      edit(p.id);
      const box = $("#milestones")?.closest("details");
      if (box) {
        box.open = true;
        box.scrollIntoView({ block: "center" });
      }
    };
    row.append(el);
  }
  if (!settings.noProgress && p.progress != null)
    b.style.backgroundImage =
      "linear-gradient(90deg, color-mix(in srgb,var(--edge) 32%, transparent) " +
      p.progress +
      "%, transparent 0)";
  b.title +=
    " · " +
    states[status(p)] +
    (p.plan != null ? " · Plan do " + fmt(p.plan, true) : "") +
    (delayDays(p) ? " · Opóźnienie " + delayDays(p) + " dni" : "") +
    (get(p.depends) ? " · Po: " + get(p.depends).name : "");
  b.setAttribute("aria-label", b.title);
}
function arrows(sheet) {
  const bars = new Map(
    [...sheet.querySelectorAll(".bar")].map((b) => [b.dataset.id, b]),
  );
  let lines = "";
  for (const [id, b] of bars) {
    const prev = bars.get(get(id).depends);
    if (!prev) continue;
    const x1 = prev.offsetLeft + prev.offsetWidth,
      y1 = prev.parentNode.offsetTop + prev.parentNode.offsetHeight / 2,
      x2 = b.offsetLeft,
      y2 = b.parentNode.offsetTop + b.parentNode.offsetHeight / 2;
    lines += `<path d="M${x1} ${y1} h9 V${(y1 + y2) / 2} H${x2 - 9} V${y2} H${x2} m-5 -4 5 4 -5 4"/>`;
  }
  if (lines)
    sheet.insertAdjacentHTML(
      "beforeend",
      `<svg class="links" fill="none" stroke="currentColor" stroke-width="1.5">${lines}</svg>`,
    );
}
function zoomBy(factor) {
  settings.zoom = Math.min(4, Math.max(0.25, (settings.zoom || 1) * factor));
  delete settings.fit;
  draw();
}
function axisOptions() {
  modal(
    "Oś czasu",
    `<div class="flex actions"><button onclick="zoomBy(.8)">− Oddal</button><button onclick="zoomBy(1.25)">+ Przybliż</button><button id="fit">Pokaż wszystko</button></div>
 <label>Przejdź do daty<input type="date" min="${iso(first)}" max="9999-12-31" value="${iso(focus)}" onchange="if(this.value){go(day(this.value));dialog.close()}"></label>
 <label class="check"><input type="checkbox" id="weeks" ${settings.weeks ? "checked" : ""}>Numery tygodni</label>
 <label>Własne linie (data i opis, po jednej na wiersz)<textarea placeholder="2027-01-15 Premiera" id="guides">${esc(settings.guides || "")}</textarea></label>
 <button class="primary" id="axisApply">Gotowe</button>`,
  );
  $("#fit").onclick = () => {
    const days = tree.ordered
      .filter(matchesProject)
      .flatMap((p) => [
        p.s,
        end(p),
        p.plan ?? p.s,
        ...(p.milestones || []).map((m) => m.d),
        ...p.log.map((l) => l.d),
      ]);
    if (days.length) {
      const a = Math.min(...days),
        z = Math.max(...days);
      settings.fit = z - a + 10;
      scale = 3;
      focus = Math.round(a - 5 + settings.fit * offset);
      render();
    }
    dialog.close();
  };
  $("#axisApply").onclick = () => {
    settings.weeks = $("#weeks").checked;
    settings.guides = $("#guides").value;
    dialog.close();
    draw();
  };
}
function holidays(d) {
  const y = year(d),
    a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    h =
      (19 * a +
        b -
        Math.floor(b / 4) -
        Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) +
        15) %
      30,
    l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451);
  const easter = Date.UTC(y, 2, 22 + h + l - 7 * m) / MS;
  return (
    [0, 1, 49, 60].includes(d - easter) ||
    [
      "01-01",
      "01-06",
      "05-01",
      "05-03",
      "08-15",
      "11-01",
      "11-11",
      "12-25",
      "12-26",
      ...(y >= 2025 ? ["12-24"] : []),
    ].includes(iso(d).slice(5))
  );
}
function weekNumber(d) {
  const thursday = d + 3;
  return Math.ceil((thursday - Date.UTC(year(thursday), 0, 1) / MS + 1) / 7);
}
function panGrid(g) {
  g.addEventListener("pointerdown", (e) => {
    if (
      e.pointerType !== "mouse" ||
      e.button ||
      !e.target.matches(".item:not(.head)") ||
      drag
    )
      return;
    const left = g.scrollLeft,
      top = g.scrollTop;
    const el = e.target;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (v) => {
      g.scrollLeft = left + e.clientX - v.clientX;
      g.scrollTop = top + e.clientY - v.clientY;
    };
    el.onlostpointercapture = () => (el.onpointermove = null);
  });
}
