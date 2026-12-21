const useDialog = document.querySelector("#use-dialog");
const useForm = document.querySelector("#use-form");
const usePreview = document.querySelector("#use-preview");
const useConfirm = document.querySelector("#use-confirm");
const useOptions = document.querySelector("#use-options");
const abilityResult = document.querySelector("#ability-result");

function availableEffort() {
  return agent.current?.PE ?? calculated.resources.PE;
}

function useField(label, name, choices) {
  const field = textNode(useOptions, "label", label);
  field.className = "field";
  const control = document.createElement(choices ? "select" : "input");
  control.name = name;
  control.required = true;
  if (choices) {
    for (const [value, title] of choices) control.add(new Option(title, value));
  } else {
    control.type = "number";
    control.min = "0";
    control.step = "1";
  }
  field.append(control);
  return control;
}

function abilitySkills(name) {
  const ranks = trainingState(agent).active;
  switch (name) {
    case "Perito": return (agent.expertise || []).filter(skill => ranks[skill] && skillData[skill]);
    case "Investigação Científica": return ["Ciências"];
    case sightBands:
    case "Empenho":
    case "Destemido": return skills;
    case "Bagagem de Leitura":
    case "Eclético": return skills.filter(skill => !ranks[skill]);
    case "Engenhosidade": return skills;
    case "110%": return skills.filter(skill => ["AGI","FOR"].includes(skillData[skill][0]) && !["Luta","Pontaria"].includes(skill));
    case "Desbravador": return ["Adestramento","Sobrevivência"];
    case "Saber é Poder": return skills.filter(skill => skillData[skill][0] === "INT");
    case "Faro para Pistas": return ["Investigação", "Percepção"];
    case "Processo Otimizado": return skills;
    default: return null;
  }
}

