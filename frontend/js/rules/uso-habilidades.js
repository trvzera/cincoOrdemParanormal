// Livro básico, pp. 23–24, 28–29 e 78. As opções representam um uso, não um turno inteiro.
function abilityOptions(name, nex, intellect, bonusOverride) {
  const levels = [5,25,55,85].filter(required => nex >= required);
  const bonuses = parseEntryBonus(name, bonusOverride) || parseEntryBonus(name);
  const options = (costs, label) => costs.map((cost, i) => ({cost, label:label(i, cost)}));
  const categories = ["0", "I", "II", "III", "IV"];
  switch (name) {
    case "Ataque Especial":
      return levels.map((_, i) => {
        const bonus = bonuses[i];
        return {cost:2+i, bonus, label:"+" + bonus + " para distribuir"};
      });
    case "Perito":
      return levels.map((_, i) => {
        const value = bonuses[i];
        return typeof value === "string" ? {cost:2+i, faces:Number(value.slice(2)), label:"+" + value}
          : {cost:2+i, bonus:value, label:(value >= 0 ? "+" : "") + value};
      });
    case "Engenhosidade":
      return options(nex >= 75 ? [4,6] : [4], i => (i ? "Expert" : "Veterano") + " com Eclético");
    case "Discurso Motivador":
      return options(nex >= 65 ? [4,8] : [4], i => "+" + (i+1) + "d20");
    case "Arma de Sangue":
      return options([2,1], i => i ? "Ataque adicional" : "Criar arma");
    case "Força Opressora":
      return options([1,2], i => i ? "Derrubar e atacar" : "Empurrar ou derrubar");
    case "Improvisar":
      return options([2,4,6,8,10], i => "Categoria " + categories[i]);
    case "Preparado para Tudo":
      return options([0,3,6,9,12], i => "Categoria " + categories[i]);
    case "Estrategista":
      return options(Array.from({length:intellect}, (_,i) => i+1), (_,n) => n === 1 ? "1 aliado" : n + " aliados");
    default: return null;
  }
}

function abilityPayment({base, minimum, surcharge, reduction, spent, balance, limit, free}) {
  if (![base,minimum,surcharge,reduction,spent,balance,limit].every(n => Number.isSafeInteger(n) && n >= 0)) {
    return {error:"Informe valores inteiros a partir de zero."};
  }
  const reduced = amount => amount ? Math.max(1, amount + surcharge - reduction) : 0;
  const cost = reduced(base);
  if (cost > balance) return {error:"PE insuficientes. Você precisa de " + cost + " PE e tem " + balance + "."};
  const exception = spent === 0 && cost === reduced(minimum);
  if (!free && cost && spent + cost > limit && !exception) {
    return {error:"Limite de " + limit + " PE por turno." + (spent ? " Você já gastou " + spent + " PE." : "")};
  }
  return {cost, after:balance-cost, exception:!free && exception && cost > limit};
}

// O valor editado na ficha tem prioridade sobre o custo do catálogo.
function abilityPrice(cost) {
  const match = /^\+?(\d+)\s*(?:PE)?$/i.exec(String(cost).trim());
  return match ? Number(match[1]) : null;
}
