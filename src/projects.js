const priorities = ["Bez priorytetu", "Niski", "Średni", "Wysoki"];
const folders = ["Bieżące", "Ulubione", "Archiwum", "Kosz"];
const schemes = ["Własne kolory", "Według statusu", "Według kategorii"];
const defaults = () => ({
  folder: 0,
  category: "",
  tag: "",
  priority: "",
  year: "",
});
let criteria = defaults(),
  scheme = 0,
  tree;
function clearFilters() {
  criteria = defaults();
  query = filter = "";
}
function buildTree(list) {
  const children = new Map(),
    byId = new Map(),
    ordered = [];
  for (const raw of list) {
    if (byId.has(raw.id)) throw Error("Powtórzony projekt");
    const p = { ...raw, depth: 0, bin: 0, until: undefined };
    byId.set(p.id, p);
    if (!children.has(p.parent)) children.set(p.parent, []);
    children.get(p.parent).push(p);
  }
  const kids = (id) => children.get(id) || [];
  const stack = kids("").slice().reverse();
  while (stack.length) {
    const p = stack.pop(),
      parent = byId.get(p.parent);
    p.depth = parent ? parent.depth + 1 : 0;
    p.bin =
      p.trashed || parent?.bin === 3
        ? 3
        : p.archived || parent?.bin === 2
          ? 2
          : 0;
    ordered.push(p);
    for (let i = kids(p.id).length - 1; i >= 0; i--) stack.push(kids(p.id)[i]);
  }
  if (ordered.length !== list.length) throw Error("Błędna hierarchia");
  for (let i = ordered.length - 1; i >= 0; i--) {
    const p = ordered[i],
      active = kids(p.id).filter((k) => k.bin === p.bin);
    p.derived = p.autoDates && active.length > 0;
    if (p.derived) {
      p.s = Math.min(...active.map((k) => k.s));
      p.e = active.some((k) => k.e === null)
        ? null
        : Math.max(...active.map((k) => k.e));
      p.until = Math.max(...active.map(end));
      const plans = active.filter((q) => q.plan != null);
      if (plans.length) p.plan = Math.max(...plans.map((q) => q.plan));
    }
  }
  const colors = new Map(values("category").map((name, i) => [name, i % 6]));
  return { ordered, byId, kids, colors };
}
function family(id) {
  const p = tree.byId.get(id);
  if (!p) return [];
  const group = [p];
  for (const q of group) group.push(...tree.kids(q.id));
  return group;
}
function matchesProject(p) {
  const f = criteria;
  return (
    p.bin === (f.folder >= 2 ? f.folder : 0) &&
    (f.folder !== 1 || p.favorite) &&
    (!f.category || p.category === f.category) &&
    (!f.tag || p.tags?.includes(f.tag)) &&
    (f.priority === "" || (p.priority || 0) == f.priority) &&
    (!f.year || (status(p) === 2 && year(p.e) == f.year)) &&
    (filter === "" || status(p) == filter) &&
    [p.name, p.category, ...(p.tags || [])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
}
function projectColor(p) {
  if (scheme === 1) return color([1, 3, 0, 6, 2, 7, 8][status(p)]);
  if (scheme === 2 && p.category) {
    return color(tree.colors.get(p.category) ?? p.c);
  }
  return color(p.c);
}
function values(key) {
  return [...new Set(data.flatMap((p) => p[key] || []))].sort((a, b) =>
    a.localeCompare(b, "pl"),
  );
}
function choices(items, value) {
  return items
    .map(
      (x) =>
        `<option value="${esc(x)}" ${value === x ? "selected" : ""}>${esc(x)}</option>`,
    )
    .join("");
}
function filterPanel() {
  const saved = Array.isArray(user.user_metadata?.views)
    ? user.user_metadata.views.filter((v) => typeof v?.name === "string")
    : [];
  modal(
    "Filtry i widoki",
    `<form id="filters">
 <label>Zapisane widoki<select id="presets"><option value="">Wybierz widok</option>${options(
   saved.map((v) => esc(v.name)),
   -1,
 )}</select></label>
 <div class="flex"><button type="button" id="useView">Otwórz</button><button type="button" id="forget">Usuń widok</button></div>
 <label>Szukaj<input id="searchText" value="${esc(query)}"></label>
 <div class="pair"><label>Lista<select id="folder">${options(folders, criteria.folder)}</select></label><label>Status<select id="state"><option value="">Wszystkie</option>${options(states, filter === "" ? -1 : filter)}</select></label></div>
 <div class="pair"><label>Kategoria<select id="categoryFilter"><option value="">Wszystkie</option>${choices(values("category"), criteria.category)}</select></label><label>Tag<select id="tagFilter"><option value="">Wszystkie</option>${choices(values("tags"), criteria.tag)}</select></label></div>
 <div class="pair"><label>Priorytet<select id="priorityFilter"><option value="">Wszystkie</option>${options(priorities, criteria.priority === "" ? -1 : criteria.priority)}</select></label><label>Rok zakończenia<input id="yearFilter" type="number" min="1900" max="9999" value="${esc(criteria.year)}"></label></div>
 <label>Kolory<select id="scheme">${options(schemes, scheme)}</select></label>
 <label>Zapisz jako widok (opcjonalnie)<input maxlength="50" id="viewName" placeholder="Nazwa widoku"></label><p id="filterError" role="status"></p>
 <div class="flex"><button type="button" onclick="clearFilters();dialog.close();render()">Wyczyść</button><button class="primary push">Zastosuj</button></div></form>`,
  );
  const persist = async (views) => {
    if (demo) {
      user.user_metadata.views = views;
      return true;
    }
    if (new TextEncoder().encode(JSON.stringify(views)).length > 3500) {
      $("#filterError").textContent =
        "Brak miejsca w profilu. Skróć filtr lub usuń nieużywany widok.";
      return false;
    }
    lock(true);
    try {
      const { error, data: result } = await auth.updateUser({
        data: { views },
      });
      if (error) throw error;
      showProfile(result.user);
      return true;
    } catch {
      $("#filterError").textContent = "Nie udało się zapisać widoku.";
      return false;
    } finally {
      lock(false);
    }
  };
  const apply = (v) => {
    const bounded = (n, max) =>
      Number.isInteger(n) && n >= 0 && n < max ? n : 0;
    const str = (x) => (typeof x === "string" ? x : "");
    query = str(v.query);
    filter = states[+v.filter] ? str(v.filter) : "";
    tab = bounded(v.tab, 4);
    scale = bounded(v.scale, 5);
    scheme = bounded(v.scheme, 3);
    criteria = {
      folder: bounded(v.folder, 4),
      category: str(v.category),
      tag: str(v.tag),
      priority: str(v.priority),
      year: str(v.year),
    };
    dialog.close();
    render();
  };
  $("#useView").onclick = () => {
    const v = saved[$("#presets").value];
    if (v) apply(v);
  };
  $("#forget").onclick = async () => {
    const v = saved[$("#presets").value];
    if (v && (await persist(saved.filter((s) => s !== v)))) filterPanel();
  };
  $("#filters").onsubmit = async (e) => {
    e.preventDefault();
    const name = $("#viewName").value.trim();
    const v = {
      name,
      tab,
      scale,
      scheme: +$("#scheme").value,
      folder: +$("#folder").value,
      category: $("#categoryFilter").value,
      tag: $("#tagFilter").value,
      priority: $("#priorityFilter").value,
      year: $("#yearFilter").value,
      query: $("#searchText").value,
      filter: $("#state").value,
    };
    if (!name || (await persist([...saved.filter((s) => s.name !== name), v])))
      apply(v);
  };
}
function changeFolder(id, key, restore = false) {
  const ids = new Set(family(id).map((q) => q.id));
  if (restore) for (let p = get(id); p; p = get(p.parent)) ids.add(p.id);
  return save(data.map((q) => (ids.has(q.id) ? { ...q, [key]: !restore } : q)));
}
function duplicate(id) {
  const group = family(id).filter((q) => !q.bin),
    ids = new Map(group.map((q) => [q.id, uid()]));
  const copies = group.map(({ id: old }) => {
    const q = get(old);
    return {
      ...q,
      id: ids.get(old),
      parent: ids.get(q.parent) || q.parent,
      name: old === id ? q.name.slice(0, 112) + " (kopia)" : q.name,
    };
  });
  clearFilters();
  return save([...data, ...copies]);
}
function reorder(e, id) {
  if (e.button || drag || busy) return;
  e.preventDefault();
  e.stopPropagation();
  const handle = e.currentTarget;
  handle.setPointerCapture(e.pointerId);
  let target;
  function clear() {
    target?.classList.remove("drop");
    target = null;
  }
  handle.onpointermove = (ev) => {
    clear();
    const node = document
      .elementFromPoint(ev.clientX, ev.clientY)
      ?.closest("[data-project]");
    if (
      node &&
      node.dataset.project !== id &&
      get(node.dataset.project).parent === get(id).parent
    ) {
      target = node;
      node.classList.add("drop");
    }
  };
  function finish(cancel) {
    const dst = target?.dataset.project;
    clear();
    drag = null;
    handle.onpointermove =
      handle.onpointerup =
      handle.onpointercancel =
      handle.onlostpointercapture =
        null;
    if (!cancel && dst) {
      const next = data.slice(),
        index = data.indexOf(get(dst));
      next.splice(data.indexOf(get(id)), 1);
      next.splice(index, 0, get(id));
      save(next);
    }
  }
  drag = () => finish(true);
  handle.onpointerup = () => finish(false);
  handle.onpointercancel = handle.onlostpointercapture = drag;
}
function grip(p) {
  return tab === 2
    ? ""
    : `<span class="grip" title="Przeciągnij na projekt tego samego poziomu" onpointerdown="reorder(event,'${p.id}')" onclick="event.stopPropagation()">⠿</span>`;
}
function extraFields(p) {
  return `<label class="check"><input type="checkbox" id="autoDates" ${p.autoDates ? "checked" : ""}> Zakres z podprojektów</label>
 <div class="pair"><label>Status<select id="state"><option value="">Automatyczny z dat</option>${options(states, p.state ?? -1)}</select></label>
 <label>Postęp (%)<input type="number" min="0" max="100" id="progress" value="${p.progress ?? (status(p) === 2 ? 100 : 0)}"></label></div>
 <div class="pair"><label>Kategoria<input id="category" list="categories" maxlength="60" value="${esc(p.category || "")}"></label>
 <label>Priorytet<select id="priority">${options(priorities, p.priority || 0)}</select></label></div>
 <datalist id="categories">${choices(values("category"))}</datalist>
 <label>Tagi po przecinku<input id="tags" value="${esc((p.tags || []).join(", "))}"></label>
 <label class="check"><input type="checkbox" id="favorite" ${p.favorite ? "checked" : ""}> ★ Ulubiony</label>`;
}
function readFields(q) {
  q.category = $("#category").value.trim();
  q.priority = +$("#priority").value;
  q.tags = [
    ...new Set(
      $("#tags")
        .value.split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  q.favorite = $("#favorite").checked;
  q.progress = +$("#progress").value;
  q.autoDates = $("#autoDates").checked;
  const state = $("#state").value;
  q.state = state !== "" && +state >= 3 ? +state : null;
  const derived = q.autoDates && tree.kids(q.id).some((k) => !k.bin);
  if (state === "2" && !derived) {
    if (q.s > today) return "Zmień przyszłą datę rozpoczęcia.";
    if (q.e === null || q.e > today) q.e = today;
  }
  if (state === "0" && !derived && q.e !== null && q.e <= today) q.e = null;
  const p = buildTree([...data.filter((x) => x.id !== q.id), q]).byId.get(q.id);
  if (state !== "" && status(p) !== +state)
    return "Dopasuj daty do statusu lub wybierz status automatyczny.";
  if (status(p) === 2) q.progress = 100;
}
function checkExtras(p) {
  return (
    (p.category === undefined || typeof p.category === "string") &&
    (p.tags === undefined ||
      (Array.isArray(p.tags) && p.tags.every((t) => typeof t === "string"))) &&
    ["favorite", "autoDates", "archived", "trashed"].every(
      (k) => p[k] === undefined || typeof p[k] === "boolean",
    ) &&
    (p.priority === undefined ||
      (Number.isInteger(p.priority) && priorities[p.priority])) &&
    (p.state == null || [3, 4, 5, 6].includes(p.state)) &&
    (p.progress === undefined ||
      (Number.isInteger(p.progress) && p.progress >= 0 && p.progress <= 100))
  );
}
