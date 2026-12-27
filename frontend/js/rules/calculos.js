const armorOptions = {
  none: { name: "Sem proteção", defense: 0, spaces: 0 },
  light: { name: "Proteção leve", defense: 5, spaces: 2 },
  heavy: { name: "Proteção pesada", defense: 10, spaces: 5 },
};

const automatedBonuses = new Map(Object.entries({
  "Ataque Especial": {values:[5,10,15,20], min:0, label:"Ataque e dano, por patamar"},
  Perito: {values:["1d6","1d8","1d10","1d12"], dice:true, label:"Teste, por patamar"},
  Engenhosidade: {values:[10,15], min:0, label:"Bônus de treinamento, por versão"},
  Eclético: {values:[5], min:0, label:"Bônus de treinamento"},
  Empenho: {values:[2], label:"Teste de perícia"},
  Destemido: {values:[5], label:"Teste de perícia quando a falha causa dano ou condição"},
  "Saber é Poder": {values:[5], label:"Teste de Intelecto"},
  "110%": {values:[5], label:"Teste de Agilidade ou Força"},
  "Processo Otimizado": {values:[5], label:"Etapa de teste estendido ou revisão"},
  "Faro para Pistas": {values:[5], label:"Busca por pistas"},
  Desbravador: {values:[5], label:"Adestramento ou Sobrevivência"},
  "Aula de Campo": {values:[1], label:"Atributo do aliado até o fim da cena"},
  "Fraternidade Gaudéria": {values:[2], label:"Ataque contra o agressor no próximo turno"},
  "Mão Pesada": {values:[2], label:"Dano corpo a corpo"},
  "Para Bellum": {values:[2], label:"Dano com armas de fogo"},
  "Balística Avançada": {values:[2], label:"Dano com armas de fogo"},
  "Ninja Urbano": {values:[2], label:"Dano com armas corpo a corpo e de disparo"},
  Patrulha: {values:[2], label:"Defesa"},
  "Mobilidade Acrobática": {values:[2,3], label:"Defesa e deslocamento em metros, nessa ordem"},
  "Arma Atroz": {values:[2,5,5], label:"Ataque nas versões Normal, Discente e Verdadeiro"},
  "Amaldiçoar Arma": {values:[1,2,4], die:6, label:"Dados de dano elemental por versão"},
}));

function parseEntryBonus(rule, input) {
  const spec = automatedBonuses.get(rule);
  if (!spec) return null;
  if (typeof input !== "string" || !input.trim()) return spec.values;
  const parts = input.toLowerCase().replaceAll("−", "-").split("/").map(value => value.trim().replace(/^\+/, ""));
  if (parts.length !== 1 && parts.length !== spec.values.length) return null;
  const values = parts.map(value => {
    if (spec.dice && /^1d(?:[2-9]|[1-9][0-9]|100)$/.test(value)) return value;
    if (spec.die) {
      const count = /^(\d{1,2})(?:d6)?$/.exec(value);
      return count && +count[1] <= 20 ? +count[1] : null;
    }
    return /^-?\d{1,2}$/.test(value) && +value >= (spec.min ?? -99) ? +value : null;
  });
  if (values.includes(null)) return null;
  return spec.values.map((_, index) => values[index] ?? values[0]);
}

function defaultEntryBonus(rule) {
  const spec = automatedBonuses.get(rule);
  return spec?.values.map(value => {
    if (spec.die) return "+" + value + "d" + spec.die;
    return String(value).startsWith("-") ? String(value) : "+" + value;
  }).join(" / ");
}

function learnedBonus(character, name) {
  const initial = character.abilities?.indexOf(name) ?? -1;
  const entry = character.addedAbilities?.find(power => !power.homebrew && power.name === name &&
    (!power.learnedNex || power.learnedNex <= character.nex));
  const value = entry?.custom?.bonus ?? character.initialEdits?.[initial]?.bonus;
  return (parseEntryBonus(name, value) || automatedBonuses.get(name).values)[0];
}

