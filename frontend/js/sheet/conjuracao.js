const casting = document.querySelector("#casting");
const castForm = document.querySelector("#cast-form");
const castPreview = document.querySelector("#cast-preview");
const castConfirm = document.querySelector("#cast-confirm");

function canSustainAnother() {
  const maximum = agent.nex >= 60 && activePower(agent, "Fluxo de Poder") ? 2 : 1;
  return (sharedSheet.effects || []).filter(effect => effect.kind === "sustain").length < maximum;
}

function openCasting(row) {
  if (!calculated || casting.open) return;
  const { data } = row;
  const fields = castForm.elements;
  const version = fields.tier;
  const recipient = fields.recipient;
  const snapshot = localStorage.getItem(agentsKey);
  document.querySelector("#cast-title").textContent = data.name;
  const storage = row.storeAt !== undefined ? agent.inventory[row.storeAt] : null;
  castConfirm.textContent = storage ? "Armazenar" : "Conjurar";
  castForm.reset();
  version.replaceChildren();
  recipient.replaceChildren();
  const usage = document.querySelector("#cast-use");
  const outcomeSummary = document.querySelector("#cast-result-summary");
  const editUse = document.querySelector("#cast-edit-use");
  const outcomeFields = document.querySelector("#cast-outcome");
  const showOutcomeEditor = open => {
    outcomeFields.hidden = !open;
    editUse.setAttribute("aria-expanded", String(open));
    editUse.textContent = open ? "Ocultar edição" : "Editar uso";
  };
  usage.hidden = Boolean(storage);
  showOutcomeEditor(false);
  editUse.onclick = () => showOutcomeEditor(outcomeFields.hidden);
  fields.damageType.replaceChildren(...receivedDamageTypes.map(type => new Option(type)));
  for (const [tier,key] of castingVersions.entries()) {
    if (tier && !data[key]) continue;
    const label = ["Normal","Discente","Verdadeiro"][tier];
    const extra = ritualExtraCost(data,tier);
    const price = tier ? (Number.isFinite(extra) ? "+" + extra + " PE" : data[key].split("·")[0]) : data.cost + " PE";
    version.add(new Option(label + " · " + price, tier));
  }

  function preview() {
    const tier = Number(version.value);
    const variant = castingVersions[tier];
    document.querySelector("#cast-text").textContent = tier ? data[variant] : data.description;
    if (fields.formula.dataset.tier !== version.value) {
      const result = ritualCastingResult(row,tier);
      fields.formula.dataset.tier = version.value;
      fields.formula.value = result.formula || "";
      fields.outcome.value = homebrewOutcomes.includes(data.outcome) ? data.outcome : result.formula ? ritualLabel(result,tier,data) : "Efeito";
      fields.damageType.value = data.damageType || (receivedDamageTypes.includes(data.element) ? data.element : "Outro");
    }
    const outcome = fields.outcome.value;
    fields.damageType.closest("label").hidden = outcome !== "Dano";
    fields.formula.closest("label").hidden = !ritualOutcomes.includes(outcome);
    const custom = !storage && ritualOutcomes.includes(outcome) && fields.formula.value.trim();
    const damageType = outcome === "Dano" ? fields.damageType.value : "";
    const summary = [outcome === "Efeito" ? "Efeito do ritual" : outcome,damageType,custom];
    if (outcome === "Condição") summary.push(data.condition);
    if (outcome === "Bônus") summary.push(data.bonus, data.bonusSkill);
    outcomeSummary.textContent = summary.filter(Boolean).join(" · ");
    const plan = castRequirements(agent,row,tier,currentAffinity(),suppliesOptional(),freeMode());
    recipient.parentElement.hidden = !plan.effect;
    castPreview.classList.remove("warning");
    castConfirm.disabled = true;
    function block(message) {
      castPreview.textContent = message;
      castPreview.classList.add("warning");
    }
    if (plan.error) return block(plan.error);
    const fixedResult = /^\d{1,6}$/.test(custom) ? Number(custom) : undefined;
    const formula = custom && ritualFormulaParts(custom)?.expression;
    if (custom && !formula && fixedResult === undefined) return block("Use dados como 3d8+3 ou digite um total entre 0 e 999999.");
    const targetNote = storage ? "" : fields.targetNote.value.trim();
    if (plan.effect && !recipient.options.length) {
      recipient.add(new Option("Outro alvo na mesa", ""));
      for (const [index,item] of agent.inventory.entries()) {
        if (canEnchant(item,plan.effect)) recipient.add(new Option(item.name,index));
      }
      if (recipient.options.length > 1) recipient.selectedIndex = 1;
    }
    const payment = abilityPayment({
      base:plan.base + plan.extra, minimum:plan.base, balance:availableEffort(),
      surcharge:Number(activeConditions(agent).has("Alquebrado")),
      reduction:plan.discounts.length,
      spent:sharedSheet?.clock?.spent ?? 0, limit:ritualEffortLimit(agent,calculated.effortLimit), free:freeMode(),
    });
    if (sharedSheet?.clock?.paused) return block("O mestre pausou o combate.");
    if (payment.error) return block(payment.error);
    const target = plan.effect && recipient.value !== "" ? Number(recipient.value) : null;
    const dt = 15 + payment.cost;
    const notes = [payment.cost + " PE · Restam " + payment.after + " PE", "Ocultismo · DT " + dt];
    if (activePower(agent,"Presença Poderosa")) notes.push("Limite para rituais · " + ritualEffortLimit(agent,calculated.effortLimit) + " PE");
    if (data.resistance) notes.push("DT de resistência do alvo · " + ritualDifficulty(agent,data.element));
    if (plan.discounts.length) notes.push("Reduções de −1 PE · " + plan.discounts.join(" · ") + " · mínimo 1 PE");
    const bonus = plan.effect === "atroz" ? signed(plan.effectBonus) + " no ataque" :
      plan.effect === "curse" ? "+" + plan.effectBonus + "d6 de dano de " + data.element : data.bonus;
    if (bonus) notes.push("Bônus da ficha · " + bonus + (data.bonusSkill ? " em " + data.bonusSkill : ""));
    if (data.condition) notes.push("Condição · " + data.condition);
    if (!row.accessory && currentAffinity() === data.element) notes.push("Afinidade com " + data.element + " · sem componentes.");
    if (plan.permanent) notes.push("Medo · perca " + payment.cost + " SAN e " + plan.permanent + " SAN permanente na mesa, independentemente do teste.");
    if (storage) notes.push("Armazenar em " + storage.name + ". Resolva o efeito ao descarregar.");
    if (target !== null) notes.push("Aplicar em " + agent.inventory[target].name + ". Encerre o efeito pelo inventário.");
    const bargain = !storage && plan.ruleName === "Barganha Insana";
    if (bargain) {
      notes[0] = payment.cost + " PE · depois recupere todos os PV e PE";
      notes.push("A ficha vai remover as condições marcadas. Ao fim da cena, resolva a perda permanente de 1d4 SAN em Rituais.");
    } else if (!storage && target === null && !custom) notes.push("Resolva o efeito na mesa.");
    const duration = !storage && trackCampaignDuration(ritualDuration(data, tier));
    let effect;
    if (duration) {
      effect = { ...duration, name:data.name,
        target: target === null ? targetNote : agent.inventory[target].name,
        notes: ["Duração do ritual · " + duration.label, bonus && "Bônus · " + bonus,
          data.condition && "Condição · " + data.condition].filter(Boolean).join(" · ") };
      if (effect.kind === "sustain" && !canSustainAnother()) {
        return block("Encerre um ritual sustentado antes de conjurar este.");
      }
      notes.push("O ritual aparecerá em Efeitos em andamento na campanha.");
    }
    notes.push("Ajuste a sanidade manualmente.");
    castPreview.textContent = notes.join("\n");
    castConfirm.disabled = !fields.sanity.value;
    const minimum = plan.base ? Math.max(1, plan.base + Number(activeConditions(agent).has("Alquebrado")) - plan.discounts.length) : 0;
    return {...plan,formula,fixedResult,outcome,damageType,targetNote,payment,dt,target,tier,bargain,
      trackedEffect:effect,bonus,minimum,online:fields.sanity.value === "site"};
  }
  castForm.oninput = castForm.onchange = preview;
  castForm.onsubmit = event => {
    event.preventDefault();
    if (!casting.open || castConfirm.disabled) return;
    const plan = preview();
    if (!plan || castConfirm.disabled) return;
    castConfirm.disabled = true;
    if (snapshot !== localStorage.getItem(agentsKey)) {
      castPreview.textContent = "Os dados mudaram em outra aba. Recarregue a ficha antes de conjurar.";
      return;
    }
    const changes = {current:{...agent.current, PE:plan.payment.after}};
    const effect = plan.trackedEffect && {...plan.trackedEffect};
    if (storage) {
      changes.inventory = [...agent.inventory];
      changes.inventory[row.storeAt] = {...storage, storedRitual:data.name, storedRule:plan.ruleName, storedTier:plan.tier,
        storedFormula:castRequirements(agent,row,plan.tier,currentAffinity(),suppliesOptional(),freeMode()).formula || ""};
      plan.formula = null;
    } else if (plan.bargain) {
      plan.before = activeConditions(agent,calculated.resources);
      Object.assign(changes,bargainRecovery(agent,calculated.resources,plan.payment.after));
    } else if (plan.target !== null) {
      const item = {...agent.inventory[plan.target]};
      if (effect) {
        effect.tag = String(newAgentId());
        effect.field = plan.effect === "atroz" ? "atroz" : "weaponRitual";
        item.sceneEffects = {...item.sceneEffects,[effect.field]:effect.tag};
      }
      if (plan.effect === "atroz") item.atroz = {tier:plan.tier + 1, bonus:plan.effectBonus};
      else item.weaponRitual = {count:plan.effectBonus,element:data.element};
      changes.inventory = [...agent.inventory];
      changes.inventory[plan.target] = item;
    }
    if (!saveChanges(changes,"",timedAction(plan.payment.cost,plan.minimum,effect,true))) {
      castPreview.textContent = "Não foi possível salvar o ritual.";
      castConfirm.disabled = false;
      return;
    }
    casting.close();
    if (plan.bargain) {
      refreshStats();
      renderLearnedRituals();
      renderLearnedAbilities();
    } else showResources();
    if (changes.inventory) showInventory();
    resolveCast(data,plan);
  };
  delete fields.formula.dataset.tier;
  preview();
  casting.showModal();
  casting.scrollTop = 0;
}

