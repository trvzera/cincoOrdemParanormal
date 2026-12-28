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
  const effectEditor = document.querySelector("#cast-effects");
  let editedTier;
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
    if (editedTier !== tier) {
      editedTier = tier;
      renderRitualEffects(effectEditor,"",ritualEffectsFor(row,tier),true,preview);
    }
    const plan = castRequirements(agent,row,tier,currentAffinity(),suppliesOptional(),freeMode());
    recipient.parentElement.hidden = !plan.effect;
    castPreview.classList.remove("warning");
    castConfirm.disabled = true;
    function block(message) {
      castPreview.textContent = message;
      castPreview.classList.add("warning");
    }
    let effects;
    try {
      effects = readRitualEffects(new FormData(castForm),"",true);
    } catch (error) {
      outcomeSummary.textContent = "Dados do efeito inválidos.";
      return block(error.message);
    }
    const summaries = effects.map(ritualEffectSummary);
    outcomeSummary.textContent = summaries.join("\n") || "Resolva o efeito na mesa.";
    if (plan.error) return block(plan.error);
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

    if (!row.accessory && currentAffinity() === data.element) notes.push("Afinidade com " + data.element + " · sem componentes.");
    if (plan.permanent) notes.push("Medo · perca " + payment.cost + " SAN e " + plan.permanent + " SAN permanente na mesa, independentemente do teste.");
    if (storage) notes.push("Armazenar em " + storage.name + ". Resolva o efeito ao descarregar.");
    if (target !== null) notes.push("Aplicar em " + agent.inventory[target].name + ". Encerre o efeito pelo inventário.");
    const bargain = !storage && plan.ruleName === "Barganha Insana";
    if (bargain) {
      notes[0] = payment.cost + " PE · depois recupere todos os PV e PE";
      notes.push("A ficha vai remover as condições marcadas. Ao fim da cena, resolva a perda permanente de 1d4 SAN em Rituais.");
    } else if (!storage && target === null && !effects.some(effect => effect.formula)) notes.push("Resolva o efeito na mesa.");
    const duration = !storage && trackCampaignDuration(ritualDuration(data, tier));
    let effect;
    if (duration) {
      effect = { ...duration, name:data.name,
        target: target === null ? targetNote : agent.inventory[target].name,
        notes: ["Duração do ritual · " + duration.label, bonus && "Bônus · " + bonus,
          ...summaries].filter(Boolean).join(" · ").slice(0,600) };
      if (effect.kind === "sustain" && !canSustainAnother()) {
        return block("Encerre um ritual sustentado antes de conjurar este.");
      }
      notes.push("O ritual aparecerá em Efeitos em andamento na campanha.");
    }
    notes.push("Ajuste a sanidade manualmente.");
    castPreview.textContent = notes.join("\n");
    castConfirm.disabled = !fields.sanity.value;
    const minimum = plan.base ? Math.max(1, plan.base + Number(activeConditions(agent).has("Alquebrado")) - plan.discounts.length) : 0;
    return {...plan,effects,targetNote,payment,dt,target,tier,bargain,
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
        storedEffects:plan.effects};
      plan.effects = [];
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
  preview();
  casting.showModal();
  casting.scrollTop = 0;
}

function ritualEffectSummary(effect) {
  const label = effect.outcome === "Efeito" && !effect.note ? "Efeito do ritual" : effect.outcome;
  return [label,effect.outcome === "Dano" && effect.damageType,effect.formula,
    effect.note,effect.bonusSkill && "em " + effect.bonusSkill].filter(Boolean).join(" · ");
}

function rollRitualEffects(effects, intellectBonus) {
  return effects.map(effect => {
    const label = [effect.outcome,effect.damageType].filter(Boolean).join(" · ");
    if (!effect.formula) return {note:ritualEffectSummary(effect)};
    const formula = ritualFormulaParts(effect.formula);
    if (!formula && !/^\d{1,6}$/.test(effect.formula)) return {note:ritualEffectSummary(effect)};
    const bonus = formula && effect.outcome !== "PV temporários" ? intellectBonus : 0;
    const roll = formula ? ritualRoll(formula.expression,bonus) : {dice:[],total:Number(effect.formula)};
    const detail = formula ? formula.expression + (bonus ? " +" + bonus + " de Ritual Potente" : "") : "Total informado na mesa";
    const dice = roll.dice.length ? " [" + roll.dice.join(", ") + "]" : "";
    return {...roll,label,detail,note:label + " · " + detail + dice + " = " + roll.total};
  });
}

// Um único resultado sonoro reúne todos os dados desta conjuração.
function resolveCast(data,plan) {
  const {tier,dt,online,payment,effects,target,permanent,targetNote} = plan;
  const notes = [];
  const logDetails = [];
  if (plan.bonus) notes.push("Bônus da ficha · " + plan.bonus);
  const subtitle = ["Normal","Discente","Verdadeiro"][tier] + " · −" + payment.cost + " PE · restam " + payment.after;
  const bonus = activePower(agent,"Ritual Potente") ? equipmentAttributes(agent).Intelecto : 0;
  const outcomes = rollRitualEffects(effects,bonus);
  const main = !online ? outcomes.find(effect => effect.total !== undefined) : undefined;
  const result = {title:data.name,subtitle,notes,logDetails,result:"normal",
    sound:online || outcomes.some(effect => effect.dice?.length)};
  if (plan.bargain) {
    result.subtitle = "PV e PE recuperados · condições removidas";
    notes.push("Fim da cena · perda permanente de 1d4 SAN pendente em Rituais.");
  }
  if (target !== null) notes.push("Aplicado em " + agent.inventory[target].name + ". Encerre pelo inventário.");
  if (main) Object.assign(result,main);
  for (const outcome of outcomes) {
    if (outcome !== main && outcome.note !== "Efeito do ritual") logDetails.push(outcome.note);
  }
  if (targetNote) logDetails.push("Alvo ou nota · " + targetNote);
  notes.push(...logDetails);
  if (outcomes.some(effect => effect.total !== undefined) && data.resistance) notes.push(data.resistance);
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
    if (main) notes.push(manual);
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
