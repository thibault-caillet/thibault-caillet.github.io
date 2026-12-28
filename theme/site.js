/* Public site script: theme switch, phone menu, end of the dated announcements, hidden modes. The site also works without it.
   The theme is stored under the same key as "Projet Animations", so both follow the same choice. */
"use strict";
(function () {
  const root = document.documentElement;
  const KEY = "anim:theme";
  root.classList.add("js");
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved === "dark" || saved === "light") root.dataset.theme = saved;
  } catch (e) { /* storage blocked: theme of the page */ }

  const isDark = () => root.dataset.theme === "dark"; // the page starts with the theme set in the editor

  document.addEventListener("DOMContentLoaded", () => {
    /* Announcements with a last day: gone the day after, even if the site was not generated again. */
    const today = new Date().toLocaleDateString("sv-SE"); // yyyy-mm-dd
    document.querySelectorAll("[data-until]").forEach((e) => { if (e.dataset.until < today) e.remove(); });
    document.querySelectorAll(".sections a").forEach((a) => { if (!document.getElementById(a.hash.slice(1))) a.remove(); });
    const btn = document.querySelector(".theme");
    if (btn) {
      const label = () => {
        btn.textContent = isDark() ? "☀\uFE0E" : "☾";
        btn.title = isDark() ? "Passer en thème clair" : "Passer en thème sombre";
        btn.setAttribute("aria-label", btn.title);
      };
      btn.addEventListener("click", () => {
        root.dataset.theme = isDark() ? "light" : "dark";
        try { localStorage.setItem(KEY, JSON.stringify(root.dataset.theme)); } catch (e) { /* not saved */ }
        label();
      });
      label();
    }
    const burger = document.querySelector(".burger");
    const menu = document.querySelector(".menu");
    if (burger && menu) {
      burger.addEventListener("click", () => {
        burger.setAttribute("aria-expanded", String(menu.classList.toggle("open")));
      });
    }
  });

  /* Hidden modes: typing one of these words anywhere on a page starts the mode, typing it again stops it.
     A mode is a folder theme/modes/NAME/ with NAME.css and NAME.js, which sets window.SITE_MODES.NAME = { start, stop }.
     Nothing is loaded until the word is typed. The mode lasts until the tab is closed. */
  const WORDS = { lotrmode: "lotr", sdamode: "lotr", dunemode: "dune" };
  const MODE_KEY = "site:mode";
  const HOME = new URL("modes/", document.currentScript.src).href;
  const LONGEST = Math.max(...Object.keys(WORDS).map((w) => w.length));
  const store = (v) => { try { v ? sessionStorage.setItem(MODE_KEY, v) : sessionStorage.removeItem(MODE_KEY); } catch (e) { /* not kept */ } };
  const loads = {};
  let current = null, busy = false;

  const load = (name) => loads[name] || (loads[name] = Promise.all(["css", "js"].map((ext) => new Promise((ok, ko) => {
    const e = document.createElement(ext === "css" ? "link" : "script");
    if (ext === "css") { e.rel = "stylesheet"; e.blocking = "render"; e.href = `${HOME}${name}/${name}.css`; } else e.src = `${HOME}${name}/${name}.js`;
    e.onload = ok; e.onerror = () => { delete loads[name]; ko(new Error(e.src || e.href)); };
    document.head.append(e);
  }))));

  async function setMode(name, intro) {
    if (busy) return;
    busy = true;
    try {
      if (current) { window.SITE_MODES[current].stop(); current = null; delete root.dataset.mode; store(null); }
      if (name) {
        await load(name);
        await window.SITE_MODES[name].start({ root, base: `${HOME}${name}/`, intro, show: () => { root.dataset.mode = name; }, quit: () => setMode(null) });
        current = name; store(name);
      }
    } catch (e) { delete root.dataset.mode; store(null); console.warn(e); }
    busy = false;
  }

  let typed = "";
  document.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1) return;
    if (ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]")) return;
    typed = (typed + ev.key.toLowerCase()).slice(-LONGEST);
    const word = Object.keys(WORDS).find((w) => typed.endsWith(w));
    if (!word) return;
    typed = "";
    setMode(current === WORDS[word] ? null : WORDS[word], true);
  });

  let kept = null;
  try { kept = sessionStorage.getItem(MODE_KEY); } catch (e) { /* storage blocked */ }
  if (Object.values(WORDS).includes(kept)) {
    root.dataset.mode = kept; load(kept).catch(() => {}); // before the first display
    document.addEventListener("DOMContentLoaded", () => setMode(kept, false));
  }
})();
