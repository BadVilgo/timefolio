function modal(t, html) {
  dialog.innerHTML =
    '<div class="flex"><h2>' +
    t +
    '</h2><button title="Zamknij" class="plain push" onclick="dialog.close()">' +
    ic("close") +
    "</button></div>" +
    html;
  dialog.showModal();
  dialog.scrollTop = 0;
}
function edit(id = "", parent = "", startDay = today) {
  let p = get(id) || {
      id: uid(),
      name: "",
      s: startDay,
      e: null,
      c: get(parent)?.c ?? data.length % 6,
      parent,
      icon: "folder",
      step: "",
      notes: "",
      log: [],
    },
    c = p.c,
    kids = data.filter((k) => k.parent === p.id);
  const blocked = new Set(family(p.id).map((q) => q.id));
  const current = tree.byId.get(p.id);
  if (current?.bin) {
    const trash = current.bin === 3;
    modal(
      trash ? "Kosz" : "Archiwum",
      `<h3>${esc(p.name)}</h3><p>Przywrócenie obejmie podprojekty i wymaganych przodków.</p><button class="primary" id="restore">Przywróć</button>`,
    );
    $("#restore").onclick = () =>
      changeFolder(id, trash ? "trashed" : "archived", true);
    return;
  }
  modal(
    id ? "Szczegóły projektu" : parent ? "Nowy podprojekt" : "Nowy projekt",

    '<form><label>Nazwa<input id="name" required maxlength="120" placeholder="Nazwa projektu" value="' +
      esc(p.name) +
      '"></label>' +
      '<label>Projekt nadrzędny<select id="parent"><option value="">Brak</option>' +
      data
        .filter((q) => !blocked.has(q.id) && !tree.byId.get(q.id).bin)
        .map(
          (q) =>
            '<option value="' +
            q.id +
            '" ' +
            (q.id === p.parent ? "selected" : "") +
            ">" +
            esc(q.name) +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      '<div class="pair"><label>Początek<input required id="s" type="date" min="2025-01-01" max="9999-12-31" value="' +
      iso(p.s) +
      '"></label><label>Koniec (opcjonalny)<input type="date" id="e" max="9999-12-31" value="' +
      (p.e === null ? "" : iso(p.e)) +
      '"></label></div><div class="flex"><small>Pusty koniec oznacza „do dziś”.</small><button class="plain push" type="button" id="finish"></button></div>' +
      extraFields(p) +
      '<div class="flex palette">' +
      palette
        .slice(0, 6)
        .map(
          (v, i) =>
            '<button type="button" title="' +
            labels[i] +
            '" style="' +
            color(i) +
            '" class="' +
            (c === i ? "chosen" : "") +
            '"></button>',
        )
        .join("") +
      '<select class="push" id="icon" aria-label="Ikona">' +
      Object.keys(projectIcons)
        .map(
          (k, i) =>
            '<option value="' +
            k +
            '" ' +
            (k === p.icon ? "selected" : "") +
            ">" +
            projectIcons[k] +
            "</option>",
        )
        .join("") +
      "</select></div>" +
      '<label>Następny krok<input id="step" value="' +
      esc(p.step) +
      '"></label><label>Notatki<textarea id="notes" rows="2">' +
      esc(p.notes) +
      '</textarea></label><label>Nowa aktywność na dziś<input id="entry" placeholder="Co udało się zrobić?"></label>' +
      (p.log.length
        ? "<details><summary>Historia aktywności (" +
          p.log.length +
          ")</summary>" +
          p.log
            .map(
              (l) =>
                '<div class="log">' +
                fmt(l.d, true) +
                " · " +
                esc(l.t) +
                "</div>",
            )
            .join("") +
          "</details>"
        : "") +
      '<div class="actions flex">' +
      (id
        ? '<button type="button" class="danger plain" id="remove">Do kosza</button><button type="button" id="archive">Archiwizuj</button><button type="button" id="duplicate">Duplikuj</button>' +
          '<button type="submit" id="child">+ Podprojekt</button>' +
          '<button type="button" title="Pokaż na osi czasu" class="plain" id="locate">' +
          ic("time") +
          "</button>"
        : "") +
      '<button class="primary push" type="submit" id="save">Zapisz</button></div></form>',
  );
  const iconSelect = $("#icon");
  iconSelect.insertAdjacentHTML(
    "beforebegin",
    '<i class="icon" id="sample"></i>',
  );
  iconSelect.onchange = () => {
    $("#sample").innerHTML = ic(iconSelect.value);
  };
  iconSelect.onchange();
  let s = $("#s"),
    e = $("#e"),
    f = $("#finish");
  function refresh() {
    e.min = s.value;
    f.textContent = e.value ? "Usuń koniec" : "Zakończ dziś";
    f.disabled = !e.value && day(s.value) > today;
  }
  const manual = [s.value, e.value];
  function dateMode() {
    const auto =
      $("#autoDates").checked && kids.some((k) => !tree.byId.get(k.id).bin);
    if (auto) {
      if (!s.disabled) {
        manual[0] = s.value;
        manual[1] = e.value;
      }
      const calculated = buildTree(
        data.map((v) => (v === p ? { ...v, autoDates: true } : v)),
      ).byId.get(id);
      s.value = iso(calculated.s);
      e.value = iso(end(calculated));
    } else if (s.disabled) {
      [s.value, e.value] = manual;
    }
    s.disabled = e.disabled = auto;
    refresh();
    f.hidden = auto;
  }
  $("#autoDates").onchange = dateMode;
  dateMode();
  s.oninput = e.oninput = refresh;
  refresh();
  f.onclick = () => {
    e.value = e.value ? "" : iso(today);
    $("#state").value = "";
    refresh();
  };
  dialog.querySelectorAll(".palette button").forEach(
    (b, i) =>
      (b.onclick = () => {
        $(".chosen")?.classList.remove("chosen");
        b.className = "chosen";
        c = i;
      }),
  );
  if (id) {
    $("#remove").onclick = () => {
      if (confirm("Przenieść do kosza razem z podprojektami?"))
        changeFolder(id, "trashed");
    };
    $("#archive").onclick = () => changeFolder(id, "archived");
    $("#duplicate").onclick = () => duplicate(id);
    $("#locate").onclick = () => {
      dialog.close();
      tab = 0;
      clearFilters();
      collapsed.clear();
      focus = current.s;
      render();
      locate(id);
    };
  }
  $("dialog form").onsubmit = async (v) => {
    v.preventDefault();
    let name = $("#name").value.trim();
    if (!name) {
      $("#name").focus();
      return;
    }
    let note = $("#entry").value.trim(),
      q = {
        ...p,
        name,
        s: s.disabled ? p.s : day(s.value),
        e: e.disabled ? p.e : e.value ? day(e.value) : null,
        c,
        parent: $("#parent")?.value || "",
        icon: $("#icon").value,
        step: $("#step").value,
        notes: $("#notes").value,
        log: note ? [{ d: today, t: note }, ...p.log] : p.log,
      };
    const issue = readFields(q);
    if (issue) {
      alert(issue);
      return;
    }
    collapsed.delete(q.parent);
    if (!id) {
      focus = q.s;
      clearFilters();
    }
    if (await save(id ? data.map((a) => (a === p ? q : a)) : [...data, q])) {
      if (v.submitter?.id === "child") edit("", q.id);
      else if (!id) locate(q.id);
    }
  };
  $("dialog form").onkeydown = (ev) => {
    if (ev.key === "Enter" && ev.target.tagName === "INPUT") {
      ev.preventDefault();
      $("#save").click();
    }
  };
  if (!id) $("#name").focus();
}
function locate(id) {
  let row = $('[data-id="' + id + '"]')?.parentElement;
  if (row) $(".grid").scrollTop = row.offsetTop - 70;
}
$("#help").onclick = () =>
  modal(
    "Jak korzystać z Timefolio",
    "<p>Kliknij nazwę lub pasek, aby edytować projekt. W szczegółach możesz dodać podprojekt. Możesz ustawić niezależne daty lub wyliczyć zakres z podprojektów. Przeciągaj uchwyt ⠿ między projektami tego samego rodzica, aby zmienić kolejność.</p><p>Przeciągnij środek paska, żeby go przesunąć. Krawędzie zmieniają daty. Przy bardzo krótkim pasku wybierz skalę Dni lub wpisz daty ręcznie.</p><p>Przy automatycznym statusie pusty koniec podąża za dzisiejszą datą. Przyszły początek oznacza plan. Stały koniec do dziś włącznie oznacza zakończenie.</p><p>Przewijaj poziomo gestem lub Shift + kółko myszy. Dwuklik w pustym miejscu wiersza tworzy projekt. Ctrl+Z cofa ostatnią zmianę.</p><p>Przegląd liczy również podprojekty. Czas od ostatniego wpisu liczymy od startu, jeśli historia jest pusta.</p>",
  );
$("#backup").onclick = () =>
  modal(
    "Kopia danych",
    '<p>Pobierz kopię swoich projektów lub wczytaj plik JSON z Timefolio lub dawnego LifeTrack. Import zastąpi całą listę na koncie.</p><div class="flex"><button class="primary" onclick="download()">Pobierz JSON</button><button onclick="document.getElementById(\'file\').click()">Wczytaj JSON</button></div>',
  );
function download() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, projects: data }, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "Timefolio-" + iso(today) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function validate({ version, projects: a }) {
  const valid = (d) => Number.isInteger(d) && d >= first && d <= last,
    str = (v) => typeof v === "string";
  if (
    version !== 1 ||
    !Array.isArray(a) ||
    new Set(a.map((p) => p.id)).size !== a.length ||
    !a.every(
      (p) =>
        str(p.id) &&
        /^[a-f0-9-]{36}$/.test(p.id) &&
        str(p.name) &&
        p.name.trim() &&
        valid(p.s) &&
        (p.e === null || (valid(p.e) && p.e >= p.s)) &&
        Number.isInteger(p.c) &&
        p.c >= 0 &&
        p.c < 6 &&
        typeof p.icon === "string" &&
        Object.hasOwn(projectIcons, p.icon) &&
        str(p.notes) &&
        str(p.step) &&
        Array.isArray(p.log) &&
        p.log.every((l) => valid(l.d) && str(l.t)) &&
        str(p.parent) &&
        checkExtras(p),
    )
  )
    throw Error();
  buildTree(a);
  return a;
}
$("#file").onchange = async function () {
  let f = this.files[0];
  if (!f) return;
  this.value = "";
  try {
    const a = validate(JSON.parse(await f.text()));
    if (
      confirm(
        "Zastąpić aktualną listę danymi z kopii? Liczba pozycji w kopii wynosi " +
          a.length +
          ".",
      )
    ) {
      if (data.length) download();
      await start(a);
    }
  } catch {
    alert("Nieprawidłowa kopia Timefolio.");
  }
};
document.onkeydown = (e) => {
  if (!owner || busy) return;
  if (e.key === "Escape" && drag) drag();
  if (
    e.ctrlKey &&
    e.key.toLowerCase() === "z" &&
    !dialog.open &&
    !drag &&
    e.target.tagName !== "INPUT"
  ) {
    e.preventDefault();
    undo();
  }
};
function rollover() {
  if (owner && today !== localDay() && !drag) {
    today = localDay();
    draw();
  }
}
setInterval(rollover, 30000);
document.addEventListener("visibilitychange", rollover);
let timer;
window.onresize = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (owner && !drag) draw();
  }, 120);
};
