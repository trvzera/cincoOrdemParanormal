// Colunas na ordem normal, discente, verdadeiro. Só role fórmulas conhecidas.
// O efeito da mesa pode depender do alvo, de um acerto ou de uma resistência.
const ritualDice = new Map(Object.entries({
  "Cicatrização": ["3d8+3","5d8+5","7d8+7"],
  "Consumir Manancial": ["3d6","6d6","3d6"],
  "Decadência": ["2d8+2","3d8+3","8d8+8"],
  "Eletrocussão": ["3d6","6d6","8d6"],
  "Chamas do Caos": [null,"4d6","8d6"],
  "Descarnar": ["6d8","10d8","4d8"],
  "Ferver Sangue": ["4d8",null,"4d8"],
  "Hemofagia": ["6d6","6d6","4d6"],
  "Inexistir": ["10d12+10","15d12+15","20d12+20"],
  "Invadir Mente": ["6d6","10d6","10d6"],
  "Miasma Entrópico": ["4d8","6d8","6d8"],
  "Paradoxo": ["6d6","4d6","13d6"],
  "Poeira da Podridão": ["4d8",null,"4d8+16"],
  "Perturbação": [null,"3d8"],
  "Tecer Ilusão": [null,null,"6d6"],
  "Tentáculos de Lodo": ["4d6",null,"6d6"],
  "Transfigurar Água": ["5d8",null,"10d8"],
  "Transfigurar Terra": ["10d6"],
  "Vomitar Pestes": ["5d12"],
  "Deflagração de Energia": ["3d10×10"],
  "Presença do Medo": ["10d8"],
  "Convocar o Algoz": ["6d6"],
  "Conhecendo o Medo": ["10d6"],
  "Lâmina do Medo": ["10d8"],
  "Flagelo de Sangue": ["10d6"],
  "Contenção Fantasmagórica": [null,null,"2d6+2"],
  "Purgatório": ["6d6"],
}));
const castingVersions = ["normal","discente","verdadeiro"];
const ritualOutcomes = ["Dano", "Cura", "PV temporários"];

function ritualEffortLimit(character, base) {
  return base + (activePower(character,"Presença Poderosa") ? equipmentAttributes(character).Presença : 0);
}

function castingDiscounts(character, row) {
  const discounts = [];
  const key = ritualIdentity(row.entry);
  const known = character.rituals?.some(saved => {
    const ritual = savedRitual(saved);
    return ritual && ritualIdentity(ritual) === key;
  });
  if (known && activePower(character, "Ritual Predileto") && String(character.favoriteRitual ?? "") === key) {
    discounts.push("Ritual Predileto");
  }
  if (elementalPower(character,"Mestre em Elemento",row.data.element) &&
      elementalPower(character,"Especialista em Elemento",row.data.element)) discounts.push("Mestre em Elemento");
  if (activePower(character, "Tatuagem Ritualística") && /^pessoal$/i.test(row.data.range?.trim()) &&
      /^você$/i.test(row.data.target?.trim())) discounts.push("Tatuagem Ritualística");
  if (row.accessory && known) discounts.push("Conjuração");
  return discounts;
}

function ritualExtraCost(data,tier) {
  if (!tier) return 0;
  const version = castingVersions[tier];
  const configured = data[version + "PE"];
  if (/^\d+$/.test(configured ?? "")) return Number(configured);
  return Number(data[version]?.split("·")[0].match(/\+\s*(\d+)\s*PE/i)?.[1]);
}

function ritualFormulaParts(value) {
  const expression = String(value ?? "").toLowerCase().replace(/\s/g, "").replace("−", "-").replace(/[*x]/, "×");
  const parts = /^(\d{1,2})d(\d{1,3})([+-]\d{1,4})?(?:×(\d{1,2}))?$/.exec(expression);
  if (!parts || +parts[1] < 1 || +parts[2] < 2 || +(parts[4] ?? 1) < 1) return null;
  return {expression, count:+parts[1], faces:+parts[2], flat:Number(parts[3] ?? 0), multiplier:Number(parts[4] ?? 1)};
}

function ritualCastingResult({entry,data}, tier) {
  const version = castingVersions[tier];
  const ruleName = entry.homebrew || entry.custom?.[tier ? version : "description"] ? "" : entry.name;
  const formula = ritualFormulaParts(data[["formula","discenteFormula","verdadeiroFormula"][tier]])?.expression ??
    ritualDice.get(ruleName)?.[tier];
  return {ruleName,formula};
}

function ritualEffectsFor(row, tier) {
  const {data} = row;
  const version = castingVersions[tier];
  if (Array.isArray(data[version + "Effects"])) return data[version + "Effects"];
  const {ruleName,formula} = ritualCastingResult(row,tier);
  const inherited = tier && (row.entry.homebrew || (!formula && Array.isArray(data.normalEffects)))
    ? ritualEffectsFor(row,0) : [];
  if (inherited.length && !formula) return inherited;
  if (inherited.length && inherited.some(effect => ritualOutcomes.includes(effect.outcome))) {
    const index = inherited.findIndex(effect => ritualOutcomes.includes(effect.outcome));
    return inherited.map((effect,i) => i === index ? {...effect,formula} : effect);
  }
  const outcome = data.outcome || (formula && ritualLabel({ruleName},tier)) || "Efeito";
  return [{
    outcome, formula,
    damageType:data.damageType || (receivedDamageTypes.includes(data.element) ? data.element : "Outro"),
    bonusSkill:data.bonusSkill,
    note:outcome === "Condição" ? data.condition : outcome === "Bônus" ? data.bonus : "",
  }];
}