function ritualLabel(plan,tier,data = {}) {
  if (ritualOutcomes.includes(data.outcome)) return data.outcome;
  if (plan.ruleName === "Cicatrização") return "Cura";
  if (plan.ruleName === "Consumir Manancial" && tier < 2) return "PV temporários";
  return "Dano";
}

// Um único resultado sonoro reúne todos os dados desta conjuração.
function resolveCast(data,plan) {
  const {tier,dt,online,payment,formula,target,permanent,fixedResult,outcome,damageType,targetNote} = plan;
  const notes = [];
  const logDetails = [];
  if (plan.bonus) notes.push("Bônus da ficha · " + plan.bonus + (data.bonusSkill ? " em " + data.bonusSkill : ""));
  if (data.condition) logDetails.push("Condição · " + data.condition);
  const subtitle = ["Normal","Discente","Verdadeiro"][tier] + " · −" + payment.cost + " PE · restam " + payment.after;
  const result = {title:data.name,subtitle,notes,logDetails,result:"normal",sound:Boolean(online || formula)};
  if (plan.bargain) {
    result.subtitle = "PV e PE recuperados · condições removidas";
    notes.push("Fim da cena · perda permanente de 1d4 SAN pendente em Rituais.");
  }
  if (target !== null) notes.push("Aplicado em " + agent.inventory[target].name + ". Encerre pelo inventário.");
  if (targetNote) logDetails.push("Alvo ou nota · " + targetNote);
  notes.push(...logDetails);
  const hasOutcome = Boolean(formula) || fixedResult !== undefined;
  if (hasOutcome) {
    const bonus = formula && activePower(agent,"Ritual Potente") && outcome !== "PV temporários"
      ? equipmentAttributes(agent).Intelecto : 0;
    const {dice,total} = formula ? ritualRoll(formula,bonus) : {dice:[],total:fixedResult};
    const label = [outcome,damageType].filter(Boolean).join(" · ");
    const detail = formula ? formula + (bonus ? " +" + bonus + " de Ritual Potente" : "") : "Total informado na mesa";
    if (online) {
      const line = label + " · " + detail + (dice.length ? " [" + dice.join(", ") + "]" : "") + " = " + total;
      notes.push(line);
      logDetails.push(line);
    }
    else Object.assign(result,{dice,total,label,detail});
    if (data.resistance) notes.push(data.resistance);
  }
  if (online) {
    const skill = "Ocultismo";
    const attribute = "Intelecto";
    const penalty = testPenalty(plan.before || activeConditions(agent),attribute,skill) + protectionPenalty(agent,attribute);
    const modifier = skillModifiers(agent,skill,calculated.overloaded);
    const roll = rollD20(equipmentAttributes(agent)[attribute] - penalty,modifier.total);
    const passed = roll.total >= dt || roll.kept === 20;
    Object.assign(result,roll,{
      result:roll.kept === 20 ? "critical" : roll.kept === 1 ? "failure" : "normal",
      label:"Ocultismo · " + (passed ? "Sucesso" : "Falha"),
      detail:roll.kept + " " + signed(roll.bonus) + " · DT " + dt,
    });
    if (!modifier.rank) notes.push("Ocultismo exige treinamento.");
    if (!passed && !permanent) notes.push("Ajuste na mesa · −" + payment.cost + " SAN" + (dt - roll.total >= 5 ? " e −1 SAN permanente" : ""));
  } else {
    const manual = "Ocultismo na mesa · DT " + dt;
    if (hasOutcome) notes.push(manual);
    else Object.assign(result,{label:"Ritual conjurado",detail:manual});
  }
  if (permanent) notes.push("Medo · ajuste −" + payment.cost + " SAN e −" + permanent + " SAN permanente.");
  presentRoll(result);
}

function showPendingBargain() {
  if (!agent.pendingBargains) return;
  const list = document.querySelector("#learned-rituals");
  const button = textNode(list,"button","Barganha Insana · fim da cena · aplicar −1d4 SAN permanente" +
    (agent.pendingBargains > 1 ? " (" + agent.pendingBargains + " pendentes)" : ""));
  button.className = "secondary-button usage-option";
  list.prepend(button);
  button.onclick = () => {
    const saved = readAgents().find(entry => entry.id === agent.id);
    if (!saved || saved.pendingBargains !== agent.pendingBargains ||
        saved.current?.SAN !== agent.current?.SAN || saved.resources?.SAN !== agent.resources?.SAN) {
      return notifyError("A ficha mudou em outra aba. Recarregue antes de aplicar a perda.");
    }
    const roll = ritualRoll("1d4");
    const changes = bargainLoss(agent,calculated,roll.total);
    if (!saveChanges(changes)) return;
    calculated.resources = changes.resources;
    refreshStats();
    renderLearnedRituals();
    presentRoll({...roll,title:"Barganha Insana",label:"Perda permanente de SAN",detail:"1d4 · SAN máxima " + changes.resources.SAN,result:"normal"});
  };
}
