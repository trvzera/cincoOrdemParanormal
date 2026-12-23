// Tabelas 3.1 e 3.6. A categoria 0 só conta para a carga.
const categories = ["0", "I", "II", "III", "IV"];
const patents = [
  { pp: 0, name: "Recruta", credit: 0, limits: [2, 0, 0, 0] },
  { pp: 20, name: "Operador", credit: 1, limits: [3, 1, 0, 0] },
  { pp: 50, name: "Agente especial", credit: 1, limits: [3, 2, 1, 0] },
  { pp: 100, name: "Oficial de operações", credit: 2, limits: [3, 3, 2, 1] },
  { pp: 200, name: "Agente de elite", credit: 3, limits: [3, 3, 3, 2] },
];
const gear = {
  light: { name: "Proteção leve", category: 1, size: 2 },
  heavy: { name: "Proteção pesada", category: 2, size: 5 },
  shield: { name: "Escudo", category: 1, size: 2 },
};

function favoriteReduction(character) {
  if (character.nex < 10 || !activePower(character, "A Favorita")) return 0;
  if (character.nex >= 99 && activePower(character, "Máquina de Matar")) return 3;
  if (character.nex >= 40 && activePower(character, "Técnica Secreta")) return 2;
  return 1;
}

function chooseFavorite(items, index) {
  return items.map((item, i) => item.kind === "weapon" ? {...item, favorite:i === index} : item);
}

function itemBenefits(character, item) {
  const benefits = [];
  if (item.kind === "weapon") {
    if (!character.homebrew && character.origin === "Operário" && item.proficiency !== "pesadas") {
      benefits.push(["workTool", "Ferramenta de Trabalho", 0]);
    }
    const reduction = favoriteReduction(character);
    if (reduction) benefits.push(["favorite", "A Favorita", reduction]);
  } else {
    if (!character.homebrew && character.origin === "Engenheiro") benefits.push(["tool", "Ferramenta Favorita", 1]);
    if (activePower(character, "Mochila de Utilidades")) benefits.push(["utility", "Mochila de Utilidades", 1]);
    if (item.group === "Paranormais" && activePower(character, "Ferramentas Paranormais")) {
      benefits.push(["paranormalTool", "Ferramentas Paranormais", 1]);
    }
  }
  return benefits;
}

function effectiveCategory(character, item) {
  const general = ["Operacionais", "Acessórios", "Explosivos", "Paranormais"].includes(item.group);
  let category = (item.category || 0) + categoryCost(item);
  if (general && activePower(character, "Remendão")) category--;
  for (const [key, , reduction] of itemBenefits(character, item)) if (item[key]) category -= reduction;
  return Math.max(0, category);
}

function itemSize(item, character) {
  return Math.max(0, item.size + modifiedSpaces(item) - Number(Boolean(item.utility && activePower(character, "Mochila de Utilidades"))));
}

function inventoryLimits(character, professionRank) {
  const survivor = character.className === "Sobrevivente";
  const patent = patents.findLast((entry) => entry.pp <= (character.prestige || 0)) || patents[0];
  const credit = patent.credit + Number(!character.homebrew && character.origin === "Magnata");
  const limits = survivor ? [1, 0, 0, 0] : [...patent.limits];
  if (!survivor && professionRank) limits[professionRank / 5 - 1]++;
  const extra = limits.map((_, i) => {
    const count = survivor ? 0 : character.extraCategorySlots?.[i];
    return Number.isSafeInteger(count) ? count : 0;
  });
  const counts = [0, 0, 0, 0];
  for (const item of character.inventory || []) {
    const category = effectiveCategory(character, item);
    if (category && category <= 4) counts[category - 1]++;
  }
  return { base: limits, patent: survivor ? "Sem patente" : patent.name, credit: survivor ? "—" : ["Baixo", "Médio", "Alto", "Ilimitado"][Math.min(3, credit)], limits: limits.map((limit, i) => Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, limit + extra[i]))), extra, counts };
}

// Em fichas antigas a proteção era salva à parte. Materialize cada peça só uma vez.
function restoreInventory(character) {
  const items = (character.inventory || []).map((item) => ({ kind: "item", category: 0, ...item }));
  for (const kind of [character.armor, character.shield && "shield"]) {
    if (gear[kind] && !items.some((item) => item.kind === kind && item.equipped)) {
      items.push({ kind, ...gear[kind], equipped: true });
    }
  }
  return items;
}

function gearChanges(inventory) {
  const equipped = inventory.filter((item) => item.equipped);
  return {
    inventory,
    armor: equipped.find((item) => ["light", "heavy"].includes(item.kind))?.kind || "none",
    shield: equipped.some((item) => item.kind === "shield"),
  };
}

function switchGear(items, index) {
  const target = items[index];
  return items.map((item, i) => {
    if (i === index) return { ...item, equipped: !item.equipped };
    if (!item.equipped || !gear[item.kind] || !gear[target.kind] ||
        (target.kind === "shield") !== (item.kind === "shield")) return item;
    return { ...item, equipped: false };
  });
}

function loadOf(items = [], character = {}) {
  // Os cálculos de defesa já somam os espaços da proteção e do escudo equipados.
  return items.reduce((sum, item) => sum + (item.equipped && gear[item.kind] ? 0 : itemSize(item, character)), 0);
}

// Armas equipadas são atalhos de combate, não uma declaração de empunhadura.
function handsUsed(items) {
  return items.filter(item => item.equipped && (item.kind === "shield" || item.model === "Utensílio" ||
    (item.model === "Vestimenta" && item.mods?.Conjuração && item.held))).length;
}

// Uma ficha importada ou criada em modo livre pode ter excessos anteriores.
// Permita corrigir esses itens, mas nunca aumentar o excesso com as regras ativas.
function inventoryIssue(character, items, professionRank) {
  const old = character.inventory || [];
  const count = (list, predicate) => list.filter(predicate).length;
  const cursed = item => item.specialCurse || selectedUpgrades(item).some(entry => entry.element);
  const over = item => effectiveCategory(character, item) > 4;
  const outfit = item => item.equipped && item.model === "Vestimenta";
  if ((character.className === "Sobrevivente" || !(character.prestige >= 50)) && count(items, cursed) > count(old, cursed)) {
    return "Itens amaldiçoados exigem ao menos a patente Agente especial (50 PP).";
  }
  if (count(items, over) > count(old, over)) return "A categoria final não pode ultrapassar IV. Aplique uma redução ou remova uma melhoria.";
  if (count(items, outfit) > Math.max(2, count(old, outfit))) return "Você pode usar até duas vestimentas.";
  const current = inventoryLimits(character, professionRank);
  const next = inventoryLimits({ ...character, inventory: items }, professionRank);
  const i = next.counts.findIndex((n, i) => n > Math.max(current.counts[i], next.limits[i]));
  if (i !== -1 && character.className === "Sobrevivente") return "O Sobrevivente pode levar um item de categoria I e itens de categoria 0 compatíveis com a origem.";
  if (i !== -1) return `Categoria ${categories[i + 1]} · ${next.counts[i]} de ${next.limits[i]} itens. Sua patente é ${next.patent}.`;
  if (handsUsed(items) > Math.max(2, handsUsed(old))) {
    return "Você só tem duas mãos livres para equipamentos. Guarde um equipamento antes de empunhar outro.";
  }
  return "";
}
