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
  function shortcuts() {
    return [
      ["importar", "Importar", "upload"], ["ajustes", "Ajustes", "settings"], ["perfil", "Perfil local", "user"],
    ].map(([hash, name, glyph]) => `<a class="nav-item" href="../index.html#${hash}" title="${name}">
      ${icon(glyph)}<span>${name}</span></a>`).join("");
  }
  function pinned(labelId) {
    return `<section class="pinned" aria-labelledby="${labelId}">
      <h2 id="${labelId}">${icon("pin")}<span>Fixados</span></h2>
      <div class="pinned-list"></div>
    </section>`;
  }
  shell.insertAdjacentHTML("afterbegin", `<aside class="sidebar" aria-label="Navegação principal">
    <header class="sidebar-topbar">
      <a class="brand" href="../index.html#inicio"><span class="brand-mark"></span>CINCO</a>
      <button class="icon-button" type="button" id="sidebar-toggle"></button>
    </header>
    <nav class="desktop-nav" aria-label="Biblioteca">${links()}</nav>
    ${pinned("section-pinned")}
    <footer class="sidebar-footer">${shortcuts()}</footer>
  </aside>`);
  shell.insertAdjacentHTML("afterend", `<nav class="bottom-nav section-nav" aria-label="Biblioteca">
    ${links()}<button type="button" id="open-section-menu" aria-haspopup="dialog">${icon("menu")}Menu</button>
  </nav>
  <dialog id="mobile-menu" aria-labelledby="section-menu-heading">
    <header class="modal-heading"><h2 id="section-menu-heading">Menu</h2>
      <button class="icon-button" type="button" aria-label="Fechar">${icon("x")}</button></header>
    ${pinned("section-mobile-pinned")}${shortcuts()}
  </dialog>`);
  const menu = document.querySelector("#mobile-menu");
  const menuButton = document.querySelector("#open-section-menu");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.onclick = () => {
    menu.showModal();
    menuButton.setAttribute("aria-expanded", "true");
  };
  menu.querySelector("header button").onclick = () => menu.close();
  menu.addEventListener("close", () => menuButton.setAttribute("aria-expanded", "false"));
  function showPinned() {
    let entries;
    try { entries = readAgents().filter(agent => agent.pinned); }
    catch { entries = []; }
    for (const list of document.querySelectorAll(".pinned-list")) {
      list.replaceChildren(...entries.map(agent => {
        const link = document.createElement("a");
        link.className = "nav-item";
        link.href = agentUrl(agent.id);
        link.title = agent.name;
        const avatar = document.createElement("span");
        avatar.className = "mini-avatar";
        avatar.setAttribute("aria-hidden", "true");
        if (!appendPortrait(avatar, agent)) avatar.textContent = agent.name.slice(0, 1);
        const name = document.createElement("span");
        name.textContent = agent.name;
        link.append(avatar, name);
        return link;
      }));
      if (!entries.length) {
        const empty = document.createElement("p");
        empty.className = "pinned-empty";
        empty.textContent = "Nenhuma ficha fixada";
        list.append(empty);
      }
    }
  }
  showPinned();
  window.addEventListener("pageshow", showPinned);
  window.addEventListener("storage", event => { if (event.key === agentsKey) showPinned(); });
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
