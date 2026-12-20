const uiRoot = new URL("../../", document.currentScript.src);
const animatedIcons = {
  "layers-3":"clipboard-solid", flag:"shield", shield:"shield", "book-open":"beer", star:"star",
  archive:"box", box:"box", pin:"thumbstack", settings:"gear", upload:"login", share:"logout-lt",
  download:"download", clone:"clone", copy:"copy", ellipsis:"threedots", "trash-2":"trash",
  plus:"plus", pencil:"pencil", menu:"hamburger", search:"magnifying", magic:"magic", lock:"lock",
  "arrow-left":"arrow", "arrow-right":"arrow",
};
function icon(name) {
  const motion = animatedIcons[name];
  if (motion) {
    const size = motion === "hamburger" ? 1000 : 640;
    const angle = {upload:90,share:-90,"arrow-left":225,"arrow-right":45}[name] || 0;
    return `<svg viewBox="0 0 ${size} ${size}" data-motion="${motion}" aria-hidden="true">
      <g transform="rotate(${angle} ${size/2} ${size/2})"><use width="${size}" height="${size}" href="${uiRoot}assets/lotties/icons.svg#${motion}"></use></g></svg>`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

document.querySelectorAll("[data-icon]").forEach((element) => {
  element.outerHTML = icon(element.dataset.icon);
});

// Mede a opção no próprio seletor. Só a troca de seleção deve deslizar.
function positionPill(group, animate = false) {
  const active = group.querySelector('[aria-pressed="true"], [aria-current="step"]');
  // As medidas de layout não mudam durante a animação de escala do diálogo.
  if (!active || !group.clientWidth) return;
  const x = active.offsetLeft;
  const width = active.offsetWidth;
  group.classList.toggle("glide", animate);
  group.style.setProperty("--pill-x", `${x}px`);
  group.style.setProperty("--pill-width", `${width}px`);
  if (x < group.scrollLeft || x + width > group.scrollLeft + group.clientWidth) {
    group.scrollLeft = x - (group.clientWidth - width) / 2;
  }
}

// As setas percorrem as opções visíveis, inclusive com teclado externo no celular.
function enableSegmentKeys(group) {
  group.addEventListener("keydown", (event) => {
    const buttons = Array.from(group.querySelectorAll("button:enabled")).filter(button => button.getClientRects().length);
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const to = {
      ArrowRight: (index + 1) % buttons.length,
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      Home: 0, End: buttons.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    buttons[to].focus({ preventScroll: true });
    buttons[to].click();
  });
}

// Só anima o painel de destino. Busca, rolagem e digitação não reiniciam a transição.
function revealSection(panel) {
  if (!panel.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const animation of panel.getAnimations()) {
    if (animation.id === "section-in") animation.cancel();
  }
  panel.animate([
    { opacity: .45, filter: "blur(5px)" },
    { opacity: 1, filter: "blur(0)" },
  ], { id: "section-in", duration: 220, easing: "cubic-bezier(.2,.7,.2,1)" });
}

// Mantenha o primeiro quadro até a primeira interação e compartilhe downloads.
function enableMotionIcons() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cache = new Map();
  const instances = new Map();
  let loading;
  function player() {
    return loading ||= new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = new URL("js/vendor/lottie-web/lottie_light.min.js",uiRoot);
      script.onload = () => resolve(window.lottie);
      script.onerror = reject;
      document.head.append(script);
    });
  }
  function activate(control) {
    const svg = control?.querySelector("svg[data-motion]");
    if (!svg || reduced.matches || instances.has(svg)) return;
    const name = svg.dataset.motion;
    if (!cache.has(name)) cache.set(name,fetch(new URL("assets/lotties/" + name + ".json",uiRoot))
      .then(response => response.json()));
    const state = { control, active:false };
    instances.set(svg,state);
    Promise.all([player(),cache.get(name)]).then(([lottie,data]) => {
      if (!svg.isConnected || instances.get(svg) !== state) return;
      const container = document.createElement("div");
      state.animation = lottie.loadAnimation({container, renderer:"svg", loop:false, autoplay:false,
        animationData:structuredClone(data)});
      state.animation.goToAndStop(0,true);
      const layer = container.querySelector("svg > g");
      layer.removeAttribute("clip-path");
      svg.querySelector("g").replaceChildren(layer);
      svg.dataset.ready = "";
      update(state);
    }).catch(() => {
      state.animation?.destroy();
      instances.delete(svg);
    });
  }
  function update(state) {
    const {control,animation} = state;
    if (!animation) return;
    const active = !reduced.matches && (control.hasAttribute("aria-expanded")
      ? control.getAttribute("aria-expanded") === "true"
      : control.matches(":hover,:focus-visible,:has(:focus-visible)"));
    if (active === state.active) return;
    state.active = active;
    if (reduced.matches) return animation.goToAndStop(0,true);
    animation.setDirection(active ? 1 : -1);
    animation.play();
  }
  function refresh() {
    for (const [svg,state] of instances) {
      if (svg.isConnected) update(state);
      else {
        state.animation?.destroy();
        instances.delete(svg);
      }
    }
  }
  for (const type of ["pointerover","pointerout","pointerdown","focusin","focusout"]) {
    document.addEventListener(type,event => {
      const control = event.target.closest("button,a,label,.catalog-reason");
      if (!control || control.contains(event.relatedTarget)) return;
      if (!type.endsWith("out")) activate(control);
      requestAnimationFrame(refresh);
    });
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "attributes" && record.target.getAttribute("aria-expanded") === "true") activate(record.target);
    }
    if (instances.size && records.some(r => r.type === "attributes" || r.removedNodes.length)) refresh();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributeFilter:["aria-expanded"]});
  reduced.addEventListener("change",refresh);
}
enableMotionIcons();
