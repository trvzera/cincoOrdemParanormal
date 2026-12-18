// Cada grupo guarda sua última escolha, inclusive entre rolagens de resultados diferentes.
function soundBank(name, variants) {
  const clips = variants.map(({ start = 0, volume = 1 }, index) => {
    const audio = new Audio(`../frontend/assets/sons/${name}-${index + 1}.mp3`);
    audio.preload = "auto";
    return { audio, start, volume };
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
const rollVolumeKey = "cinco:roll-volume";
const resultDelayMs = 120;
let rollMixer;

function getRollVolume() {
  try {
    const stored = localStorage.getItem(rollVolumeKey);
    if (stored === null) return 100;
    const value = Number(stored);
    return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 100;
  } catch {
    return 100;
  }
}

function applyRollVolume(volume) {
  if (rollMixer) rollMixer.gain.gain.value = volume / 100;
  for (const clip of activeRoll?.sounds || []) {
    if (!clip.gain) clip.audio.volume = clip.volume * volume / 100;
  }
  if (volume === 0) stopRollSounds();
}

function connectRollClip(clip) {
  const AudioMixer = window.AudioContext || window.webkitAudioContext;
  if (!AudioMixer || clip.gain) return;
  try {
    if (!rollMixer) {
      const context = new AudioMixer();
      const gain = context.createGain();
      gain.gain.value = getRollVolume() / 100;
      gain.connect(context.destination);
      rollMixer = { context, gain };
    }
    const { context, gain } = rollMixer;
    const clipGain = context.createGain();
    clipGain.gain.value = clip.volume;
    clipGain.connect(gain);
    context.createMediaElementSource(clip.audio).connect(clipGain);
    clip.gain = clipGain;
  } catch {
    // Navegadores sem o mixer ainda podem usar o volume do elemento de áudio.
  }
}
let activeRoll;

function stopRollSounds() {
  if (!activeRoll) return;
  clearTimeout(activeRoll.timer);
  for (const { audio } of activeRoll.sounds) audio.pause();
  activeRoll = null;
}

async function playClip(roll, clip) {
  const { audio, start } = clip;
  roll.sounds.push(clip);
  try {
    connectRollClip(clip);
    const context = rollMixer?.context;
    if (clip.gain && context.state !== "running") context.resume().catch(() => {});
    audio.volume = clip.gain ? 1 : clip.volume * getRollVolume() / 100;
    audio.currentTime = start;
    await audio.play();
  } catch {
    // A reprodução pode ser interrompida por outra rolagem ou bloqueada pelo navegador.
  }
}

async function playRollSounds(kept) {
  stopRollSounds();
  const volume = getRollVolume();
  if (volume === 0) return;
  applyRollVolume(volume);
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
