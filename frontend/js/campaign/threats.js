// Livro de regras, pp. 178–179, 202–203 e 284. Empecilho vem do marcador de campanha.
const threatTemplates = (() => {
  function block(name, type, vd, hp, defense, [agi, str, int, pre, vig], bonus, senses, saves, skills, attacks, powers, extra = {}) {
    return { name, agi, dice:agi, bonus, hp, max:hp, enemy:true, info:{
      "Tipo e tamanho":type, VD:String(vd), Defesa:String(defense), FOR:String(str), INT:String(int),
      PRE:String(pre), VIG:String(vig), "Presença perturbadora":"", "Percepção e sentidos":senses,
      Fortitude:saves[0], Reflexos:saves[1], Vontade:saves[2], "Perícias":skills, Deslocamento:"9 m · 6 quadrados",
      "Resistências":"", "Imunidades":"", Vulnerabilidades:"", "Ataques":attacks, "Habilidades e ações":powers,
      "Condições e notas":"", ...extra,
    }};
  }
  const blood = { "Resistências":"Balístico, impacto e perfuração 5 · Sangue 10", Vulnerabilidades:"Morte" };
  const stealth = damage => "Livre · Ataque furtivo · Uma vez na rodada contra alvo flanqueado ou desprevenido, corpo a corpo ou até alcance curto · +" + damage;
  return [
    block("Zumbi de Sangue", "Criatura de Sangue · Médio", 20,45,17,[2,2,0,1,2],5,
      "1d20+10 · Percepção às cegas", ["2d20+5","2d20+5","1d20+5"],"",
      "Padrão · Garras ×2 · Corpo a corpo · 2d20+5 · 1d6+5 corte","",
      {...blood,"Presença perturbadora":"DT 15 · 2d6 mental · Imune a partir de NEX 25%"}),
    block("Zumbi de Sangue Bestial","Criatura de Sangue · Grande",100,200,23,[2,3,0,2,3],15,
      "2d20+10 · Percepção às cegas", ["3d20+10","2d20+5","2d20+5"],"Furtividade 2d20+13",
      "Padrão · Agredir · Mordida de sangue · Corpo a corpo · 3d20+15 · 2d10+5 perfuração\nGarras de sangue ×2 · Corpo a corpo · 3d20+15 · 2d6+5 corte",
      "Furtivo e letal · Contra desprevenido, some 1d20 ao teste e dois dados do mesmo tipo ao dano de cada acerto.\nInstinto predatório · Deslocamento normal sem penalidade em Furtividade.",
      {...blood,Deslocamento:"12 m · 8 quadrados","Presença perturbadora":"DT 20 · 4d6 mental · Imune a partir de NEX 45%"}),
    block("Empecilho","Criatura de Energia · Grande · Enxame",20,50,14,[3,1,2,1,1],10,
      "1d20+5 · Visão no escuro",["1d20+5","3d20+5","1d20"],"","",
      "Enxame · Pode compartilhar espaços. Armas causam metade do dano e áreas causam 50% a mais.\nDesmantelar · Fim do turno. Desarmar cada portador de tecnologia no espaço do enxame com 3d20+7. Se vencer, rouba o equipamento e causa 1d6 ignorando RD. Desarme o enxame para recuperá-lo.",
      {"Presença perturbadora":"DT 14 · 2d6 mental · Imune a partir de NEX 40%",Deslocamento:"12 m · Escalar",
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
