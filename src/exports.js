function fileSave(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function exportPanel() {
  modal(
    "Kopie i eksport",
    `<p>JSON zachowuje szczegóły projektów. Załączniki pobieraj osobno. Import możesz połączyć z obecną tablicą lub ją zastąpić.</p>
 <div class="flex wrap"><button class="primary" onclick="download()">Pobierz JSON</button><button onclick="$('#file').click()">Wczytaj JSON</button><button onclick="versions()">Historia wersji</button></div>
 <label>Zakres eksportu<select id="exportScope"><option value="">Widoczne projekty</option><option value="all">Cała tablica</option>${tree.ordered.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}</select></label>
 <div class="pair"><label>Od<input type="date" id="exportFrom"></label><label>Do<input type="date" id="exportTo"></label></div>
 <div class="flex wrap">${["CSV", "XLSX", "JSON", "PDF", "PNG"].map((k) => `<button onclick="exportSelection('${k}')">${k}</button>`).join("")}</div><p id="result" role="status"></p>`,
  );
}
function excel(rows) {
  const xml = (s) => esc(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const relationships = (type, path) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${path}"/></Relationships>`;
  const files = {
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": relationships("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Timefolio" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": relationships(
      "worksheet",
      "worksheets/sheet1.xml",
    ),
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${main}"><sheetData>${rows.map((r) => "<row>" + r.map((c) => (typeof c === "number" ? "<c><v>" + c + "</v></c>" : '<c t="inlineStr"><is><t xml:space="preserve">' + xml(c) + "</t></is></c>")).join("") + "</row>").join("")}</sheetData></worksheet>`,
  };
  return new Blob(
    [
      archive.zipSync(
        Object.fromEntries(
          Object.entries(files).map(([k, v]) => [k, archive.strToU8(v)]),
        ),
      ),
    ],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
}
async function exportSelection(kind) {
  const scope = $("#exportScope").value,
    from = day($("#exportFrom").value),
    to = day($("#exportTo").value);
  const list = tree.ordered.filter(
    (p) =>
      (scope === "all" || (!scope ? matchesProject(p) : p.id === scope)) &&
      !(p.s > to || Math.max(end(p), p.plan ?? 0) < from),
  );
  if (!list.length || from > to) {
    $("#result").textContent = "Brak projektów w tym zakresie.";
    return;
  }
  const name = "Timefolio-" + iso(today) + "." + kind.toLowerCase();
  if (kind === "JSON") {
    const included = new Set(list.map((p) => p.id));
    const projects = list.map((p) => ({
      ...get(p.id),
      parent: included.has(p.parent) ? p.parent : "",
      depends: included.has(p.depends) ? p.depends : "",
    }));
    fileSave(
      name,
      new Blob([JSON.stringify({ version: 1, projects })], {
        type: "application/json",
      }),
    );
    return;
  }
  const rows = [
    [
      "Projekt",
      "Rodzic",
      "Status",
      "Od",
      "Termin",
      "Zakończenie",
      "Postęp (%)",
      "Kategoria",
      "Tagi",
      "Następny krok",
      "Notatki",
      "Aktywności",
    ],
    ...list.map((p) => [
      p.name,
      get(p.parent)?.name || "",
      states[status(p)],
      iso(p.s),
      p.plan == null ? "" : iso(p.plan),
      p.e == null ? "" : iso(p.e),
      p.progress ?? "",
      p.category || "",
      (p.tags || []).join(", "),
      p.step,
      p.notes,
      p.log.map((l) => iso(l.d) + " " + l.t).join("\n"),
    ]),
  ];
  if (kind === "CSV") {
    const cell = (v) =>
      '"' +
      String(v)
        .replace(/^(?=\s*[=+@-])/, "'")
        .replaceAll('"', '""') +
      '"';
    fileSave(
      name,
      new Blob(
        ["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    return;
  }
  if (kind === "XLSX") return fileSave(name, excel(rows));
  const a = Number.isFinite(from) ? from : Math.min(...list.map((p) => p.s)),
    z = Number.isFinite(to)
      ? to
      : Math.max(...list.map((p) => Math.max(end(p), p.plan ?? 0)));
  const pos = (d) => 100 * Math.max(0, Math.min(1, (d - a) / (z - a + 1)));
  const paper = document.createElement("article");
  paper.id = "paper";
  paper.innerHTML =
    `<h2>Timefolio · ${fmt(a, true)} – ${fmt(z, true)}</h2>` +
    list
      .map(
        (p) =>
          `<div class="printRow"><div>${esc(p.name)}<br><small>${range(p)}</small></div><div style="${projectColor(p)}"><div style="margin-left:${pos(p.s)}%;width:${pos(Math.max(end(p), p.plan ?? 0) + 1) - pos(p.s)}%">${p.progress ?? ""}</div></div></div>`,
      )
      .join("");
  document.body.append(paper);
  try {
    if (kind === "PDF") {
      dialog.close();
      window.print();
    } else {
      const canvas = await snapshot(paper, { scale: 1, logging: false });
      canvas.toBlob((blob) => {
        if (blob) fileSave(name, blob);
        else alert("Wybierz krótszy zakres.");
      });
    }
  } finally {
    paper.remove();
  }
}
function importReview(a) {
  const existing = new Set(data.map((p) => p.id)),
    conflicts = a.filter((p) => existing.has(p.id));
  const fresh = a.filter((p) => !existing.has(p.id));
  modal(
    "Podgląd importu",
    `<p>${a.length} projektów · ${conflicts.length} powtarzających się identyfikatorów. Łączenie zachowuje istniejące wersje.</p>
 <details><summary>Lista projektów</summary>${a.map((p) => `<p>${existing.has(p.id) ? "Duplikat · " : ""}${esc(p.name)}</p>`).join("")}</details>
 <div class="flex wrap actions"><button class="primary" id="mergeImport">Dodaj nowe (${fresh.length})</button><button class="danger" id="replaceImport">Zastąp całą tablicę</button></div>`,
  );
  $("#mergeImport").onclick = () => {
    if (fresh.length) start([...data, ...fresh]);
    else dialog.close();
  };
  $("#replaceImport").onclick = () => {
    if (confirm("Zastąpić aktualną listę danymi z kopii?")) {
      if (data.length) download();
      start(a);
    }
  };
}
