// Construa o texto com nós do DOM. Descrições personalizadas nunca são HTML.
const highlights = /(?:[+−–-]?\d+d\d+(?:[+−–-]\d+)?|(?:NEX |DT )?\d+%|DT \d+|[+−–-]?\d+ (?:PE|PV|SAN|m|rodadas?|turnos?|cenas?)\b|[+−–-]\d+|\b(?:ação (?:livre|padrão|completa|de movimento)|reação|afinidade|pré-requisitos?|Fortitude|Vontade|Reflexos|Defesa|resistência a dano|camuflagem|abalado|agarrado|alheio|alquebrado|apavorado|asfixiado|atordoado|cego|confuso|debilitado|deprimido|desprevenido|doente|em chamas|enjoado|enlouquecendo|enredado|envenenado|esmorecido|exausto|fascinado|fatigado|fraco|frustrado|imóvel|inconsciente|indefeso|indisposto|lento|machucado|morrendo|ofuscado|paralisado|pasmo|petrificado|sangrando|surdo|surpreendido|vulnerável|caído)s?\b)/giu;

function appendHighlighted(parent, text) {
  let offset = 0;
  for (const match of text.matchAll(highlights)) {
    parent.append(text.slice(offset, match.index));
    textNode(parent, "strong", match[0]);
    offset = match.index + match[0].length;
  }
  parent.append(text.slice(offset));
}

function showElement(card, flag, data) {
  card.dataset.element = data.element || "";
  flag.textContent = [data.element, data.circle].filter(Boolean).join(" ");
  flag.hidden = !data.element;
}

function cardHeading(summary, card, data) {
  const heading = textNode(summary, "span", "");
  heading.className = "entry-heading";
  textNode(heading, "strong", data.name);
  const flag = textNode(heading, "span", "");
  flag.className = "element-flag";
  showElement(card, flag, data);
  return flag;
}

function cardDetails(body, data) {
  const attributes = [
    ["Execução", data.execution], ["Alcance", data.range], [data.targetLabel, data.target],
    ["Duração", data.duration], ["Resistência", data.resistance],
    ["Custo", data.cost && (/\bPE\b/i.test(data.cost) ? data.cost : data.cost + " PE")],
  ].filter(([, value]) => value);
  if (attributes.length) {
    const stats = textNode(body, "dl", "");
    stats.className = "entry-stats";
    for (const [label, value] of attributes) {
      const row = textNode(stats, "div", "");
      textNode(row, "dt", label + ":");
      textNode(row, "dd", value);
    }
  }
  for (const paragraph of (data.description || "Sem descrição.").split(/\n\n+/)) {
    appendHighlighted(textNode(body, "p", ""), paragraph);
  }
  for (const key of ["discente", "verdadeiro"]) {
    if (!data[key]) continue;
    const version = textNode(body, "p", "");
    version.className = "ritual-upgrade";
    textNode(version, "strong", key.toUpperCase() + " ");
    appendHighlighted(version, data[key]);
  }
}

function renderOwned(ritual) {
  const list = document.querySelector(ritual ? "#learned-rituals" : "#powers");
  list.replaceChildren();
  let group;
  for (const row of ownedEntries(agent, ritual)) {
    if (group !== row.group) {
      group = row.group;
      textNode(list, "h3", group).className = "entry-section";
    }
    const card = textNode(list, "details", "");
    card.className = "owned-entry";
    const summary = textNode(card, "summary", "");
    cardHeading(summary, card, row.data);
    const body = textNode(card, "div", "");
    body.className = "entry-body";
    cardDetails(body, row.data);
    if (!ritual && row.entry.name === "Perito" && !row.entry.homebrew && agent.expertise?.length) {
      textNode(body, "p", "Especialidades escolhidas · " + agent.expertise.join(" e ") + ".");
    }
    if (row.field !== "abilities") {
      const remove = textNode(body, "button", "Remover da ficha");
      remove.type = "button";
      remove.className = "secondary-button catalog-remove";
      remove.onclick = () => {
        if (saveChanges({ [row.field]: agent[row.field].filter((_, i) => i !== row.index) })) {
          if (ritual) renderLearnedRituals();
          else renderLearnedAbilities();
        }
      };
    }
  }
  if (!list.children.length) textNode(list, "p", ritual ? "Nenhum ritual adicionado." : "Nenhuma habilidade adicionada.");
}

function renderLearnedAbilities() {
  renderOwned(false);
  document.querySelector("#training-power").hidden =
    !agent.trainingPowers?.length && !agent.addedAbilities?.some((entry) => entry.name === "Treinamento em Perícia");
}

function renderLearnedRituals() {
  document.querySelector("#ritual-dt").textContent = "DT " + ritualDifficulty(agent);
  renderOwned(true);
}
