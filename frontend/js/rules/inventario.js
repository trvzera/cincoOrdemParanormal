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

function inventoryLimits(character, professionRank) {
  const patent = patents.findLast((entry) => entry.pp <= (character.prestige || 0)) || patents[0];
  const credit = patent.credit + Number(!character.homebrew && character.origin === "Magnata");
  const limits = [...patent.limits];
  if (professionRank) limits[professionRank / 5 - 1]++;
  const counts = [0, 0, 0, 0];
  for (const item of character.inventory || []) if (item.category) counts[item.category - 1]++;
  return { patent: patent.name, credit: ["Baixo", "Médio", "Alto", "Ilimitado"][Math.min(3, credit)], limits, counts };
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

function loadOf(items = []) {
  // Os cálculos de defesa já somam os espaços da proteção e do escudo equipados.
  return items.reduce((sum, item) => sum + (item.equipped && gear[item.kind] ? 0 : item.size), 0);
}

function handsUsed(items) {
  return items.reduce((total, item) => {
    if (!item.equipped) return total;
    if (item.kind === "shield") return total + 1;
    if (item.kind !== "weapon") return total;
    return total + ((item.grip === "Duas mãos" && !item.oneHand) || item.twoHands ? 2 : 1);
  }, 0);
}

// Uma ficha importada ou criada em modo livre pode ter excessos anteriores.
// Permita corrigir esses itens, mas nunca aumentar o excesso com as regras ativas.
function inventoryIssue(character, items, professionRank) {
  const current = inventoryLimits(character, professionRank);
  const next = inventoryLimits({ ...character, inventory: items }, professionRank);
  const i = next.counts.findIndex((n, i) => n > Math.max(current.counts[i], next.limits[i]));
  if (i !== -1) return `Categoria ${categories[i + 1]} · ${next.counts[i]} de ${next.limits[i]} itens. Sua patente é ${next.patent}.`;
  if (handsUsed(items) > Math.max(2, handsUsed(character.inventory))) {
    return "Você só tem duas mãos livres para armas e escudo. Guarde um equipamento antes de empunhar outro.";
  }
  return "";
}
