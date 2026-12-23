(() => {
  const labels = {
    threat: ["Nova ameaça", "Editar ameaça", "Nenhuma ameaça criada."],
    ability: ["Nova habilidade", "Editar habilidade", "Nenhuma habilidade criada."],
    ritual: ["Novo ritual", "Editar ritual", "Nenhum ritual criado."],
    item: ["Novo item", "Editar item", "Nenhum item criado."],
    origin: ["Nova origem", "Editar origem", "Nenhuma origem criada."],
  };
  const elements = ["Sangue", "Morte", "Conhecimento", "Energia", "Medo"];
  const threatText = [
    "Deslocamento", "Percepção e sentidos", "Fortitude", "Reflexos", "Vontade", "Perícias",
    "Presença perturbadora", "Elementos secundários", "Resistências", "Imunidades", "Vulnerabilidades",
    "Ataques", "Habilidades e ações", "Condições e notas",
  ];
  const list = document.querySelector("#homebrew-list");
  const search = document.querySelector("#homebrew-search");
  const status = document.querySelector("#homebrew-status");
  const create = document.querySelector("#new-homebrew");
  const tabs = document.querySelector(".homebrew-categories");
  const dialog = document.querySelector("#homebrew-editor");
  const form = document.querySelector("#homebrew-form");
  const fields = document.querySelector("#homebrew-fields");
  const error = document.querySelector("#homebrew-error");
  const confirm = document.querySelector("#homebrew-delete");
  let kind = Object.hasOwn(labels, location.hash.slice(1)) ? location.hash.slice(1) : "threat";
  let original, pendingDelete, photo, photoTask, revision = 0;

  function node(parent, tag, text) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  }

  function button(parent, label, action) {
    const el = node(parent, "button", label);
    el.type = "button";
    el.className = "secondary-button";
    el.onclick = action;
    return el;
  }

  function render(message = "") {
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.kind === kind));
    create.querySelector("span").textContent = labels[kind][0];
    status.textContent = message;
    list.replaceChildren();
    try {
      const query = normalized(search.value.trim());
      const entries = loadHomebrews(kind).filter(entry => normalized(entry.name).includes(query));
      if (!entries.length && !message) status.textContent = query ? "Nenhum resultado." : labels[kind][2];
      for (const entry of entries) {
        const card = node(list, "article");
        card.className = "homebrew-entry";
        if (isThreatPhoto(entry.photo)) appendPortrait(card, entry);
        const details = node(card, "details");
        const summary = node(details, "summary");
        node(summary, "h2", entry.name);
        const meta = {
          threat: entry.info && [entry.info["Tipo e tamanho"], "VD " + entry.info.VD, entry.max + " PV"].join(" · "),
          ritual: entry.circle && entry.circle + "º círculo · " + entry.element,
          item: entry.size !== undefined && [
            "Categoria " + ["0", "I", "II", "III", "IV"][entry.category], "Espaços " + entry.size,
            entry.specialCurse && "Amaldiçoado · " + entry.paranormalElement,
          ].filter(Boolean).join(" · "),
          origin: entry.skills?.join(" · "),
        }[kind];
        if (meta) node(summary, "small", meta);
        const bonus = kind === "threat" ? "" : entry.custom?.bonus ?? entry.bonus;
        if (bonus) node(details, "p", "Bônus · " + bonus);
        node(details, "p", entry.description || entry.info?.Descrição || entry.effect || "Sem descrição.");
        if (kind === "item" && entry.specialCurse && entry.curseEffect) node(details, "p", "Maldição · " + entry.curseEffect);
        const actions = node(card, "div");
        actions.className = "homebrew-actions";
        button(actions, "Editar", () => edit(entry));
        button(actions, "Excluir", () => {
          pendingDelete = { entry, kind };
          confirm.querySelector("p").textContent = entry.name;
          confirm.returnValue = "no";
          confirm.showModal();
        });
      }
    } catch (err) {
      status.textContent = err.message;
    }
  }

  function selectKind(next) {
    kind = next;
    search.value = "";
    render();
  }
  tabs.onclick = event => {
    const next = event.target.closest("[data-kind]")?.dataset.kind;
    if (!next || next === kind) return;
    history.replaceState(null, "", "#" + next);
    selectKind(next);
  };
  window.addEventListener("hashchange", () => {
    const next = location.hash.slice(1);
    if (Object.hasOwn(labels, next)) selectKind(next);
  });
  window.addEventListener("storage", event => {
    if (event.key === homebrewStorage[kind]) render();
  });
  search.oninput = () => render();
  create.onclick = () => edit();

  function input(parent, name, caption, value, type = "text", options = {}) {
    const label = node(parent, "label");
    node(label, "span", caption);
    const control = node(label, type === "textarea" || type === "select" ? type : "input");
    control.name = name;
    if (control.tagName === "INPUT") control.type = type;
    if (type === "textarea") control.rows = 3;
    for (const option of options.choices || []) control.add(new Option(option, option));
    const { choices, ...attrs } = options;
    Object.assign(control, attrs);
    if (type !== "file") control.value = value ?? "";
    return control;
  }

  function number(parent, name, caption, value, min, max) {
    input(parent, name, caption, value, "number", { min, max, required: true });
  }

  function grid() {
    const group = node(fields, "div");
    group.className = "homebrew-grid";
    return group;
  }

  function addPhotoField() {
    const preview = node(fields, "img");
    preview.alt = "Prévia da arte";
    preview.id = "homebrew-photo";
    const file = input(fields, "art", "Arte da ameaça", "", "file", { accept: "image/png,image/webp,image/jpeg" });
    const reframe = button(fields, "Reenquadrar imagem", () => adjust(photo));
    const remove = button(fields, "Remover imagem", () => {
      revision++;
      photoTask = null;
      file.value = "";
      photo = "";
      updatePreview();
      error.textContent = "";
    });
    function updatePreview() {
      preview.hidden = remove.hidden = reframe.hidden = !photo;
      if (photo) preview.src = photo;
      else preview.removeAttribute("src");
    }
    function adjust(source) {
      const current = ++revision;
      error.textContent = "";
      photoTask = editPhoto(source, "threat").then(value => {
        if (!value || current !== revision) return;
        photo = value;
        updatePreview();
      }).catch(err => {
        if (current !== revision) return;
        file.value = "";
        error.textContent = err.message;
      });
    }
    file.onchange = () => {
      const source = file.files[0];
      file.value = "";
      if (source) adjust(source);
    };
    updatePreview();
  }

  function edit(entry) {
    original = entry;
    revision++;
    photo = isThreatPhoto(entry?.photo) ? entry.photo : "";
    photoTask = null;
    form.reset();
    error.textContent = "";
    fields.replaceChildren();
    document.querySelector("#editor-title").textContent = labels[kind][entry ? 1 : 0];
    form.elements.title.value = entry?.name || "";
    form.elements.description.value = entry?.info?.Descrição ?? entry?.description ?? "";
    form.elements.description.maxLength = 8000;
    if (kind === "item") form.elements.description.removeAttribute("maxlength");
    if (kind !== "threat") input(fields, "entryBonus", "Bônus", entry?.custom?.bonus ?? entry?.bonus,
      "text", { maxLength:180, placeholder:"Ex. +2 na Defesa" });
    if (kind === "ritual") {
      const group = grid();
      input(group, "element", "Elemento", entry?.element ?? elements[0], "select", { choices: [...elements, "Varia"] });
      number(group, "circle", "Círculo", entry?.circle ?? 1, 1, 4);
      for (const key of ["execution", "range", "target", "duration", "resistance"]) {
        const fieldLabel = { execution:"Execução", range:"Alcance", target:"Alvo ou área", duration:"Duração", resistance:"Resistência" }[key];
        input(group, key, fieldLabel, entry?.custom?.[key] ?? entry?.[key], "text", { maxLength: 300 });
      }
    }
    if (kind === "item") {
      const group = grid();
      number(group, "size", "Espaços", entry?.size ?? 1, 0, 99);
      number(group, "category", "Categoria (0 a 4)", entry?.category ?? 0, 0, 4);
      const element = input(fields, "curseElement", "Elemento da maldição", entry?.specialCurse ? entry.paranormalElement : "",
        "select", { choices:["", ...homebrewCurseElements] });
      element.options[0].textContent = "Sem maldição";
      const effect = input(fields, "curseEffect", "Efeito da maldição", entry?.curseEffect, "textarea");
      const update = () => { effect.closest("label").hidden = !element.value; };
      element.onchange = update;
      update();
    }
    if (kind === "origin") {
      const group = grid();
      const choices = ["", ...Object.keys(skillData)];
      input(group, "skill1", "Primeira perícia", entry?.skills?.[0], "select", { choices, required: true });
      input(group, "skill2", "Segunda perícia", entry?.skills?.[1], "select", { choices, required: true });
      input(fields, "ability", "Poder de origem", entry?.ability, "text", { required: true, maxLength: 80 });
      input(fields, "effect", "Efeito do poder", entry?.effect, "textarea", { maxLength: 8000 });
    }
    if (kind === "threat") {
      const info = entry?.info || {};
      const group = grid();
      input(group, "Tipo e tamanho", "Tipo e tamanho", info["Tipo e tamanho"] ?? "Criatura · Médio", "text", { required: true, maxLength: 100 });
      input(group, "Elemento", "Elemento", info.Elemento || "NPC", "select", { choices: [...elements, "NPC"] });
      number(group, "VD", "VD", info.VD ?? 0, 0, 9999);
      number(group, "max", "PV máximos", entry?.max ?? 1, 1, 100000);
      number(group, "Defesa", "Defesa", info.Defesa ?? 10, 0, 999);
      number(group, "AGI", "AGI", entry?.agi ?? 1, 0, 30);
      for (const key of ["FOR", "INT", "PRE", "VIG"]) number(group, key, key, info[key] ?? 1, 0, 30);
      number(group, "bonus", "Bônus de Iniciativa", entry?.bonus ?? 0, -100, 999);
      const enemy = input(fields, "enemy", "Inimigo · iniciativa em grupo", "", "checkbox", { checked: entry?.enemy ?? true });
      enemy.parentElement.className = "homebrew-check";
      addPhotoField();
      for (const key of threatText) {
        const multiline = ["Ataques", "Habilidades e ações", "Condições e notas"].includes(key);
        input(fields, key, key, info[key], multiline ? "textarea" : "text", { maxLength: multiline ? 8000 : 500 });
      }
    }
    dialog.showModal();
    form.elements.title.focus();
  }

  function saveEntry(data) {
    const name = data.get("title").trim();
    const description = data.get("description").trim();
    if (!name) throw new Error("Informe um nome.");
    const entry = { ...original, id: original?.id ?? newAgentId(), name, description, homebrew: true };
    if (kind !== "threat") {
      entry.bonus = data.get("entryBonus").trim();
      if (entry.custom?.bonus != null) entry.custom = {...entry.custom, bonus:entry.bonus};
    }
    if (kind === "item") {
      Object.assign(entry, { size: +data.get("size"), category: +data.get("category") });
      setHomebrewItemCurse(entry, data.get("curseElement"), data.get("curseEffect"));
    }
    if (kind === "ritual") {
      entry.element = data.get("element");
      entry.circle = Number(data.get("circle"));
      for (const key of ["execution", "range", "target", "duration", "resistance"]) entry.custom = { ...entry.custom, [key]: data.get(key).trim() };
    }
    if (kind === "origin") {
      entry.skills = [data.get("skill1"), data.get("skill2")];
      entry.ability = data.get("ability").trim();
      entry.effect = data.get("effect").trim();
      if (entry.skills[0] === entry.skills[1] || !entry.ability) {
        throw new Error("Informe duas perícias diferentes e o nome do poder de origem.");
      }
    }
    if (kind === "threat") {
      const keys = ["Tipo e tamanho", "VD", "Elemento", "Defesa", "FOR", "INT", "PRE", "VIG", ...threatText];
      entry.info = { ...Object.fromEntries(keys.map(key => [key, data.get(key).trim()])), Descrição: description };
      entry.agi = entry.dice = Number(data.get("AGI"));
      entry.hp = entry.max = Number(data.get("max"));
      entry.bonus = Number(data.get("bonus"));
      entry.enemy = data.has("enemy");
      entry.photo = photo;
    }
    const entries = loadHomebrews(kind);
    const index = original ? findEntry(entries, original) : -1;
    if (original && index < 0) throw new Error("Este homebrew mudou em outra aba. Feche e abra o editor novamente.");
    if (index < 0) entries.unshift(entry);
    else entries[index] = entry;
    localStorage.setItem(homebrewStorage[kind], JSON.stringify(entries));
    return entry;
  }

  function findEntry(entries, entry) {
    return entries.findIndex(other => entry.id != null ? other.id === entry.id : JSON.stringify(other) === JSON.stringify(entry));
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const current = revision;
    const save = form.querySelector(".primary-button");
    save.disabled = true;
    try {
      await photoTask;
      if (!dialog.open || current !== revision) return;
      const entry = saveEntry(new FormData(form));
      dialog.close();
      search.value = "";
      render(entry.name + " salvo.");
      create.focus();
    } catch (err) {
      error.textContent = err.name === "QuotaExceededError" ? "O armazenamento do navegador está cheio." : err.message;
    } finally {
      save.disabled = false;
    }
  };
  dialog.querySelectorAll("[data-cancel]").forEach(control => {
    control.onclick = () => dialog.close();
  });
  confirm.onclose = () => {
    if (confirm.returnValue !== "yes" || !pendingDelete) return;
    const { entry, kind: category } = pendingDelete;
    try {
      const entries = loadHomebrews(category);
      const index = findEntry(entries, entry);
      if (index < 0) throw new Error("Este homebrew já foi alterado em outra aba.");
      entries.splice(index, 1);
      localStorage.setItem(homebrewStorage[category], JSON.stringify(entries));
      render(entry.name + " excluído.");
    } catch (err) {
      render(err.message);
    }
    create.focus();
  };
  render();
})();
