/* Public site script: theme switch, phone menu, end of the dated announcements. The site also works without it.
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
})();
