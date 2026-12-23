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
            homebrewItemTypes[homebrewItemType(entry)].label,
            "Categoria " + (["0", "I", "II", "III", "IV"][entry.category + categoryCost(entry)] ?? "acima de IV"),
            "Espaços " + spaceFormat.format(entry.size),
            entry.specialCurse && entry.paranormalElement,
          ].filter(Boolean).join(" · "),
          origin: entry.skills?.join(" · "),
        }[kind];
        if (meta) node(summary, "small", meta);
        const bonus = kind === "threat" ? "" : entry.custom?.bonus ?? entry.bonus;
        if (bonus) node(details, "p", "Bônus · " + bonus);
        if (kind === "item") {
          for (const mod of selectedUpgrades(entry)) {
            node(details, "p", mod.name + (mod.choice ? " · " + mod.value : ""));
          }
          for (const mod of entry.customUpgrades || []) node(details, "p", mod.name + " · " + mod.effect);
        }
        if (kind === "item" && entry.kind === "weapon") {
          const flat = entry.baseDamageBonus ? (entry.baseDamageBonus > 0 ? "+" : "") + entry.baseDamageBonus : "";
          node(details, "p", [entry.damage + flat, entry.damageType, entry.range, entry.ammo].filter(Boolean).join(" · "));
        }
        if (kind === "item" && entry.ammoModel) node(details, "p", "Compatível com " + entry.ammoModel);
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
    if (kind === "item") editItemFields(entry);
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

  function editItemFields(entry) {
    const group = grid();
    const type = input(group, "itemType", "Tipo de item", homebrewItemType(entry), "select",
      {choices:Object.keys(homebrewItemTypes)});
    for (const option of type.options) option.textContent = homebrewItemTypes[option.value].label;
    input(group, "size", "Espaços", spaceFormat.format(entry?.size ?? 1), "text",
      {inputMode:"decimal", pattern:"[0-9]+([.,][0-9]+)?", required:true});
    number(group, "category", "Categoria (0 a 4)", entry?.category ?? 0, 0, 4);
    const weapon = grid();
    const weaponType = input(weapon, "weaponType", "Tipo de arma", entry?.type || melee, "select", {choices:weaponTypes});
    input(weapon, "proficiency", "Proficiência", entry?.proficiency || "simples", "select", {choices:weaponProficiencies});
    input(weapon, "grip", "Empunhadura", entry?.grip || singleGrip, "select", {choices:weaponGrips});
    const flat = entry?.baseDamageBonus || 0;
    input(weapon, "damage", "Dano base", (entry?.damage || "1d6") + (flat ? (flat > 0 ? "+" : "") + flat : ""),
      "text", {required:true, maxLength:15, placeholder:"Ex. 1d8+2"});
    input(weapon, "damageType", "Tipo de dano", entry?.damageType || "Impacto", "select", {choices:receivedDamageTypes});
    const range = input(weapon, "range", "Alcance", entry?.range || melee, "select", {choices:weaponRanges});
    number(weapon, "threat", "Crítico", entry?.threat ?? 20, 2, 20);
    number(weapon, "multiplier", "Multiplicador", entry?.multiplier ?? 2, 2, 10);
    const ammo = input(weapon, "ammo", "Munição usada", entry?.ammo || "", "select",
      {choices:["", ...new Set([...homebrewAmmoNames(), ...(entry?.ammo ? [entry.ammo] : [])])]});
    ammo.options[0].textContent = "Nenhuma";
    const automatic = input(weapon, "automatic", "Automática", "", "checkbox", {checked:Boolean(entry?.automatic)});
    automatic.parentElement.className = "homebrew-check";
    const ammoModel = input(fields, "ammoModel", "Compatível com", entry?.ammoModel || "", "select",
      {choices:["", ...munitionModels()]});
    ammoModel.options[0].textContent = "Munição personalizada";
    const skill = input(fields, "accessorySkill", "Perícia do acessório", entry?.accessorySkill || "",
      "select", {choices:["", ...accessorySkills()]});
    skill.options[0].textContent = "Nenhuma";
    const mods = node(fields, "div");
    mods.className = "homebrew-upgrade-groups";
    const draftMods = {...entry?.mods};
    let displayedMods = [];
    function updateUpgrades() {
      for (const [name, control] of displayedMods) {
        draftMods[name] = control.type === "checkbox" ? control.checked : control.value;
      }
      displayedMods = [];
      mods.replaceChildren();
      const available = availableUpgrades({
        ...homebrewItemTypes[type.value], itemType:type.value, type:weaponType.value, ammoModel:ammoModel.value,
      });
      mods.hidden = !available.length;
      for (const [title, cursed] of [["Modificações", false], ["Maldições do catálogo", true]]) {
        const options = available.filter(mod => Boolean(mod.element) === cursed);
        if (!options.length) continue;
        const fieldset = node(mods, "fieldset");
        node(fieldset, "legend", title);
        for (const mod of options) {
          const name = "mod-" + mod.name;
          const value = draftMods[mod.name];
          const control = mod.choice
            ? input(fieldset, name, mod.name, value, "select", {choices:["", ...upgradeChoices(mod)]})
            : input(fieldset, name, mod.name, "", "checkbox", {checked:Boolean(value)});
          if (mod.choice) control.options[0].textContent = "Nenhuma";
          else control.parentElement.className = "homebrew-check";
          displayedMods.push([mod.name, control]);
          node(fieldset, "small", mod.effect).className = "hint";
        }
      }
    }
    editCustomUpgrades(entry);
    const element = input(fields, "curseElement", "Elemento da maldição", entry?.specialCurse ? entry.paranormalElement : "",
      "select", {choices:["", ...homebrewCurseElements]});
    element.options[0].textContent = "Sem maldição";
    const effect = input(fields, "curseEffect", "Efeito da maldição", entry?.curseEffect, "textarea");
    function update() {
      const isWeapon = type.value === "weapon";
      const ranged = weaponType.value !== melee;
      weapon.hidden = !isWeapon;
      for (const field of weapon.querySelectorAll("input, select")) field.disabled = !isWeapon;
      ammo.closest("label").hidden = !ranged;
      automatic.parentElement.hidden = weaponType.value !== gun;
      range.options[0].disabled = ranged;
      if (ranged && range.value === melee) range.value = shortRange;
      ammoModel.closest("label").hidden = type.value !== "ammo";
      skill.closest("label").hidden = type.value !== "accessory";
      element.required = type.value === "cursed";
      effect.closest("label").hidden = !element.value;
    }
    type.onchange = weaponType.onchange = ammoModel.onchange = () => {
      update();
      updateUpgrades();
    };
    element.onchange = update;
    update();
    updateUpgrades();
  }

  function editCustomUpgrades(entry) {
    const group = node(fields, "fieldset");
    node(group, "legend", "Melhorias personalizadas");
    const rows = node(group, "div");
    rows.className = "homebrew-upgrade-groups";
    const add = button(group, "Adicionar melhoria personalizada", () => addRow().focus());
    function addRow(mod) {
      const row = node(rows, "div");
      row.className = "custom-upgrade";
      const name = input(row, "customUpgradeName", "Nome da melhoria", mod?.name, "text", {required:true, maxLength:100});
      input(row, "customUpgradeEffect", "Efeito definido pela mesa", mod?.effect, "textarea", {required:true});
      button(row, "Remover melhoria", () => {
        row.remove();
        add.focus();
      });
      return name;
    }
    for (const mod of entry?.customUpgrades || []) addRow(mod);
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
      const itemType = data.get("itemType");
      const {kind: itemKind, group} = homebrewItemTypes[itemType];
      const size = readItemSize(data.get("size"));
      if (!validItemSize(size) || size > 99) throw new Error("Informe uma quantidade de espaços entre 0 e 99.");
      Object.assign(entry, {itemType, kind:itemKind, group, size, category:+data.get("category")});
      if (itemType === "weapon") {
        const damage = parseWeaponDamage(data.get("damage"));
        if (!damage) throw new Error("Use uma fórmula de dano como 1d8 ou 1d10+2.");
        const type = data.get("weaponType");
        const range = data.get("range");
        const proficiency = data.get("proficiency");
        Object.assign(entry, {type, range, proficiency, group:"Armas " + proficiency, grip:data.get("grip"),
          damage:damage.dice, baseDamageBonus:damage.bonus, damageType:data.get("damageType"),
          threat:+data.get("threat"), multiplier:+data.get("multiplier"),
          automatic:type === gun && data.has("automatic"), ammo:type === melee ? "" : data.get("ammo"),
          throwable:type === melee && range !== melee});
      } else {
        for (const key of ["type","range","proficiency","grip","damage","baseDamageBonus","damageType",
          "threat","multiplier","ammo","throwable","automatic"]) delete entry[key];
      }
      entry.ammoModel = itemType === "ammo" ? data.get("ammoModel") : "";
      entry.accessorySkill = itemType === "accessory" ? data.get("accessorySkill") : "";
      entry.mods = {};
      for (const mod of availableUpgrades(entry)) {
        const key = "mod-" + mod.name;
        const value = mod.choice ? data.get(key) : data.has(key);
        if (value) entry.mods[mod.name] = value;
      }
      if (entry.mods.Aprimorado && !entry.accessorySkill) throw new Error("Escolha a perícia principal para Aprimorado.");
      const issue = upgradeIssue(entry);
      if (issue) throw new Error(issue);
      const effects = data.getAll("customUpgradeEffect");
      entry.customUpgrades = data.getAll("customUpgradeName").map((name, index) => ({
        name:name.trim(), effect:effects[index].trim(),
      }));
      if (entry.customUpgrades.some(mod => !mod.name || !mod.effect)) {
        throw new Error("Preencha o nome e o efeito de cada melhoria personalizada.");
      }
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
