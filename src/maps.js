const mapDesk = (() => {
  const root = document.createElement("section");
  root.id = "mapDesk";
  $("main").append(root);
  root.innerHTML = `<div class="mapHead flex">
<select id="mapList" aria-label="Mapy"></select><button id="newMap">+ Mapa</button>
<button id="mapName" title="Zmień nazwę" aria-label="Zmień nazwę">✎</button><button id="dropMap" title="Usuń mapę" aria-label="Usuń mapę">×</button>
<small id="mapState" role="status"></small></div>
<div class="mapFrame"><div class="mapTools flex">
<button id="newCard" class="primary">+ Kartka</button>
<button id="linkCard">Połącz</button><button id="mapUndo" title="Cofnij">↶</button>
<button id="dropCard">Usuń</button><div class="swatches flex"></div>
</div>
<div id="mapPaper"><div id="world"><svg id="arcs" width="1" height="1"></svg></div></div>
<div class="mapHint"></div>
<div class="mapZoom flex"><button id="mapLess" aria-label="Pomniejsz">−</button><button id="mapScale">100%</button><button id="mapMore" aria-label="Powiększ">+</button><button id="fitMap">Dopasuj</button></div></div>`;
  const paper = $("#mapPaper"),
    world = $("#world"),
    arcs = $("#arcs"),
    list = $("#mapList"),
    state = $("#mapState");
  const colors = [
    "#fff0a8",
    "#ffcfbd",
    "#f9cdea",
    "#ddd5ff",
    "#c8e8ff",
    "#c4f1d9",
  ];
  let rows = [],
    current,
    selected,
    edge,
    link = false,
    editing,
    loading = false,
    loaded = false,
    saving = false,
    timer,
    warning = "",
    uncached = false;
  const history = new Map(),
    table = () => cloud.from("timefolio_maps");
  const active = () => rows.filter((r) => !r.deleted);
  const pending = () => !demo && rows.some((r) => r.dirty);
  const content = () => current?.content;
  function statusLine() {
    state.textContent = demo
      ? "Demo · lokalnie"
      : uncached
        ? "Brak miejsca na kopię lokalną"
        : warning ||
          (loading
            ? "Pobieranie…"
            : saving
              ? "Zapisywanie…"
              : pending()
                ? navigator.onLine
                  ? "Czeka na zapis"
                  : "Offline · zapis lokalny"
                : "Zapisano");
  }
  function cache() {
    if (owner && !demo) uncached = !localWrite("maps", rows);
    statusLine();
  }
  function changed() {
    current.dirty = true;
    cache();
    clearTimeout(timer);
    timer = setTimeout(sync, 450);
  }
  function resume() {
    rows = localRead("maps") || [];
    if (pending()) sync();
  }
  async function load() {
    if (demo || loading || saving || pending() || !navigator.onLine) return;
    loading = true;
    statusLine();
    try {
      const result = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await table()
          .select("id,revision,content")
          .eq("owner_id", owner)
          .order("id")
          .range(offset, offset + 99);
        if (error || !Array.isArray(data)) throw Error();
        result.push(...data);
        if (data.length < 100) break;
      }
      if (!owner || pending() || saving || editing || gesture || dialog.open)
        return;
      const id = current?.id || localRead("lastMap");
      for (const r of result)
        if (rows.find((p) => p.id === r.id)?.revision !== r.revision)
          history.delete(r.id);
      rows = result;
      loaded = true;
      warning = "";
      cache();
      choose(active().find((r) => r.id === id) || active()[0]);
    } catch {
      loaded = false;
      warning = "Nie udało się pobrać map. Ponawiam…";
    } finally {
      loading = false;
      statusLine();
      if (pending()) sync();
    }
  }
  async function sync() {
    if (!owner || !pending() || saving || !navigator.onLine || loading) return;
    saving = true;
    warning = "";
    statusLine();
    try {
      for (const row of [...rows]) {
        if (!row.dirty) continue;
        const { id, revision, deleted } = row,
          next = uid(),
          payload = JSON.stringify(row.content);
        if (!revision && deleted) {
          rows = rows.filter((r) => r !== row);
          continue;
        }
        const values = { content: JSON.parse(payload), revision: next };
        const request = revision
          ? (deleted ? table().delete() : table().update(values))
              .eq("owner_id", owner)
              .eq("id", id)
              .eq("revision", revision)
          : table().insert({ ...values, id, owner_id: owner });
        const { data, error } = await request.select("id").maybeSingle();
        if (error && error.code !== "23505") throw error;
        if (!data) {
          const remote = await table()
            .select("id,revision,content")
            .eq("owner_id", owner)
            .eq("id", id)
            .maybeSingle();
          if (remote.error) throw remote.error;
          if (remote.data) rows.push(remote.data);
          history.delete(row.id);
          if (!row.deleted) {
            row.id = uid();
            row.revision = null;
            row.content.name += " (kopia lokalna)";
          } else rows = rows.filter((r) => r !== row);
          if (current) remember();
          if (!current && remote.data) choose(remote.data);
          else refreshList();
          if (remote.data || !row.deleted)
            alert(
              "Mapa zmieniła się na innym urządzeniu. Zachowano wersję serwera i ewentualne zmiany lokalne jako osobną mapę.",
            );
        } else if (deleted) rows = rows.filter((r) => r !== row);
        else {
          row.revision = next;
          row.dirty = !!row.deleted || JSON.stringify(row.content) !== payload;
        }
        cache();
      }
    } catch {
      warning = "Błąd zapisu · ponawiam…";
    } finally {
      saving = false;
      cache();
      if (pending() && !warning) timer = setTimeout(sync, 500);
    }
  }
  window.addEventListener("online", () =>
    pending() ? sync() : tab === 4 && load(),
  );
  window.addEventListener("offline", statusLine);
  setInterval(() => {
    if (pending()) sync();
    else if (!loaded && tab === 4 && !demo) load();
  }, 6000);
  function open() {
    if (!current)
      choose(
        active().find((r) => !demo && r.id === localRead("lastMap")) ||
          active()[0],
      );
    else transform();
    if (!demo && !editing && !gesture) load();
    statusLine();
  }
  function remember() {
    if (!demo && current) {
      localWrite("lastMap", current.id);
      localWrite("camera:" + current.id, cam);
    }
  }
  function refreshList() {
    list.replaceChildren(
      ...active().map((r) => new Option(r.content.name, r.id)),
    );
    if (current) list.value = current.id;
    else list.add(new Option("Mapy", ""));
    for (const el of root.querySelectorAll("button,select"))
      el.disabled = !current && el.id !== "newMap";
    controls();
  }
  let cam = { x: 0, y: 0, z: 1 };
  function choose(row) {
    current = row;
    selected = edge = editing = null;
    link = false;
    cam = (!demo && row && localRead("camera:" + row.id)) ||
      row?.camera || { x: 0, y: 0, z: 1 };
    refreshList();
    paint();
    if (
      row &&
      row.content.nodes.length &&
      !row.camera &&
      (demo || !localRead("camera:" + row.id))
    )
      fit();
    remember();
  }
  list.onchange = () => choose(active().find((r) => r.id === list.value));
  function nameDialog(create) {
    modal(
      create ? "Nowa mapa" : "Zmień nazwę",
      '<form id="mapForm"><label>Nazwa mapy<input id="mapTitle" required maxlength="120"></label><button class="primary">Zapisz</button></form>',
    );
    const title = $("#mapTitle");
    title.value = create ? "Mapa " + (active().length + 1) : content().name;
    title.select();
    $("#mapForm").onsubmit = (e) => {
      e.preventDefault();
      const name = title.value.trim();
      if (!name) return;
      dialog.close();
      if (create) {
        const row = {
          id: uid(),
          revision: null,
          content: { name, nodes: [], links: [] },
        };
        rows.push(row);
        choose(row);
      } else {
        content().name = name;
        refreshList();
      }
      changed();
    };
  }
  $("#newMap").onclick = () => nameDialog(true);
  $("#mapName").onclick = () => nameDialog(false);
  $("#dropMap").onclick = () => {
    if (
      !confirm(
        "Usunąć mapę „" +
          content().name +
          "” ze wszystkimi kartkami i strzałkami?",
      )
    )
      return;
    current.deleted = true;
    history.delete(current.id);
    changed();
    choose(active()[0]);
  };
  function snapshot() {
    const stack = history.get(current.id) || [];
    stack.push(JSON.stringify(content()));
    if (stack.length > 30) stack.shift();
    history.set(current.id, stack);
    $("#mapUndo").disabled = false;
  }
  function undo() {
    const item = history.get(current?.id)?.pop();
    if (item) {
      current.content = { ...JSON.parse(item), name: current.content.name };
      selected = edge = editing = null;
      link = false;
      paint();
      changed();
    }
  }
  $("#mapUndo").onclick = undo;
  function controls() {
    $("#mapUndo").disabled = !history.get(current?.id)?.length;
    $("#linkCard").setAttribute("aria-pressed", link);
    $("#dropCard").disabled = !selected && !edge;
    $(".swatches").hidden = !selected;
    for (const [i, b] of [...$(".swatches").children].entries())
      b.setAttribute("aria-pressed", selected?.color === i);
    const hint = $(".mapHint");
    hint.replaceChildren();
    if (!current || !content().nodes.length) {
      const b = document.createElement("button");
      b.className = "primary";
      b.textContent = current ? "Dodaj kartkę" : "Utwórz mapę";
      b.onclick = () => (current ? add() : $("#newMap").click());
      hint.append(b);
    } else if (link)
      hint.textContent = selected
        ? "Wybierz drugą kartkę"
        : "Wybierz pierwszą kartkę";
    else
      hint.textContent =
        "Kliknij kartkę, aby pisać. Przeciągaj kartki lub tło.";
    for (const el of world.querySelectorAll(".mapCard"))
      el.classList.toggle("picked", el.dataset.id === selected?.id);
  }
  colors.forEach((c, i) => {
    const b = document.createElement("button");
    b.style.setProperty("--note", c);
    b.title = [
      "Żółta",
      "Brzoskwiniowa",
      "Różowa",
      "Fioletowa",
      "Niebieska",
      "Zielona",
    ][i];
    b.onclick = () => {
      if (selected) {
        snapshot();
        selected.color = i;
        paint();
        changed();
      }
    };
    $(".swatches").append(b);
  });
  function transform() {
    world.style.transform =
      "translate(" + cam.x + "px," + cam.y + "px) scale(" + cam.z + ")";
    paper.style.backgroundPosition = cam.x + "px " + cam.y + "px";
    paper.style.backgroundSize = 24 * cam.z + "px " + 24 * cam.z + "px";
    $("#mapScale").textContent = Math.round(cam.z * 100) + "%";
    if (current && demo) current.camera = cam;
  }
  function zoom(z, x = paper.clientWidth / 2, y = paper.clientHeight / 2) {
    z = Math.max(0.1, Math.min(4, z));
    cam.x = x - ((x - cam.x) * z) / cam.z;
    cam.y = y - ((y - cam.y) * z) / cam.z;
    cam.z = z;
    transform();
    remember();
  }
  function fit() {
    const a = content().nodes;
    if (!a.length) return;
    const left = Math.min(...a.map((n) => n.x)),
      top = Math.min(...a.map((n) => n.y)),
      w = Math.max(...a.map((n) => n.x + n.w)) - left,
      h = Math.max(...a.map((n) => n.y + n.h)) - top;
    const z = Math.max(
      0.1,
      Math.min(
        1.5,
        (paper.clientWidth - 48) / w,
        (paper.clientHeight - 200) / h,
      ),
    );
    cam = {
      x: paper.clientWidth / 2 - (left + w / 2) * z,
      y: paper.clientHeight / 2 - (top + h / 2) * z,
      z,
    };
    transform();
    remember();
  }
  $("#fitMap").onclick = fit;
  $("#mapScale").onclick = () => zoom(1);
  $("#mapMore").onclick = () => zoom(cam.z * 1.25);
  $("#mapLess").onclick = () => zoom(cam.z / 1.25);
  paper.onwheel = (e) => {
    if (!current || e.target.tagName === "TEXTAREA") return;
    e.preventDefault();
    const rect = paper.getBoundingClientRect();
    zoom(
      cam.z * Math.exp(-e.deltaY * 0.002),
      e.clientX - rect.left,
      e.clientY - rect.top,
    );
  };

  function drawLinks() {
    const lookup = new Map(content()?.nodes.map((n) => [n.id, n]));
    const paths = (content()?.links || [])
      .map((pair, i) => {
        const a = lookup.get(pair[0]),
          b = lookup.get(pair[1]);
        if (!a || !b) return "";
        const ax = a.x + a.w / 2,
          ay = a.y + a.h / 2,
          bx = b.x + b.w / 2,
          by = b.y + b.h / 2;
        const dx = bx - ax,
          dy = by - ay,
          vertical = Math.abs(dy) / (a.h + b.h) >= Math.abs(dx) / (a.w + b.w);
        const sx = vertical ? 0 : Math.sign(dx),
          sy = vertical ? Math.sign(dy) : 0;
        const x = ax + (sx * a.w) / 2,
          y = ay + (sy * a.h) / 2,
          u = bx - sx * (b.w / 2 + 3),
          v = by - sy * (b.h / 2 + 3);
        const bend = Math.max(32, Math.abs(vertical ? v - y : u - x) * 0.55);
        const path =
          "M" +
          [x, y] +
          " C" +
          [x + sx * bend, y + sy * bend, u - sx * bend, v - sy * bend, u, v];
        return (
          '<path class="wire ' +
          (edge === pair ? "chosen" : "") +
          '" d="' +
          esc(path) +
          '" marker-end="url(#tipArrow)"/><path class="hitWire" data-wire="' +
          i +
          '" d="' +
          esc(path) +
          '"/>'
        );
      })
      .join("");
    arcs.innerHTML =
      '<defs><marker id="tipArrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 L1.5 3Z" fill="currentColor"/></marker></defs>' +
      paths;
  }
  function position(el, n) {
    Object.assign(el.style, {
      left: n.x + "px",
      top: n.y + "px",
      width: n.w + "px",
      height: n.h + "px",
      backgroundColor: colors[n.color],
    });
  }
  function paint() {
    editing = null;
    world.querySelectorAll(".mapCard").forEach((el) => el.remove());
    for (const n of content()?.nodes || []) {
      const el = document.createElement("div");
      el.className = "mapCard";
      el.dataset.id = n.id;
      position(el, n);
      const text = document.createElement("span");
      text.textContent = n.text || "Wpisz tekst";
      el.append(text, document.createElement("i"));
      world.append(el);
    }
    drawLinks();
    controls();
    transform();
  }
  function write(el, n) {
    const area = document.createElement("textarea");
    area.value = n.text;
    area.placeholder = "Wpisz tekst";
    area.setAttribute("aria-label", "Tekst kartki");
    let first = true;
    area.oninput = () => {
      if (first) {
        snapshot();
        first = false;
      }
      n.text = area.value;
      changed();
    };
    area.onblur = () => {
      editing = null;
      const span = document.createElement("span");
      span.textContent = n.text || "Wpisz tekst";
      area.replaceWith(span);
    };
    area.onkeydown = (e) => {
      if (e.key === "Escape" || (e.key === "Enter" && e.ctrlKey)) area.blur();
    };
    editing = area;
    el.firstChild.replaceWith(area);
    area.focus({ preventScroll: true });
  }
  function add(x = paper.clientWidth / 2, y = paper.clientHeight / 2) {
    if (!current) return;
    snapshot();
    const n = {
      id: uid(),
      text: "",
      color: 0,
      w: 168,
      h: 124,
      x: (x - cam.x) / cam.z - 84,
      y: (y - cam.y) / cam.z - 62,
    };
    const free = (x, y) =>
      !content().nodes.some(
        (p) =>
          x < p.x + p.w + 20 &&
          x + n.w + 20 > p.x &&
          y < p.y + p.h + 20 &&
          y + n.h + 20 > p.y,
      );
    for (const [dx, dy] of [
      [0, 0],
      [220, 0],
      [-220, 0],
      [0, 166],
      [0, -166],
      [220, 166],
      [-220, 166],
      [220, -166],
      [-220, -166],
    ]) {
      const a = n.x + dx,
        b = n.y + dy;
      if (
        free(a, b) &&
        a * cam.z + cam.x > 8 &&
        (a + n.w) * cam.z + cam.x < paper.clientWidth - 8 &&
        b * cam.z + cam.y > 80 &&
        (b + n.h) * cam.z + cam.y < paper.clientHeight - 70
      ) {
        n.x = a;
        n.y = b;
        break;
      }
    }
    while (
      content().nodes.some(
        (p) => Math.abs(p.x - n.x) < 18 && Math.abs(p.y - n.y) < 18,
      )
    ) {
      n.x += 26;
      n.y += 26;
    }
    content().nodes.push(n);
    selected = n;
    edge = null;
    link = false;
    paint();
    changed();
    write(world.lastChild, n);
  }
  $("#newCard").onclick = () => add();
  paper.ondblclick = (e) => {
    if (e.target === paper && current) {
      const r = paper.getBoundingClientRect();
      add(e.clientX - r.left, e.clientY - r.top);
    }
  };
  $("#linkCard").onpointerup = (e) => {
    if (e.pointerType === "touch") toggleLink();
  };
  $("#linkCard").onclick = (e) => {
    if (e.pointerType !== "touch") toggleLink();
  };
  function toggleLink() {
    link = !link;
    edge = null;
    drawLinks();
    controls();
  }
  function remove() {
    if (!selected && !edge) return;
    snapshot();
    const c = content();
    c.nodes = c.nodes.filter((n) => n !== selected);
    c.links = c.links.filter((p) => p !== edge && !p.includes(selected?.id));
    selected = edge = null;
    link = false;
    paint();
    changed();
  }
  $("#dropCard").onclick = remove;
  document.addEventListener("keydown", (e) => {
    if (
      tab !== 4 ||
      dialog.open ||
      editing ||
      !current ||
      e.target.matches("input,textarea,select")
    )
      return;
    if (e.key === "Delete") remove();
    if (e.key === "Escape") {
      link = false;
      selected = edge = null;
      controls();
      drawLinks();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo();
    }
  });
  const pointers = new Map();
  let gesture;
  function pinch() {
    const [a, b] = [...pointers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  paper.onpointerdown = (e) => {
    if (!current || e.button !== 0 || e.target.tagName === "TEXTAREA") return;
    editing?.blur();
    e.preventDefault();
    paper.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size > 1) {
      if (gesture?.moved) changed();
      gesture = { pinch: pinch() };
      return;
    }
    const el = e.target.closest(".mapCard"),
      n = el && content().nodes.find((p) => p.id === el.dataset.id);
    if (link && n) {
      if (!selected) selected = n;
      else if (selected !== n) {
        if (
          !content().links.some(([a, b]) => a === selected.id && b === n.id)
        ) {
          snapshot();
          content().links.push([selected.id, n.id]);
          changed();
        }
        link = false;
        selected = null;
        drawLinks();
      }
      controls();
      return;
    }
    edge = content().links[e.target.dataset.wire] || null;
    selected = n;
    link = false;
    controls();
    drawLinks();
    if (edge) return;
    if (el) world.append(el);
    gesture = {
      el,
      n,
      orig: { ...(n || cam) },
      x: e.clientX,
      y: e.clientY,
      size: e.target.tagName === "I",
    };
  };
  paper.onpointermove = (e) => {
    if (!pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, e);
    const g = gesture;
    if (g.pinch) {
      if (pointers.size < 2) return;
      const p = pinch(),
        r = paper.getBoundingClientRect();
      cam.x += p.x - g.pinch.x;
      cam.y += p.y - g.pinch.y;
      zoom((cam.z * p.d) / g.pinch.d, p.x - r.left, p.y - r.top);
      g.pinch = p;
      return;
    }
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    if (!g.moved && g.n) snapshot();
    g.moved = true;
    if (!g.n) {
      cam.x = g.orig.x + dx;
      cam.y = g.orig.y + dy;
      transform();
      return;
    }
    if (g.size) {
      g.n.w = Math.max(92, g.orig.w + dx / cam.z);
      g.n.h = Math.max(64, g.orig.h + dy / cam.z);
    } else {
      g.n.x = g.orig.x + dx / cam.z;
      g.n.y = g.orig.y + dy / cam.z;
    }
    position(g.el, g.n);
    drawLinks();
  };
  function endGesture(e) {
    if (!pointers.delete(e.pointerId)) return;
    const g = gesture;
    gesture = null;
    if (!g || g.pinch) return;
    if (g.moved) {
      if (g.n) changed();
      else remember();
    } else if (g.n && !g.size && e.type === "pointerup") write(g.el, g.n);
  }
  paper.onpointerup =
    paper.onpointercancel =
    paper.onlostpointercapture =
      endGesture;
  return { open, pending, resume };
})();
