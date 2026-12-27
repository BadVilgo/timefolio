const mapDesk = (() => {
  const root = document.createElement("section");
  root.id = "mapDesk";
  $("main").append(root);
  root.innerHTML = `<div class="mapHead flex">
<select id="mapList" aria-label="Mapy"></select><button id="newMap">+ Mapa</button>
<button id="mapName" title="Zmień nazwę">✎</button><button id="dropMap" title="Usuń mapę">×</button>
<small id="mapState" role="status"></small>
<div class="mapSearch flex"><input type="search" id="mapFind" placeholder="Szukaj kartek" aria-label="Szukaj kartek"><small id="mapMatches"></small><button id="mapPrev" title="Poprzedni wynik">‹</button><button id="mapNext" title="Następny wynik">›</button></div>
<button id="lockMap" title="Blokada edycji">🔓</button><button id="hideTools" title="Ukryj narzędzia">◫</button></div>
<div class="mapFrame">
<div id="mapPaper"><div id="world"><svg id="arcs"></svg></div><div id="selectionBox" hidden></div></div>
<div class="mapTools dock">
<button id="cursorMap" title="Kursor · zaznacz obszar">➤</button><button id="grabMap" title="Przesuwaj planszę">✋</button>
<button id="newCard" title="Dodaj kartkę" class="primary">＋</button>
<button id="newText" title="Tekst">T</button><button id="newShape" title="Kształty">◇</button>
<button id="linkCard" title="Połącz">↗</button><button id="mapExtras" title="Więcej">•••</button></div>
<div class="mapActions dock" hidden>
<button id="mapSelect">Zaznacz kilka</button><button id="mapAll">Zaznacz wszystko</button><button id="mapCopy">Kopiuj</button><button id="mapPaste">Wklej</button><button id="mapGrid">Siatka</button>
<button id="mapLeft">Do lewej</button><button id="mapTop">Do góry</button><button id="distributeX">Ułóż poziomo</button><button id="distributeY">Ułóż pionowo</button>
<button id="fitSelection">Dopasuj zaznaczenie</button><button id="mapHome">Do środka</button>
<small>Shift + klik · wiele kartek &nbsp; Alt + przeciągnięcie · kopia &nbsp; Spacja · przesuń widok</small></div>
<div id="shapeMenu" class="dock" hidden><button data-shape="rect">Prostokąt</button><button data-shape="oval">Elipsa</button><button data-shape="diamond">Romb</button></div>
<div id="noteTools" class="dock" hidden>
<button id="noteColors" title="Kolor kartki">●</button><button id="noteFormat" title="Formatowanie">Aa</button>
<button id="mapDuplicate" title="Duplikuj">⧉</button><button id="dropCard" title="Usuń">Usuń</button><button id="noteMore" title="Opcje">⋯</button>
<div class="swatches" hidden></div>
<div id="typeTools" hidden>
<button id="mapBold" title="Pogrubienie"><b>B</b></button><button id="mapItalic" title="Kursywa"><em>I</em></button>
<button id="mapUnderline" title="Podkreślenie"><u>U</u></button><button id="mapStrike" title="Przekreślenie"><s>S</s></button><button id="mapBullets" title="Lista punktowana">• ☰</button>
<input type="color" id="mapInk" title="Kolor tekstu">
<select id="mapSize" aria-label="Rozmiar tekstu"><option>12</option><option>16</option><option>20</option><option>24</option><option>32</option><option>40</option></select>
<select id="mapAlign" aria-label="Wyrównanie tekstu"><option value="left">Od lewej</option><option value="center">Środek</option><option value="right">Od prawej</option></select></div>
<div id="wireTools" hidden>
<select id="wireType" title="Przebieg"><option value="curve">Łuk</option><option value="straight">Prosta</option><option value="elbow">Łamana</option></select>
<select id="wireEnds" title="Groty"><option value="end">→</option><option value="both">↔</option><option value="none">—</option></select>
<button id="wireDash" title="Linia przerywana">┄</button><input id="wireColor" title="Kolor linii" type="color">
<select id="wireWidth" title="Grubość"><option>1</option><option>2</option><option>3.5</option><option>5</option><option>8</option></select>
<input id="wireLabel" placeholder="Etykieta" maxlength="120"></div></div>
<div class="dock" id="mapMenu" hidden></div>
<div class="mapHint"></div>
<div class="mapHistory dock"><button id="mapUndo" title="Cofnij">↶</button><button id="mapRedo" title="Ponów">↷</button></div>
<div class="mapZoom dock"><button id="mapLess" aria-label="Pomniejsz">−</button><button id="mapScale">100%</button><button id="mapMore" aria-label="Powiększ">+</button><button id="fitMap">Dopasuj</button><button id="mapFull" title="Pełny ekran">⛶</button></div></div>
<button id="showTools" hidden>Pokaż narzędzia</button>`;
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
      if (
        root.contains(document.activeElement) &&
        document.activeElement.matches("input")
      )
        return;
      const id = current?.id || localRead("lastMap");
      for (const r of result)
        if (rows.find((p) => p.id === r.id)?.revision !== r.revision) {
          history.delete(r.id);
          redoStack.delete(r.id);
        }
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
          redoStack.delete(row.id);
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
    select();
    closeMenus();
    multi = pan = false;
    $("#mapFind").value = "";
    $("#mapMatches").textContent = "";
    locked = demo ? locked : !!localRead("mapLock");
    grid = demo ? grid : !!localRead("mapGrid");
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
  list.onchange = () => {
    choose(active().find((r) => r.id === list.value));
    list.blur();
  };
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
    redoStack.delete(current.id);
    changed();
    choose(active()[0]);
  };
  function snapshot() {
    redoStack.delete(current.id);
    $("#mapRedo").disabled = true;
    const stack = history.get(current.id) || [];
    stack.push(JSON.stringify(content()));
    if (stack.length > 30) stack.shift();
    history.set(current.id, stack);
    $("#mapUndo").disabled = false;
  }

  const redoStack = new Map();
  let pan = false,
    grid = false,
    space = false;
  const paperTools = $("#noteTools"),
    actions = $(".mapActions"),
    menu = $("#mapMenu");
  function closeMenus() {
    extras(false);
    menu.hidden =
      $("#shapeMenu").hidden =
      $("#typeTools").hidden =
      $(".swatches").hidden =
        true;
  }
  let group = new Set(),
    multi = false,
    locked = false,
    clip,
    hitIndex = 0;
  function select(nodes = []) {
    group = new Set(nodes);
    selected = nodes.at(-1) || null;
    edge = null;
  }
  function extras(show) {
    $(".mapActions").hidden = !show;
    $("#mapExtras").setAttribute("aria-expanded", show);
  }
  $("#mapExtras").onclick = () => {
    const show = actions.hidden;
    closeMenus();
    extras(show);
  };
  function updateTools() {
    $("#mapRedo").disabled = !redoStack.get(current?.id)?.length;
    $("#mapSelect").setAttribute("aria-pressed", multi);
    $("#lockMap").setAttribute("aria-pressed", locked);
    $("#lockMap").textContent = locked ? "🔒" : "🔓";
    paper.classList.toggle("locked", locked);
    paper.classList.toggle("multiple", group.size > 1);
    $("#mapPaste").disabled = !clip || !current;
    for (const key of ["Copy", "Duplicate", "Bold", "Italic", "Size", "Align"])
      $("#map" + key).disabled = !selected;
    for (const key of ["Left", "Top"])
      $("#map" + key).disabled = group.size < 2 || locked;
    $("#mapSize").value = selected?.font || 16;
    $("#mapAlign").value = selected?.align || "center";
    $("#mapBold").setAttribute("aria-pressed", !!selected?.bold);
    $("#mapItalic").setAttribute("aria-pressed", !!selected?.italic);
    $("#mapFind").disabled = !current;
    $("#cursorMap").setAttribute("aria-pressed", !pan && !link);
    $("#grabMap").setAttribute("aria-pressed", pan);
    $("#mapGrid").setAttribute("aria-pressed", grid);
    $("#mapInk").value = selected?.ink || "#2d2935";
    for (const key of ["underline", "strike", "bullets"])
      $("#map" + cap(key)).setAttribute("aria-pressed", !!selected?.[key]);
    for (const key of [
      "newCard",
      "newText",
      "newShape",
      "mapDuplicate",
      "mapName",
      "dropMap",
      "mapUndo",
      "mapRedo",
      "mapPaste",
      "linkCard",
      "distributeX",
      "distributeY",
    ]) {
      const el = $("#" + key);
      if (!["mapRedo", "mapPaste", "mapDuplicate"].includes(key))
        el.disabled =
          !current || (key === "mapUndo" && !history.get(current?.id)?.length);
      if (locked) el.disabled = true;
    }
    $("#fitSelection").disabled = !selected;
    $("#lockMap").disabled = false;
    $("#newMap").disabled = locked;
    paper.classList.toggle("pan", pan || space);
    paper.classList.toggle("snapGrid", grid);
  }
  $("#lockMap").onclick = () => {
    select();
    closeMenus();
    link = multi = false;
    locked = !locked;
    if (!demo) localWrite("mapLock", locked);
    drawLinks();
    controls();
  };
  $("#mapSelect").onclick = () => {
    multi = !multi;
    link = pan = false;
    closeMenus();
    controls();
  };
  function selectAll() {
    select(content().nodes);
    link = false;
    drawLinks();
    controls();
  }
  $("#mapAll").onclick = () => {
    selectAll();
    closeMenus();
  };
  function copyGroup() {
    if (!group.size) return;
    const ids = new Set([...group].map((n) => n.id));
    clip = structuredClone({
      nodes: [...group],
      links: content().links.filter(([a, b]) => ids.has(a) && ids.has(b)),
    });
    controls();
  }
  function pasteGroup(alt = false) {
    if (!clip || !current || locked) return;
    snapshot();
    const { nodes, links } = structuredClone(clip),
      ids = new Map();
    let dx = 32,
      dy = 32;
    const first = nodes[0];
    if (!visible(first)) {
      dx = (paper.clientWidth / 2 - cam.x) / cam.z - first.x - first.w / 2;
      dy = (paper.clientHeight / 2 - cam.y) / cam.z - first.y - first.h / 2;
    }
    while (
      content().nodes.some(
        (p) =>
          Math.abs(p.x - first.x - dx) < 2 && Math.abs(p.y - first.y - dy) < 2,
      )
    ) {
      dx += 32;
      dy += 32;
    }
    if (alt === true) dx = dy = 0;
    for (const n of nodes) {
      ids.set(n.id, uid());
      n.id = ids.get(n.id);
      n.x += dx;
      n.y += dy;
    }
    content().nodes.push(...nodes);
    content().links.push(
      ...links.map(([a, b, ...rest]) => [ids.get(a), ids.get(b), ...rest]),
    );
    select(nodes);
    link = false;
    extras(false);
    paint();
    changed();
    if (!alt && !visible(first)) center(first);
  }
  function duplicate() {
    if (group.size) {
      copyGroup();
      pasteGroup();
    }
  }
  $("#mapCopy").onclick = copyGroup;
  $("#mapPaste").onclick = () => pasteGroup();
  $("#mapDuplicate").onclick = duplicate;
  function align(key) {
    if (locked || group.size < 2 || [...group].some((n) => n.fixed)) return;
    snapshot();
    const min = Math.min(...[...group].map((n) => n[key]));
    for (const n of group) n[key] = min;
    paint();
    changed();
  }
  $("#mapLeft").onclick = () => align("x");
  $("#mapTop").onclick = () => align("y");
  const measure = document.createElement("div");
  measure.className = "noteMeasure";
  root.append(measure);
  function styleText(el, n) {
    el.style.fontSize = (n.font || 16) + "px";
    el.style.fontWeight = n.bold ? "700" : "400";
    el.style.fontStyle = n.italic ? "italic" : "normal";
    el.style.textAlign = n.align || "center";
    el.style.color =
      n.ink ||
      (n.kind === "text" && document.body.classList.contains("dark")
        ? "#edf0ff"
        : "#2d2935");
    el.style.textDecoration =
      [n.underline ? "underline" : "", n.strike ? "line-through" : ""]
        .join(" ")
        .trim() || "none";
  }
  function height(n) {
    styleText(measure, n);
    measure.style.width =
      Math.max(
        1,
        n.w * (n.kind === "diamond" ? 0.58 : n.kind === "oval" ? 0.78 : 1) - 24,
      ) + "px";
    measure.textContent = caption(n) + "\u200b";
    n.h = Math.max(
      n.minHeight ?? n.h,
      (measure.offsetHeight + 38) * (n.kind === "diamond" ? 1.8 : 1),
    );
  }
  function format(key, val) {
    if (!selected || locked) return;
    snapshot();
    for (const n of group) {
      n.minHeight ??= n.h;
      n[key] = val;
      height(n);
    }
    paint();
    changed();
  }
  $("#mapBold").onclick = () => format("bold", !selected.bold);
  $("#mapItalic").onclick = () => format("italic", !selected.italic);
  $("#mapSize").onchange = (e) => format("font", +e.target.value);
  $("#mapAlign").onchange = (e) => format("align", e.target.value);
  function visible(n) {
    const x = cam.x + (n.x + n.w / 2) * cam.z,
      y = cam.y + (n.y + n.h / 2) * cam.z;
    return (
      x > 30 &&
      y > 95 &&
      x < paper.clientWidth - 30 &&
      y + (n.h * cam.z) / 2 <
        paper.clientHeight - (paper.clientWidth < 800 ? 136 : 75)
    );
  }
  function center(n) {
    cam.x = paper.clientWidth / 2 - (n.x + n.w / 2) * cam.z;
    cam.y = paper.clientHeight / 2 - (n.y + n.h / 2) * cam.z;
    transform();
    remember();
  }
  function find(step = 0) {
    const term = $("#mapFind").value.trim().toLocaleLowerCase();
    const hits = term
      ? content().nodes.filter((n) => n.text.toLocaleLowerCase().includes(term))
      : [];
    hitIndex =
      step && hits.length ? (hitIndex + step + hits.length) % hits.length : 0;
    $("#mapMatches").textContent = term
      ? hits.length
        ? hitIndex + 1 + " / " + hits.length
        : "0 / 0"
      : "";
    if (hits.length) {
      const n = hits[hitIndex];
      select([n]);
      link = multi = false;
      extras(false);
      drawLinks();
      controls();
      cam.z = Math.min(
        1.5,
        Math.max(0.1, (paper.clientWidth - 50) / n.w),
        Math.max(0.1, (paper.clientHeight - 210) / n.h),
        Math.max(1, cam.z),
      );
      center(n);
    }
  }
  $("#mapFind").oninput = () => find();
  $("#mapFind").onkeydown = (e) => {
    if (e.key === "Enter") find(e.shiftKey ? -1 : 1);
    if (e.key === "Escape") {
      e.target.value = "";
      find();
      e.target.blur();
    }
  };
  $("#mapPrev").onclick = () => find(-1);
  $("#mapNext").onclick = () => find(1);
  function restore(from, to) {
    if (locked) return;
    const item = from.get(current?.id)?.pop();
    if (!item) return;
    const stack = to.get(current.id) || [];
    stack.push(JSON.stringify(content()));
    to.set(current.id, stack);
    current.content = { ...JSON.parse(item), name: current.content.name };
    select();
    link = false;
    paint();
    changed();
  }
  function undo() {
    restore(history, redoStack);
  }
  function redo() {
    restore(redoStack, history);
  }
  $("#mapRedo").onclick = redo;

  function distribute(horizontal) {
    const [axis, size, cross] = horizontal ? ["x", "w", "y"] : ["y", "h", "x"];
    const a = [...group].sort((a, b) => a[axis] - b[axis]);
    if (locked || a.length < 2 || a.some((n) => n.fixed)) return;
    snapshot();
    let pos = a[0][axis];
    for (const n of a) {
      n[axis] = pos;
      n[cross] = a[0][cross];
      pos += n[size] + 48;
    }
    closeMenus();
    paint();
    changed();
    fit(a);
  }
  $("#distributeX").onclick = () => distribute(true);
  $("#distributeY").onclick = () => distribute(false);
  $("#mapGrid").onclick = () => {
    grid = !grid;
    if (!demo) localWrite("mapGrid", grid);
    controls();
  };
  $("#mapHome").onclick = () => {
    closeMenus();
    cam = { x: 0, y: 0, z: 1 };
    if (content().nodes.length) {
      const a = content().nodes;
      center({
        x:
          (Math.min(...a.map((n) => n.x)) +
            Math.max(...a.map((n) => n.x + n.w))) /
          2,
        y:
          (Math.min(...a.map((n) => n.y)) +
            Math.max(...a.map((n) => n.y + n.h))) /
          2,
        w: 0,
        h: 0,
      });
    }
    transform();
    remember();
  };
  $("#fitSelection").onclick = () => {
    closeMenus();
    fit([...group]);
  };
  function hideTools(v) {
    root.classList.toggle("quiet", v);
    $("#showTools").hidden = !v;
    closeMenus();
  }
  $("#hideTools").onclick = () => hideTools(true);
  $("#showTools").onclick = () => hideTools(false);
  $("#mapFull").onclick = async () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (!root.classList.contains("expanded") && root.requestFullscreen)
      try {
        await root.requestFullscreen();
        return;
      } catch {}
    root.classList.toggle("expanded");
  };
  function mode(hand) {
    pan = hand;
    multi = link = false;
    closeMenus();
    controls();
  }
  $("#grabMap").onclick = () => mode(true);
  $("#cursorMap").onclick = () => mode(false);
  $("#newShape").onclick = () => {
    const show = $("#shapeMenu").hidden;
    closeMenus();
    $("#shapeMenu").hidden = !show;
  };
  for (const b of root.querySelectorAll("[data-shape]"))
    b.onclick = () => add(undefined, undefined, b.dataset.shape);
  $("#newText").onclick = () => add(undefined, undefined, "text");
  $("#mapUndo").onclick = undo;
  $("#noteFormat").onclick = () => togglePanel($("#typeTools"));
  $("#noteColors").onclick = () => togglePanel($(".swatches"));
  function togglePanel(el) {
    const show = el.hidden;
    closeMenus();
    el.hidden = !show;
    placeTools();
  }
  for (const key of ["underline", "strike", "bullets"])
    $("#map" + cap(key)).onclick = () => format(key, !selected[key]);
  $("#mapInk").onchange = (e) => format("ink", e.target.value);
  function caption(n) {
    return n.bullets
      ? n.text
          .split("\n")
          .map((t) => "• " + t)
          .join("\n")
      : n.text;
  }
  function placeTools() {
    if (!current || paperTools.hidden || (!edge && !selected)) return;
    const x = edge
      ? paper.clientWidth / 2
      : cam.x + (selected.x + selected.w / 2) * cam.z;
    const y = edge
      ? 12
      : cam.y + selected.y * cam.z - paperTools.offsetHeight - 25;
    const vertical =
      selected &&
      content().links.some(([a, b]) => {
        if (a !== selected.id && b !== selected.id) return false;
        const other = content().nodes.find(
          (n) => n.id === (a === selected.id ? b : a),
        );
        return other && sideTo(selected, ...mid(other)) === "top";
      });
    const offset =
      vertical && x + paperTools.offsetWidth + 45 < paper.clientWidth
        ? paperTools.offsetWidth / 2 + 38
        : 0;
    paperTools.style.left =
      Math.max(
        6,
        Math.min(
          paper.clientWidth - paperTools.offsetWidth - 6,
          x + offset - paperTools.offsetWidth / 2,
        ),
      ) + "px";
    paperTools.style.top =
      Math.max(
        6,
        Math.min(paper.clientHeight - paperTools.offsetHeight - 65, y),
      ) + "px";
  }
  new ResizeObserver(placeTools).observe(paper);
  function controls() {
    updateTools();
    $("#linkCard").setAttribute("aria-pressed", link);
    paperTools.hidden = locked || (!selected && !edge);
    for (const key of ["noteColors", "noteFormat", "mapDuplicate", "noteMore"])
      $("#" + key).hidden = !!edge;
    $("#wireTools").hidden = !edge;
    if (edge) {
      $(".swatches").hidden = $("#typeTools").hidden = true;
      wireFields();
    }
    $("#noteColors").style.color = colors[selected?.color || 0];
    for (const [i, b] of [...$(".swatches").children].entries())
      b.setAttribute("aria-pressed", selected?.color === i);
    const hint = $(".mapHint");
    hint.replaceChildren();
    if (!current || !content().nodes.length) {
      if (locked) hint.textContent = "Edycja zablokowana";
      else {
        const b = document.createElement("button");
        b.className = "primary";
        b.textContent = current ? "Dodaj kartkę" : "Utwórz mapę";
        b.onclick = () => (current ? add() : $("#newMap").click());
        hint.append(b);
      }
    } else if (link)
      hint.textContent = selected
        ? "Wybierz drugą kartkę"
        : "Wybierz pierwszą kartkę";
    else if (multi) hint.textContent = "Zaznaczono " + group.size;
    else if (locked) hint.textContent = "Edycja zablokowana";
    const ids = new Set([...group].map((n) => n.id));
    for (const el of world.querySelectorAll(".mapCard"))
      el.classList.toggle("picked", ids.has(el.dataset.id));
    placeTools();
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
      if (!selected || locked) return;
      snapshot();
      for (const n of group) {
        n.color = i;
        if (n.kind === "text") n.kind = "note";
      }
      paint();
      changed();
    };
    $(".swatches").append(b);
  });
  function nodeEl(n) {
    return [...world.querySelectorAll(".mapCard")].find(
      (el) => el.dataset.id === n.id,
    );
  }
  function context(n, x, y) {
    if (!n || locked) return;
    editing?.blur();
    closeMenus();
    if (!group.has(n)) select([n]);
    link = false;
    controls();
    drawLinks();
    menu.replaceChildren();
    const option = (label, fn) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => {
        menu.hidden = true;
        fn();
      };
      menu.append(b);
    };
    const layer = (front) => {
      snapshot();
      const others = content().nodes.filter((p) => !group.has(p));
      content().nodes = front ? [...others, ...group] : [...group, ...others];
      paint();
      changed();
    };
    option("Edytuj", () => {
      select([n]);
      controls();
      write(nodeEl(n), n);
    });
    option("Kopiuj", copyGroup);
    option("Duplikuj", duplicate);
    option("Zmień kolor", () => togglePanel($(".swatches")));
    option("Połącz z inną kartką", () => {
      select([n]);
      toggleLink();
    });
    option(n.fixed ? "Odblokuj pozycję" : "Zablokuj pozycję", () =>
      format("fixed", !n.fixed),
    );
    option("Przenieś na wierzch", () => layer(true));
    option("Przenieś pod spód", () => layer(false));
    option("Usuń", remove);
    menu.hidden = false;
    menu.style.left =
      Math.max(5, Math.min(x, paper.clientWidth - menu.offsetWidth - 6)) + "px";
    menu.style.top =
      Math.max(5, Math.min(y, paper.clientHeight - menu.offsetHeight - 6)) +
      "px";
  }
  $("#noteMore").onclick = () =>
    context(selected, paperTools.offsetLeft, paperTools.offsetTop + 35);
  paper.oncontextmenu = (e) => {
    e.preventDefault();
    if (gesture) return;
    const el = e.target.closest(".mapCard"),
      r = paper.getBoundingClientRect();
    if (el)
      context(
        content().nodes.find((n) => n.id === el.dataset.id),
        e.clientX - r.left,
        e.clientY - r.top,
      );
  };

  function transform() {
    world.style.transform =
      "translate(" + cam.x + "px," + cam.y + "px) scale(" + cam.z + ")";
    paper.style.backgroundPosition = cam.x + "px " + cam.y + "px";
    paper.style.backgroundSize = 24 * cam.z + "px " + 24 * cam.z + "px";
    $("#mapScale").textContent = Math.round(cam.z * 100) + "%";
    placeTools();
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
  function fit(a = content().nodes) {
    if (!a.length) return;
    const left = Math.min(...a.map((n) => n.x)),
      top = Math.min(...a.map((n) => n.y)),
      w = Math.max(...a.map((n) => n.x + n.w)) - left,
      h = Math.max(...a.map((n) => n.y + n.h)) - top;
    const z = Math.max(
      0.1,
      Math.min(
        1.5,
        (paper.clientWidth - (paper.clientWidth < 800 ? 54 : 188)) / w,
        (paper.clientHeight - (paper.clientWidth < 800 ? 262 : 200)) / h,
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
  $("#fitMap").onclick = () => fit();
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

  const sides = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const wireDefaults = {
    type: "curve",
    ends: "end",
    color: "#555875",
    width: 3.5,
    label: "",
    dash: false,
  };
  function wireFields() {
    const values = { ...wireDefaults, ...edge[2] };
    for (const key of ["type", "ends", "color", "width", "label"])
      $("#wire" + cap(key)).value = values[key];
    $("#wireDash").setAttribute("aria-pressed", !!values.dash);
  }
  function wireChange(k, v, save = true) {
    if (!edge || locked) return;
    if (save) snapshot();
    edge[2] = { ...edge[2], [k]: v };
    drawLinks();
    changed();
  }
  for (const k of ["type", "ends", "color", "width"])
    $("#wire" + cap(k)).onchange = (e) => wireChange(k, e.target.value);
  $("#wireDash").onclick = () => {
    wireChange("dash", !edge[2]?.dash);
    wireFields();
  };
  let labeling = false;
  $("#wireLabel").oninput = (e) => {
    wireChange("label", e.target.value, !labeling);
    labeling = true;
  };
  $("#wireLabel").onblur = () => (labeling = false);
  const mid = (n) => [n.x + n.w / 2, n.y + n.h / 2];
  function sideTo(n, x, y) {
    const [cx, cy] = mid(n);
    return Math.abs(x - cx) / n.w > Math.abs(y - cy) / n.h
      ? x < cx
        ? "left"
        : "right"
      : y < cy
        ? "top"
        : "bottom";
  }
  function point(n, side) {
    const [sx, sy] = sides[side],
      [x, y] = mid(n);
    return [x + sx * (n.w / 2 + 4), y + sy * (n.h / 2 + 4)];
  }
  function drawLinks() {
    const lookup = new Map(content()?.nodes.map((n) => [n.id, n]));
    arcs.replaceChildren();
    const svg = (tag, attrs, parent = arcs) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      parent.append(el);
      return el;
    };
    const defs = svg("defs", {});
    for (const [i, pair] of (content()?.links || []).entries()) {
      const a = lookup.get(pair[0]),
        b = lookup.get(pair[1]);
      if (!a || !b) continue;
      const opts = { ...wireDefaults, ...pair[2] };
      const start = Object.hasOwn(sides, opts.start)
        ? opts.start
        : sideTo(a, ...mid(b));
      const end = Object.hasOwn(sides, opts.finish)
        ? opts.finish
        : sideTo(b, ...mid(a));
      const [x, y] = point(a, start),
        [u, v] = point(b, end),
        [dx, dy] = sides[start],
        [ex, ey] = sides[end];
      const bend = Math.max(26, Math.hypot(u - x, v - y) * 0.4);
      let d = "M" + [x, y];
      if (opts.type === "straight") d += " L" + [u, v];
      else if (opts.type === "elbow") {
        const mx = (x + u) / 2,
          my = (y + v) / 2;
        const pts =
          dx && ex
            ? [mx, y, mx, v]
            : dy && ey
              ? [x, my, u, my]
              : dx
                ? [u, y]
                : [x, v];
        d += " L" + [...pts, u, v];
      } else
        d +=
          " C" +
          [x + dx * bend, y + dy * bend, u + ex * bend, v + ey * bend, u, v];
      const color = /^#[0-9a-f]{6}$/i.test(opts.color)
          ? opts.color
          : wireDefaults.color,
        width = Number(opts.width) || 3.5;
      const marker = svg(
        "marker",
        {
          id: "wireHead" + i,
          markerWidth: 7,
          markerHeight: 7,
          refX: 6,
          refY: 3,
          orient: "auto-start-reverse",
        },
        defs,
      );
      svg("path", { d: "M0 0 L6 3 L0 6 L1.5 3Z", fill: color }, marker);
      if (pair === edge)
        svg("path", {
          d,
          fill: "none",
          stroke: "#aa9aff",
          "stroke-width": width + 6,
          opacity: 0.45,
        });
      const line = svg("path", { class: "wire", d });
      line.style.stroke = color;
      line.style.strokeWidth = width;
      if (opts.dash)
        line.setAttribute("stroke-dasharray", width * 3 + " " + width * 2);
      if (opts.ends !== "none")
        line.setAttribute("marker-end", "url(#wireHead" + i + ")");
      if (opts.ends === "both")
        line.setAttribute("marker-start", "url(#wireHead" + i + ")");
      svg("path", { class: "hitWire", d, "data-wire": i });
      if (opts.label) {
        const p = line.getPointAtLength(line.getTotalLength() / 2);
        svg("text", {
          x: p.x,
          y: p.y + 5,
          "text-anchor": "middle",
          class: "wireText",
          "data-wire": i,
        }).textContent = opts.label;
      }
      if (pair === edge && !locked) {
        for (const [j, px, py, sx, sy] of [
          [0, x, y, dx, dy],
          [1, u, v, ex, ey],
        ]) {
          svg("circle", {
            cx: px + sx * 9,
            cy: py + sy * 9,
            r: 8 / Math.min(1, cam.z),
            class: "wireHandle",
            "data-end": j,
          });
        }
      }
    }
  }
  function connect(a, b, start, finish) {
    if (!a || !b || a === b || locked) return;
    snapshot();
    content().links.push([a.id, b.id, { start, finish }]);
    select();
    link = false;
    paint();
    changed();
  }
  function child(source, side) {
    const [dx, dy] = sides[side];
    const n = {
      ...source,
      id: uid(),
      text: "",
      fixed: false,
      minHeight: source.h,
      x: source.x + dx * (source.w + 68),
      y: source.y + dy * (source.h + 68),
    };
    while (
      content().nodes.some(
        (p) => Math.abs(p.x - n.x) < n.w && Math.abs(p.y - n.y) < n.h,
      )
    ) {
      n.x += dx * (n.w + 68);
      n.y += dy * (n.h + 68);
    }
    snapshot();
    content().nodes.push(n);
    content().links.push([source.id, n.id, { start: side }]);
    select([n]);
    paint();
    changed();
    if (!visible(n)) center(n);
    write(nodeEl(n), n);
  }

  function position(el, n) {
    el.style.setProperty("--diamond", colors[n.color]);
    Object.assign(el.style, {
      left: n.x + "px",
      top: n.y + "px",
      width: n.w + "px",
      height: n.h + "px",
      backgroundColor: n.kind === "text" ? "transparent" : colors[n.color],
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
      styleText(el, n);
      el.dataset.kind = n.kind || "note";
      el.classList.toggle("fixed", !!n.fixed);
      const text = document.createElement("span");
      text.textContent = caption(n) || "Wpisz tekst";
      el.append(text, document.createElement("i"));
      for (const side of Object.keys(sides)) {
        const handle = document.createElement("button");
        handle.className = "port " + side;
        handle.dataset.side = side;
        handle.setAttribute("aria-label", "Dodaj połączoną kartkę · " + side);
        handle.onclick = (e) => {
          if (e.detail === 0 && !locked) child(n, side);
        };
        handle.title = "Kliknij, aby dodać kartkę, lub przeciągnij połączenie";
        el.append(handle);
      }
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
      n.minHeight ??= n.h;
      n.text = area.value;
      height(n);
      position(el, n);
      drawLinks();
      placeTools();
      avoidKeyboard();
      changed();
    };
    area.onblur = () => {
      editing = null;
      const span = document.createElement("span");
      span.textContent = caption(n) || "Wpisz tekst";
      area.replaceWith(span);
    };
    area.onkeydown = (e) => {
      if (e.key === "Escape" || (e.key === "Enter" && e.ctrlKey)) area.blur();
    };
    if (locked) return;
    editing = area;
    styleText(area, n);
    el.firstChild.replaceWith(area);
    area.focus({ preventScroll: true });
    avoidKeyboard();
  }
  function add(
    x = paper.clientWidth / 2,
    y = paper.clientHeight / 2,
    kind = "note",
  ) {
    if (!current || locked) return;
    mode(false);
    snapshot();
    const n = {
      id: uid(),
      text: "",
      color: 0,
      kind,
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
    select([n]);
    edge = null;
    link = false;
    paint();
    changed();
    write(nodeEl(n), n);
  }
  $("#newCard").onclick = () => add();
  paper.ondblclick = (e) => {
    if (e.target === paper && current && !pan && !locked) {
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

  function avoidKeyboard() {
    if (
      !editing ||
      !window.visualViewport ||
      !matchMedia("(pointer:coarse)").matches
    )
      return;
    const v = visualViewport,
      box = editing.getBoundingClientRect();
    const shift = Math.min(0, v.height + v.offsetTop - 18 - box.bottom);
    if (shift < 0) {
      cam.y += shift;
      transform();
    }
  }
  window.visualViewport?.addEventListener("resize", avoidKeyboard);
  function toggleLink() {
    if (locked) return;
    closeMenus();
    pan = multi = false;
    link = !link;
    edge = null;
    drawLinks();
    controls();
  }
  function remove() {
    if (locked || (!selected && !edge)) return;
    snapshot();
    const ids = new Set([...group].map((n) => n.id)),
      c = content();
    c.nodes = c.nodes.filter((n) => !group.has(n));
    c.links = c.links.filter(
      (p) => p !== edge && !ids.has(p[0]) && !ids.has(p[1]),
    );
    select();
    link = false;
    closeMenus();
    paint();
    changed();
  }
  $("#dropCard").onclick = remove;
  document.addEventListener("keydown", (e) => {
    if (tab !== 4 || dialog.open || !current) return;
    const k = e.key.toLowerCase(),
      cmd = e.ctrlKey || e.metaKey;
    if (cmd && k === "f") {
      e.preventDefault();
      $("#mapFind").focus();
      $("#mapFind").select();
      return;
    }
    if (editing && cmd && k === "d") {
      e.preventDefault();
      editing.blur();
      duplicate();
      return;
    }
    if (editing || e.target.matches("input,textarea,select")) return;
    if (k === "escape") {
      cancelGesture();
      space = false;
      select();
      link = multi = pan = false;
      hideTools(false);
      root.classList.remove("expanded");
      controls();
      drawLinks();
      return;
    }
    if (gesture) return;
    if (k === " ") {
      e.preventDefault();
      space = true;
      paper.classList.add("pan");
      return;
    }
    if (k === "delete") {
      remove();
      return;
    }
    const fn = {
      c: copyGroup,
      v: () => pasteGroup(),
      d: duplicate,
      a: selectAll,
      z: e.shiftKey ? redo : undo,
      y: redo,
    }[k];
    if (cmd && fn) {
      e.preventDefault();
      fn();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === " ") {
      space = false;
      paper.classList.toggle("pan", pan);
    }
  });
  window.addEventListener("blur", () => (space = false));

  const pointers = new Map();
  let gesture, lastTap;
  function pinch() {
    const [a, b] = [...pointers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  function coords(e) {
    const r = paper.getBoundingClientRect();
    return [
      (e.clientX - r.left - cam.x) / cam.z,
      (e.clientY - r.top - cam.y) / cam.z,
    ];
  }
  function clearGuides() {
    root.querySelectorAll(".mapGuide,.wireGhost").forEach((el) => el.remove());
    root.querySelector(".magnet")?.classList.remove("magnet");
    $("#selectionBox").hidden = true;
  }
  function snap(n, axis, value, others) {
    const size = axis === "x" ? "w" : "h",
      len = n[size];
    let nearest = 6 / cam.z,
      result = value,
      guide;
    const test = (pos, mark) => {
      const delta = Math.abs(value - pos);
      if (delta < nearest) {
        nearest = delta;
        result = pos;
        guide = mark;
      }
    };
    if (grid) {
      result = Math.round(value / 24) * 24;
      guide = result;
      nearest = 0;
    } else
      for (const p of others) {
        for (const f of [0, 0.5, 1])
          test(p[axis] + (p[size] - len) * f, p[axis] + p[size] * f);
      }
    if (!grid && others.length <= 100)
      for (const p of others)
        for (const q of others) {
          const gap = q[axis] - p[axis] - p[size];
          if (gap < 0 || gap > 400 || p === q) continue;
          test(q[axis] + q[size] + gap, q[axis] + q[size] + gap);
          test(p[axis] - gap - len, p[axis] - gap);
          if (gap > len)
            test(
              p[axis] + p[size] + (gap - len) / 2,
              (p[axis] + p[size] + q[axis]) / 2,
            );
        }
    if (guide != null) {
      const el = document.createElement("div");
      el.className = "mapGuide " + axis;
      el.style[axis === "x" ? "left" : "top"] =
        cam[axis] + guide * cam.z + "px";
      paper.append(el);
    }
    return result;
  }
  function cancelGesture() {
    if (gesture?.timer) clearTimeout(gesture.timer);
    if (gesture?.saved) undo();
    gesture = null;
    pointers.clear();
    clearGuides();
  }
  function dragConnection(g, e) {
    const [x, y] = coords(e);
    const target = content()
      .nodes.slice()
      .reverse()
      .find(
        (n) =>
          n !== g.source &&
          x >= n.x - 14 / cam.z &&
          x <= n.x + n.w + 14 / cam.z &&
          y >= n.y - 14 / cam.z &&
          y <= n.y + n.h + 14 / cam.z,
      );
    g.target = target;
    if (target) nodeEl(target).classList.add("magnet");
    if (target) {
      const [cx, cy] = mid(target);
      g.finish =
        Math.abs(cx - x) < target.w * 0.34 && Math.abs(cy - y) < target.h * 0.34
          ? sideTo(target, ...mid(g.source))
          : sideTo(target, x, y);
    }
    const start = point(g.source, g.side || sideTo(g.source, x, y)),
      end = target ? point(target, g.finish) : [x, y];
    const ghost = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "path",
    );
    ghost.setAttribute("class", "wireGhost");
    ghost.setAttribute("d", "M" + start + " L" + end);
    arcs.append(ghost);
  }
  function movers() {
    return [...group].map((n) => ({ n, el: nodeEl(n), x: n.x, y: n.y }));
  }
  paper.onpointerdown = (e) => {
    if (
      !current ||
      ![0, 1].includes(e.button) ||
      e.target.tagName === "TEXTAREA"
    )
      return;
    editing?.blur();
    e.preventDefault();
    closeMenus();
    paper.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size > 1) {
      if (gesture?.timer) clearTimeout(gesture.timer);
      if (gesture?.saved) changed();
      clearGuides();
      gesture = { pinch: pinch() };
      return;
    }
    const el = e.target.closest(".mapCard"),
      n = el && content().nodes.find((p) => p.id === el.dataset.id);
    const touch = e.pointerType === "touch",
      g = { x: e.clientX, y: e.clientY, orig: { ...cam }, touch };
    if (e.button === 1 || space || pan || locked) {
      gesture = { ...g, pan: true };
      return;
    }
    if (e.target.dataset.end != null && edge) {
      const j = Number(e.target.dataset.end);
      gesture = {
        ...g,
        source: content().nodes.find((n) => n.id === edge[1 - j]),
        j,
      };
      return;
    }
    if (link && n) {
      if (!selected) {
        select([n]);
        controls();
      } else connect(selected, n);
      return;
    }
    if (e.target.dataset.side && n) {
      gesture = { ...g, source: n, side: e.target.dataset.side };
      return;
    }
    link = false;
    if (e.target.dataset.wire != null) {
      select();
      edge = content().links[e.target.dataset.wire];
      drawLinks();
      controls();
      return;
    }
    const extend = e.shiftKey || multi;
    if (!n) {
      if (!extend) select();
      gesture = {
        ...g,
        pan: touch && !multi,
        box: !touch || multi,
        prior: [...group],
      };
    } else {
      const was = group.has(n);
      if (!was) select(extend ? [...group, n] : [n]);
      gesture = {
        ...g,
        n,
        el,
        was,
        extend,
        size: e.target.tagName === "I",
        alt: e.altKey,
        orig: { ...n },
        items: movers(),
      };
      if (touch) {
        const held = gesture;
        held.timer = setTimeout(() => {
          if (gesture !== held || held.moved) return;
          held.held = true;
          context(
            n,
            e.clientX - paper.getBoundingClientRect().left,
            e.clientY - paper.getBoundingClientRect().top,
          );
        }, 420);
      }
    }
    drawLinks();
    controls();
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
    if (!g.moved && Math.hypot(dx, dy) < (g.touch ? 8 : 4)) return;
    clearTimeout(g.timer);
    clearGuides();
    menu.hidden = true;
    if (g.touch && g.n && !g.held && !g.size) {
      g.pan = true;
      g.orig = { ...cam };
      g.n = null;
    }
    g.moved = true;
    if (g.source) {
      dragConnection(g, e);
      return;
    }
    if (g.pan) {
      cam.x = g.orig.x + dx;
      cam.y = g.orig.y + dy;
      transform();
      return;
    }
    if (g.box) {
      const [x, y] = coords(e),
        left = x - Math.max(0, dx / cam.z),
        top = y - Math.max(0, dy / cam.z),
        w = Math.abs(dx) / cam.z,
        h = Math.abs(dy) / cam.z;
      const box = $("#selectionBox");
      box.hidden = false;
      Object.assign(box.style, {
        left: cam.x + left * cam.z + "px",
        top: cam.y + top * cam.z + "px",
        width: w * cam.z + "px",
        height: h * cam.z + "px",
      });
      select([
        ...g.prior,
        ...content().nodes.filter(
          (p) =>
            p.x + p.w >= left &&
            p.y + p.h >= top &&
            p.x <= left + w &&
            p.y <= top + h,
        ),
      ]);
      controls();
      return;
    }
    if (!g.n || g.items.some((p) => p.n.fixed)) return;
    if (!g.saved) {
      if (g.alt && !g.size) {
        const index = g.items.findIndex((p) => p.n === g.n);
        copyGroup();
        pasteGroup(true);
        g.items = movers();
        g.n = g.items[index].n;
        g.el = g.items[index].el;
      } else snapshot();
      g.saved = true;
    }
    if (g.size) {
      g.n.w = Math.max(92, g.orig.w + dx / cam.z);
      g.n.minHeight = Math.max(64, g.orig.h + dy / cam.z);
      height(g.n);
      position(g.el, g.n);
    } else {
      const others = content().nodes.filter((p) => !group.has(p));
      const mx = snap(g.n, "x", g.orig.x + dx / cam.z, others) - g.orig.x,
        my = snap(g.n, "y", g.orig.y + dy / cam.z, others) - g.orig.y;
      for (const p of g.items) {
        p.n.x = p.x + mx;
        p.n.y = p.y + my;
        position(p.el, p.n);
      }
    }
    drawLinks();
    placeTools();
  };
  function endGesture(e) {
    if (!pointers.delete(e.pointerId)) return;
    const g = gesture;
    gesture = null;
    clearGuides();
    if (!g || g.pinch) return;
    clearTimeout(g.timer);
    if (g.saved) {
      changed();
      return;
    }
    if (e.type !== "pointerup") return;
    if (g.source) {
      if (!g.moved && g.side) child(g.source, g.side);
      else if (g.target) {
        if (g.j != null && edge) {
          snapshot();
          edge[g.j] = g.target.id;
          edge[2] = { ...edge[2], [g.j ? "finish" : "start"]: g.finish };
          paint();
          changed();
        } else connect(g.source, g.target, g.side, g.finish);
      }
      return;
    }
    if (g.pan) {
      remember();
      return;
    }
    if (g.moved || g.held || !g.n || g.size) return;
    if (g.extend) {
      if (g.was) select([...group].filter((n) => n !== g.n));
      controls();
      return;
    }
    select([g.n]);
    controls();
    if (
      !g.touch ||
      (lastTap?.id === g.n.id && performance.now() - lastTap.time < 380)
    ) {
      write(g.el, g.n);
      lastTap = null;
    } else lastTap = { id: g.n.id, time: performance.now() };
  }
  paper.onpointerup =
    paper.onpointercancel =
    paper.onlostpointercapture =
      endGesture;
  return { open, pending, resume };
})();
