// Recrie o sprite com "node scripts/lottie-icons.cjs" ao atualizar os JSONs.
const { chromium } = require("playwright");
const fs = require("node:fs");
const dir = "frontend/assets/lotties/";
(async () => {
  const browser = await chromium.launch(fs.existsSync(chromium.executablePath()) ? {} : {channel:"chrome"});
  try {
    const page = await browser.newPage();
    await page.addScriptTag({path:"frontend/js/vendor/lottie-web/lottie_light.min.js"});
    const symbols = [];
    for (const file of fs.readdirSync(dir).filter(name => /^[a-z-]+\.json$/.test(name)).sort()) {
      const data = JSON.parse(fs.readFileSync(dir + file));
      const shapes = await page.evaluate(animationData => {
        const container = document.createElement("div");
        const player = lottie.loadAnimation({animationData,container,renderer:"svg",loop:false,autoplay:false});
        player.goToAndStop(0,true);
        const group = container.querySelector("svg > g");
        group.removeAttribute("clip-path");
        for (const el of group.querySelectorAll("*")) {
          for (const key of ["fill","stroke"]) if (el.getAttribute(key)?.startsWith("rgb")) el.setAttribute(key,"currentColor");
        }
        const markup = group.outerHTML;
        player.destroy();
        return markup;
      },data);
      symbols.push('<symbol id="' + file.split(".")[0] + '" viewBox="0 0 ' + data.w + " " + data.h + '" overflow="visible">' + shapes + '</symbol>');
    }
    fs.writeFileSync(dir + "icons.svg", '<svg xmlns="http://www.w3.org/2000/svg">\n  ' + symbols.join("\n  ") + "\n</svg>\n");
  } finally {
    await browser.close();
  }
})();
