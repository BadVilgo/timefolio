let installPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
});
if ("serviceWorker" in navigator && location.protocol === "https:")
  navigator.serviceWorker.register("/sw.js").catch(() => {});
function applyLook() {
  const body = document.body;
  body.classList.toggle(
    "dark",
    settings.theme === "dark" ||
      (settings.theme === "auto" &&
        matchMedia("(prefers-color-scheme: dark)").matches),
  );
  body.classList.toggle("noIcons", !!settings.noIcons);
  body.classList.toggle("noMarkers", !!settings.noMarkers);
  body.classList.toggle("dense", settings.density === 1);
  body.classList.toggle("roomy", settings.density === 2);
  body.style.setProperty(
    "--accent",
    ["#6045dd", "#087760", "#b43966", "#165cb0"][settings.tint] || "#6045dd",
  );
}
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  applyLook,
);
async function fullView() {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.documentElement.requestFullscreen)
    try {
      await document.documentElement.requestFullscreen();
    } catch {}
  else document.body.classList.toggle("wideMode");
}
function displayOptions() {
  modal(
    "Wygląd i obsługa",
    `<label>Motyw<select id="theme">${choices(["light", "dark", "auto"], settings.theme || "light")}</select></label>
 <div class="pair"><label>Akcent<select id="tint">${options(["Fiolet", "Zieleń", "Malina", "Niebieski"], settings.tint || 0)}</select></label>
 <label>Widok<select id="density">${options(["Zwykły", "Zwarty", "Luźny"], settings.density || 0)}</select></label></div>
 ${[
   ["noIcons", "Ukryj ikony"],
   ["noProgress", "Ukryj procenty"],
   ["noMarkers", "Ukryj znaczniki"],
 ]
   .map(
     ([key, title]) =>
       `<label class="check"><input type="checkbox" id="${key}" ${settings[key] ? "checked" : ""}>${title}</label>`,
   )
   .join("")}
 <div class="flex wrap"><button onclick="fullView()">Pełny ekran</button><button id="install">Instalacja</button><button class="primary" id="lookSave">Zastosuj</button></div>
 <p id="installHelp"></p><small>Alt + 1–5 · zakładki, Alt + N · projekt, Alt + A · wpis, Alt + F · wyszukiwanie, Alt + D · dziś, Ctrl + Z · cofnij. Przytrzymaj pasek przez chwilę, aby go przesunąć.</small>`,
  );
  [...$("#theme").options].forEach(
    (o, i) => (o.text = ["Jasny", "Ciemny", "Systemowy"][i]),
  );
  $("#install").onclick = () => {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt = null;
    } else
      $("#installHelp").textContent =
        "Otwórz menu przeglądarki i wybierz Instaluj aplikację lub Udostępnij → Dodaj do ekranu początkowego.";
  };
  $("#lookSave").onclick = () => {
    Object.assign(settings, {
      theme: $("#theme").value,
      tint: +$("#tint").value,
      density: +$("#density").value,
    });
    for (const key of ["noIcons", "noMarkers", "noProgress"])
      settings[key] = $("#" + key).checked;
    dialog.close();
    render();
  };
}
document.addEventListener("keydown", (e) => {
  if (!owner || !e.altKey || busy || dialog.open || drag) return;
  const key = e.key.toLowerCase(),
    actions = {
      n: () => edit(),
      a: () => quick(),
      f: () => $(".tools input").focus(),
      d: () => {
        tab = 0;
        focus = today;
        render();
      },
    };
  if (/^[1-5]$/.test(key)) {
    tab = Number(key) - 1;
    render();
  } else if ((tab !== 4 || key === "d") && Object.hasOwn(actions, key))
    actions[key]();
  else return;
  e.preventDefault();
});
function touchTimeline(g) {
  let pinch = 0,
    base = 1;
  const dist = (e) =>
    Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY,
    );
  g.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        if (drag) drag();
        pinch = dist(e);
        base = settings.zoom || 1;
      }
    },
    { passive: true },
  );
  g.addEventListener(
    "touchmove",
    (e) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        settings.zoom = Math.min(4, Math.max(0.25, (base * dist(e)) / pinch));
        delete settings.fit;
        g.dataset.zoom = Math.round(settings.zoom * 100) + "%";
      }
    },
    { passive: false },
  );
  g.addEventListener("touchend", () => {
    if (pinch) {
      pinch = 0;
      draw();
    }
  });
}
function holdBar(e, b, p) {
  if (e.pointerType !== "touch") return begin(e, b, p);
  if (!e.isPrimary || drag) return;
  const grid = b.closest(".grid"),
    left = grid.scrollLeft,
    top = grid.scrollTop;
  let moved = false;
  b.setPointerCapture(e.pointerId);
  const timer = setTimeout(() => {
    if (!moved && !settings.lock && !p.derived && !p.bin) {
      clean();
      begin(e, b, p);
      b.classList.add("held");
    }
  }, 420);
  function clean() {
    clearTimeout(timer);
    drag = null;
    b.onpointermove =
      b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        null;
  }
  drag = clean;
  b.onpointercancel = b.onlostpointercapture = clean;
  b.onpointermove = (v) => {
    const dx = v.clientX - e.clientX,
      dy = v.clientY - e.clientY;
    if (Math.hypot(dx, dy) > 5) moved = true;
    if (moved) {
      clearTimeout(timer);
      grid.scrollLeft = left - dx;
      grid.scrollTop = top - dy;
    }
  };
  b.onpointerup = () => {
    clean();
    if (!moved) edit(p.id);
  };
}
