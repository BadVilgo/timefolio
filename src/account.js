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
  if (owner && !demo) {
    localWrite("board", null);
    localWrite("maps", null);
    localWrite("draft", null);
  }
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
  if (!demo && owner && session?.user.id !== owner) resetSession();
});
async function pull(initial = false) {
  if (demo || pending || !navigator.onLine) return;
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
    if (
      owner !== account ||
      revision !== before ||
      pending ||
      busy ||
      dialog.open ||
      drag
    )
      return;
    $("#sync").textContent = "";
    if (initial || before !== (row?.revision ?? null)) {
      if (row) validate({ version: 1, projects: row.projects });
      data = (row?.projects || []).map(dates);
      revision = row?.revision ?? null;
      historyStack = [];
      if (initial) {
        document.body.classList.add("signed");
        $("#logout").title = "Wyloguj się";
        login.reset();
      }
      render();
    }
    if (initial || before !== revision || localMode) cacheBoard();
  } catch (err) {
    if (initial && !navigator.onLine && cachedStart()) return;
    if (initial) {
      message.textContent =
        "Nie udało się odczytać danych. Sprawdź połączenie i wykonanie setup.sql.";
      $("#retry").hidden = false;
    } else $("#sync").textContent = "Brak synchronizacji";
  } finally {
    checking = false;
  }
}
async function save(next, undo = true, syncing = false) {
  if (!owner || busy) return false;
  validate({ version: 1, projects: next });
  if (demo || !navigator.onLine || (pending && !syncing))
    return localCommit(next, undo);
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
      resolveConflict(next);
      return false;
    }
    pending = null;
    localWrite("pending", null);
    revision = rev;
    if (undo) {
      historyStack.push(data);
      if (historyStack.length > 40) historyStack.shift();
    }
    data = next;
    cacheBoard();
    clearDraft();
    dialog.close();
    render();
    return true;
  } catch (err) {
    if (!navigator.onLine && !syncing) return localCommit(next, undo);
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
  if (await save(a.map(dates), false)) {
    historyStack = [];
    collapsed.clear();
    clearFilters();
    tab = 0;
    focus = a[0]?.s || today;
    render();
  }
}

const redirectTo = location.origin + "/";
let mode = "signin",
  user;
const modes = {
  signin: [
    $("#login h1").textContent,
    $("#login .muted").textContent.trim(),
    "Zaloguj się",
  ],
  signup: [
    "Nowe konto",
    "Po rejestracji potwierdź adres e-mail.",
    "Zarejestruj się",
  ],
  forgot: ["Odzyskaj dostęp", "Wyślemy link do zmiany hasła.", "Wyślij link"],
  resend: ["Potwierdź e-mail", "Sprawdź też folder spam.", "Wyślij ponownie"],
  recovery: ["Nowe hasło", "Wpisz co najmniej 8 znaków.", "Ustaw hasło"],
};
function setMode(next) {
  mode = next;
  [
    $("#login h1").textContent,
    $("#login .muted").textContent,
    $("#enter").textContent,
  ] = modes[mode];
  message.textContent = "";
  for (const btn of login.querySelectorAll("[data-mode]"))
    btn.hidden =
      mode === "recovery" ||
      (btn.dataset.mode === "signin") === (mode === "signin");
  $("#email").parentElement.hidden = $("#email").disabled = mode === "recovery";
  $("#password").parentElement.hidden = $("#password").disabled = [
    "forgot",
    "resend",
  ].includes(mode);
  $("#password").value = "";
  $("#password").minLength = mode === "signin" ? 1 : 8;
  $("#password").autocomplete =
    mode === "signin" ? "current-password" : "new-password";
  $("#retry").hidden = mode !== "recovery";
}
for (const btn of login.querySelectorAll("[data-mode]"))
  btn.onclick = () => setMode(btn.dataset.mode);
const avatars = ["👤", "🌿", "🦊", "🌙", "🚀", "🎨", "🌊", "🐈"];
function showProfile(u) {
  user = u;
  const avatar = avatars.includes(u.user_metadata?.avatar)
    ? u.user_metadata.avatar
    : avatars[0];
  $("#profile").textContent = avatar;
  $("#profile").title = u.user_metadata?.full_name || "Profil";
}
async function openBoard(u) {
  if (demo) return;
  if (!(await factorGate(u))) return;
  showProfile(u);
  owner = u.id;
  mapDesk.resume();
  restoreView();
  message.textContent = "Pobieranie projektów…";
  pending = localRead("pending");
  if (pending || !navigator.onLine) {
    if (cachedStart()) {
      if (navigator.onLine) reconnect();
      return;
    }
    message.textContent = "Pierwsze logowanie wymaga internetu.";
    return;
  }
  await pull(true);
}

