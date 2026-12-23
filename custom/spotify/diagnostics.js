/* Incolla manualmente in DevTools (build con debug=true). Solo lettura; nessuna modifica alla pagina. */
(() => {
  const selectors = [
    ["nav bar", "#global-nav-bar"],
    ["search input", '[data-testid="search-input"]'],
    ["left sidebar", "#Desktop_LeftSidebar_Id"],
    ["sidebar items", '#Desktop_LeftSidebar_Id p[id^="listrow-title-spotify:"]'],
    ["main view", "#main-view"],
    ["right panel", "#Desktop_PanelContainer_Id"],
    ["grid container", '[data-testid="grid-container"]'],
    ["tracklist row", '[data-testid="tracklist-row"]'],
    ["now playing bar", '[data-testid="now-playing-bar"]'],
    ["track title link", '[data-testid="now-playing-bar"] [data-testid="context-item-info-title"], [data-testid="now-playing-bar"] [data-testid="context-item-link"]'],
    ["play/pause", '[data-testid="control-button-playpause"]'],
    ["progress", '[data-testid="playback-progressbar"]'],
    ["volume", '[data-testid="volume-bar"]'],
    ["pake flat header", "[data-pake-flat]"],
    ["pake eq", ".pake-eq"]
  ];
  const report = selectors.map(([name, selector]) => {
    const node = document.querySelector(selector);
    return {
      name,
      selector,
      found: Boolean(node),
      tag: node?.tagName ?? "",
      ariaLabel: node?.getAttribute("aria-label") ?? ""
    };
  });
  console.table(report);
  console.info("[PAKE v6] selector coverage:", `${report.filter(x => x.found).length}/${report.length}`);
  console.info("[PAKE v6] state:", {
    classes: [...document.documentElement.classList].filter(c => c.startsWith("pake-")),
    mediaSession: navigator.mediaSession?.playbackState ?? "n/a",
    indexedLibrary: JSON.parse(localStorage.getItem("pake_lib_v6") || "[]").length
  });
  if (performance.memory) {
    console.info("[PAKE v6] JS heap MB:", +(performance.memory.usedJSHeapSize / 1048576).toFixed(1));
  }
  return report;
})();