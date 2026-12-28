// Executa a versão estática em uma origem isolada, sem usar dados do navegador do jogador.
const { chromium, firefox, webkit } = require("playwright");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");

const root = join(__dirname, "..");
const origin = "https://cinco.test";
const sizes = [
  [280,653], [320,480], [375,812,150], [760,1024], [761,1024], [1024,600], [1280,800,150], [3840,2160],
  [320,568], [360,800], [390,844], [430,932], [568,320], [844,390], [500,700],
  [744,1133], [768,1024], [820,1180], [834,1194], [1024,1366], [1024,768],
  [1180,820], [1194,834], [1366,1024], [1090,768], [1091,768], [1280,720],
  [1440,900], [1920,1080], [2560,1440], [640,360], [320,256], [375,667], [932,430], [1133,744], [1366,768], [1280,720,200], [320,568,200],
];
const problems = new Map();
function report(key, size) {
  if (!problems.has(key)) problems.set(key, new Set());
  problems.get(key).add(size);
}
async function local(route) {
  const url = new URL(route.request().url());
  // O WebKit também intercepta as miniaturas criadas localmente por URL.createObjectURL.
  if (url.protocol === "blob:" && url.origin === origin) return route.continue();
  if (url.origin !== origin || !/^\/(index\.html$|pages\/|frontend\/)/.test(url.pathname)) return route.abort();
  await route.fulfill({ path: join(root, url.pathname) });
}

function measure() {
  const scope = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
  const issues = new Set();
  const id = el => el.id || el.classList[0] || el.tagName;
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) issues.add("página");
  for (const group of scope.querySelectorAll(".welcome-actions,.settings-portrait,.profile-exports,.modal-actions,#obs-images")) {
    const buttons = [...group.querySelectorAll(":is(.primary-button,.secondary-button)")].filter(el => el.offsetWidth);
    if (buttons.some(el => el.offsetHeight < 44)) issues.add("alvo pequeno " + id(group));
    if (buttons.some(el => Math.abs(el.offsetWidth-buttons[0].offsetWidth)>1 || Math.abs(el.offsetHeight-buttons[0].offsetHeight)>1)) {
      issues.add("botões desiguais " + id(group));
    }
  }
  const mobileNav = document.querySelector("#sheet-nav");
  if (mobileNav?.matches("[data-combat]") && matchMedia("(max-width: 760px)").matches) {
    const tabs = document.querySelector("#record-tabs").getBoundingClientRect();
    const bottomNav = document.querySelector("#mobile-columns").getBoundingClientRect();
    if (!tabs.height || Math.abs(tabs.bottom - bottomNav.top) > 1) issues.add("abas de combate longe da barra inferior");
    if (Math.abs(bottomNav.bottom - innerHeight) > 1) issues.add("barra inferior fora do rodapé");
  }
  const rollToast = document.querySelector("#roll-toast:not([hidden])");
  if (rollToast && mobileNav && matchMedia("(max-width: 760px)").matches) {
    const result = rollToast.getBoundingClientRect();
    if (result.top < 0 || result.bottom > mobileNav.getBoundingClientRect().top) issues.add("resultado sobreposto à navegação");
    if (result.left < 0 || result.right > innerWidth) issues.add("resultado cortado nas laterais");
  }
  for (const el of [scope, ...scope.querySelectorAll("main,section,form,.segments,.column,.choice,.class-content,.diagram,.step-actions,.sheet-grid,.skill-grid,.resource,.modal-actions,.modal-heading,.metrics,.field,.bottom-nav,#condition-options,#catalog-results,#inventory-results,#skill-scroll,.agent-card,.sheet-bar,.record-title,.profile-fields,.class-info,.section-title,button")]) {
    if (!el.clientWidth || !el.getClientRects().length || el.closest("details:not([open]) > :not(summary)")) continue;
    if (el.matches(".segments") && el.clientHeight < 32) issues.add("navegação " + id(el));
    if (el.scrollWidth > el.clientWidth + 2 && !el.matches(".segments")) issues.add("largura " + id(el));
    if (el.matches(".diagram,.class-content,#skill-scroll,#condition-options,#catalog-results,#inventory-results,.column,#creator > section") && el.clientHeight < 72) issues.add("altura " + id(el));
    if (el.scrollHeight > el.clientHeight + 2 && ["hidden","clip"].includes(getComputedStyle(el).overflowY)) issues.add("corte " + id(el));
  }
  return [...issues];
}

