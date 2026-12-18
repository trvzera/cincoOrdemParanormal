// Cada grupo guarda sua última escolha, inclusive entre rolagens de resultados diferentes.
function soundBank(name, variants) {
  const clips = variants.map(({ start = 0, volume = 1 }, index) => {
    const audio = new Audio(`../frontend/assets/sons/${name}-${index + 1}.mp3`);
    audio.preload = "auto";
    audio.volume = volume;
    return { audio, start };
  });
  let last;
  return () => {
    const choices = clips.filter((clip) => clip !== last);
    last = choices[Math.floor(Math.random() * choices.length)] || clips[0];
    return last;
  };
}

// Pule a pausa antes do primeiro impacto em cada gravação.
const nextDice = soundBank("dados", [0.36, 0.46, 0.36, 0.06].map((start) => ({ start })));
const nextResult = {
  20: soundBank("critico", [0.38, 0.5, 0.5, 0.85].map((volume) => ({ volume }))),
  1: soundBank("falha", [0.9, 1, 0.8, 0.55].map((volume) => ({ volume }))),
};
const resultDelayMs = 120;
let activeRoll;

function stopRollSounds() {
  if (!activeRoll) return;
  clearTimeout(activeRoll.timer);
  for (const audio of activeRoll.sounds) audio.pause();
  activeRoll = null;
}

async function playClip(roll, clip) {
  const { audio, start } = clip;
  roll.sounds.push(audio);
  try {
    audio.currentTime = start;
    await audio.play();
  } catch {
    // A reprodução pode ser interrompida por outra rolagem ou bloqueada pelo navegador.
  }
}

async function playRollSounds(kept) {
  stopRollSounds();
  const roll = { sounds: [] };
  activeRoll = roll;
  await playClip(roll, nextDice());
  // O clique seguinte pode ter ocorrido enquanto o navegador carregava o MP3.
  if (roll !== activeRoll || !nextResult[kept]) return;
  roll.timer = setTimeout(() => {
    if (roll === activeRoll) playClip(roll, nextResult[kept]());
  }, resultDelayMs);
}

window.addEventListener("pagehide", stopRollSounds);
