// Modelos da mesa. Cada participante recebe sua própria cópia ao entrar na cena.
const threatTemplates = (() => {
  function block(name, type, vd, hp, defense, [agi, str, int, pre, vig], bonus, senses, saves, skills, attacks, powers, extra = {}) {
    return { name, agi, dice:agi, bonus, hp, max:hp, enemy:true, info:{
      "Tipo e tamanho":type, VD:String(vd), Defesa:String(defense), FOR:String(str), INT:String(int),
      PRE:String(pre), VIG:String(vig), "Presença perturbadora":"", "Percepção e sentidos":senses,
      Fortitude:saves[0], Reflexos:saves[1], Vontade:saves[2], "Perícias":skills, Deslocamento:"9 m · 6 quadrados",
      "Resistências":"", "Imunidades":"", Vulnerabilidades:"", "Ataques":attacks, "Habilidades e ações":powers,
      "Descrição":"", "Condições e notas":"", ...extra,
    }};
  }
  const creatures = bestiary.map(m => block(m.name, m.type, m.vd, m.hp, m.defense, m.attributes,
    m.initiative ?? 0, m.senses, m.saves, m.skills || "", m.attacks.join("\n"), m.powers.join("\n"), {
      "Página":String(m.page), Elemento:m.element, "Elementos secundários":m.secondary || "",
      "Presença perturbadora":m.presence, Deslocamento:m.movement, "Descrição":m.description,
      "Resistências":m.resist || "", Imunidades:m.immune || "", Vulnerabilidades:m.weak || "",
      ...(m.initiative===null ? {Iniciativa:"Manual"} : {}),
      ...(m.wounded ? {Machucado:String(m.wounded)} : {}),
    }));
  const stealth = damage => "Livre · Ataque furtivo · Uma vez na rodada contra alvo flanqueado ou desprevenido, corpo a corpo ou até alcance curto · +" + damage;
  return [
    ...creatures,
    block("Empecilho","Criatura de Energia · Grande · Enxame",20,50,14,[3,1,2,1,1],10,
      "1d20+5 · Visão no escuro",["1d20+5","3d20+5","1d20"],"","",
      "Enxame · Pode compartilhar espaços. Armas causam metade do dano e áreas causam 50% a mais.\nDesmantelar · Fim do turno. Desarmar cada portador de tecnologia no espaço do enxame com 3d20+7. Se vencer, rouba o equipamento e causa 1d6 ignorando RD. Desarme o enxame para recuperá-lo.",
      {Elemento:"Energia",Descrição:"Um enxame que desmonta e carrega os dispositivos dos adversários.","Presença perturbadora":"DT 14 · 2d6 mental · Imune a partir de NEX 40%",Deslocamento:"12 m · Escalar",
       Imunidades:"Manobras e efeitos de alvo único sem dano",Vulnerabilidades:"Conhecimento"}),
    block("Bandido","Pessoa · Médio",10,8,14,[2,2,1,1,1],5,"1d20",["1d20","2d20+5","1d20"],
      "Crime 2d20+5 · Furtividade 2d20+5","Padrão · Faca · Corpo a corpo · 2d20+5 · 1d4+2 perfuração",stealth("1d6")),
    block("Capanga","Pessoa · Médio",20,17,13,[1,2,1,1,2],5,"1d20+5",["2d20+5","1d20+5","1d20"],
      "Intimidação 1d20+5","Padrão · Bastão · Corpo a corpo · 2d20+5 · 1d8+7 impacto\nPadrão · Revólver · Curto · 1d20+5 · 19/x3 · 2d6+5 balístico",stealth("2d6")),
    block("Soldado de aluguel","Pessoa · Médio",40,25,18,[2,2,1,1,2],10,"1d20+5",["2d20+5","2d20+5","1d20"],
      "","Padrão · Machete · Corpo a corpo · 2d20+10 · 19/x2 · 1d6+9 corte\nPadrão · Fuzil de assalto · Médio · 2d20+10 · 19/x3 · 2d8+9 balístico",
      "Completa · Ataque em movimento · Pode atacar em qualquer ponto de seu deslocamento."),
    block("","NPC · Médio",0,1,10,[1,1,1,1,1],0,"1d20",["1d20","1d20","1d20"],"","",""),
  ];
})();

// O primeiro dado de um ataque é o teste. Danos adicionais não são multiplicados.
function threatRolls(line, attack) {
  const rolls = [];
  const formulas = line.matchAll(/\b\d{1,2}d(?:100|20|12|10|8|6|4|3|2)(?:[+-]\d+)?\b/gi);
  const [,threshold=20,multiplier=2] = line.match(/\b(1[0-9]|20)\/x([2-5])\b/i) || [];
  for (const match of formulas) {
    const formula=match[0], i=rolls.length;
    if (attack && i===0 && /d20/i.test(formula)) {
      const attempts = Number(line.match(/(?:^|\s)[×x](\d+)/)?.[1] || 1);
      rolls.push({formula,test:true,attack:true,threshold:+threshold,attempts});
    } else {
      // Alguns efeitos causam dano em d20. Só testes escolhem o maior dado.
      const damage = /^ (Energia|Sangue|Morte|Conhecimento|mental|impacto|corte|perfuração|balístico)\b/i.test(line.slice(match.index+formula.length));
      const test = !attack && !damage && /d20[+-]/i.test(formula);
      rolls.push({formula,test});
      if (attack && i===1) rolls.push({formula:formula.replace(/^\d+/,n=>Number(n)*multiplier),critical:true});
    }
  }
  return rolls;
}

function threatSkills(u) {
  const t=u.info, [perception,...senses]=(t["Percepção e sentidos"] || "").split(" · ");
  const sign=u.bonus>0 ? "+" : "";
  const init=(u.dice>0 ? u.dice : "-"+(2-u.dice))+"d20"+(u.bonus ? sign+u.bonus : "");
  const entries=[["Percepção",perception],["Iniciativa",t.Iniciativa==="Manual" ? "—" : init],
    ...["Fortitude","Reflexos","Vontade"].map(name=>[name,t[name]])];
  for (const skill of (t["Perícias"] || "").split(/ · |\n/)) {
    if (!skill) continue;
    const match=skill.match(/^(.+?)\s+(-?\d+d20(?:[+-]\d+)?)$/i);
    entries.push(match ? match.slice(1) : [skill,""]);
  }
  return {entries,senses:senses.join(" · ")};
}