function activePower(character, name) {
  return character.addedAbilities?.some(power => !power.homebrew && power.name === name &&
    (!power.learnedNex || power.learnedNex <= character.nex)) || false;
}

function passiveResourceBonus(character) {
  const level = character.nex === 99 ? 20 : (character.nex || 0) / 5;
  const life = Number(activePower(character,"Casca Grossa")) + 2 * Number(activePower(character,"Sangue de Ferro"));
  const effort = activePower(character,"Potencial Aprimorado") ? (affinityOf(character) === "Morte" ? 2 : 1) : 0;
  return {PV:level * life, PE:level * effort};
}

function powerDefense(character, resources) {
  return 2 * Number(activePower(character,"Reflexos Defensivos")) +
    2 * Number(activePower(character,"Precognição")) +
    5 * Number(activePower(character,"Inquebrável") && activeConditions(character,resources).has("Machucado"));
}

function powerResistanceTests(character, paranormal) {
  return [["Reflexos Defensivos",2],["Precognição",2],...(paranormal ? [["Mente Sã",5]] : [])]
    .filter(([power]) => activePower(character,power));
}

function capacityOptions(character) {
  return {
    ...(character.inventory?.length ? { equipment: equipmentEffects(character), effective: equipmentAttributes(character) } : {}),
    optimized: activePower(character, "Inventário Otimizado"),
    backpack: character.inventory?.some(item => item.model === "Mochila militar") || false,
  };
}

function loadCapacity({ attributes, effective, optimized, backpack }) {
  attributes = effective || attributes;
  const strength = attributes.Força + (optimized ? attributes.Intelecto : 0);
  return (5 * strength || 2) + (backpack ? 2 : 0);
}

function equippedLoad(character) {
  const { armor = "none", shield, reducedGear = false } = character;
  const adjustment = character.equipment?.spaces ?? (character.inventory?.length ? equipmentEffects(character).spaces : 0);
  return armorOptions[armor].spaces + (shield ? 2 : 0) - Number(reducedGear) + adjustment;
}

function totalLoad(load, character) {
  // Some as frações sem deixar resíduos de ponto flutuante acionar a sobrecarga.
  return Number((load + equippedLoad(character)).toFixed(10));
}

// Ao mudar o NEX ou os atributos, preserve o gasto de cada recurso.
function adjustResources(previous, current, maxima) {
  const adjusted = {};
  for (const [key, maximum] of Object.entries(maxima)) {
    const spent = previous[key] - (current?.[key] ?? previous[key]);
    adjusted[key] = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, maximum - spent));
  }
  return adjusted;
}

// A recuperação abaixo do máximo para no máximo. A partir dele, registre o excedente.
function stepResource(current, maximum, delta) {
  const next = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, current + delta));
  return delta > 0 && current < maximum ? Math.min(maximum, next) : next;
}

// O Live Server não processa o template do Flask. Nesse modo o cálculo
// permanece local, mantendo as fichas no endereço original do navegador.
function localSheetStats(data) {
  const { className, attributes, origin, load, nex, armor = "none", shield } = data;
  const type = classInfo(className);
  const capacity = loadCapacity(data);
  const total = totalLoad(load, data);
  if (!Number.isFinite(load) || load < 0 || (!data.unrestricted && total > 2 * capacity)) {
    throw new Error("A carga total não pode exceder o dobro da capacidade.");
  }
  const overloaded = total > capacity;
  const survivor = className === "Sobrevivente";
  const level = nex === 99 ? 20 : survivor ? 1 : nex / 5;
  if (!type || !Number.isInteger(level) || level < 1 || nex > 99 || survivor !== (nex === 0)) {
    throw new Error("Classe ou nível de exposição inválido.");
  }
  const solo = Number(origin === "Revoltado" && data.solo === true);
  const mobility = {Policial:"Patrulha", Ginasta:"Mobilidade Acrobática"}[origin];
  const bonus = data.initialEdits?.[data.abilities?.indexOf(mobility)]?.bonus;
  const [defenseBonus = 0, speedBonus = 0] = parseEntryBonus(mobility, bonus) || parseEntryBonus(mobility) || [];
  const resources = initialResources(type, attributes, origin);
  resources.PV += (level - 1) * (type.lifeGain + attributes.Vigor + Number(origin === "Desgarrado"));
  resources.PE += (level - 1) * (type.effortGain + attributes.Presença);
  if (origin === "Universitário") resources.PE += Math.floor((level - 1) / 2);
  resources.SAN += (level - 1) * (type.sanityGain + Number(origin === "Vítima"));
  const effects = data.equipment;
  if (effects) {
    resources.PV += effects.life + level * (data.effective.Vigor - attributes.Vigor);
    resources.PE += effects.effort;
  }
  return {
    resources,
    defense: 10 + (data.effective || attributes).Agilidade + (effects?.defense || 0) + armorOptions[armor].defense + (shield ? 2 : 0)
      + defenseBonus + solo - (overloaded ? 5 : 0),
    speed: Math.max(0,(overloaded ? 6 : 9) + speedBonus + (effects?.speed || 0)),
    capacity, overloaded,
    effortLimit: survivor ? 1 : level + solo + Number(origin === "Universitário"),
  };
}

