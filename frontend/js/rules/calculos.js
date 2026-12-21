const armorOptions = {
  none: { name: "Sem proteção", defense: 0, spaces: 0 },
  light: { name: "Proteção leve", defense: 5, spaces: 2 },
  heavy: { name: "Proteção pesada", defense: 10, spaces: 5 },
};

function activePower(character, name) {
  return character.addedAbilities?.some(power => !power.homebrew && power.name === name &&
    (!power.learnedNex || power.learnedNex <= character.nex)) || false;
}

function lighterGear(character) {
  return activePower(character, "Mochila de Utilidades") &&
    character.inventory?.some(item => item.utility && item.equipped && ["light","heavy","shield"].includes(item.kind)) || false;
}

function capacityOptions(character) {
  return {
    ...(character.inventory?.length ? { equipment: equipmentEffects(character), effective: equipmentAttributes(character) } : {}),
    reducedGear: lighterGear(character),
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
  const { armor = "none", shield, reducedGear = lighterGear(character) } = character;
  const adjustment = character.equipment?.spaces ?? (character.inventory?.length ? equipmentEffects(character).spaces : 0);
  return armorOptions[armor].spaces + (shield ? 2 : 0) - Number(reducedGear) + adjustment;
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
  const total = load + equippedLoad(data);
  if (!Number.isInteger(load) || load < 0 || (!data.unrestricted && total > 2 * capacity)) {
    throw new Error("A carga total não pode exceder o dobro da capacidade.");
  }
  const overloaded = total > capacity;
  const survivor = className === "Sobrevivente";
  const level = nex === 99 ? 20 : survivor ? 1 : nex / 5;
  if (!type || !Number.isInteger(level) || level < 1 || nex > 99 || survivor !== (nex === 0)) {
    throw new Error("Classe ou nível de exposição inválido.");
  }
  const solo = Number(origin === "Revoltado" && data.solo === true);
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
      + (["Policial","Ginasta"].includes(origin) ? 2 : 0) + solo - (overloaded ? 5 : 0),
    speed: (overloaded ? 6 : 9) + (origin === "Ginasta" ? 3 : 0) + (effects?.speed || 0),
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
  // As fichas salvas em modo livre devem continuar legíveis ao restaurar as regras.
  if (mode === "sheet" && (Object.values(data.attributes).some((n) => n > 5) ||
      load + equippedLoad(data) > 2 * loadCapacity(data))) {
    return localSheetStats({ ...data, unrestricted: true });
  }
  // A API calcula a base. Bônus situacionais da ficha são derivados no próprio navegador.
  if (data.equipment && (Object.values(data.equipment).some(Boolean) ||
      Object.keys(data.attributes).some(name => data.attributes[name] !== data.effective[name]))) return localSheetStats(data);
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
  stats.baseResources = { ...stats.resources };
  for (const key of ["PV", "SAN"]) {
    stats.resources[key] = resourceMaximum(stats.baseResources[key], character.resourceAdjustments?.[key]);
  }
  return stats;
}
