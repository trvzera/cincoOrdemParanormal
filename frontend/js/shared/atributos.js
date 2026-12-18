// Criação e edição compartilham controles, teclado e anúncios para leitores de tela.
function setupAttributeControls(diagram, attributes, allow, onChange, status) {
  const prefix = diagram.id || "score";
  function refreshScores() {
    for (const row of diagram.children) {
      const name = row.dataset.stat;
      const value = attributes[name];
      row.querySelector(".stat-value").textContent = value;
      row.querySelector(".stat-toggle").setAttribute("aria-label", `${name}, ${value}. Ajustar atributo`);
      row.querySelector(".minus").disabled = !allow(attributes, name, -1);
      row.querySelector(".plus").disabled = !allow(attributes, name, 1);
    }
    onChange();
  }

  function activateScore(active) {
    for (const row of diagram.children) {
      row.querySelector(".stat-toggle").setAttribute("aria-expanded", String(row === active));
      row.querySelector(".score-actions").hidden = row !== active;
    }
  }

  function adjustScore(row, change) {
    const name = row.dataset.stat;
    if (!allow(attributes, name, change)) return;
    attributes[name] += change;
    refreshScores();
    status.textContent = `${name}: ${attributes[name]}`;
    if (row.querySelector("button:disabled:focus") || document.activeElement === document.body) {
      row.querySelector(".stat-toggle").focus({ preventScroll: true });
    }
  }

  for (const [index, name] of attributeNames.entries()) {
    const row = document.createElement("div");
    row.dataset.stat = name;
    row.innerHTML = `
      <button type="button" class="stat-toggle" aria-expanded="false" aria-controls="${prefix}-${index}">
        <span class="stat-value"></span>
      </button>
      <div id="${prefix}-${index}" class="score-actions" hidden>
        <button type="button" class="minus icon-button" aria-label="Diminuir ${name}">${icon("minus")}</button>
        <button type="button" class="plus icon-button" aria-label="Aumentar ${name}">${icon("plus")}</button>
      </div>`;
    const toggle = row.querySelector(".stat-toggle");
    toggle.addEventListener("click", () => activateScore(toggle.getAttribute("aria-expanded") === "true" ? null : row));
    row.querySelector(".minus").addEventListener("click", () => adjustScore(row, -1));
    row.querySelector(".plus").addEventListener("click", () => adjustScore(row, 1));
    row.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        event.preventDefault();
        activateScore(null);
        toggle.focus({ preventScroll: true });
      } else if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(event.key)) {
        event.preventDefault();
        activateScore(row);
        adjustScore(row, ["ArrowUp", "ArrowRight"].includes(event.key) ? 1 : -1);
      }
    });
    diagram.append(row);
  }
  document.addEventListener("pointerdown", (event) => {
    if (!diagram.contains(event.target) || !event.target.closest("[data-stat]")) activateScore(null);
  });
  document.addEventListener("focusin", (event) => {
    if (!event.target.closest('[data-stat]:has([aria-expanded="true"])')) activateScore(null);
  });
  return { refreshScores, activateScore };
}
