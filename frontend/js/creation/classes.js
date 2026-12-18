const classDialog = document.querySelector("#class-dialog");
const classTabs = classDialog.querySelector(".segments");
const classContent = classDialog.querySelector(".class-content");
const classConfirm = classDialog.querySelector(".primary-button");
const classList = document.querySelector("#classes");

function classTab(index, animate = true) {
  Array.from(classTabs.children).forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === index));
    classContent.children[i].hidden = i !== index;
  });
  positionPill(classTabs, animate);
  classContent.scrollTop = 0;
  if (animate) revealSection(classContent);
}
Array.from(classTabs.children).forEach((button, index) => {
  button.addEventListener("click", () => classTab(index));
});
enableSegmentKeys(classTabs);
new ResizeObserver(() => positionPill(classTabs)).observe(classTabs);
classDialog.querySelector(".icon-button").onclick = () => classDialog.close();
classDialog.addEventListener("click", (event) => {
  if (event.target !== classDialog) return;
  const rect = classDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) classDialog.close();
});

function openClass(entry, card) {
  const start = card.getBoundingClientRect();
  classDialog.querySelector("h2").textContent = entry.name;
  const [overview, characteristics, table] = classContent.children;
  overview.replaceChildren();
  addText(overview, "p", entry.description);
  addText(overview, "h3", entry.name + "s famosos");
  addText(overview, "p", entry.famous);
  for (const ability of entry.abilities) {
    addText(overview, "h3", ability);
    addText(overview, "p", abilitySummaries[ability]);
  }

  characteristics.replaceChildren();
  const stats = document.createElement("dl");
  for (const [label, base, gain] of [
    ["Pontos de vida", entry.life + " + Vigor", entry.lifeGain + " PV + Vigor"],
    ["Pontos de esforço", entry.effort + " + Presença", entry.effortGain + " PE + Presença"],
    ["Sanidade", entry.sanity, entry.sanityGain + " SAN"],
  ]) {
    addText(stats, "dt", label + (label === "Sanidade" ? " inicial" : " iniciais"));
    addText(stats, "dd", base);
    addText(stats, "dt", "Por nível de NEX");
    addText(stats, "dd", "+" + gain);
  }
  characteristics.append(stats);
  addText(characteristics, "h3", "Perícias treinadas");
  addText(characteristics, "p", entry.training);
  addText(characteristics, "h3", "Proficiências");
  addText(characteristics, "p", entry.proficiencies);

  const rows = table.tBodies[0];
  rows.replaceChildren();
  for (const { nex, limit, feature } of progression(entry.name)) {
    const row = rows.insertRow();
    addText(row, "th", nex + "%").scope = "row";
    addText(row, "td", limit);
    addText(row, "td", feature);
  }
  classConfirm.textContent = "Escolher " + entry.name;
  classConfirm.onclick = () => {
    classDialog.close();
    card.querySelector(".pick").click();
  };
  classDialog.showModal();
  classTab(0, false);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const end = classDialog.getBoundingClientRect();
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const dy = start.top + start.height / 2 - end.top - end.height / 2;
    classDialog.animate([
      { opacity: .25, transform: `translate(${dx}px, ${dy}px) scale(${start.width / end.width}, ${start.height / end.height})` },
      { opacity: 1, transform: "none" },
    ], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
  }
}

function setupClasses(choose) {
  for (const entry of agentClasses) {
    const row = document.createElement("div");
    row.className = "choice";
    row.innerHTML = `
      <button type="button" class="class-info" aria-haspopup="dialog" aria-controls="class-dialog">
        <strong></strong><small></small><span class="preview"></span>
        <span class="more">Ver detalhes ${icon("arrow-right")}</span>
      </button>
      <button type="button" class="pick" aria-pressed="false">${icon("plus")}${icon("check")}</button>`;
    row.querySelector("strong").textContent = entry.name;
    row.querySelector("small").textContent = entry.role;
    const preview = row.querySelector(".preview");
    for (const [label, value] of [["PV", entry.life + " + VIG"], ["PE", entry.effort + " + PRE"], ["SAN", entry.sanity]]) {
      addText(addText(preview, "span", label), "b", value);
    }
    row.querySelector(".class-info").onclick = () => openClass(entry, row);
    const pick = row.querySelector(".pick");
    pick.setAttribute("aria-label", "Selecionar " + entry.name);
    pick.title = "Selecionar " + entry.name;
    pick.onclick = () => {
      classList.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      pick.setAttribute("aria-pressed", "true");
      choose(entry);
    };
    classList.append(row);
  }
}
