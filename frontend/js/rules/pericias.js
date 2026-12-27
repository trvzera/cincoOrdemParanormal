// Tabela 2.1 e descrições do capítulo 2. As chaves são os nomes já salvos nas fichas.
const skillData = {
  Acrobacia: ["AGI", "Mantenha o equilíbrio, escape de amarras ou amorteça uma queda."],
  Adestramento: ["PRE", "Acalme animais, ensine comandos ou conduza uma montaria."],
  Artes: ["PRE", "Crie, apresente ou avalie uma obra artística."],
  Atletismo: ["FOR", "Corra, salte, escale e nade em situações de risco."],
  Atualidades: ["INT", "Lembre eventos recentes, personalidades e informações de cultura geral."],
  Ciências: ["INT", "Aplique conhecimentos científicos para interpretar evidências e fenômenos."],
  Crime: ["AGI", "Abra fechaduras, oculte objetos, furte ou sabote dispositivos."],
  Diplomacia: ["PRE", "Negocie, convença alguém ou ajude uma pessoa a recuperar a calma."],
  Enganação: ["PRE", "Sustente uma mentira, disfarce sua identidade ou falsifique documentos."],
  Fortitude: ["VIG", "Resista a venenos, doenças e outras ameaças físicas. Seu bônus determina a redução de dano ao bloquear."],
  Furtividade: ["AGI", "Esconda-se ou passe despercebido por observadores."],
  Iniciativa: ["AGI", "Determine quando você age no início de um combate."],
  Intimidação: ["PRE", "Use sua presença para assustar ou coagir alguém."],
  Intuição: ["PRE", "Perceba mentiras, emoções e intenções por trás do comportamento de alguém."],
  Investigação: ["INT", "Examine ambientes, procure pistas e reúna informações sobre um caso."],
  Luta: ["FOR", "Ataque em combate corpo a corpo ou faça manobras contra um oponente."],
  Medicina: ["INT", "Preste primeiros socorros, diagnostique doenças ou examine ferimentos."],
  Ocultismo: ["INT", "Identifique manifestações, criaturas, rituais e itens paranormais."],
  Percepção: ["PRE", "Use os sentidos para notar detalhes, ouvir sons e detectar ameaças escondidas."],
  Pilotagem: ["AGI", "Conduza veículos e execute manobras difíceis."],
  Pontaria: ["AGI", "Faça ataques à distância com armas de disparo, fogo ou arremesso."],
  Profissão: ["INT", "Aplique conhecimentos de um ofício específico. Combine a especialidade e seus usos com o mestre."],
  Reflexos: ["AGI", "Reaja a perigos imediatos. Ao esquivar, some o bônus de Reflexos à Defesa."],
  Religião: ["PRE", "Reconheça tradições religiosas e use sua fé para acalmar alguém."],
  Sobrevivência: ["INT", "Oriente-se, siga rastros e encontre abrigo ou recursos na natureza."],
  Tática: ["INT", "Analise o terreno e coordene ações da equipe durante o combate."],
  Tecnologia: ["INT", "Opere sistemas, localize dados e manipule dispositivos eletrônicos."],
  Vontade: ["PRE", "Resista a influências mentais, medo e outros efeitos que desafiam sua determinação."],
};
const attributeCodes = { FOR: "Força", AGI: "Agilidade", INT: "Intelecto", VIG: "Vigor", PRE: "Presença" };
const trainedOnly = new Set(["Adestramento", "Artes", "Ciências", "Crime", "Ocultismo", "Pilotagem", "Profissão", "Religião", "Tática", "Tecnologia"]);
const loadSkills = new Set(["Acrobacia", "Crime", "Furtividade"]);
const kitSkills = new Set(["Crime", "Enganação", "Medicina", "Tecnologia"]);
const ranks = ["Destreinado", "Treinado", "Veterano", "Expert"];

function baseSkill(name) {
  return name.startsWith("Profissão (") ? "Profissão" : name;
}

function skillPowerBonuses(character, name) {
  const sources = [];
  if (!character.homebrew && character.origin === "Revoltado" && character.solo) sources.push(["Antes Só...",1]);
  if (name === "Iniciativa" && activePower(character,"Iniciativa Aprimorada")) sources.push(["Iniciativa Aprimorada",5]);
  if (["Atletismo","Crime"].includes(name) && activePower(character,"Gatuno")) sources.push(["Gatuno",5]);
  if (name === "Percepção" && activePower(character,"Visão do Oculto")) sources.push(["Visão do Oculto",5]);
  if (["Diplomacia","Intimidação","Intuição"].includes(name) && activePower(character,"Sensitivo")) sources.push(["Sensitivo",5]);
  if (name === "Fortitude" && activePower(character,"Sangue de Ferro") && affinityOf(character) === "Sangue") {
    sources.push(["Sangue de Ferro",5]);
  }
  return sources;
}

function skillModifiers(character, name, overloaded) {
  const trained = character.trainedSkills?.some((item) => baseSkill(item) === name);
  const permanent = character.className && character.nex
    ? trainingState(character).active[name] || 0
    : character.ranks?.[name] ?? (trained ? 5 : 0);
  const reading = !character.homebrew && character.origin === "Escritor" && character.readingSkill === name;
  const rank = reading ? Math.max(5, permanent) : permanent;
  const extra = character.bonuses?.[name] ?? 0;
  const equipment = equipmentSkill(character, name);
  const stealth = name === "Furtividade" && equippedWith(character, "Sombria");
  const penalty = loadSkills.has(name) && !stealth ? (overloaded ? 5 : 0) + (character.armor === "heavy" ? 5 : 0) : 0;
  const powerBonus = skillPowerBonuses(character,name).reduce((sum,[,value]) => sum + value,0);
  return { rank, extra, equipment, penalty, total: rank + extra + equipment - penalty + powerBonus };
}

function rollD20(score, bonus = 0, random = Math.random) {
  const dice = Array.from({ length: score > 0 ? score : 2 - score }, () => 1 + Math.floor(random() * 20));
  const kept = score <= 0 ? Math.min(...dice) : Math.max(...dice);
  return { dice, kept, bonus, total: kept + bonus };
}
