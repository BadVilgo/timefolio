function examples() {
  const names = [
    "Strona pracowni",
    "Projekt graficzny",
    "Zdjęcia produktów",
    "Sklep internetowy",
    "Trening do półmaratonu",
    "Nauka włoskiego",
    "Wyjazd do Toskanii",
  ];
  const rows = names.map((name, i) => ({
    name,
    id: uid(),
    parent: "",
    s: today - [102, 98, 61, 34, 88, 52, -9][i],
    e: i === 1 ? today - 50 : i === 2 ? today - 15 : null,
    plan: i === 5 ? null : today + [35, -50, -15, 28, 40, 0, 43][i],
    c: [0, 0, 0, 0, 1, 3, 2][i],
    log:
      i === 6
        ? []
        : [
            {
              d: today - [10, 50, 15, 9, 4, 11][i],
              t: [
                "Nowa wersja strony",
                "Akceptacja projektu",
                "Gotowa galeria",
                "Test dostawy",
                "Bieg 10 km",
                "Pierwsza rozmowa",
              ][i],
            },
          ],
    icon: ["work", "heart", "folder", "work", "run", "book", "palm"][i],
    step: i === 3 ? "Sprawdzić płatności" : "",
    notes: "",
    category: i < 4 ? "Pracownia" : "Po godzinach",
    progress: [70, 100, 100, 45, 65, 35, 0][i],
  }));
  for (let i = 1; i <= 3; i++) rows[i].parent = rows[0].id;
  rows[0].milestones = [{ d: today + 20, t: "Testy strony" }];
  rows[3].depends = rows[2].id;
  return rows;
}
function startDemo() {
  if (owner || busy || login.inert || mode === "recovery") return;
  demo = true;
  owner = "demo";
  user = { user_metadata: {} };
  data = examples();
  document.body.classList.add("signed", "demoMode");
  $("#logout").textContent = "Zakończ demo";
  $("#profile").hidden = true;
  render();
}
function guide() {
  modal(
    "Pierwsze kroki",
    `<ol class="guideSteps"><li>Wybierz <b>Nowy projekt</b>. Zacznij od nazwy i daty startu. Termin jest opcjonalny.</li><li>Kliknij <b>+ Aktywność</b> i zapisz, co udało się zrobić. Fioletowy punkt otwiera wpis.</li><li>Przeciągnij pasek, by zmienić termin. Na telefonie najpierw go przytrzymaj. Wybierz <b>Oś ±</b>, żeby zmienić skalę.</li><li>W <b>Dzisiaj</b> zobaczysz, co czeka na reakcję. W <b>Przeglądzie</b> porównasz miesiące.</li></ol><div class="flex wrap"><button class="primary" onclick="dialog.close();edit()">Nowy projekt</button><button id="samples">Dodaj przykłady</button></div>`,
  );
  $("#samples").onclick = () => {
    if (confirm("Dodać siedem przykładowych projektów?"))
      save([...data, ...examples()]);
  };
}
function feedback() {
  if (demo) return alert("Zgłoszenia są dostępne po zalogowaniu.");
  modal(
    "Zgłoś błąd lub pomysł",
    `<form id="feedbackForm"><label>Rodzaj<select><option value="bug">Błąd</option><option value="idea">Pomysł</option></select></label><label>Opis<textarea minlength="2" maxlength="2000" rows="5" required></textarea></label><p>Zgłoszenie zostanie powiązane z kontem. Pomiń prywatne dane i hasła.</p><button class="primary">Wyślij zgłoszenie</button><p role="status"></p></form>`,
  );
  $("#feedbackForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    f.querySelector("button").disabled = true;
    const { error } = await cloud
      .from("timefolio_feedback")
      .insert({
        kind: f.querySelector("select").value,
        message: f.querySelector("textarea").value,
      });
    f.querySelector("[role=status]").textContent = error
      ? "Sprawdź połączenie lub spróbuj później. Limit 5 zgłoszeń na godzinę."
      : "Dziękujemy za zgłoszenie!";
    if (error) f.querySelector("button").disabled = false;
  };
}
function helpMenu() {
  modal(
    "Pomoc i informacje",
    `<div class="menuStack"><button onclick="location.href='/en.html'">English</button><button onclick="guide()">Pierwsze kroki i przykłady</button><button onclick="manual()">Jak korzystać z osi</button><button onclick="feedback()">Zgłoś błąd lub pomysł</button><button onclick="displayOptions()">Wygląd i skróty</button><button onclick="modal('Timefolio',$('#publicInfo').innerHTML)">Prywatność i aktualizacje</button></div>`,
  );
}
$("#demoStart").onclick = startDemo;
$("#signupNow").onclick = () => {
  setMode("signup");
  $("#email").focus();
};
$("#loginNow").onclick = () => {
  setMode("signin");
  $("#email").focus();
};
$("#help").onclick = helpMenu;