function ritualLabel(plan,tier) {
  if (plan.ruleName === "Cicatrização") return "Cura";
  if (plan.ruleName === "Consumir Manancial" && tier < 2) return "PV temporários";
  return "Dano";
}

function castRequirements(character, row, tier, affinity, ignoreSupplies, unrestricted) {
  const {entry,data,accessory} = row;
  const version = castingVersions[tier];
  const upgrade = tier ? data[version] : "";
  if (!version || (tier && !upgrade)) return {error:"Versão indisponível."};
  const header = upgrade.split("·")[0];
  const extra = ritualExtraCost(data,tier);
  const base = abilityPrice(data.cost);
  if (!Number.isSafeInteger(extra) || base === null) return {error:"Edite o custo em PE. Nas versões, use o formato (+2 PE, 2º círculo)."};
  const {element,circle} = data;
  if (element === "Varia") return {error:"Edite o ritual e escolha o elemento."};
  const model = componentModels.get(element);
  if (model && !accessory && !ignoreSupplies && affinity !== element && !hasSupply(character.inventory,model)) {
    return {error:"Faltam " + model + ". Adicione ao inventário ou desative a exigência nas configurações."};
  }
  if (!unrestricted) {
    const occultist = character.className === "Ocultista" || activePower(character,"Escolhido pelo Outro Lado");
    const thresholds = occultist ? [5,25,55,85] : [5,45,75];
    const required = Math.max(accessory ? 0 : circle, Number(data[version + "Circle"] || header.match(/([1-4])º/)?.[1] || 0));
    if (!entry.homebrew && element === "Medo" && circle === 4) {
      if (character.nex < 99 || !activePower(character,entry.name)) return {error:"Exige NEX 99% e o poder de trilha " + entry.name + "."};
    } else if (required > thresholds.filter(n => n <= character.nex).length) {
      return {error:"Exige acesso ao " + required + "º círculo."};
    }
    if ((data[version + "Affinity"] === "Sim" || /afinidade/i.test(header)) && affinity !== element) {
      return {error:"Exige afinidade com " + element + "."};
    }
  }
  const {ruleName,formula} = ritualCastingResult(row,tier);
  const effect = ruleName === "Amaldiçoar Arma" ? "curse" : ruleName === "Arma Atroz" ? "atroz" : "";
  const effectBonus = effect ? (parseEntryBonus(ruleName, data.bonus) || parseEntryBonus(ruleName))[tier] : undefined;
  return {base, extra, effect, effectBonus, formula, ruleName, discounts:castingDiscounts(character,row),
    permanent:element === "Medo" ? tier+1 : 0};
}

function ritualRoll(formula, bonus = 0, random = Math.random) {
  const {count,faces,flat,multiplier} = ritualFormulaParts(formula);
  const dice = Array.from({length:count}, () => 1 + Math.floor(random() * faces));
  return {dice, total:Math.max(0, dice.reduce((a,b) => a+b,flat) * multiplier + bonus)};
}

function canEnchant(item, effect) {
  return (item.kind === "weapon" && item.type === melee) ||
    (effect === "curse" && item.group === "Munições");
}

function bargainRecovery(character, maxima, afterPayment) {
  return {
    current:{...character.current, PV:Math.max(character.current?.PV ?? 0,maxima.PV), PE:Math.max(afterPayment,maxima.PE)},
    conditions:[], pendingBargains:(character.pendingBargains || 0) + 1,
  };
}

function bargainLoss(character, stats, loss) {
  const previous = stats.resources.SAN;
  const SAN = resourceMaximum(previous,-loss);
  return {
    pendingBargains:character.pendingBargains - 1,
    resources:{...stats.resources,SAN},
    resourceAdjustments:{...character.resourceAdjustments,SAN:SAN - stats.baseResources.SAN},
    current:{...character.current,SAN:Math.max(0,(character.current?.SAN ?? previous) - loss)},
  };
}

// A versão avançada só troca a duração quando informa essa mudança.
function ritualDuration(data, tier) {
  const upgrade = tier ? data[castingVersions[tier]] || "" : "";
  const span = "(sustentad[ao]|cena|permanente|instantâne[ao]|\\d+ (?:rodadas?|minutos?|horas?|dias?))";
  const override = new RegExp("duração(?: passa a(?: ser)?| é|,)?\\s+" + span, "i").exec(upgrade);
  const label = ((tier && data[castingVersions[tier] + "Duration"]) || override?.[1] || data.duration || "").trim();
  if (!label || /^instantâne/i.test(label)) return null;
  if (/^sustentad[ao]$/i.test(label)) return {kind:"sustain",label};
  if (/^(?:uma )?cena$/i.test(label)) return {kind:"scene",label};
  const count = /^(\d+) rodadas?$/i.exec(label);
  if (count) return {kind:"rounds",rounds:Number(count[1]),label};
  if (/^até o fim (?:da rodada(?: atual)?|desta rodada)$/i.test(label)) return {kind:"round-end",label};
  if (/^até o fim (?:deste|do) turno$/i.test(label)) return {kind:"turn-end",label};
  if (/^até o fim do (?:seu )?próximo turno$/i.test(label)) return {kind:"next-end",label};
  return {kind:"manual",label};
}
