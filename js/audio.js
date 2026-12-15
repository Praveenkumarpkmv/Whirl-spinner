/* Synthesized bearing & material audio for the spin stage (Web Audio API, no external files). */
(function () {
  var W = window.WHIRL || (window.WHIRL = {});
  var ctx = null, master = null, osc = null, oscGain = null, noiseFilter = null, noiseGain = null;
  var enabled = false;

  function init() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      // Bearing hum oscillator
      osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 110;
      oscGain = ctx.createGain();
      oscGain.gain.value = 0;
      osc.connect(oscGain);
      oscGain.connect(master);
      osc.start();

      // Filtered white noise for ball-race whir
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 500;
      noiseFilter.Q.value = 3;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      src.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      src.start();
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (enabled && !init()) {
      enabled = false;
      return false;
    }
    if (!ctx) return enabled;
    if (enabled && ctx.state === 'suspended') ctx.resume().catch(function () {});
    master.gain.setTargetAtTime(enabled ? 0.14 : 0, ctx.currentTime, 0.04);
    return enabled;
  }

  function update(rpm, product) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    var t = ctx.currentTime;
    var r = Math.max(0, Math.min(1200, Number(rpm) || 0));
    var norm = r / 800;
    var bearing = (product && product.g) || 'R188';
    var mat = (product && product.m) || '';

    var matMul = /Brass/i.test(mat) ? 0.78 : (/Titanium/i.test(mat) ? 1.18 : 1.0);
    var bearingNoise = bearing === 'Ceramic' ? 0.35 : (bearing === 'Hybrid' ? 0.65 : 1.0);

    var baseFreq = (72 + norm * 185) * matMul;
    osc.frequency.setTargetAtTime(baseFreq, t, 0.05);
    oscGain.gain.setTargetAtTime(r > 8 ? Math.min(0.28, norm * 0.25) : 0, t, 0.05);

    noiseFilter.frequency.setTargetAtTime((240 + norm * 1400) * matMul, t, 0.05);
    noiseFilter.Q.setTargetAtTime(bearing === 'Ceramic' ? 5 : 2.8, t, 0.05);
    noiseGain.gain.setTargetAtTime(r > 8 ? Math.min(0.32, norm * 0.28 * bearingNoise) : 0, t, 0.05);
  }

  function click() {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.035);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.045);
  }

  W.audio = {
    toggle: function () { return setEnabled(!enabled); },
    isOn: function () { return enabled; },
    update: update,
    click: click
  };
})();
