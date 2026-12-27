let pending = null,
  lastSync = 0,
  localMode = false;
function syncText() {
  const node = $("#syncState");
  if (!node) return;
  node.textContent = demo
    ? "Demo · lokalnie"
    : pending
      ? "Oczekuje na wysłanie"
      : localMode
        ? "Offline"
        : lastSync
          ? "Zapis · " + new Date(lastSync).toLocaleTimeString("pl")
          : "Synchronizacja";
}
function cacheBoard() {
  if (demo) return;
  localWrite("board", { revision, projects: data });
  lastSync = Date.now();
  localMode = false;
  syncText();
}
function disconnected() {
  if (!owner || demo) return;
  localMode = true;
  syncText();
}
function localCommit(next, undo) {
  if (!demo) {
    const change = { base: revision, projects: next };
    if (!localWrite("pending", change)) {
      alert("Brak miejsca na zapis offline. Zachowaj otwarty formularz.");
      return false;
    }
    pending = change;
  }
  if (undo) {
    historyStack.push(data);
    if (historyStack.length > 40) historyStack.shift();
  }
  data = next;
  clearDraft();
  dialog.close();
  render();
  return true;
}
function cachedStart() {
  const obj = pending || localRead("board");
  if (!obj) return false;
  data = validate({ version: 1, projects: obj.projects }).map(dates);
  revision = pending ? pending.base : obj.revision;
  localMode = true;
  document.body.classList.add("signed");
  login.reset();
  render();
  return true;
}
async function reconnect() {
  if (!owner || demo || busy || dialog.open || !navigator.onLine || drag)
    return;
  if (!pending) return pull();
  const expected = pending;
  await save(expected.projects, false, true);
}
function resolveConflict(next) {
  if ($("#conflict")) return;
  const open = dialog.open;
  if (!open) modal("Konflikt wersji", "");
  dialog.insertAdjacentHTML(
    "afterbegin",
    `<section class="tile" id="conflict"><h3>Nowszy zapis na drugim urządzeniu</h3><p>Żadna wersja nie została nadpisana. Pobierz lokalną kopię. Możesz otworzyć dane z serwera albo zachować obie wersje zmienionych projektów.</p><div class="flex wrap"><button id="keepCopy">Pobierz lokalny JSON</button><button id="serverOnly">Otwórz serwer</button><button id="both">Zachowaj obie</button></div></section>`,
  );
  dialog.scrollTop = 0;
  const copy = () =>
    fileSave(
      "Timefolio-konflikt.json",
      new Blob([JSON.stringify({ version: 1, projects: next })], {
        type: "application/json",
      }),
    );
  $("#keepCopy").onclick = copy;
  $("#serverOnly").onclick = () => {
    if (confirm("Pobrać kopię lokalną i wczytać stan z serwera?")) {
      copy();
      localWrite("pending", null);
      pending = null;
      clearDraft();
      location.reload();
    }
  };
  $("#both").onclick = async () => {
    const account = owner;
    const { data: row, error } = await table()
      .select("revision,projects")
      .eq("owner_id", owner)
      .maybeSingle();
    if (error || !row || account !== owner)
      return alert("Nie udało się odczytać danych z serwera.");
    validate({ version: 1, projects: row.projects });
    const server = row.projects.map(dates),
      byId = new Map(server.map((p) => [p.id, p]));
    const changed = next.filter(
      (p) => JSON.stringify(p) !== JSON.stringify(byId.get(p.id)),
    );
    const ids = new Map(
      changed.map((p) => [p.id, byId.has(p.id) ? uid() : p.id]),
    );
    const merged = [
      ...server,
      ...changed.map((p) => ({
        ...p,
        id: ids.get(p.id),
        parent: ids.get(p.parent) || p.parent,
        depends: ids.get(p.depends) || p.depends || "",
        name: byId.has(p.id) ? p.name.slice(0, 104) + " (lokalny)" : p.name,
      })),
    ];
    validate({ version: 1, projects: merged });
    if (
      !confirm(
        "Dodać lokalne wersje jako osobne projekty (" + changed.length + ")?",
      )
    )
      return;
    const old = revision;
    revision = row.revision;
    if (!(await save(merged, false, true))) revision = old;
  };
}
window.addEventListener("online", reconnect);
window.addEventListener("offline", disconnected);
function clearDraft() {
  if (dialog.querySelector("#name") && !demo) localWrite("draft", null);
}
function drafts(form, p) {
  if (demo) return;
  const previous = localRead("draft");
  const fields = () =>
    [...form.querySelectorAll("input[id],select[id],textarea[id]")].filter(
      (el) => el.type !== "file",
    );
  if (
    previous &&
    previous.revision === revision &&
    previous.id === (get(p.id)?.id || "") &&
    previous.parent === p.parent
  ) {
    form.insertAdjacentHTML(
      "afterbegin",
      '<button type="button" id="draft">Przywróć szkic pól projektu</button>',
    );
    $("#draft").onclick = () => {
      for (const el of fields())
        if (Object.hasOwn(previous.values, el.id)) {
          if (el.type === "checkbox") el.checked = previous.values[el.id];
          else el.value = previous.values[el.id];
        }
      markDirty();
      $("#draft").remove();
    };
  }
  form.addEventListener("input", () =>
    localWrite("draft", {
      revision,
      id: get(p.id)?.id || "",
      parent: p.parent,
      values: Object.fromEntries(
        fields().map((el) => [
          el.id,
          el.type === "checkbox" ? el.checked : el.value,
        ]),
      ),
    }),
  );
}
async function versions(id) {
  if (demo || pending || !navigator.onLine)
    return alert("Historia wymaga połączenia i zsynchronizowanego konta.");
  if (!mayClose()) return;
  const account = owner;
  const tableName = "timefolio_history";
  const { data: rows, error } = await cloud
    .from(tableName)
    .select("revision,saved_at")
    .eq("owner_id", owner)
    .order("saved_at", { ascending: false })
    .limit(50);
  if (error || !Array.isArray(rows) || account !== owner)
    return alert("Nie można pobrać historii.");
  modal(
    id ? "Wersje projektu" : "Historia tablicy",
    `<p>Do 50 ostatnich zapisów. Wybierz stan sprzed zmiany.</p>${rows.map((r, i) => `<button class="feed" data-ver="${i}">${new Date(r.saved_at).toLocaleString("pl")}</button>`).join("") || "Brak wcześniejszych zapisów."}`,
  );
  for (const button of dialog.querySelectorAll("[data-ver]"))
    button.onclick = async () => {
      const { data: row, error } = await cloud
        .from(tableName)
        .select("projects")
        .eq("owner_id", account)
        .eq("revision", rows[button.dataset.ver].revision)
        .single();
      if (error || !row || account !== owner || !button.isConnected) return;
      const snapshot = validate({ version: 1, projects: row.projects }).map(
          dates,
        ),
        p = snapshot.find((x) => x.id === id);
      if (id && !p) return alert("Tego projektu jeszcze nie było.");
      const next = id
        ? data.map((x) => (x.id === id ? { ...p, parent: x.parent } : x))
        : snapshot;
      if (
        confirm(
          id
            ? "Przywrócić „" + p.name + "” w obecnym miejscu drzewa?"
            : "Przywrócić całą tablicę (" + next.length + " projektów)?",
        )
      )
        save(next);
    };
}
async function attachments(id, box) {
  if (demo || !navigator.onLine) {
    box.textContent = "Pliki wymagają połączenia i konta.";
    return;
  }
  const account = owner;
  const files = () => cloud.from("timefolio_files");
  const { data: items, error } = await files()
    .select("id,name")
    .eq("owner_id", account)
    .eq("project_id", id);
  if (!box.isConnected || account !== owner) return;
  if (error || !Array.isArray(items)) {
    box.textContent = "Nie udało się odczytać plików.";
    return;
  }
  box.innerHTML = `<p>Do 3 MB na plik. Dodawanie i usuwanie działa od razu. Pliki nie wchodzą do kopii JSON.</p><input type="file" id="upload">${items.map((f, i) => `<div class="flex"><button type="button" class="feed" data-get="${i}">${esc(f.name)}</button><button type="button" data-del="${i}">Usuń</button></div>`).join("")}`;
  $("#upload").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 3145728) return alert("Maksymalnie 3 MB");
    const reader = new FileReader();
    reader.onload = async () => {
      if (!box.isConnected || account !== owner) return;
      const { error } = await files().insert({
        owner_id: account,
        project_id: id,
        name: file.name,
        content: reader.result.split(",")[1],
      });
      if (error) alert("Nie udało się zapisać pliku.");
      else attachments(id, box);
    };
    reader.readAsDataURL(file);
  };
  for (const btn of box.querySelectorAll("[data-del]"))
    btn.onclick = async () => {
      if (confirm("Usunąć plik bezpowrotnie?")) {
        const { error } = await files()
          .delete()
          .eq("owner_id", account)
          .eq("id", items[btn.dataset.del].id);
        if (error) alert("Błąd usuwania.");
        else attachments(id, box);
      }
    };
  for (const btn of box.querySelectorAll("[data-get]"))
    btn.onclick = async () => {
      const f = items[btn.dataset.get];
      const { data: row } = await files()
        .select("content")
        .eq("owner_id", account)
        .eq("id", f.id)
        .single();
      if (row && account === owner)
        fileSave(
          f.name,
          new Blob(
            [Uint8Array.from(atob(row.content), (c) => c.charCodeAt(0))],
            { type: "application/octet-stream" },
          ),
        );
    };
}
async function factorGate(u) {
  const factor = u.factors?.find(
    (f) => f.status === "verified" && f.factor_type === "totp",
  );
  if (!factor) return true;
  const { data: level, error } =
    await auth.mfa.getAuthenticatorAssuranceLevel();
  if (!error && level.currentLevel === "aal2") return true;
  if (!navigator.onLine) {
    message.textContent =
      "Połącz się z internetem, aby zweryfikować kod i otworzyć tablicę.";
    return false;
  }
  await verifyFactor(factor.id);
  return false;
}
async function verifyFactor(id, secret = "") {
  modal(
    "Kod uwierzytelniający",
    `${secret ? `<p>Dodaj ręcznie ten klucz w aplikacji generującej kody. Zachowaj go w bezpiecznym miejscu. Bez niego możesz utracić dostęp do konta.</p><code>${esc(secret)}</code>` : ""}<form id="verify"><label>Kod z aplikacji<input required autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}"></label><button class="primary">Potwierdź</button></form>`,
  );
  $("#verify").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await auth.mfa.challengeAndVerify({
      factorId: id,
      code: $("#verify input").value,
    });
    if (error) return alert("Sprawdź kod.");
    location.reload();
  };
}
async function security() {
  if (demo) return;
  const { data: devices } = await cloud.rpc("timefolio_sessions");
  const { data: factors } = await auth.mfa.listFactors();
  const factor = factors?.totp?.[0];
  modal(
    "Sesje i weryfikacja",
    `<p>${Array.isArray(devices) ? devices.map((d) => esc((d.is_current ? "Tutaj · " : "") + new Date(d.last_used).toLocaleString("pl") + " · " + d.device)).join("<br>") : "Brak informacji o sesjach."}</p>
 <div class="flex wrap"><button id="factor">${factor ? "Wyłącz" : "Włącz"} kody TOTP</button><button id="others">Wyloguj inne urządzenia</button><button id="globalOut">Wyloguj wszędzie</button></div>`,
  );
  $("#factor").onclick = async () => {
    if (factor) {
      if (confirm("Wyłączyć dodatkową weryfikację?")) {
        const { error } = await auth.mfa.unenroll({ factorId: factor.id });
        if (error) alert("Operacja nie powiodła się.");
        else dialog.close();
      }
      return;
    }
    for (const f of factors?.all || [])
      if (f.status === "unverified" && f.factor_type === "totp")
        await auth.mfa.unenroll({ factorId: f.id });
    const { data: f, error } = await auth.mfa.enroll({
      factorType: "totp",
      issuer: "Timefolio",
    });
    if (error) return alert("Nie udało się włączyć kodów.");
    verifyFactor(f.id, f.totp.secret);
  };
  $("#others").onclick = async () => {
    const { error } = await auth.signOut({ scope: "others" });
    if (error) alert("Błąd wylogowania.");
    else dialog.close();
  };
  $("#globalOut").onclick = () => {
    if (
      !pending &&
      !mapDesk.pending() &&
      confirm("Wylogować wszystkie urządzenia?")
    )
      auth.signOut({ scope: "global" });
  };
}
