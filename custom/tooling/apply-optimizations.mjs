/*
 * PAKE v6 build policy — idempotente, fail-soft sui patch sorgente, fail-hard sugli input.
 * Env: PAKE_PROFILE = lean | fluid   (default lean)
 *      PAKE_INJECT  = lista file separati da virgola (la stessa passata a --inject)
 * lean : nessun flag WebView extra (minima RAM, comportamento upstream).
 * fluid: aggiunge flag GPU conservativi a windows_browser_args / linux_browser_args.
 * Sempre: sposta il menu contestuale di event.js in bubble su window (priorita' a Spotify).
 */
import fs from "node:fs";

const profile = (process.env.PAKE_PROFILE || "lean").toLowerCase();
const inject = (process.env.PAKE_INJECT || "").split(",").map(s => s.trim()).filter(Boolean);
const FLUID_FLAGS = ["--enable-gpu-rasterization", "--enable-zero-copy"];
const RISKY = [
  "--disable-site-isolation-trials", "--renderer-process-limit", "--in-process-gpu",
  "--disable-features=.*AudioServiceSandbox", "--disable-features=.*BackForwardCache", "--js-flags=.*expose-gc"
];

// 1) Valida i file da iniettare: meglio fallire qui che ottenere un'app senza tema.
const missing = inject.filter(p => !fs.existsSync(p));
if (missing.length) {
  console.error("::error::File inject non trovati:", missing.join(", "));
  process.exit(1);
}
if (profile === "lean" && inject.length) {
  console.warn("::warning::Profilo lean con inject attivo: per la RAM minima lascia 'inject' vuoto.");
}
console.log(`[PAKE v6] profilo=${profile} inject=${inject.length ? inject.join(",") : "nessuno"}`);

// 2) Patch menu contestuale: da capture su document a bubble su window + check defaultPrevented.
const eventFile = "src-tauri/src/inject/event.js";
if (!fs.existsSync(eventFile)) {
  console.log("[PAKE v6] event.js non trovato: patch menu contestuale saltata.");
} else {
  const ev = fs.readFileSync(eventFile, "utf8");
  if (ev.includes("if (event.defaultPrevented) { hideContextMenu(); return; }")) {
    console.log("[PAKE v6] Menu contestuale event.js gia' configurato.");
  } else {
    const ctxRe = /document\.addEventListener\(\s*"contextmenu",\s*function\s*\(event\)\s*\{([\s\S]*?)\},\s*true,\s*\);/;
    const m = ev.match(ctxRe);
    if (!m || !m[1].includes("showContextMenu")) {
      console.warn("::warning::Pattern contextmenu in event.js non riconosciuto: nessuna modifica.");
    } else {
      const patchedEv = ev.replace(
        ctxRe,
        (_, body) => `window.addEventListener(\n    "contextmenu",\n    function (event) {\n      if (event.defaultPrevented) { hideContextMenu(); return; }${body}},\n    false,\n  );`
      );
      fs.writeFileSync(eventFile, patchedEv);
      console.log("[PAKE v6] Menu contestuale event.js spostato in bubble su window (priorita' a Spotify).");
    }
  }
}

// 3) Individua il sorgente della finestra.
const file = ["src-tauri/src/app/window.rs", "src-tauri/src/app/window/mod.rs"].find(p => fs.existsSync(p));
if (!file) {
  console.log("[PAKE v6] window.rs non trovato: nessun file upstream modificato.");
  process.exit(0);
}
let src = fs.readFileSync(file, "utf8");

// 4) Audit flag rischiosi (solo avviso).
const risky = RISKY.filter(f => new RegExp(f).test(src));
if (risky.length) console.warn("::warning::Flag WebView potenzialmente rischiosi in", file, risky);

// 5) Profilo fluid: appende flag GPU a windows_browser_args e linux_browser_args.
if (profile === "fluid") {
  const targets = [
    { name: "windows_browser_args", re: /(let\s+mut\s+windows_browser_args\s*=\s*String::from\(\s*")([^"]*)(")/ },
    { name: "linux_browser_args",   re: /(let\s+mut\s+linux_browser_args\s*=\s*String::from\(\s*")([^"]*)(")/ }
  ];
  let matchedAny = false;
  let changed = false;

  for (const t of targets) {
    const m = src.match(t.re);
    if (!m) continue;
    matchedAny = true;
    const toAdd = FLUID_FLAGS.filter(f => !m[2].includes(f));
    if (!toAdd.length) {
      console.log(`[PAKE v6] ${t.name}: flag GPU gia' presenti.`);
    } else {
      src = src.replace(t.re, (_, p1, p2, p3) => {
        const base = p2.trimEnd();
        const sep = base.length ? " " : "";
        return `${p1}${base}${sep}${toAdd.join(" ")}${p3}`;
      });
      changed = true;
      console.log(`[PAKE v6] ${t.name}: aggiunti flag GPU:`, toAdd.join(" "));
    }
  }

  if (!matchedAny) {
    console.log("[PAKE v6] windows_browser_args / linux_browser_args non trovati: nessun flag aggiunto.");
  } else if (changed) {
    fs.writeFileSync(file, src);
  }
} else {
  console.log("[PAKE v6] Profilo lean: nessun flag WebView aggiunto (default upstream).");
}