login.onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $("#email").value.trim(),
    password = $("#password").value;
  const options = { emailRedirectTo: redirectTo };
  const actions = {
    signin: () => auth.signInWithPassword({ email, password }),
    signup: () => auth.signUp({ email, password, options }),
    resend: () => auth.resend({ type: "signup", email, options }),
    forgot: () => auth.resetPasswordForEmail(email, { redirectTo }),
    recovery: () => auth.updateUser({ password }),
  };
  const action = mode;
  login.inert = true;
  $("#demoStart").disabled = true;
  message.textContent = "Chwileczkę…";
  try {
    const { error, data: result } = await actions[action]();
    if (error) throw error;
    if (result?.session || action === "recovery") {
      history.replaceState(null, "", "/");
      await openBoard(result.user);
    } else {
      setMode("signin");
      message.textContent =
        "Jeśli adres kwalifikuje się do wysyłki, otrzymasz wiadomość. Sprawdź również spam.";
    }
  } catch (err) {
    message.textContent =
      err.status === 429
        ? "Odczekaj chwilę przed kolejną próbą."
        : action === "signin"
          ? "Sprawdź adres, hasło i potwierdzenie e-maila."
          : "Nie udało się wykonać operacji. Sprawdź połączenie, hasło lub ważność linku.";
  } finally {
    login.inert = false;
    $("#demoStart").disabled = false;
  }
};
$("#profile").onclick = () => {
  if (demo)
    return alert("Wersja demonstracyjna. Zakończ demo, aby się zalogować.");
  modal(
    "Twój profil",
    `<p class="muted">${esc(user.email)}</p><button id="security" onclick="security()">Sesje i weryfikacja</button><form id="personal"><label>Imię<input id="fullName" maxlength="70"></label><label>Awatar<select id="avatar"></select></label><button class="primary">Zapisz profil</button></form>
 <details><summary>Zmień hasło</summary><form id="change"><label>Nowe hasło<input type="password" autocomplete="new-password" minlength="8" required></label><button>Zmień hasło</button></form></details>
 <details><summary class="danger">Usuń konto</summary><p>Trwale usuniesz konto i wszystkie projekty. Najpierw pobierz kopię. Wymagane logowanie w ostatnich 10 minutach.</p><form id="erase"><label>Wpisz USUŃ<input required pattern="USUŃ"></label><button class="danger">Usuń bezpowrotnie</button></form></details><p id="feedback" role="status"></p>`,
  );
  $("#fullName").value = user.user_metadata?.full_name || "";
  for (const a of avatars)
    $("#avatar").add(new Option(a, a, false, a === user.user_metadata?.avatar));
  for (const form of dialog.querySelectorAll("form"))
    form.onsubmit = async (e) => {
      e.preventDefault();
      const feedback = $("#feedback");
      if (
        form.id === "erase" &&
        !confirm("Bezpowrotnie usunąć konto i wszystkie projekty?")
      )
        return;
      lock(true);
      try {
        if (form.id === "erase") {
          const { error } = await cloud.functions.invoke("delete-account", {
            body: {
              confirm: form.querySelector("input").value,
              email: user.email,
            },
          });
          if (error) throw error;
          await auth.signOut({ scope: "local" });
          resetSession();
          return;
        }
        const { data: result, error } = await auth.updateUser(
          form.id === "personal"
            ? {
                data: {
                  full_name: $("#fullName").value.trim(),
                  avatar: $("#avatar").value,
                },
              }
            : { password: form.querySelector("input").value },
        );
        if (error) throw error;
        showProfile(result.user);
        if (form.id === "change") form.reset();
        feedback.textContent = "Zapisano zmiany.";
      } catch {
        feedback.textContent =
          "Nie potwierdzono operacji. Zaloguj się ponownie i spróbuj jeszcze raz.";
      } finally {
        lock(false);
      }
    };
};
async function logout() {
  if (demo) {
    location.reload();
    return;
  }
  if (pending || mapDesk.pending()) {
    alert("Najpierw zsynchronizuj oczekujące zmiany.");
    return;
  }
  if (busy) return;
  const { error } = await auth.signOut({ scope: "local" });
  if (error) alert("Wylogowanie nie powiodło się. Sprawdź połączenie.");
  else if (owner || mode === "recovery") resetSession();
}
$("#logout").onclick = logout;
$("#retry").onclick = logout;
async function boot() {
  try {
    const {
      data: { session },
    } = await auth.getSession();
    if (session && window.returnType === "recovery") {
      setMode("recovery");
      $("#login").scrollIntoView();
    } else if (session) await openBoard(session.user);
    else if (
      location.hash.includes("error=") ||
      location.search.includes("error=")
    ) {
      history.replaceState(null, "", "/");
      message.textContent =
        "Link wygasł lub jest nieprawidłowy. Poproś o nowy.";
    }
  } catch {
    message.textContent = "Sprawdź ustawienia Supabase i połączenie.";
  } finally {
    $("#enter").disabled = false;
    $("#demoStart").disabled = false;
  }
}
window.addEventListener("beforeunload", (event) => {
  if (!demo && (busy || dirty() || pending || mapDesk.pending())) {
    event.preventDefault();
    event.returnValue = true;
  }
});
dialog.oncancel = (e) => {
  if (busy || !mayClose()) e.preventDefault();
};
setInterval(() => reconnect(), 15000);
document.addEventListener("visibilitychange", () => pull());
setMode("signin");
boot();
