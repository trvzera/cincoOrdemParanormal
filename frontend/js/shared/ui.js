function icon(name) {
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
