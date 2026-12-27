let settings = {},
  demo = false;
function localRead(k) {
  try {
    return JSON.parse(localStorage.getItem("tf:" + owner + ":" + k));
  } catch {
    return null;
  }
}
function localWrite(k, v) {
  try {
    if (v === null) localStorage.removeItem("tf:" + owner + ":" + k);
    else localStorage.setItem("tf:" + owner + ":" + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
function restoreView() {
  settings = localRead("view") || {};
  tab = [0, 1, 2, 3, 4].includes(settings.tab) ? settings.tab : 0;
  scale = scales[settings.scale] ? settings.scale : 2;
  focus =
    Number.isInteger(settings.focus) &&
    settings.focus >= first &&
    settings.focus <= last
      ? settings.focus
      : today;
}
function rememberView() {
  if (owner && !demo) localWrite("view", { ...settings, tab, scale, focus });
}
function dirty() {
  return dialog.open && !!dialog.querySelector("[data-dirty]");
}
function mayClose() {
  if (!dirty()) return true;
  if (!confirm("Odrzucić niezapisane zmiany?")) return false;
  clearDraft();
  return true;
}
function dismiss() {
  if (!busy && mayClose()) dialog.close();
}
function markDirty() {
  const f = dialog.querySelector("form");
  if (f) f.dataset.dirty = "true";
}
function watchEditor(p) {
  const form = dialog.querySelector("form");
  form.oninput = markDirty;
  for (const row of form.querySelectorAll(".log")) {
    row.querySelector(".changeLog").onclick = (e) => {
      const area = document.createElement("textarea");
      area.required = true;
      area.setAttribute("aria-label", "Treść wpisu");
      area.value = row.querySelector("span").textContent;
      row.querySelector("span").replaceWith(area);
      area.focus();
      e.currentTarget.hidden = true;
    };
    row.querySelector(".dropLog").onclick = () => {
      if (confirm("Usunąć wpis przy zapisie projektu?")) {
        row.hidden = true;
        for (const field of row.querySelectorAll("input,textarea"))
          field.disabled = true;
        markDirty();
      }
    };
  }
}
