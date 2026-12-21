(() => {
  const shell = document.querySelector("[data-library-section]");
  const current = shell.dataset.librarySection;
  const nav = [
    ["fichas", "../index.html#fichas", "Fichas", "layers-3"],
    ["campanhas", "campanhas.html", "Campanhas", "flag"],
    ["homebrews", "homebrews.html", "Homebrews", "book-open"],
  ];
  function links() {
    return nav.map(([key, href, label, glyph]) =>
      `<a class="nav-item" href="${href}" title="${label}"${current === key ? ' aria-current="page"' : ""}>
        ${icon(glyph)}<span>${label}</span></a>`).join("");
  }
  shell.insertAdjacentHTML("afterbegin", `<aside class="sidebar" aria-label="Navegação principal">
    <header class="sidebar-topbar">
      <a class="brand" href="../index.html#inicio"><span class="brand-mark"></span>CINCO</a>
      <button class="icon-button" type="button" id="sidebar-toggle"></button>
    </header>
    <nav class="desktop-nav" aria-label="Biblioteca">${links()}</nav>
  </aside>`);
  shell.insertAdjacentHTML("afterend", `<nav class="bottom-nav section-nav" aria-label="Biblioteca">${links()}</nav>`);
  const button = shell.querySelector("#sidebar-toggle");
  const key = "cinco:sidebar-collapsed";
  function setCollapsed(collapsed) {
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    button.setAttribute("aria-expanded", String(!collapsed));
    button.title = collapsed ? "Expandir menu" : "Recolher menu";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = icon(collapsed ? "panel-left-open" : "panel-left-close");
  }
  setCollapsed(localStorage.getItem(key) === "true");
  button.onclick = () => {
    const collapsed = !document.body.classList.contains("sidebar-collapsed");
    setCollapsed(collapsed);
    localStorage.setItem(key, String(collapsed));
  };
})();
