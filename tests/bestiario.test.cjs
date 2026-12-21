const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = ["bestiary","threats"].map(file =>
  fs.readFileSync("frontend/js/campaign/"+file+".js","utf8")).join("\n");
const { bestiary, threatTemplates, threatRolls, threatSkills } = vm.runInNewContext(
  source+"\n({ bestiary, threatTemplates, threatRolls, threatSkills })");
const model = name => threatTemplates.find(u=>u.name===name);

test("as 49 fichas do livro têm identificadores distintos e dados compatíveis com a mesa", () => {
  assert.equal(bestiary.length,49);
  assert.equal(new Set(bestiary.map(m=>m.page)).size,49);
  assert.equal(new Set(bestiary.map(m=>m.name)).size,49);
  for (const element of ["Sangue","Morte","Conhecimento","Energia"]) {
    const group=bestiary.filter(m=>m.element===element);
    assert.equal(group.length,12);
    assert.equal(group.filter(m=>m.type.startsWith("Relíquia")).length,1);
  }
  assert.equal(model("Degolificada").info.Elemento,"Medo");
  assert.equal(model("Empecilho").hp,50);
  for (const m of bestiary) {
    const u=model(m.name);
    assert.equal(u.hp,u.max);
    assert(u.hp>0 && u.info.Descrição && u.info["Presença perturbadora"],m.name);
    assert(m.attacks.length || m.powers.length,m.name);
    assert.equal(m.attributes.length,5);
    assert.equal(u.info["Página"],String(m.page));
    assert(Object.values(u.info).every(v=>typeof v==="string" && v.length<=8000));
    for (const [,formula] of threatSkills(u).entries) {
      assert.match(formula,/^(?:—|-?\d+d20([+-]\d+)?)$/,m.name);
    }
    for (const attack of m.attacks) {
      const [hit,damage,critical]=threatRolls(attack,true);
      assert(hit.attack && hit.test,attack);
      assert(!damage.test && critical.critical,attack);
    }
  }
});

test("Diabo usa crítico triplo e múltiplos ataques sem multiplicar o bônus de dano",()=>{
  const u=model("O Diabo");
  assert.equal(u.hp,1666);
  assert.equal(u.info.Defesa,"66");
  assert.equal(threatSkills(u).entries[1][1],"6d20+35");
  const [hit,damage,critical]=threatRolls(u.info.Ataques.split("\n")[0],true);
  assert.equal(hit.attempts,2);
  assert.equal(hit.threshold,20);
  assert.equal(damage.formula,"2d10+50");
  assert.equal(critical.formula,"6d10+50");
  assert.equal(threatRolls(model("Ciborgue").info.Ataques.split("\n")[0],true)[0].threshold,18);
});

test("habilidades separam testes, dados de duração e dano em d20",()=>{
  assert.equal(threatRolls("Agarrão com 4d20+10",false)[0].test,true);
  assert.equal(threatRolls("Raio de 4d20+20 Energia",false)[0].test,false);
  assert.equal(threatRolls("Envelhece 3d20 anos",false)[0].test,false);
  assert.equal(threatRolls("Retorna em 1d3 rodadas",false)[0].formula,"1d3");
  assert.equal(threatSkills(model("Anárquico")).entries[0][1],"-2d20");
  assert.equal(threatSkills(model("Anomalia")).entries[1][1],"—");
});
