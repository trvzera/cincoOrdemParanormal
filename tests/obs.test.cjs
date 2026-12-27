const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = readFileSync(require.resolve("../frontend/js/shared/obs.js"), "utf8");
const layout = runInNewContext(source + "\nobsLayoutAppearance");
const visible = appearance => ["PV", "SAN", "PE"].filter(key => appearance["show" + key]);

test("o retrato automático acompanha a cena ativa e volta para só vida ao encerrar", () => {
  const config = {appearance:{font:"rajdhani", gap:-80, showPV:false, showSAN:true, showPE:false}};
  for (const [kind, expected] of [
    [undefined, ["PV"]], ["Combate", ["PV", "PE"]], ["Investigação", ["SAN", "PE"]],
    ["Interlúdio", ["PV", "SAN", "PE"]], [undefined, ["PV"]], ["Outra", ["PV"]],
  ]) {
    const appearance = layout(config, kind);
    assert.deepEqual(visible(appearance), expected);
    assert.equal(appearance.font, "rajdhani");
    assert.equal(appearance.gap, -80);
  }
  assert.deepEqual(visible(config.appearance), ["SAN"]);
});

test("a troca de cena respeita os modos fixos salvos", () => {
  const config = {layout:"custom", appearance:{showSAN:false,showPE:true}};
  assert.deepEqual(visible(layout(config,"Investigação")), ["PV","PE"]);
  assert.deepEqual(visible(layout({layout:"life"},"Interlúdio")), ["PV"]);
  assert.equal(layout({layout:"complete"},"Combate"), undefined);
});