function openAbilityUse(row) {
  if (!calculated) return notifyError("Aguarde o cálculo dos recursos para usar uma habilidade.");
  const {data, entry} = row;
  const name = entry.homebrew ? "" : entry.name;
  const options = abilityOptions(name, freeMode() ? 99 : agent.nex, equipmentAttributes(agent).Intelecto);
  const fixed = abilityPrice(data.cost);
  const customCost = entry.custom?.cost !== undefined;
  const error = useForm.querySelector(".save-error");
  useForm.reset();
  error.hidden = true;
  useOptions.replaceChildren();
  document.querySelector("#use-heading").textContent = data.name;
  document.querySelector("#use-description").textContent = data.description || "Defina o custo deste uso.";
  const option = options && useField("Versão", "variant", options.map((v,i) =>
    [i, v.label + (customCost ? "" : " · " + v.cost + " PE")]));
  const manual = fixed === null && (!options || customCost);
  const twoPerUnit = ["Segurar o Gatilho","Técnica Secreta"].includes(name) && !customCost;
  let amount;
  if (manual) {
    amount = useField(data.cost ? "Custo em PE · " + data.cost : "Custo em PE", "amount");
    amount.min = entry.homebrew || customCost ? "0" : twoPerUnit ? "2" : "1";
    amount.step = twoPerUnit ? "2" : "1";
    amount.value = twoPerUnit ? "2" : entry.homebrew ? "0" : "";
  }
  const vision = name === sightBands;
  const reading = name === "Bagagem de Leitura";
  const limited = reading || ["Investigação Científica","Aula de Campo","Fraternidade Gaudéria"].includes(name);
  const taught = name === "Aula de Campo" && useField("Atributo do aliado","taught",attributeNames.map(a => [a,a]));
  const attacks = new Map();
  let weapon, split, test;
  const available = abilitySkills(name);
  if (available) {
    const choices = available.map(skill => [skill, skill]);
    if (vision) choices.sort(([a],[b]) => Number(b === "Investigação") - Number(a === "Investigação"));
    if (name === "Saber é Poder") choices.unshift(["INT","Intelecto"]);
    test = useField(reading ? "Perícia até o fim da cena" : "Teste", "test", choices);
  }
  if (name === "Ataque Especial") {
    const weapons = [];
    for (const item of agent.inventory) {
      if (!item.equipped || (item.kind !== "weapon" && item.model !== "Soqueira")) continue;
      const base = combatWeapon(agent,item);
      for (const mode of weaponModes(base)) {
        const id = String(attacks.size);
        attacks.set(id,{...item,mode});
        weapons.push([id,item.name + " · " + attackLabel(base,mode)]);
      }
    }
    weapon = useField("Arma", "weapon", [...weapons, ["manual","Resolver na mesa"]]);
    split = useField("Distribuição do bônus", "split", []);
  }

  function preview() {
    const variant = options?.[option.value];
    const item = weapon && attacks.get(weapon.value);
    const profile = item && attackProfile(agent,item,calculated.overloaded);
    const base = amount ? amount.valueAsNumber : fixed ?? variant?.cost;
    const minimum = amount ? Math.max(1,Number(amount.min)) : fixed ?? options?.[0]?.cost;
    const surcharge = Number(activeConditions(agent).has("Alquebrado"));
    const balance = availableEffort();
    const limit = calculated.effortLimit;
    const payment = abilityPayment({base,minimum,surcharge,balance,limit,free:freeMode(),
      reduction:0, spent:0});
    let problem = payment.error;
    let effect = "Aplique os efeitos na mesa.";
    let attack = 0, damage = 0;
    if (split) {
      const scale = profile && [melee,"Coronhada"].includes(profile.mode) && activePower(agent,"Potência Máxima") ? 2 : 1;
      const total = variant.bonus * scale;
      if (split.dataset.total !== String(total)) {
        split.dataset.total = total;
        split.replaceChildren();
        for (let value = total; value >= 0; value -= 5*scale) {
          split.add(new Option("Ataque +" + value + " · Dano +" + (total-value), value));
        }
      }
      attack = Number(split.value);
      damage = total - attack;
      effect = profile ? profile.skill + " · " + profile.attribute + " · " + signed(profile.bonus+attack) +
        " no ataque. Role o dano após confirmar o acerto." : "Aplique os bônus escolhidos na mesa.";
      if (profile?.ammo && !profile.supplies.length && !suppliesOptional()) problem = "Falta munição para esta arma.";
    }
    if (options && !variant) problem = "Não há uma opção disponível com os atributos atuais.";
    if (test?.value) effect = "O bônus vale apenas para este teste.";
    if (reading) effect = "Treinado em " + test.value + " até o fim da cena.";
    if (taught) effect = "O aliado recebe +1 em " + taught.value + " até o fim da cena. Aplique na ficha dele.";
    if (name === "Investigação Científica") effect = "Procure a pista com Ciências como ação livre.";
    if (vision) {
      effect = "+5 ao procurar pistas nesta cena de investigação.";
      if (agent.visionUsed) problem = "Vislumbre já usado nesta cena.";
    }
    if (name === "Destemido") effect = "+5 se a falha causar diretamente dano ou uma condição negativa.";
    if (limited && agent.originUse === name) problem = "Uso já registrado. Encerre o efeito na habilidade antes de usar novamente.";
    if (test?.required && !test.value) {
      problem = "Nenhuma perícia disponível.";
      if (name === "Perito") problem = agent.expertise?.length
        ? "Confira o treinamento das especialidades de Perito em Perícias."
        : "Defina suas especialidades treinadas em Perícias → Concluir escolhas.";
    }
    if (name === "Engenhosidade" && !freeMode() && agent.nex < 40) problem = "Engenhosidade exige NEX 40%.";
    if (amount && !amount.validity.valid) problem = "Informe o custo deste uso em PE" + (twoPerUnit ? " em múltiplos de 2." : ".");
    const costText = payment.cost == null ? "" : " · Custo " + payment.cost + " PE";
    usePreview.replaceChildren();
    textNode(usePreview,"strong","Saldo " + balance + " PE · Limite " + limit + " por turno" + costText);
    if (surcharge && base) textNode(usePreview,"p","Alquebrado · +1 PE incluído.");
    if (payment.exception) textNode(usePreview,"p","Permitido pelo custo mínimo da habilidade.");
    textNode(usePreview,"p",problem || "Após o uso, " + payment.after + " PE. " + effect);
    usePreview.classList.toggle("invalid", Boolean(problem));
    useConfirm.disabled = Boolean(problem);
    useConfirm.textContent = profile || (test?.value && !reading) ? "Usar e rolar" : "Confirmar uso";
    return {payment,variant,item,profile,attack,damage,skill:test?.value,balance};
  }

  useForm.oninput = preview;
  useForm.onchange = preview;
  useForm.onsubmit = event => {
    event.preventDefault();
    if (!useDialog.open || useConfirm.disabled) return;
    const action = preview();
    if (useConfirm.disabled) return;
    useConfirm.disabled = true;
    if (vision) action.effectChanges = {visionUsed:true};
    if (limited) {
      action.effectChanges = {originUse:name, readingSkill:reading ? action.skill : "", taughtAttribute:taught ? taught.value : ""};
    }
    if ((action.payment.cost || limited) && !changeAbilityEffort(action.balance,action.payment.after,action.effectChanges)) {
      error.textContent = "Não foi possível descontar os PE. Confira o saldo e recarregue a ficha.";
      error.hidden = false;
      return;
    }
    useDialog.close();
    if (vision) {
      const skill = action.skill;
      rollTest(attributeCodes[skillData[skill][0]],skill,null,"",{bonus:5,note:sightBands + " · +5 ao procurar pistas · −" + action.payment.cost + " PE"});
      return;
    }
    resolveAbilityUse(row,action,useForm.elements.targetNote.value.trim());
  };
  preview();
  useDialog.showModal();
  useDialog.scrollTop = 0;
}

