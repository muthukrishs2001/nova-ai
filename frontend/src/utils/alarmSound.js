export const triggerSecurityAlarm = (customVoiceText = "Access Denied! Unauthorized user detected.") => {
  try {
    // 1. Tactical Siren Beep (Web Audio API - No external mp3 needed)
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.35);
    osc.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.7);

    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.8);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);

    // 2. N.O.V.A. Voice Warning
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(customVoiceText);
      utterance.pitch = 0.85;
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    }
  } catch (err) {
    console.warn("Alarm blocked by browser autoplay:", err.message);
  }
};