async function baseSheetStats(agent, load = 0, mode = "creation") {
  const data = {
    className: agent.className, attributes: agent.attributes, nex: agent.nex,
    origin: agent.homebrew ? "" : agent.origin, solo: agent.solo === true, load, mode, armor: agent.armor, shield: agent.shield,
    ...capacityOptions(agent),
  };
  if (["Policial", "Ginasta"].includes(data.origin) && agent.initialEdits?.some(edit => edit?.bonus !== undefined)) {
    Object.assign(data, {abilities:agent.abilities, initialEdits:agent.initialEdits});
  }
  // As fichas salvas em modo livre devem continuar legíveis ao restaurar as regras.
  if (mode === "sheet" && (Object.values(data.attributes).some((n) => n > 5) ||
      totalLoad(load, data) > 2 * loadCapacity(data))) {
    return localSheetStats({ ...data, unrestricted: true });
  }
  // A API calcula a base. Bônus situacionais da ficha são derivados no próprio navegador.
  if (data.initialEdits || (data.equipment && (Object.values(data.equipment).some(Boolean) ||
      Object.keys(data.attributes).some(name => data.attributes[name] !== data.effective[name])))) return localSheetStats(data);
  delete data.equipment;
  delete data.effective;
  const url = document.querySelector('meta[name="cinco-api"]').content;
  if (url !== "/api/calcular") return localSheetStats(data);
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data), signal: AbortSignal.timeout(5000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Não foi possível calcular a ficha.");
  return result;
}

// A API e a versão estática calculam a base. Só o navegador conhece as escolhas da ficha.
function transcendenceCost(character) {
  const powers = (character.addedAbilities || []).filter((power) =>
    !power.homebrew && power.name === "Transcender" && (power.learnedNex || 5) <= character.nex);
  if (!powers.length || character.nex === 0) return 0;
  const type = classInfo(character.className);
  const gain = type.sanityGain + Number(!character.homebrew && character.origin === "Vítima");
  const increases = (character.nex === 99 ? 20 : character.nex / 5) - 1;
  return Math.min(increases, powers.length) * gain;
}

// O ajuste é relativo à base, para que o agente continue ganhando recursos por NEX.
function resourceMaximum(base, adjustment = 0) {
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, base + adjustment));
}

async function calculateSheet(character, load = 0, mode = "creation") {
  const stats = await baseSheetStats(character, load, mode);
  stats.resources.SAN -= transcendenceCost(character);
  const bonus = passiveResourceBonus(character);
  stats.resources.PV += bonus.PV;
  stats.resources.PE += bonus.PE;
  stats.baseResources = { ...stats.resources };
  for (const key of ["PV", "SAN"]) {
    stats.resources[key] = resourceMaximum(stats.baseResources[key], character.resourceAdjustments?.[key]);
  }
  return stats;
}
