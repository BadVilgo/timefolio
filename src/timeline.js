let px, leftW, width, limit;
const phone = matchMedia("(max-width: 600px)");
let iconsOnly = false;
function toggleNames() {
  iconsOnly = !iconsOnly;
  draw();
  $(".toggleNames")?.focus({ preventScroll: true });
}
function go(d) {
  focus = Math.max(first, Math.min(last, d));
  draw();
}
function shiftView(n) {
  go(focus + n * [7, 28, 30, 365, 90][scale]);
}
function x(d) {
  return leftW + (d - first) * px;
}
function activityMarkers(row, p) {
  // Start at the most recent date so today's marker stays on the today line.
  const entries = p.log
    .map(({ d, t }, i) => ({ d, t, i }))
    .sort((a, b) => b.d - a.d);
  const groups = [];
  for (const entry of entries) {
    const latest = groups.at(-1);
    if (!latest || (latest[0].d - entry.d) * px >= 30) groups.push([entry]);
    else latest.push(entry);
  }
  for (const group of groups) {
    const marker = document.createElement("button");
    marker.className = "activityMarker";
    marker.style.left = Math.max(leftW + 14, x(group[0].d + 0.5)) + "px";
    const summary = group
      .slice(0, 4)
      .map(({ d, t }) => fmt(d, true) + " · " + t)
      .join("\n");
    marker.title = summary + (group.length > 4 ? "\n…" : "");
    marker.setAttribute(
      "aria-label",
      p.name + " · Aktywność (" + group.length + "): " + marker.title,
    );
    const dot = document.createElement("span");
    if (group.length > 1)
      dot.textContent = group.length > 99 ? "99+" : group.length;
    marker.append(dot);
    marker.onclick = () =>
      edit(p.id, "", today, new Set(group.map((entry) => entry.i)));
    row.append(marker);
  }
}
const desktopTimeline = matchMedia("(min-width: 801px)");
const nameWidths = new Map();
function nameColumn(grid) {
  const key = "timefolio:name-width:" + owner;
  const min = 168,
    max = Math.max(min, Math.floor(grid.clientWidth * 0.65));
  const clamp = (n) => Math.max(min, Math.min(max, Math.round(n)));
  if (!nameWidths.has(key)) {
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isFinite(saved) && saved > 0) nameWidths.set(key, saved);
    } catch {
      /* Storage may be disabled. Keep in-memory preferences. */
    }
  }
  const separator = document.createElement("div");
  separator.className = "nameSeparator";
  separator.tabIndex = 0;
  separator.setAttribute("role", "separator");
  separator.setAttribute("aria-label", "Szerokość kolumny nazw projektów");
  separator.setAttribute("aria-orientation", "vertical");
  separator.setAttribute("aria-valuemin", min);
  separator.setAttribute("aria-valuemax", max);
  separator.title =
    "Przeciągnij, aby zmienić szerokość. Kliknij dwukrotnie, aby przywrócić domyślną.";
  view.append(separator);
  const start = clamp(
    nameWidths.get(key) ?? grid.querySelector(".name").offsetWidth,
  );
  function preview(size) {
    grid.style.setProperty("--left", size + "px");
    grid.style.setProperty("--name-shift", size - start + "px");
    separator.style.left = size + "px";
    separator.setAttribute("aria-valuenow", size);
    separator.setAttribute("aria-valuetext", size + " px");
  }
  preview(start);
  function commit(size, keyboard = false) {
    if (size === null) nameWidths.delete(key);
    else nameWidths.set(key, size);
    try {
      if (size === null) localStorage.removeItem(key);
      else localStorage.setItem(key, String(size));
    } catch {
      /* Preserve the setting for this session. */
    }
    draw();
    if (keyboard) $(".nameSeparator")?.focus({ preventScroll: true });
  }
  separator.onpointerdown = (e) => {
    if (e.button || drag || busy || !e.isPrimary) return;
    e.preventDefault();
    const pointer = e.pointerId;
    let size = start;
    separator.setPointerCapture(pointer);
    separator.classList.add("resizing");
    function finish(cancel) {
      separator.onpointermove =
        separator.onpointerup =
        separator.onlostpointercapture =
        separator.onpointercancel =
          null;
      separator.classList.remove("resizing");
      if (separator.hasPointerCapture(pointer))
        separator.releasePointerCapture(pointer);
      drag = null;
      if (!cancel && size !== start) commit(size);
      else preview(start);
    }
    drag = () => finish(true);
    separator.onpointermove = (ev) => {
      if (ev.pointerId !== pointer) return;
      size = clamp(start + ev.clientX - e.clientX);
      preview(size);
    };
    separator.onpointerup = (ev) => {
      if (ev.pointerId === pointer) finish(false);
    };
    separator.onlostpointercapture = separator.onpointercancel = drag;
  };
  separator.ondblclick = () => commit(null);
  separator.onkeydown = (e) => {
    if (drag || busy) return;
    const step = e.shiftKey ? 40 : 10;
    const sizes = {
      ArrowLeft: clamp(start - step),
      ArrowRight: clamp(start + step),
      Home: min,
      End: max,
      Enter: null,
    };
    if (Object.hasOwn(sizes, e.key)) {
      e.preventDefault();
      commit(sizes[e.key], true);
    }
  };
}
function timeline(a) {
  let top = $(".grid")?.scrollTop || 0;
  view.innerHTML =
    '<div class="grid' +
    (phone.matches && iconsOnly ? " iconsOnly" : "") +
    '"><div class="sheet"><div class="item head"><div class="name">' +
    (phone.matches
      ? `<button class="toggleNames" aria-label="${iconsOnly ? "Pokaż nazwy projektów" : "Zwiń nazwy do ikon"}" aria-expanded="${!iconsOnly}" onclick="toggleNames()">${iconsOnly ? "" : "Projekt"}${ic(iconsOnly ? "right" : "left")}</button>`
      : "Nazwa projektu") +
    '<button title="Zwiń lub rozwiń wszystkie" class="plain push" onclick="toggleAll()">' +
    ic("down") +
    '</button></div><div id="ticks"></div></div><div id="lines"></div><div class="now"></div></div></div>';
  let g = $(".grid"),
    sheet = $(".sheet");
  if (desktopTimeline.matches) nameColumn(g);
  leftW = $(".name").offsetWidth;
  width = g.clientWidth - leftW;
  const mobile = phone.matches;
  px = mobile
    ? [37, 11, 2.9, 0.86, 1.3][scale]
    : [49, 16, Math.max(4.5, width / 164), 1.2, 2][scale];
  px = settings.fit
    ? width / settings.fit
    : Math.max(0.25, Math.min(90, px * (settings.zoom || 1)));
  px = Math.min(px, 30000000 / Math.max(1, focus - first + 1100));
  limit = Math.min(
    last,
    Math.max(
      today + 1100,
      focus + 1100,
      ...tree.ordered.map(
        (p) =>
          Math.max(
            end(p),
            activity(p),
            p.plan ?? 0,
            ...(p.milestones || []).map((m) => m.d),
          ) + 400,
      ),
    ),
  );
  sheet.style.width = x(limit + 1) + "px";
  $(".now").style.left = x(today + 0.5) + "px";
  let rows = "",
    matches = new Set(a.map((p) => p.id)),
    hidden = new Set();
  for (const p of tree.ordered.slice().reverse())
    if (matches.has(p.id) && tree.byId.get(p.parent)?.bin === p.bin)
      matches.add(p.parent);
  for (const p of tree.ordered) {
    if (!matches.has(p.id)) continue;
    if (hidden.has(p.parent)) {
      hidden.add(p.id);
      continue;
    }
    const kids = tree.kids(p.id).filter((k) => matches.has(k.id));
    const show =
      !collapsed.has(p.id) ||
      !!query ||
      !!filter ||
      criteria.folder === 1 ||
      !!criteria.category ||
      !!criteria.tag ||
      !!criteria.year ||
      criteria.priority !== "";
    rows += row(p, kids.length, show);
    if (!show) hidden.add(p.id);
  }
  sheet.insertAdjacentHTML("beforeend", rows);
  for (let b of sheet.querySelectorAll(".bar")) {
    let p = tree.byId.get(b.dataset.id);
    position(b, p);
    decorateBar(b, p);
    activityMarkers(b.parentElement, p);
    b.onpointerdown = (e) => holdBar(e, b, p);
    b.onclick = (e) => {
      if (!e.detail) edit(p.id);
    };
  }
  arrows(sheet);
  panGrid(g);
  touchTimeline(g);
  for (const line of (settings.guides || "").split("\n")) {
    const d = day(line.slice(0, 10));
    if (d >= first && d <= limit) {
      const el = document.createElement("span");
      el.className = "guide";
      el.style.left = x(d + 0.5) + "px";
      el.title = line;
      el.textContent = line.slice(11);
      sheet.append(el);
    }
  }
  g.scrollLeft = (focus - first + 0.5) * px - width * offset;
  g.scrollTop = top;
  function paint() {
    // Scroll events can arrive after switching tabs or rebuilding the grid.
    if (!g.isConnected || !$(".range")) return;
    let start = first + g.scrollLeft / px,
      stop = start + (g.clientWidth - leftW) / px;
    focus = Math.round(start + (width * offset) / px - 0.5);
    rememberView();
    let from = Math.floor(start),
      to = Math.floor(stop),
      y = year(from),
      z = year(to);
    $(".range").textContent =
      scale === 3
        ? y + " – " + z
        : mobile
          ? cap(month(from).slice(0, 3)) +
            (y !== z ? " ’" + String(y).slice(-2) : "") +
            (month(from) !== month(to) || y !== z
              ? " – " + month(to).slice(0, 3)
              : "") +
            (y !== z ? " ’" + String(z).slice(-2) : " " + z)
          : cap(month(from)) +
            (y !== z ? " " + y : "") +
            (month(from) !== month(to) || y !== z ? " – " + month(to) : "") +
            " " +
            z;
    for (let bar of sheet.querySelectorAll(".bar")) {
      let delta = leftW + g.scrollLeft - bar.offsetLeft;
      if (mobile && iconsOnly) {
        const visible = Math.min(
          bar.offsetWidth - Math.max(0, delta),
          width + Math.min(0, delta),
        );
        bar.children[1].style.maxWidth = Math.max(0, visible) + "px";
        bar.children[1].style.visibility = visible < 43 ? "hidden" : "visible";
      }
      bar.style.setProperty(
        "--label",
        Math.max(
          0,
          Math.min(delta, bar.offsetWidth - bar.children[1].offsetWidth - 3),
        ) + "px",
      );
    }
    let line = "",
      head = "",
      d = Date.UTC(y, date(from).getUTCMonth(), 1) / MS;
    while (d <= stop) {
      let m = date(d).getUTCMonth(),
        n = Date.UTC(year(d), m + 1, 1) / MS;
      let labelX = Math.max(x(d), leftW + g.scrollLeft);
      if (
        (scale !== 3 || !m) &&
        x(scale === 3 ? d + 365 : n) - labelX > (mobile ? 48 : 104)
      )
        head +=
          '<div class="month" style="left:' +
          labelX +
          'px">' +
          (scale === 3
            ? year(d)
            : mobile
              ? cap(month(d).slice(0, 3))
              : cap(month(d)) + " " + year(d)) +
          "</div>";
      line += '<div class="line" style="left:' + x(d) + 'px"></div>';
      if (scale === 4 && m % 3 === 0) head += tick(d + 30, "Q" + (1 + m / 3));
      if (
        scale === 3 &&
        px > 0.7 &&
        (!mobile || Math.abs(d + 14.5 - today) * px > 36)
      )
        head += tick(d + 14, cap(month(d).slice(0, 3)));
      d = n;
    }
    for (d = from; px >= 2 && d <= to; d++) {
      let wd = date(d).getUTCDay();
      if (px >= 2 && (wd === 6 || !wd || holidays(d)))
        line +=
          '<div class="line shade ' +
          (holidays(d) ? "holiday" : "") +
          '" style="left:' +
          x(d) +
          "px;width:" +
          px +
          'px"></div>';
      if ((scale === 0 && px >= 29) || (px >= 2.7 && wd === 1)) {
        line += '<div class="line" style="left:' + x(d) + 'px"></div>';
        if (
          Math.abs(d - today) * px > 36 &&
          (!mobile || x(d + 0.5) - g.scrollLeft > leftW + 10)
        )
          head += tick(
            d + 0.5,
            (settings.weeks && wd === 1
              ? "T" + weekNumber(d) + " · "
              : scale === 0
                ? ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "So"][wd] + " "
                : "") + date(d).getUTCDate(),
          );
      }
    }
    $("#ticks").innerHTML =
      head + tick(today + 0.5, "Dziś " + date(today).getUTCDate(), "today");
    $("#lines").innerHTML = line;
    if (limit < last && stop > limit - 120) {
      limit = Math.min(last, limit + 1100);
      sheet.style.width = x(limit + 1) + "px";
    }
  }
  g.onscroll = paint;
  paint();
  g.onwheel = (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.002));
      return;
    }
    if (e.shiftKey && e.deltaY) {
      e.preventDefault();
      g.scrollLeft += e.deltaY;
    }
  };
  g.ondblclick = (e) => {
    if (e.target.matches(".item[data-project]"))
      return quick(
        e.target.dataset.project,
        Math.max(
          first,
          Math.floor(
            first +
              (e.clientX - sheet.getBoundingClientRect().left - leftW) / px,
          ),
        ),
      );
    if (
      e.target.classList.contains("item") &&
      !e.target.classList.contains("head")
    )
      edit(
        "",
        "",
        first +
          Math.floor(
            (e.clientX - sheet.getBoundingClientRect().left - leftW) / px,
          ),
      );
  };
}
function tick(d, t, c = "") {
  return (
    '<span class="tick ' + c + '" style="left:' + x(d) + 'px">' + t + "</span>"
  );
}
function toggleAll() {
  collapsed = collapsed.size ? new Set() : new Set(data.map((p) => p.id));
  draw();
}
function toggle(id) {
  if (collapsed.has(id)) collapsed.delete(id);
  else collapsed.add(id);
  query = filter = "";
  render();
}
function row(p, count, show) {
  let id = p.id,
    action = "edit('" + id + "')";
  return (
    '<div class="item" data-project="' +
    p.id +
    '" style="' +
    projectColor(p) +
    '"><div class="name">' +
    grip(p) +
    (count
      ? '<button class="arrow" title="Podprojekty" onclick="toggle(\'' +
        id +
        "')\">" +
        ic(show ? "down" : "right") +
        "</button>"
      : p.parent
        ? ""
        : '<span class="arrow"></span>') +
    '<button class="open ' +
    (p.parent
      ? 'sub" style="padding-left:' + Math.min(32, p.depth * 9) + "px"
      : "") +
    '" aria-label="' +
    esc(p.name) +
    '" title="' +
    esc(p.name) +
    '" onclick="' +
    action +
    '"><i class="icon">' +
    ic(p.icon) +
    "</i><span>" +
    (p.favorite ? "★ " : "") +
    esc(p.name) +
    '</span></button><button class="more" title="Szczegóły projektu" onclick="' +
    action +
    '">' +
    ic("more") +
    '</button></div><button class="bar" data-id="' +
    id +
    '"><i data-side="start"></i><span></span><i data-side="end"></i></button></div>'
  );
}
function position(b, p) {
  let w = Math.max(7, ((p.e ?? p.plan ?? end(p)) - p.s + 1) * px);
  b.style.left = x(p.s) + "px";
  b.style.width = w + "px";
  b.style.visibility = "visible";
  b.children[1].style.visibility = w < 43 ? "hidden" : "visible";
  b.title = p.name + " • " + range(p);
  b.setAttribute("aria-label", b.title);

  b.className = "bar " + (["", "future", "done"][status(p)] || "");
  b.children[1].textContent =
    (status(p) === 2 ? "✓ " : "") +
    (!phone.matches || iconsOnly ? p.name : "") +
    (!settings.noProgress && p.progress != null
      ? (phone.matches && !iconsOnly ? "" : " · ") + p.progress + "%"
      : "");
  for (let i of b.querySelectorAll("i"))
    i.style.width = Math.min(w * 0.26, 11) + "px";
}
function confirmTimelineChange(before, after) {
  const startChanged = before.s !== after.s;
  const endChanged = before.e !== after.e || before.plan !== after.plan;
  const title =
    startChanged && endChanged
      ? "Przesunąć projekt na osi czasu?"
      : startChanged
        ? "Zmienić datę rozpoczęcia?"
        : "Zmienić datę zakończenia?";
  const summary = (p, label) => `<section><strong>${label}</strong>
 <dl><dt>Początek</dt><dd class="${startChanged ? "changed" : ""}">${fmt(p.s, true)}</dd>
 <dt>Koniec</dt><dd class="${endChanged ? "changed" : ""}">${p.e === null ? "Bez daty końcowej" : fmt(p.e, true)}</dd>${p.plan != null || after.plan != null ? `<dt>Plan</dt><dd>${p.plan != null ? fmt(p.plan, true) : "Brak"}</dd>` : ""}</dl></section>`;
  const note =
    status(before) !== status(after)
      ? `Status zmieni się z „${states[status(before)]}” na „${states[status(after)]}”.`
      : before.e === null && endChanged
        ? "Zmieniasz planowany termin. Projekt pozostanie otwarty."
        : "Daty wpisów aktywności pozostaną bez zmian.";
  modal(
    title,
    `<div class="dateChange">
 <p>${esc(before.name)}</p>
 ${summary(before, "Obecnie")}${summary(after, "Po zmianie")}
 <p class="muted">${note}</p>
 <div class="actions flex"><button id="cancelDates" autofocus>Anuluj</button>
 <button id="confirmDates" class="primary">Zapisz zmianę</button></div></div>`,
  );
  $("#cancelDates").focus();
  $("#cancelDates").onclick = () => dialog.close();
  $("#confirmDates").onclick = () =>
    save(
      data.map((v) =>
        v.id === before.id
          ? { ...v, s: after.s, e: after.e, plan: after.plan }
          : v,
      ),
    );
}
function begin(e, b, p) {
  if (e.button || drag) return;
  e.preventDefault();
  if (settings.lock || p.derived || p.bin) {
    edit(p.id);
    return;
  }
  b.setPointerCapture(e.pointerId);
  let side = e.target.dataset.side,
    copy = { ...p },
    moved = false;
  drag = () => finish(true);
  function finish(cancel) {
    b.onpointermove =
      b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        null;
    tip.hidden = true;
    drag = null;
    position(b, p);
    if (cancel) return;
    if (!moved) edit(p.id);
    else if (copy.s !== p.s || copy.e !== p.e || copy.plan !== p.plan)
      confirmTimelineChange(p, copy);
  }
  b.onpointermove = (v) => {
    let dx = v.clientX - e.clientX;
    if (!moved && Math.abs(dx) < 4) return;
    moved = true;
    let delta = Math.round(dx / px);
    if (side === "end") {
      if (p.e == null)
        copy.plan = Math.min(last, Math.max(p.s, (p.plan ?? end(p)) + delta));
      else copy.e = Math.min(today, Math.max(p.s, p.e + delta));
    } else {
      let max =
        p.e === null
          ? p.s > today
            ? last
            : today
          : side
            ? p.e
            : today - (p.e - p.s);
      copy.s = Math.min(max, Math.max(first, p.s + delta));
      if (!side && p.e !== null) copy.e = p.e + copy.s - p.s;
    }
    if (!side && p.plan != null)
      copy.plan = Math.min(last, p.plan + copy.s - p.s);
    if (side === "start" && p.plan != null) copy.s = Math.min(copy.s, p.plan);
    position(b, copy);
    tip.textContent = range(copy);
    tip.hidden = false;
    tip.style.left =
      Math.max(0, Math.min(innerWidth - 210, v.clientX - 70)) + "px";
    tip.style.top = Math.max(0, v.clientY - 52) + "px";
  };
  b.onpointerup = () => finish(false);
  b.onpointercancel = b.onlostpointercapture = () => finish(true);
}