async function run(engine) {
  const type = { chromium, firefox, webkit }[engine];
  const browser = await type.launch(type === chromium && !existsSync(type.executablePath()) ? {channel:"chrome"} : {});
  try {
    const context = await browser.newContext({reducedMotion:"reduce", hasTouch:true, isMobile: engine !== "firefox"});
    await context.route("**/*", local);
    const page = await context.newPage();
    const soundRequests = [];
    page.on("request", request => {
      if (request.url().endsWith(".mp3")) soundRequests.push(request.url());
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", error => report(engine + " JS " + error.message, page.url()));
    const click = selector => page.locator(selector).first().click();
    const seeSection = async index => {
      const mobile = await page.locator("#mobile-profile").isVisible();
      if (mobile && (index === 3 || index === 4)) {
        await click(index === 3 ? "#mobile-inventory" : "#mobile-profile");
        return;
      }
      if (mobile && !await page.locator("#record-tabs").isVisible()) {
        await click("#mobile-columns button:nth-child(3)");
      }
      await click(`#record-tabs button:nth-child(${index + 1})`);
    };
    const go = async path => {
      await page.goto(origin + "/" + path);
      await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    };
    async function inspect(state, column = 1) {
      for (const [width, height, scale = 100] of sizes) {
        await page.setViewportSize({width,height});
        await page.evaluate(({scale,column}) => {
          document.documentElement.style.fontSize = scale + "%";
          const nav = document.querySelector("#mobile-columns");
          if (nav?.clientWidth && !document.querySelector("dialog[open]")) {
            const button = nav.children[column - 1];
            if (!document.querySelectorAll(".column")[column - 1].classList.contains("active-column")) button.click();
          }
          return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        }, {scale,column});
        const size = [width,height,scale].join("x");
        for (const problem of await page.evaluate(measure)) report([engine,state,problem].join(" "),size);
        if (process.env.CAPTURAS && [320,568,820,1091].includes(width)) {
          await page.screenshot({path: join(process.env.CAPTURAS, state + "-" + size + ".png")});
        }
        if (!process.env.SEM_AXE && scale === 100 && [390,820,1091,1440].includes(width)) {
          const violations = await page.evaluate(async () => {
            const results = await axe.run(document, {runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}});
            return results.violations.map(v => [v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary]);
          });
          for (const issue of violations) report([engine,state,"axe",...issue].join(" "),size);
        }
      }
      await page.evaluate(() => document.documentElement.style.fontSize = "");
      await page.setViewportSize({width:390,height:844});
      console.log(engine, state, problems.size);
    }
    async function checkSkipLink(tab) {
      await tab.keyboard.press(engine === "webkit" ? "Alt+Tab" : "Tab");
      assert(await tab.locator(".skip-link:focus").count());
      await tab.keyboard.press("Enter");
      assert(await tab.locator("main:focus").count());
    }
    await go("pages/homebrews.html");
    await inspect("homebrews");
    await go("pages/ficha.html");
    assert(await page.locator("#agent-sheet").isHidden());
    assert.equal(await page.locator('head > script[src$="/rules/descricoes.js"]').count(), 0);
    assert(await page.locator(".lead a").isVisible());
    await go("index.html");
    await inspect("boas-vindas");
    assert(await page.locator("#welcome footer img").evaluate(el => el.naturalWidth && el.clientWidth >= innerWidth * .1));
    await click("#enter-library");
    await go("index.html");
    await checkSkipLink(page);
    await page.locator('[data-filter="Todas"]').press("ArrowRight");
    assert.equal(await page.locator('[data-filter="Combatente"]').getAttribute("aria-pressed"),"true");
    await page.locator('[data-filter="Combatente"]').press("Home");
    await inspect("inicio");
    await click(".mobile-create");
    await page.waitForURL("**/pages/nova-ficha.html");
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    await checkSkipLink(page);
    await inspect("classes");
    await page.locator(".class-info").first().press("Enter");
    await page.locator("#class-dialog .segments button:first-child").press("End");
    assert(await page.locator(".class-content table").isVisible());
    await inspect("progressao-classe");
    await page.keyboard.press("Escape");
    assert(await page.locator(".class-info:focus").count());
    await click('[aria-label="Selecionar Ocultista"]');
    await click("#origins summary");
    await inspect("origens");
    await click("#sources button:nth-child(2)");
    await click("#custom");
    await inspect("origem-propria");
    await page.keyboard.press("Escape");
    await click("#sources button:first-child");
    await click('[aria-label="Selecionar Investigador"]');
    await page.locator('[data-stat="Intelecto"] .stat-toggle').tap();
    await page.locator('[data-stat="Intelecto"] .plus').tap();
    await page.locator('[data-stat="Intelecto"] .minus').tap();
    await inspect("atributos");
    for (const name of ["Força","Agilidade","Agilidade","Intelecto"]) {
      await page.locator('[data-stat="' + name + '"] .stat-toggle').press("ArrowUp");
    }
    await click("#next");
    await page.fill("[name=name]", "Vitória de Albuquerque e Silva");
    await page.fill("[name=appearance]", "Cabelo curto e sobretudo azul");
    await page.fill("[name=personality]", "Observadora e paciente");
    assert.equal(await page.locator(".profile-fields [name=description]").count(),0);
    await inspect("perfil");
    await click("#next");
    await page.waitForSelector("#training-dialog[open]");
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    await inspect("treinamento");
    await click("#manual-setup");
    await page.reload();
    await page.waitForSelector("#record-attributes .stat-value");
    assert.equal(await page.locator("dialog[open]").count(),0);
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem("cinco:agents"))[0].manualSetup));
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    await click("#mobile-columns button:nth-child(2)");
    await click("#finish-setup");
    const count = Number((await page.locator("#skill-count").innerText()).match(/\d+/)[0]);
    for (let i = 0; i < count; i++) await page.locator("#optional-skills label:not([hidden]) input:enabled:not(:checked)").first().check();
    await click("#training-editor .primary-button");
    await page.waitForSelector("#catalog-dialog[open]");
    await click("#manual-rituals");
    assert(await page.locator("#catalog-dialog").isHidden());
    await click("#finish-setup");
    await click('[aria-label="Adicionar Cinerária"]');
    await click('[aria-label="Adicionar Cicatrização"]');
    await click('#catalog-group button[value="Varia"]');
    await click('[aria-label="Escolher Amaldiçoar Arma"]');
    await page.locator(".element-choice button").filter({hasText:"Sangue"}).click();
    await click('[aria-label="Adicionar Amaldiçoar Arma"]');
    await inspect("rituais-iniciais");
    await click("#choice-save");
    await page.waitForSelector("#catalog-dialog",{state:"hidden"});
    await inspect("agente");
    await page.setViewportSize({width:320,height:568});
    await page.evaluate(() => document.documentElement.style.fontSize = "200%");
    await click("#mobile-columns button:nth-child(3)");
    assert(await page.locator("#mobile-columns svg").first().isHidden());
    await page.waitForFunction(() => {
      const nav = document.querySelector("#sheet-nav");
      const area = document.querySelector(".active-column");
      return nav.getBoundingClientRect().top - area.getBoundingClientRect().top >= 150;
    });
    await page.locator("#record-tabs button:first-child").press("End");
    assert(await page.locator("#record-tabs button[aria-pressed=true]").evaluate(tab => {
      const {left, right} = tab.getBoundingClientRect();
      return left >= 0 && right <= innerWidth;
    }));
    await page.evaluate(() => document.documentElement.style.fontSize = "");
    await page.setViewportSize({width:390,height:844});
    await click("#mobile-columns button:first-child");
    assert(await page.locator("#resource-reference").isHidden());
    if (engine === "chromium") {
      await page.emulateMedia({forcedColors:"active"});
      await page.locator("#mobile-columns button:first-child").press("ArrowRight");
      assert(await page.locator("#skill-scroll").isVisible());
      await page.locator("#mobile-columns button:nth-child(2)").press("Home");
      assert(await page.locator("#record-attributes").isVisible());
      await page.emulateMedia({forcedColors:"none"});
    }
    const desktop = await browser.newContext({
      storageState: await context.storageState(), viewport:{width:1440,height:900},
    });
    await desktop.route("**/*", local);
    const mouse = await desktop.newPage();
    mouse.setDefaultTimeout(4500);
    // Mesmo em rede lenta, o diagrama deve mostrar os valores salvos antes dos catálogos.
    let releaseCatalog;
    const catalogReady = new Promise(resolve => { releaseCatalog = resolve; });
    await mouse.route("**/rules/descricoes.js", async route => {
      await catalogReady;
      await local(route);
    });
    await mouse.goto(page.url(), {waitUntil:"commit"});
    const diagram = mouse.locator("#record-attributes .stat-value");
    try {
      await diagram.first().waitFor();
      assert.deepEqual(await diagram.allTextContents(), await page.locator("#record-attributes .stat-value").allTextContents());
      assert(await mouse.locator("#agent-sheet[inert]").count());
    } finally {
      releaseCatalog();
    }
    await mouse.waitForLoadState();
    assert.equal(await mouse.locator("#agent-sheet[inert]").count(),0);
    await checkSkipLink(mouse);
    await mouse.waitForSelector("#skill-rows .skill-row");
    assert.equal(await mouse.locator(".column:visible").count(), 3);
    await mouse.click("#manage-effects");
    await mouse.check('#condition-options input[value="Fatigado"]');
    await mouse.click("#save-effects");
    await mouse.locator(".effect-badge").first().hover();
    await mouse.waitForSelector("#effect-tip");
    await mouse.hover("#effect-tip");
    await mouse.keyboard.press("Escape");
    assert(await mouse.locator("#effect-tip").isHidden());
    await mouse.addStyleTag({content: `* { line-height: 1.5 !important; letter-spacing: .12em !important;
      word-spacing: .16em !important; } p { margin-bottom: 2em !important; }`});
    for (const problem of await mouse.evaluate(measure)) report(engine + " espaçamento " + problem, "1440x900");
    await desktop.close();
    for (const key of ["PV","SAN"]) {
      const max = page.locator(`[data-resource="${key}"] [data-maximum]`);
      const current = page.locator(`[data-resource="${key}"] [data-current]`);
      const old = Number(await max.inputValue());
      const balance = await current.inputValue();
      await max.fill(String(old + 7));
      await max.press("Enter");
      assert.equal(await current.inputValue(), balance);
      await page.reload();
      assert.equal(await max.inputValue(), String(old + 7));
      assert.equal(await current.inputValue(), balance);
      await max.fill(String(old));
      await max.press("Enter");
    }
    await page.addScriptTag({path:require.resolve("axe-core/axe.min.js")});
    await click("#manage-effects");
    await inspect("efeitos");
    await page.locator('#condition-options input[value="Atordoado"]').check();
    await click("#save-effects");
    const badge = page.locator(".effect-badge").first();
    await badge.focus();
    await page.waitForSelector("#effect-tip");
    assert.match(await badge.ariaSnapshot(), /button/);
    assert(await badge.evaluate(el => document.getElementById(el.getAttribute("aria-describedby")).textContent.length > 4));
    const tip = await page.locator("#effect-tip").boundingBox();
    assert(tip.y >= 0 && tip.y + tip.height <= page.viewportSize().height);
    await page.keyboard.press("Escape");
    assert(await page.locator("#effect-tip").isHidden());
    await badge.tap();
    await page.waitForSelector("#effect-tip");
    await page.keyboard.press("Escape");
    await page.locator('[data-resource="PV"] [data-current]').fill("0");
    await page.locator('[data-resource="PV"] [data-current]').press("Enter");
    await click('[data-counter="PV"] button');
    await inspect("morrendo");
    await click('[data-counter="PV"] button:last-child');
    const expectedResources = [];
    for (const key of ["PV","SAN","PE"]) {
      expectedResources.push(await page.locator(`[data-resource="${key}"] [data-current]`).inputValue());
    }
    assert.equal(expectedResources[0],"1");
    await click("#edit-attributes");
    await inspect("editar-atributos");
    await page.keyboard.press("Escape");
    await inspect("pericias",2);
    assert(await page.locator("#resource-reference").isVisible());
    assert.deepEqual(await page.locator("#resource-reference strong").allTextContents(),expectedResources);
    await click("#skill-order");
    assert(await page.locator(".skill-tags").filter({hasText:/\+\d+ = \+\d+ treinamento/}).count());
    await click("#skill-order");
    await click(".skill-name");
    await inspect("pericia");
    assert.deepEqual(soundRequests, []);
    await click("#roll-skill");
    if (engine === "chromium") {
      await page.waitForFunction(() => activeRoll?.sounds[0].audio.currentTime > activeRoll.sounds[0].start);
      assert.match(soundRequests[0], /dados-[1-4]\.mp3$/);
    }
    await page.waitForSelector("#roll-toast .roll-total");
    assert.equal(await page.locator("#roll-feedback").getAttribute("data-result"),null);
    await click("#roll-toast .icon-button");
    await click("#mobile-columns button:nth-child(3)");
    assert(await page.locator("#combat").isVisible());
    await click("#combat-inventory");
    const model = "#item-editor [name=kind]";
    const catalogItem = name => page.getByRole("button", {name:"Adicionar " + name, exact:true});
    const filterInventory = category => page.locator(`#inventory-categories button[value="${category}"]`).press("Enter");
    const pickInventoryItem = async name => {
      await page.fill("#inventory-search", name);
      await catalogItem(name).click();
    };
    await click("#add-item");
    await filterInventory("ranged");
    await page.selectOption("#inventory-proficiency","known");
    assert(await catalogItem("Pistola").isVisible());
    assert.equal(await catalogItem("Fuzil de assalto").count(),0);
    await page.selectOption("#inventory-proficiency","unknown");
    assert(await catalogItem("Fuzil de assalto").isVisible());
    assert.equal(await catalogItem("Pistola").count(),0);
    await inspect("catalogo-inventario",3);
    await pickInventoryItem("Fuzil de assalto");
    await click("#item-editor .primary-button");
    assert.match(await page.locator("#item-editor .save-error").innerText(),/Categoria II/);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.equal(await page.locator("#inventory-search").inputValue(),"Fuzil de assalto");
    await filterInventory("paranormal");
    await page.fill("#inventory-search","");
    assert(await page.locator("#inventory-proficiency").isHidden());
    assert.equal(await page.locator("#inventory-results .catalog-entry").count(),11);
    assert.match(await page.innerText("#inventory-results"),/Faixas da Vidência/);
    await pickInventoryItem("Amarras");
    await page.selectOption('[name="paranormalElement"]',"Morte");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    await filterInventory("ammo");
    assert(await page.locator("#inventory-proficiency").isHidden());
    await page.fill("#inventory-search","balas");
    assert(await catalogItem("Balas curtas").isVisible());
    await filterInventory("armor");
    await page.fill("#inventory-search","protecao");
    await page.selectOption("#inventory-proficiency","unknown");
    assert(await catalogItem("Proteção leve").isVisible());
    await filterInventory("melee");
    await page.selectOption("#inventory-proficiency","known");
    await pickInventoryItem("Faca");
    await page.check("#item-editor [name=equipped]");
    const imageFile = {name:"teste.png",mimeType:"image/png",buffer:Buffer.from(await page.evaluate(() =>
      document.createElement("canvas").toDataURL("image/png").split(",")[1]),"base64")};
    await page.setInputFiles("#item-photo-file",{...imageFile, buffer:Buffer.from("inválido")});
    await page.waitForSelector("#item-photo-error");
    await page.setInputFiles("#item-photo-file",imageFile);
    await page.getByRole("button", { name: "Usar recorte" }).click();
    await page.waitForSelector("#item-photo-button img:not([hidden])");
    await click("#remove-item-photo");
    assert(await page.isHidden("#item-photo-button img"));
    await page.setInputFiles("#item-photo-file",imageFile);
    await page.getByRole("button", { name: "Usar recorte" }).click();
    await page.waitForSelector("#item-photo-button img:not([hidden])");
    await inspect("adicionar-item",3);
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    await seeSection(0);
    assert.match(await page.locator(".attack-preview").innerText(), /^Agilidade · 3d20/);
    assert.match(await page.locator(".attack-setup strong").innerText(),/Luta · Agilidade/);
    await click('.attack-setup button');
    const attackAttribute = page.locator('.weapon-card select[name="attribute"]');
    await attackAttribute.selectOption("Força");
    assert.match(await page.locator(".attack-preview").innerText(), /^Força · 2d20/);
    await attackAttribute.selectOption("Automático");
    await click(".weapon-card summary");
    const damageExtra = page.getByLabel("Extra no dano", {exact:true});
    assert.equal(await damageExtra.inputValue(), "0");
    await damageExtra.fill("3");
    await damageExtra.press("Tab");
    assert.match(await page.locator(".attack-preview").innerText(), /2d4\+6/);
    await inspect("combate",3);
    await click(".combat-actions button:first-child");
    await page.waitForSelector("#roll-toast .roll-total");
    assert.match(await page.locator("#roll-toast").innerText(),/Luta · Agilidade/);
    assert.match(await page.locator("#roll-announcement").textContent(),/Faca.*Luta · Agilidade/);
    await page.getByRole("button",{name:"Fechar resultado"}).focus();
    await inspect("toast-rolagem",3);
    await page.keyboard.press("Escape");
    await page.locator("#roll-toast").waitFor({state:"hidden"});
    await click(".combat-actions button:nth-child(2)");
    assert.match(await page.locator("#roll-toast").innerText(),/1d4/);
    await click("#roll-toast .icon-button");
    await click(".combat-actions button:nth-child(3)");
    assert.match(await page.locator("#roll-toast").innerText(),/2d4/);
    assert.equal(await page.locator("#roll-toast").getAttribute("data-result"),"critical");
    await click("#roll-toast .icon-button");
    await page.evaluate(() => presentRoll({
      title: "Reflexos", result: "failure", label: "Falha automática",
      detail: "O agente está indefeso.", sound: false,
    }));
    assert.match(await page.locator("#roll-announcement").textContent(),/Reflexos.*Falha automática/);
    assert.equal(await page.locator("#roll-toast .dice").count(),0);
    await click("#roll-toast .icon-button");
    await seeSection(1);
    assert.deepEqual(await page.locator("#resource-reference strong").allTextContents(),expectedResources);
    assert.equal(await page.locator("#mobile-columns button:nth-child(3)").getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByRole("navigation", {name:"Seções de combate"}).locator("button:visible").count(),3);
    await inspect("habilidades",3);
    await click("#add-ability");
    await inspect("catalogo",3);
    await page.keyboard.press("Escape");
    await seeSection(2);
    await click("#ritual-supply-heading");
    assert.match(await page.locator("#ritual-supply-heading").innerText(), /2 faltando/);
    await page.getByRole("button", {name:"Adicionar Morte",exact:true}).click();
    assert.equal(await page.locator(model).inputValue(), "Componentes ritualísticos de Morte");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.match(await page.locator("#ritual-supply-list").innerText(), /Morte · no inventário/);
    assert.match(await page.locator("#ritual-supply-heading").innerText(), /1 faltando/);
    await click("#learned-rituals summary");
    await inspect("rituais",3);
    await click("#add-ritual");
    await page.fill("#catalog-search", "Cicatrização");
    await click("#catalog-results summary");
    await inspect("catalogo-rituais",3);
    await page.keyboard.press("Escape");
    await seeSection(3);
    assert.match(await page.locator("#items").innerText(),/Itens paranormais/i);
    await inspect("inventario",3);
    const knife = page.locator("#items li[data-index]").filter({hasText:"Faca"});
    assert(await knife.locator("summary img").evaluate(img => img.naturalWidth === 300));
    await knife.locator("summary").click();
    await knife.getByRole("button",{name:"Editar Faca"}).click();
    const mod = name => page.locator('#item-editor .applied-upgrades [data-name="' + name + '"]');
    const openMods = () => page.locator("#item-panels .add-upgrade:visible").press("Enter");
    const addMod = async (name, cursed = false) => {
      await openMods();
      if (cursed) await click('#upgrade-tabs [value="curses"]');
      await page.locator("#upgrade-results").getByRole("button",{name:"Adicionar " + name, exact:true}).click();
      assert(await mod(name).isVisible());
    };
    const removeMod = async name => {
      if (await mod(name).getAttribute("open") === null) await mod(name).locator("summary").click();
      await mod(name).getByRole("button",{name:"Remover " + name, exact:true}).click();
      assert.equal(await mod(name).count(),0);
    };
    assert.equal(await page.locator("#item-upgrades input[type=checkbox]").count(),0);
    await openMods();
    await page.fill("#upgrade-search","cruel");
    assert(await page.locator("#upgrade-results .upgrade-option p").isVisible());
    assert.match(await page.innerText("#upgrade-results"),/\+2 no dano/);
    assert.equal(await mod("Cruel").count(),0);
    await inspect("catalogo-modificacoes",3);
    await page.keyboard.press("Escape");
    assert(await page.locator("#item-upgrades .add-upgrade:focus").count());
    await addMod("Cruel");
    await openMods();
    assert(await page.getByRole("button",{name:"Já adicionada · Cruel"}).isDisabled());
    await page.keyboard.press("Escape");
    assert.match(await page.locator("#item-budget").innerText(),/Categoria I /);
    assert.equal(await page.textContent("#final-category"),"I");
    await inspect("modificacoes",3);
    await openMods();
    await click('#upgrade-tabs [value="curses"]');
    await page.fill("#upgrade-search","sangue");
    await inspect("catalogo-maldicoes",3);
    await page.getByRole("button",{name:"Adicionar Lancinante",exact:true}).click();
    assert.equal(await page.textContent("#final-category"),"III");
    await click("#item-editor .primary-button");
    assert.match(await page.locator("#item-editor .save-error").innerText(),/50 PP/);
    await inspect("maldicoes",3);
    await removeMod("Lancinante");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.match(await knife.innerText(),/Cruel/);
    await seeSection(0);
    assert.match(await page.locator(".attack-preview").innerText(),/2d4\+8/);
    await seeSection(3);
    await knife.locator("summary").click();
    await knife.getByRole("button",{name:"Editar Faca"}).click();
    assert(await mod("Cruel").isVisible());
    for (const field of ["proficiency","weaponType","grip","baseDamage","secondaryDamage","threat","multiplier","damageType","range","category","size"]) {
      assert(await page.locator("#item-editor [name=" + field + "]").isEditable(),field);
    }
    await page.selectOption("#weapon-base [name=weaponType]", "Fogo");
    assert(await page.locator("#weapon-base [name=ammo]").isVisible());
    await page.selectOption("#weapon-base [name=weaponType]", "Corpo a corpo");
    await page.fill("#weapon-base [name=baseDamage]", "1d6+1");
    await removeMod("Cruel");
    assert.equal(await page.textContent("#final-category"),"0");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    await knife.locator("summary").click();
    assert.match(await knife.innerText(),/1d6/);
    assert(await knife.locator(".entry-actions").evaluate(actions => {
      const bounds = actions.getBoundingClientRect();
      return [...actions.children].every(button => {
        const box = button.getBoundingClientRect();
        return box.top >= bounds.top + 8 && box.bottom <= bounds.bottom - 8 && box.height >= 44;
      });
    }));
    await click('[aria-label="Guardar Faca"]');
    await seeSection(0);
    assert.equal(await page.locator(".weapon-card").count(),0);
    await click("#combat-inventory");
    await click("#add-item");
    await pickInventoryItem("Espada");
    assert(await page.isHidden("#item-photo-button img"));
    await page.check("#item-editor [name=equipped]");
    await click("#item-editor .primary-button");
    await seeSection(0);
    assert.match(await page.locator(".weapon-card .warning").innerText(), /Arma sem proficiência/);
    assert.match(await page.locator(".attack-preview").innerText(), /^Força/);
    assert(await attackAttribute.locator('option[value="Agilidade"]').isDisabled());
    await click(".attack-setup button");
    const agileException = page.getByLabel("Uma regra deste ataque permite usar Agilidade com Luta");
    await agileException.check();
    assert.match(await page.locator(".attack-preview").innerText(), /^Agilidade/);
    await agileException.uncheck();
    await click("#mobile-columns button:first-child");
    await click("#edit-equipment-notes");
    await page.check('#weapon-training input[value="táticas"]');
    await inspect("proficiencias");
    await click("#equipment-editor .primary-button");
    await click("#mobile-columns button:nth-child(3)");
    assert(await page.locator(".weapon-card .warning").isHidden());
    await click("#combat-inventory");
    await click("#add-item");
    await click("#new-custom-item");
    await page.fill('#item-editor [name=item]',"Carga de teste");
    await page.fill('#item-editor [name=size]',"19");
    await click("#item-editor .primary-button");
    assert.match(await page.locator("#item-editor .save-error").innerText(), /20 espaços/);
    await page.fill('#item-editor [name=size]',"8");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.match(await page.locator("#load-note").innerText(),/Sobrecarga/);
    assert.match(await page.locator("#speed").textContent(),/6 m/);
    assert.equal(await page.locator(".skill-tags").filter({hasText:/− ?5 carga ou proteção/}).count(),3);
    await page.locator('#items summary').filter({hasText:"Carga de teste"}).click();
    await click('[aria-label="Remover Carga de teste"]');
    assert.match(await page.locator("#speed").textContent(),/9 m/);
    await page.locator("#items summary").filter({hasText:"Espada"}).click();
    await click('[aria-label="Guardar Espada"]');
    await click("#add-item");
    await pickInventoryItem("Pistola");
    await page.check("#item-editor [name=equipped]");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    await seeSection(0);
    const attackButton = page.getByRole("button", {name:"Tiro · Pistola",exact:true});
    assert(await attackButton.isDisabled());
    await click(".weapon-card .supply-line button");
    assert.equal(await page.locator(model).inputValue(), "Balas curtas");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert(await attackButton.isEnabled());
    for (let i = 0; i < 2; i++) {
      await attackButton.click();
      await click("#roll-toast .icon-button");
    }
    await seeSection(3);
    assert.equal(await page.getByText("Balas curtas", {exact:true}).and(page.locator("#items strong")).count(),1);
    await page.locator('#items summary').filter({hasText:"Balas curtas"}).click();
    await click('[aria-label="Remover Balas curtas"]');
    await seeSection(0);
    assert(await attackButton.isDisabled());
    const butt = page.getByRole("button",{name:"Coronhada · Pistola",exact:true});
    assert(await butt.isHidden());
    await click(".butt-attack summary");
    assert(await butt.isEnabled());
    assert(await page.locator(".attack-setup button").isHidden());
    await butt.click();
    assert.match(await page.innerText("#roll-toast"),/Luta · Força/);
    await click("#roll-toast .icon-button");
    await seeSection(4);
    assert(await page.locator("#record-tabs").isHidden());
    assert.equal(await page.locator("#mobile-profile").getAttribute("aria-pressed"),"true");
    assert.equal(await page.inputValue("#profile-editor [name=appearance]"),"Cabelo curto e sobretudo azul");
    assert.equal(await page.inputValue("#profile-editor [name=personality]"),"Observadora e paciente");
    assert.equal(await page.locator("#profile-editor [name=description]").count(),0);
    await page.fill("#profile-editor [name=personality]","Observadora, paciente e direta");
    await page.setInputFiles("#portrait-file",imageFile);
    await page.getByRole("button", { name: "Usar recorte" }).click();
    await page.waitForSelector("#portrait img");
    await page.fill("#profile-editor [name=notes]","Pista 1\nVoltar à estação");
    await click("#profile-editor button");
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem("cinco:agents"))[0].personality === "Observadora, paciente e direta"));
    await inspect("perfil-na-ficha",3);
    assert.match(await page.locator("#created-at").getAttribute("datetime"), /^\d{4}-\d\d-\d\dT/);
    await click("#open-settings");
    await page.locator("#roll-volume").press("Home");
    assert.match(await page.locator("#roll-volume-value").innerText(), /Silenciado/);
    await inspect("configuracoes");
    await page.locator("#obs-settings").press("Enter");
    await page.waitForSelector("#obs-dialog[open]");
    await inspect("configuracoes-obs");
    await page.selectOption("#obs-config [name=layout]","custom");
    await inspect("personalizar-obs");
    await page.keyboard.press("Escape");
    assert(await page.locator("#obs-settings:focus").count());
    await page.keyboard.press("Escape");
    await click("#open-settings");
    assert.equal(await page.locator("#roll-volume").inputValue(),"0");
    await page.locator("#roll-volume").press("End");
    await page.keyboard.press("Escape");

    await seeSection(3);
    const limitII = page.getByLabel("Limite da categoria II",{exact:true});
    const limitI = page.getByLabel("Limite da categoria I",{exact:true});
    const baseI = await limitI.inputValue();
    await limitI.fill("0");
    await limitI.press("Tab");
    assert(await limitII.evaluate(el => el === document.activeElement));
    await limitI.fill("");
    await limitI.press("Enter");
    assert.equal(await limitI.inputValue(),baseI);
    await limitII.fill("1");
    await limitII.press("Enter");
    assert.equal(await limitII.inputValue(),"1");
    await inspect("limites-de-itens",3);
    await click("#add-item");
    await pickInventoryItem("Fuzil de assalto");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    await page.locator('#items summary').filter({hasText:"Fuzil de assalto"}).click();
    assert(await page.locator('[aria-label="Remover Fuzil de assalto"]').isVisible());
    await click('[aria-label="Remover Fuzil de assalto"]');

    await click("#mobile-columns button:first-child");
    await page.locator('[data-resource="PV"] [data-current]').fill("12");
    await page.locator('[data-resource="PV"] [data-current]').press("Enter");
    await click("#edit-equipment-notes");
    await click("#add-resistance");
    await page.locator("#typed-resistances select").nth(0).selectOption("Corte");
    await page.locator("#typed-resistances input").nth(0).fill("2");
    await click("#add-resistance");
    await page.locator("#typed-resistances select").nth(1).selectOption("Fogo");
    await page.locator("#typed-resistances input").nth(1).fill("3");
    await click("#add-vulnerability");
    await page.locator("#typed-vulnerabilities select").selectOption("Energia");
    await click("#equipment-editor .primary-button");

    await seeSection(0);
    await click("#combat .receive-damage");
    assert(await page.locator("#add-damage").isDisabled());
    await page.locator("#damage-rows select").nth(0).selectOption("Corte");
    await page.locator("#damage-rows input").nth(0).fill("6");
    await click("#add-damage");
    assert(await page.locator("#damage-editor button[type=submit]").isDisabled());
    await page.locator("#damage-rows select").nth(1).selectOption("Fogo");
    await page.locator("#damage-rows input").nth(1).fill("5");
    assert.match(await page.locator("#damage-summary").innerText(), /11 de dano · 5 absorvido · 6 aplicado · PV 12 → 6/);
    await inspect("receber-dano",3);
    await click("#damage-editor .primary-button");
    await page.waitForSelector("#damage-dialog",{state:"hidden"});
    assert.equal(await page.locator("#reference-PV").textContent(),"6");
    await click("#mobile-columns button:first-child");
    await seeSection(3);
    await page.fill("#prestige","200");
    await page.locator("#prestige").press("Enter");
    await click("#add-item");
    await pickInventoryItem("Proteção pesada");
    await page.check("#item-editor [name=equipped]");
    await addMod("Antibombas");
    await addMod("Blindada");
    assert.match(await page.locator("#item-preview").innerText(),/RD 5/);
    assert.match(await page.locator("#item-budget").innerText(),/Categoria IV .*6 esp/);
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.match(await page.locator("#equipment-summary").textContent(),/Balístico 5/);
    await seeSection(0);
    await click("#combat .receive-damage");
    await page.selectOption("#damage-rows select","Corte");
    await page.fill("#damage-rows input","9");
    assert.match(await page.locator("#damage-summary").innerText(),/5 absorvido · 4 aplicado/);
    await page.keyboard.press("Escape");
    await seeSection(3);
    await page.locator("#items summary").filter({hasText:"Proteção pesada"}).click();
    await click('[aria-label="Guardar Proteção pesada"]');
    assert.doesNotMatch(await page.locator("#equipment-summary").textContent(),/Balístico 5/);
    await click("#add-item");
    await pickInventoryItem("Vestimenta");
    await page.selectOption("#item-editor [name=accessorySkill]","Fortitude");
    await page.check("#item-editor [name=equipped]");
    await addMod("Aprimorado");
    await addMod("Proteção Elemental",true);
    await page.selectOption('[data-name="Proteção Elemental"] select',"Energia");
    await click("#item-editor .primary-button");
    await page.waitForSelector("#item-dialog",{state:"hidden"});
    assert.match(await page.locator("#equipment-summary").textContent(),/Energia 10/);
    const fortitude = page.locator(".skill-row").filter({has:page.locator(".skill-name").filter({hasText:/^Fortitude/})});
    assert.match(await fortitude.locator(".skill-tags").textContent(),/\+5 = \+5 Vestimenta/);
    assert.equal(await fortitude.locator('input[aria-label="Bônus extra de Fortitude"]').inputValue(),"5");
    await page.locator("#items summary").filter({hasText:"Vestimenta"}).click();
    await click('[aria-label="Guardar Vestimenta"]');
    assert.doesNotMatch(await page.locator("#equipment-summary").textContent(),/Energia 10/);
    await click("#mobile-columns button:first-child");
    await page.selectOption("#edit-nex","20");
    await click("#start-progress");
    await inspect("nex");
    await page.keyboard.press("Escape");
    await go("index.html");
    await page.waitForSelector(".card-options");
    await inspect("biblioteca");
    await click('[data-view="list"]');
    await inspect("lista");
    await click(".card-options");
    await page.keyboard.press("Escape");
    assert(await page.locator("#card-menu").isHidden());
    await click(".card-options");
    await click('[data-action="share"]');
    await inspect("compartilhar");
    const downloading = page.waitForEvent("download");
    await click("#download-agent");
    const download = await downloading;
    const filename = await download.path();
    await page.keyboard.press("Escape");
    const restored = await browser.newContext({reducedMotion:"reduce", viewport:{width:390,height:844}});
    await restored.route("**/*", local);
    const library = await restored.newPage();
    library.setDefaultTimeout(4500);
    await library.goto(origin + "/index.html#fichas");
    await library.click("#transfer");
    await library.setInputFiles("#import-file", {name:"teste.json",mimeType:"application/json",buffer:Buffer.from("{}")});
    await library.waitForSelector("#import-preview:not(:empty)");
    assert(await library.isDisabled("#confirm-import"));
    await library.setInputFiles("#import-file",filename);
    await library.click("#confirm-import");
    await library.click(".agent-info");
    await library.waitForSelector("#record-attributes .stat-value");
    const savedAgent = tab => tab.evaluate(() => JSON.parse(localStorage.getItem("cinco:agents"))[0]);
    const saved = await savedAgent(page);
    const recovered = await savedAgent(library);
    assert(await library.locator("#items summary img").evaluate(img => img.naturalWidth === 300));
    assert(await library.locator("#portrait img").evaluate(img => img.naturalWidth === 150));
    assert.equal(await library.inputValue("#profile-editor [name=notes]"),"Pista 1\nVoltar à estação");
    assert.notEqual(saved.id,recovered.id);
    assert.deepEqual({...recovered, id:saved.id}, saved);
    await restored.close();
    await click("#transfer");
    await page.setInputFiles("#import-file",filename);
    await page.waitForSelector("#confirm-import:enabled");
    await inspect("transferir");
    await page.keyboard.press("Escape");
    await click(".card-options");
    await click('[data-action="delete"]');
    await inspect("excluir");
    await page.keyboard.press("Escape");

    // Cenário independente de patente alta, sem depender da ficha do fluxo de criação.
    await page.evaluate(() => localStorage.setItem("cinco:agents",JSON.stringify([{
      id:"modtest", name:"Teste de equipamento", nex:25, className:"Combatente",
      origin:"Investigador", prestige:200, initialSetupPending:false, favoriteRitual:"Morte/Cicatrização",
      addedAbilities:[{name:"Ritual Predileto"}], rituals:["Cicatrização",
        {id:"faisca",name:"Faísca",element:"Energia",circle:"1",custom:{outcome:"Dano",damageType:"Energia",formula:"2d6"}}],
      attributes:{Força:3, Agilidade:2, Intelecto:2, Presença:2, Vigor:2}, inventory:[],
    }])));
    await go("pages/ficha.html?id=modtest");
    assert(await page.locator(".agent-header").evaluate(header => {
      const children = [...header.children].filter(item => item.getClientRects().length);
      const start = header.getBoundingClientRect().left + parseFloat(getComputedStyle(header).paddingLeft);
      const first = children[0].getBoundingClientRect();
      return Math.abs(first.left - start) < 1 && children[1].getBoundingClientRect().left - first.right < 24;
    }));
    await seeSection(1);
    await page.locator("#powers summary").filter({hasText:"Ritual Predileto"}).click();
    await page.getByRole("button",{name:"Editar Ritual Predileto",exact:true}).click();
    const chosenRitual = page.locator("#entry-linked-choices select");
    assert.equal(await chosenRitual.inputValue(),"Morte/Cicatrização");
    await chosenRitual.selectOption("faisca");
    await page.locator("#entry-editor").getByRole("button",{name:"Cancelar",exact:true}).click();
    assert.equal((await savedAgent(page)).favoriteRitual,"Morte/Cicatrização");
    await page.getByRole("button",{name:"Editar Ritual Predileto",exact:true}).click();
    await chosenRitual.selectOption("faisca");
    await page.locator("#entry-editor .primary-button").click();
    await page.waitForSelector("#entry-dialog",{state:"hidden"});
    assert.equal((await savedAgent(page)).favoriteRitual,"faisca");
    const saveItem = async () => {
      await click("#item-editor .primary-button");
      await page.waitForSelector("#item-dialog",{state:"hidden"});
    };
    const addModel = async name => {
      await seeSection(3);
      await click("#add-item");
      await pickInventoryItem(name);
    };
    await addModel("Pistola");
    await page.check('#item-editor [name=equipped]');
    await addMod("Calibre Grosso");
    await addMod("Energética",true);
    await saveItem();
    await seeSection(0);
    await click(".supply-line button");
    assert(await page.isChecked('[name=thickAmmo]'));
    await addMod("Explosiva");
    await saveItem();
    assert.match(await page.innerText(".attack-preview"),/4d12\+2d6/);
    await addModel("Balas curtas");
    await page.check('[name=thickAmmo]');
    await addMod("Dum Dum");
    await saveItem();
    await seeSection(0);
    await page.selectOption(".supply-line select","1");
    assert.match(await page.innerText(".attack-preview"),/6d12/);
    await page.getByLabel(/Energética · 2 PE/).check();
    const effort = Number(await page.textContent('#reference-PE'));
    const sanity = Number(await page.textContent('#reference-SAN'));
    await click(".combat-actions .primary-button");
    assert.equal(Number(await page.textContent('#reference-PE')),effort - 2);
    await click("#roll-toast .secondary-button");
    assert.equal(Number(await page.textContent('#reference-SAN')),sanity - 2);
    await seeSection(3);
    await page.locator("#items summary").filter({hasText:"Pistola"}).click();
    await click('[aria-label="Guardar Pistola"]');
    await addModel("Faca");
    await page.check('#item-editor [name=equipped]');
    await addMod("Ritualística",true);
    await saveItem();
    await seeSection(0);
    await click(".weapon-card summary");
    await click(".weapon-card details button");
    assert.match(await page.textContent("#cast-preview"),/Faltam/);
    await page.keyboard.press("Escape");
    await click("#open-settings");
    await page.check("#ignore-supplies");
    await page.keyboard.press("Escape");
    await click(".weapon-card summary");
    await click(".weapon-card details button");
    await page.selectOption('#casting [name=sanity]',"table");
    await click("#cast-confirm");
    await click("#roll-toast .icon-button");
    assert.match(await page.innerText(".weapon-card summary"),/Cicatrização/);
    await page.reload();
    await seeSection(0);
    assert.match(await page.innerText(".weapon-card summary"),/Cicatrização/);
    await click(".weapon-card summary");
    await click(".weapon-card details button");
    assert.match(await page.innerText(".weapon-card summary"),/vazia/);
    assert.match(await page.innerText("#roll-toast"),/3d8/);
    await click("#roll-toast .icon-button");
    await addModel("Utensílio");
    await page.selectOption('[name=accessorySkill]','Percepção');
    await page.check('#item-editor [name=equipped]');
    await addMod("Conjuração",true);
    await page.selectOption('[data-name="Conjuração"] select',"Cicatrização");
    await saveItem();
    await seeSection(2);
    assert.match(await page.innerText("#item-rituals"),/Cicatrização/);
    assert.equal(await page.locator("#rituals .use-ability").count(),0);
    await seeSection(3);
    await page.locator("#items summary").filter({hasText:"Utensílio"}).click();
    await page.getByRole("button",{name:"Editar Utensílio",exact:true}).click();
    await click('[data-name="Conjuração"] summary');
    const conjuration = page.locator('[data-name="Conjuração"] select');
    await conjuration.selectOption({label:"Faísca · Homebrew"});
    await saveItem();
    await seeSection(2);
    await click("#item-rituals summary");
    await page.getByRole("button",{name:"Usar Faísca com Utensílio",exact:true}).click();
    assert.match(await page.innerText("#cast-result-summary"),/Dano · Energia · 2d6/);
    assert.match(await page.innerText("#cast-preview"),/Ritual Predileto · Conjuração/);
    assert(await page.locator("#cast-outcome").isHidden());
    await click("#cast-edit-use");
    await page.fill('#casting [name=formula]',"12");
    await click("#cast-edit-use");
    assert.match(await page.innerText("#cast-result-summary"),/Dano · Energia · 12/);
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      const fighter = {id:"favorita", name:"Aniquilador", nex:40, className:"Combatente", origin:"Investigador",
        attributes:{Força:3,Agilidade:1,Intelecto:2,Presença:2,Vigor:2}, prestige:200, initialSetupPending:false,
        addedAbilities:["A Favorita","Técnica Secreta"].map(name => ({name,category:"Aniquilador",nex:10})),
        inventory:["Fuzil de precisão","Fuzil de assalto","Lança"].map(model => ({...equipmentModels.get(model),model,equipped:true}))};
      localStorage.setItem("cinco:agents",JSON.stringify([fighter]));
    });
    await go("pages/ficha.html?id=favorita");
    await page.waitForSelector("#record-attributes .stat-value");
    await seeSection(1);
    await page.locator("#powers summary").filter({hasText:"A Favorita"}).click();
    await page.selectOption(".favorite-choice select","0");
    await seeSection(3);
    assert.match(await page.innerText('#items [data-index="0"] summary'),/Cat. I ·/);
    assert.match(await page.innerText('#items [data-index="0"] summary'),/A Favorita · −I\b/);
    assert.match(await page.innerText('#items [data-index="0"] summary'),/Técnica Secreta · redução total de II/);
    await seeSection(1);
    await page.selectOption(".favorite-choice select","1");
    await page.reload();
    await page.waitForSelector("#record-attributes .stat-value");
    await seeSection(3);
    assert.match(await page.innerText('#items [data-index="0"] summary'),/Cat. III ·/);
    assert.match(await page.innerText('#items [data-index="1"] summary'),/Cat. 0 ·/);
    await seeSection(0);
    assert.equal(await page.locator(".weapon-card").count(),3);
    await page.getByRole("button",{name:"Arremesso · Lança",exact:true}).click();
    assert.match(await page.innerText("#roll-toast"),/Pontaria · Agilidade/);
    await click("#roll-toast .icon-button");
    await page.evaluate(() => {
      const agent = {id:"usar", name:"Teste de uso", nex:5, className:"Combatente", origin:"Investigador",
        attributes:{Força:2,Agilidade:1,Intelecto:2,Presença:2,Vigor:2}, current:{PE:4}, initialSetupPending:false,
        abilities:["Ataque Especial","Faro para Pistas"], trainedSkills:["Investigação"],
        inventory:[{kind:"weapon",model:"Faca",name:"Faca",size:1,equipped:true,category:0,type:"Corpo a corpo",
          damage:"1d4",damageType:"Corte",proficiency:"simples",threat:19,multiplier:2}]};
      localStorage.removeItem("cinco:sheet-unrestricted");
      localStorage.setItem("cinco:agents",JSON.stringify([agent]));
    });
    await go("pages/ficha.html?id=usar");
    await seeSection(1);
    await page.locator("#powers summary").filter({hasText:"Ataque Especial"}).click();
    const use = name => page.getByRole("button",{name:"Usar " + name,exact:true}).click();
    await use("Ataque Especial");
    await page.selectOption('#use-options select[name="split"]',"0");
    await inspect("usar-habilidade",3);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#reference-PE").textContent(),"4");
    await use("Ataque Especial");
    await page.selectOption('#use-options select[name="split"]',"0");
    await page.getByLabel("Ajuste de ataque da mesa").fill("-1");
    await page.getByLabel("Ajuste de dano da mesa").fill("3");
    await click("#use-confirm");
    assert.equal(await page.locator("#reference-PE").textContent(),"2");
    assert.match(await page.locator("#roll-announcement").innerText(),/Faca.*Ataque Especial/);
    assert.match(await page.locator("#ability-result").innerText(),/Ajuste da mesa · −1 no ataque · \+3 no dano/);
    await click("#roll-toast .icon-button");
    await click("#ability-result .secondary-button");
    assert.match(await page.locator("#roll-toast").innerText(),/1d4\+10/);
    await click("#roll-toast .icon-button");
    await click(".undo-effort");
    assert.equal(await page.locator("#reference-PE").textContent(),"4");
    await page.locator("#powers summary").filter({hasText:"Faro para Pistas"}).click();
    await use("Faro para Pistas");
    assert.deepEqual(await page.locator('#use-options [name="test"] option').allTextContents(), ["Investigação","Percepção"]);
    assert.equal(await page.locator('input[name=spent],input[name=reduction],input[name=discount]').count(),0);
    await page.selectOption('#use-options [name="test"]',"Investigação");
    await page.getByLabel("Ajuste de teste da mesa").fill("2");
    await click("#use-confirm");
    assert.match(await page.locator("#roll-announcement").innerText(),/Faro para Pistas.*\+5/);
    assert.match(await page.locator("#ability-result").innerText(),/Ajuste da mesa · \+2 no teste/);
    await page.reload();
    await page.waitForSelector("#record-attributes .stat-value");
    assert.equal(await page.locator("#reference-PE").textContent(),"3");
    await page.selectOption("#edit-nex","40");
    await click("#start-progress");
    await click('[data-step="track"]');
    await click('[aria-label="Adicionar Técnica Letal"]');
    await click("#choice-save");
    await page.waitForSelector("#progress-dialog[open]");
    const learnedLevels = () => page.evaluate(() => JSON.parse(localStorage.getItem("cinco:agents"))[0].addedAbilities.map(a => a.learnedNex));
    assert.deepEqual(await learnedLevels(),[10,40]);
    await page.keyboard.press("Escape");
    await click("#skip-progress");
    await page.selectOption("#edit-nex","99");
    await page.waitForSelector("#start-progress");
    assert.deepEqual(await learnedLevels(),[10,40,65,99]);
    await page.reload();
    await seeSection(1);
    assert.match(await page.textContent("#powers"),/Potência Máxima/);
    {
      await page.evaluate(() => {
        const sheet = { id:"afinidade", name:"João Lúcia", className:"Ocultista", origin:"Investigador",
          attributes:{Força:2,Agilidade:1,Intelecto:3,Presença:2,Vigor:1}, nex:45, current:{PE:30},
          rituals:["Decadência","Sangue/Amaldiçoar Arma","Arma Atroz"], initialSetupPending:false,
          inventory:[{kind:"weapon",model:"Faca",name:"Faca",size:1,equipped:true,category:0,type:"Corpo a corpo",
            damage:"1d4",damageType:"Corte",proficiency:"simples",threat:19,multiplier:2}] };
        localStorage.clear();
        localStorage.setItem("cinco:agents", JSON.stringify([sheet]));
      });
      await go("pages/ficha.html?id=afinidade");
      await page.waitForSelector("#edit-nex:enabled");
      assert(await page.locator("#affinity").isHidden());
      await page.selectOption("#edit-nex","50");
      await page.waitForSelector("#affinity");
      assert(await page.locator("#elements").isHidden());
      await click("#start-progress");
      await page.getByText("Escolher elemento ›").click();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await click("#skip-progress");
      await click("#affinity");
      assert.equal(await page.evaluate(() => document.activeElement.id),"elements-title");
      await click('.sigil[data-affinity="Sangue"]');
      await inspect("afinidade");
      await click("#bind-element");
      await go("pages/ficha.html?id=afinidade");
      await page.waitForSelector('body[data-affinity="Sangue"]');
      await inspect("agente-sangue");
      assert.match(await page.textContent("#equipment-summary"),/Sangue \+2d20/);
      assert.match(await page.textContent("#equipment-summary"),/Morte −2d20/);
      await page.setViewportSize({width:390,height:844});
      await click("#mobile-columns button:nth-child(2)");
      for (const [element,dice] of [["Sangue",4],["Morte",2]]) {
        await page.locator(".skill-name").filter({hasText:"Vontade"}).click();
        await page.selectOption("#test-element",element);
        await click("#roll-skill");
        assert.equal(await page.locator("#roll-toast .dice > *").count(),dice);
        assert.match(await page.innerText("#roll-toast"),new RegExp("Efeito de " + element));
        await click("#roll-toast .icon-button");
      }
      await seeSection(2);
      const savedAgent = () => page.evaluate(() => JSON.parse(localStorage.getItem("cinco:agents"))[0]);
      const cast = async name => {
        const card = page.locator("#learned-rituals details").filter({has:page.locator("summary",{hasText:name})});
        if (!await card.evaluate(el => el.open)) await card.locator("summary").click();
        await card.locator(".use-ritual").click();
      };
      await cast("Decadência");
      assert.match(await page.textContent("#cast-preview"),/Faltam/);
      await page.keyboard.press("Escape");
      await cast("Amaldiçoar Arma");
      await page.selectOption('#casting [name=tier]',"2");
      assert.match(await page.textContent("#cast-preview"),/3º círculo/);
      await page.selectOption('#casting [name=tier]',"1");
      await page.selectOption('#casting [name=sanity]',"table");
      await inspect("conjurar",3);
      const before = (await savedAgent()).current.PE;
      await click("#cast-confirm");
      assert.equal((await savedAgent()).current.PE,before - 3);
      assert.equal((await savedAgent()).inventory[0].weaponRitual.count,2);
      await page.keyboard.press("Control+z");
      await page.waitForFunction(() => !agent.inventory[0].weaponRitual);
      assert.equal((await savedAgent()).current.PE,before);
      await page.keyboard.press("Meta+Shift+z");
      await page.waitForFunction(() => agent.inventory[0].weaponRitual?.count === 2);
      await seeSection(0);
      assert.match(await page.innerText(".weapon-card"),/2d6/);
      await click("#open-settings");
      await page.check("#ignore-supplies");
      await page.keyboard.press("Escape");
      await go("pages/ficha.html?id=afinidade");
      await seeSection(2);
      await cast("Decadência");
      assert(await page.locator("#cast-confirm").isDisabled());
      await page.selectOption('#casting [name=sanity]',"site");
      await page.evaluate(() => { window.diceSounds = 0; playRollSounds = () => window.diceSounds++; });
      await click("#cast-confirm");
      assert.equal(await page.evaluate(() => window.diceSounds),1);
      assert.match(await page.innerText("#roll-toast"),/DT 16/);
      assert.match(await page.innerText("#roll-toast"),/2d8/);
      assert.equal((await savedAgent()).current.PE,before - 4);
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of process.argv.slice(2).length ? process.argv.slice(2) : ["chromium"]) await run(engine);
})().catch(error => {console.error(error);process.exitCode = 1;}).finally(() => {
  for (const [problem,sizes] of problems) console.error(problem, [...sizes].join(","));
  if (problems.size) process.exitCode = 1;
});
