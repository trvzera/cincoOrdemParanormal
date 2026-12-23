const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {runInNewContext} = require("node:vm");
const code = ["calculos", "uso-habilidades"]
  .map(name => readFileSync(require.resolve("../frontend/js/rules/" + name + ".js"),"utf8")).join("\n");
const {abilityPayment, abilityOptions, abilityPrice} = runInNewContext(code + "\n({abilityPayment, abilityOptions, abilityPrice})");
const payment = overrides => abilityPayment({
  base:2, minimum:2, balance:4, spent:0, limit:1, surcharge:0, reduction:0, free:false, ...overrides
});

test("exceção do custo mínimo não libera aprimoramentos nem uso sem saldo", () => {
  assert.deepEqual({...payment()},{cost:2, after:2, exception:true});
  assert.match(payment({base:3}).error,/Limite/);
  assert.match(payment({spent:1}).error,/Limite/);
  assert.match(payment({balance:1}).error,/insuficientes/);
  assert.equal(payment({balance:2}).after,0);
  assert.equal(payment({base:3, free:true}).after,1);
});
test("Alquebrado e reduções são aplicados uma vez e o custo pago tem piso de 1", () => {
  assert.equal(payment({surcharge:1}).cost,3);
  assert.equal(payment({surcharge:1,reduction:1}).cost,2);
  assert.equal(payment({reduction:9}).cost,1);
  assert.equal(payment({base:0,minimum:0}).cost,0);
  for(const value of [NaN,-1,0.1,Infinity]) assert(payment({base:value}).error);
  assert.equal(abilityPrice("3 PE"),3);
  assert.equal(abilityPrice("+2"),2);
  assert.equal(abilityPrice("2 a 5"),null);
});
test("os patamares de Ataque Especial e Perito acompanham o NEX", () => {
  for (const [level,i] of [[5,0],[20,0],[25,1],[55,2],[85,3],[99,3]]) {
    const attack = abilityOptions("Ataque Especial",level);
    assert.equal(attack.length, i+1);
    assert.equal(attack.at(-1).cost,2+i);
    assert.equal(attack.at(-1).bonus,5*(i+1));
    assert.equal(abilityOptions("Perito",level).at(-1).faces,6+i*2);
  }
  assert.equal(abilityOptions("Estrategista",20,3).length,3);
  assert.equal(abilityOptions("Improvisar",30).at(-1).cost,10);
  assert.equal(abilityOptions("Discurso Motivador",60).length,1);
  assert.equal(abilityOptions("Engenhosidade",75).at(-1).cost,6);
});

test("bônus editado preserva a progressão e os custos de Ataque Especial e Perito", () => {
  const attack = abilityOptions("Ataque Especial",55,0,"+3 / +6 / +9 / +12").at(-1);
  assert.equal(attack.bonus,9);
  assert.equal(attack.cost,4);
  const tests = abilityOptions("Perito",25,0,"1d10 / 4 / 1d12 / 1d20");
  assert.equal(tests[0].faces,10);
  assert.equal(tests[1].bonus,4);
  assert.equal(abilityOptions("Ataque Especial",5,0,"-100").at(0).bonus,5);
});