// Uma aba desatualizada não pode substituir o saldo gravado por outra.
function changeAbilityEffort(expected, next, changes) {
  try {
    const saved = readAgents().find(item => item.id === agent.id);
    if (!saved || (saved.current?.PE ?? saved.resources?.PE ?? calculated.resources.PE) !== expected) return false;
    if (!saveChanges({...changes,current:{...saved.current, PE:next}})) return false;
    if (changes?.visionUsed !== undefined) showInventory();
    else if (changes) refreshOriginUse();
    showResources();
    return true;
  } catch {
    return false;
  }
}

function resolveAbilityUse(row, action, note) {
  const {payment, variant, item, profile, attack, damage, skill, balance} = action;
  const title = row.data.name;
  const buttons = abilityResult.querySelector(".modal-actions");
  const status = abilityResult.querySelector("p");
  buttons.replaceChildren();
  abilityResult.hidden = false;
  const details = [title, note, variant?.label, payment.cost + " PE usados", payment.after + " PE restantes"];
  if (profile) {
    details.push(item.name + " · ataque +" + attack + " · dano +" + damage);
    rollTest(profile.attribute,profile.skill,{item,profile},"",{bonus:attack,note:title + " · +" + attack});
    const boosted = {...profile, damageBonus:profile.damageBonus+damage};
    for (const critical of [false,true]) {
      const button = textNode(buttons,"button",critical ? "Crítico" : "Dano");
      button.className = "secondary-button";
      button.onclick = () => {
        for (const control of buttons.querySelectorAll(".secondary-button")) control.disabled = true;
        damageRoll(item,boosted,critical);
      };
    }
  } else if (action.effectChanges?.readingSkill) {
    details.push(skill + " · treinado até o fim da cena");
  } else if (action.effectChanges?.taughtAttribute) {
    details.push("Aliado · +1 em " + action.effectChanges.taughtAttribute + " até o fim da cena");
  } else if (row.entry.name === "Investigação Científica" && skill) {
    details.push("Ciências · ação livre");
    rollSkill(skill);
  } else if (skill) {
    const name = row.entry.name;
    const attributeOnly = skill === "INT";
    const attribute = attributeOnly ? "Intelecto" : attributeCodes[skillData[skill][0]];
    const grade = name === "Eclético" ? 5 : name === "Engenhosidade" ? (variant.cost === 4 ? 10 : 15) : 0;
    const die = variant?.faces;
    const bonus = grade ? Math.max(0,grade - skillModifiers(agent,skill).rank) :
      die ? 1 + Math.floor(Math.random()*die) : name === "Empenho" ? 2 : 5;
    const summary = title + (die ? " · 1d" + die : "") + " · +" + bonus;
    details.push(skill + " +" + bonus);
    rollTest(attribute,attributeOnly ? null : skill,null,"",{bonus, note:summary, trained:grade > 0});
  } else if (row.entry.name === "Ataque Especial") {
    details.push("Ataque +" + attack + " · dano +" + damage);
  }
  status.textContent = details.filter(Boolean).join(" · ");
  if (payment.cost) {
    const undo = textNode(buttons,"button","Desfazer gasto");
    undo.className = "undo-effort";
    undo.onclick = () => {
      if (availableEffort() !== payment.after || !changeAbilityEffort(payment.after,balance,action.effectChanges && clearedOriginUse)) {
        status.textContent = "Não foi possível desfazer. Confira o saldo de PE.";
        return;
      }
      status.textContent = title + " · Gasto desfeito. Saldo de " + balance + " PE.";
      buttons.replaceChildren();
      document.querySelector("#add-ability").focus({preventScroll:true});
    };
  }
  abilityResult.scrollIntoView({block:"nearest"});
}

const clearedOriginUse = {originUse:"", readingSkill:"", taughtAttribute:""};

function refreshOriginUse() {
  renderLearnedAbilities();
  renderSkills();
  showDefense();
  showInventory();
}

function originControls(body, name) {
  if (name === "Antes Só...") {
    const button = textNode(body,"button","Sem aliados em alcance curto");
    button.className = "secondary-button usage-option";
    button.setAttribute("aria-pressed",String(!!agent.solo));
    button.onclick = async () => {
      if (await changeStats({solo:!agent.solo},body)) button.setAttribute("aria-pressed",String(agent.solo));
    };
  }
  if (agent.originUse !== name) return;
  const round = name === "Fraternidade Gaudéria";
  const effect = agent.readingSkill ? "Treinado em " + agent.readingSkill :
    agent.taughtAttribute ? "Aliado · +1 em " + agent.taughtAttribute :
    round ? "No próximo turno, marque o ataque contra o agressor em Combate." : "Usada nesta cena de investigação.";
  textNode(body,"p",effect);
  const end = textNode(body,"button",round ? "Encerrar efeito da rodada" : "Encerrar efeito da cena");
  end.className = "secondary-button usage-option";
  end.onclick = () => {
    if (saveChanges(clearedOriginUse)) {
      abilityResult.hidden = true;
      refreshOriginUse();
    }
  };
}
