const auth = cloud.auth,
  login = $("#login"),
  message = $("#message");
let owner = "",
  revision = null,
  busy = false,
  checking = false;
function table() {
  return cloud.from("lifetrack_boards");
}
function lock(value) {
  busy = value;
  $("main").inert = value;
  $("header").inert = value;
  dialog.inert = value;
  $("#sync").textContent = value ? "Zapisywanie…" : "";
}
function resetSession() {
  if (drag) drag();
  dialog.close();
  document.body.classList.remove("signed");
  owner = "";
  revision = null;
  data = [];
  historyStack = [];
  view.replaceChildren();
  $("#cards").replaceChildren();
  dialog.replaceChildren();
  location.reload();
}
auth.onAuthStateChange((event, session) => {
  if (owner && session?.user.id !== owner) resetSession();
});
async function pull(initial = false) {
  if (
    !owner ||
    busy ||
    checking ||
    (!initial && (dialog.open || drag || document.hidden))
  )
    return;
  checking = true;
  const before = revision,
    account = owner;
  try {
    let request = table()
      .select(initial ? "revision,projects" : "revision")
      .eq("owner_id", account)
      .maybeSingle();
    let { data: row, error } = await request;
    if (error) throw error;
    if (!initial && row?.revision !== before && row) {
      let result = await table()
        .select("revision,projects")
        .eq("owner_id", account)
        .maybeSingle();
      if (result.error) throw result.error;
      row = result.data;
    }
    if (owner !== account || revision !== before || busy || dialog.open || drag)
      return;
    $("#sync").textContent = "";
    if (initial || before !== (row?.revision ?? null)) {
      if (row) validate({ version: 1, projects: row.projects });
      data = row?.projects || [];
      revision = row?.revision ?? null;
      historyStack = [];
      if (initial) {
        document.body.classList.add("signed");
        $("#logout").title = "Wyloguj się";
        login.reset();
      }
      render();
    }
  } catch (err) {
    if (initial) {
      message.textContent =
        "Nie udało się odczytać danych. Sprawdź połączenie i wykonanie setup.sql.";
      $("#retry").hidden = false;
    } else $("#sync").textContent = "Brak synchronizacji";
  } finally {
    checking = false;
  }
}
async function save(next, undo = true) {
  if (!owner || busy) return false;
  lock(true);
  try {
    const rev = uid(),
      account = owner;
    const changes = { projects: next, revision: rev };
    let request = revision
      ? table().update(changes).eq("owner_id", account).eq("revision", revision)
      : table().insert({ ...changes, owner_id: account });
    const { data: row, error } = await request.select("revision").maybeSingle();
    if (account !== owner) return false;
    if (error && error.code !== "23505") throw error;
    if (!row) {
      alert(
        "W innej karcie lub na innym urządzeniu zapisano nowszą wersję. Nie nadpisano zmian. Skopiuj treść otwartego formularza i odśwież stronę.",
      );
      return false;
    }
    revision = rev;
    if (undo) {
      historyStack.push(data);
      if (historyStack.length > 40) historyStack.shift();
    }
    data = next;
    dialog.close();
    render();
    return true;
  } catch (err) {
    alert(
      "Nie udało się potwierdzić zapisu. Sprawdź połączenie i odśwież stronę po skopiowaniu treści formularza.",
    );
    return false;
  } finally {
    lock(false);
  }
}
async function undo() {
  if (!drag && historyStack.length && (await save(historyStack.at(-1), false)))
    historyStack.pop();
  $("#undo").disabled = !historyStack.length;
}
async function start(a) {
  if (await save(a, false)) {
    historyStack = [];
    collapsed.clear();
    query = filter = "";
    tab = 0;
    focus = a[0]?.s || today;
    render();
  }
}
login.onsubmit = async (ev) => {
  ev.preventDefault();
  message.textContent = "Logowanie…";
  $("#enter").disabled = true;
  try {
    const { data: result, error } = await auth.signInWithPassword({
      email: $("#email").value.trim(),
      password: $("#password").value,
    });
    if (error) throw error;
    owner = result.user.id;
    await pull(true);
  } catch {
    message.textContent =
      "Logowanie nie powiodło się. Sprawdź adres, hasło i połączenie.";
  } finally {
    $("#enter").disabled = false;
  }
};
async function logout() {
  if (busy) return;
  const { error } = await auth.signOut({ scope: "local" });
  if (error) alert("Wylogowanie nie powiodło się. Sprawdź połączenie.");
  else if (owner) resetSession();
}
$("#logout").onclick = logout;
$("#retry").onclick = logout;
async function boot() {
  try {
    const {
      data: { session },
    } = await auth.getSession();
    if (session) {
      owner = session.user.id;
      message.textContent = "Pobieranie projektów…";
      await pull(true);
    }
  } catch {
    message.textContent = "Sprawdź ustawienia Supabase i połączenie.";
  } finally {
    $("#enter").disabled = false;
  }
}
window.addEventListener("beforeunload", (event) => {
  if (busy) {
    event.preventDefault();
    event.returnValue = true;
  }
});
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
setInterval(() => pull(), 15000);
document.addEventListener("visibilitychange", () => pull());
boot();
