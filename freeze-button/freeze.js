(() => {
  const md = navigator.mediaDevices;
  if (!md || !window.MediaStreamTrackProcessor || !window.MediaStreamTrackGenerator) return;

  // Times are in ms. "on/off" are [min, max] lengths of moving and stuck periods.
  const LEVELS = {
    weak: { name: 'Weak', scale: 0.55, gap: 90, video: { on: [1200, 3000], off: [200, 700] },
            audio: { on: [900, 2500], off: [80, 250] }, robot: 0 },
    bad:  { name: 'Bad', scale: 0.4, gap: 180, video: { on: [400, 1100], off: [900, 2600] },
            audio: { on: [250, 800], off: [250, 1100] }, robot: 0.12 },
    lost: { name: 'Lost', scale: 0.4, video: null, audio: null, robot: 0 }
  };

  const settings = { level: 'bad', voice: true, video: true, seconds: 20 };
  let active = false, hooked = false;
  let endsAt = 0, recoverUntil = 0, timer = 0;

  const report = () => window.postMessage({ from: 'freeze-page', active, hooked, endsAt }, location.origin);

  function setActive(value) {
    if (value === active) return;
    active = value;
    clearTimeout(timer);
    endsAt = 0;
    if (active && settings.seconds) {
      endsAt = Date.now() + settings.seconds * 1000;
      timer = setTimeout(() => setActive(false), settings.seconds * 1000);
    }
    // Picture stays a little soft for a moment, like a call catching up.
    if (!active) recoverUntil = performance.now() + 1500;
    report();
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.from !== 'freeze-ext') return;
    if (e.data.settings) Object.assign(settings, e.data.settings);
    if (!LEVELS[settings.level]) settings.level = 'bad';
    if (e.data.toggle) setActive(!active);
    report();
  });

  // Random moving/stuck periods, so it never looks like a loop.
  function rhythm() {
    let on = false, until = 0, key = '';
    return (name, spec) => {
      const now = performance.now();
      if (name !== key) { key = name; on = false; until = 0; }
      if (now >= until) {
        on = !on;
        const [a, b] = on ? spec.on : spec.off;
        until = now + a + Math.random() * (b - a);
      }
      return on;
    };
  }

  function retime(data, timestamp) {
    const n = data.numberOfFrames, ch = data.numberOfChannels;
    const planar = new Float32Array(n * ch);
    for (let c = 0; c < ch; c++) {
      data.copyTo(planar.subarray(c * n, (c + 1) * n), { planeIndex: c, format: 'f32-planar' });
    }
    return new AudioData({ format: 'f32-planar', sampleRate: data.sampleRate,
      numberOfFrames: n, numberOfChannels: ch, timestamp, data: planar });
  }

  function wrap(source) {
    const processor = new MediaStreamTrackProcessor({ track: source });
    const output = new MediaStreamTrackGenerator({ kind: source.kind });
    const isAudio = source.kind === 'audio';
    const moving = rhythm();
    let small = null, big = null;
    let held = null, heldAt = 0, repeats = 0;

    const hold = (frame) => { if (held) held.close(); held = frame; heldAt = performance.now(); };

    // Lower resolution with smoothing: soft, the way a weak call looks.
    function soften(frame, scale) {
      const w = frame.displayWidth, h = frame.displayHeight;
      const sw = Math.round(w * scale), sh = Math.round(h * scale);
      if (!big || big.width !== w || big.height !== h) big = new OffscreenCanvas(w, h);
      if (!small || small.width !== sw || small.height !== sh) small = new OffscreenCanvas(sw, sh);
      small.getContext('2d').drawImage(frame, 0, 0, sw, sh);
      const ctx = big.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, w, h);
      return new VideoFrame(big, { timestamp: frame.timestamp });
    }

    function audio(frame, controller) {
      const level = LEVELS[settings.level];
      if (!active || !settings.voice) return controller.enqueue(frame);
      if (!level.audio || !moving(settings.level, level.audio)) return frame.close();
      // Now and then a very short repeated slice.
      if (!repeats && Math.random() < level.robot / 8) { hold(frame.clone()); repeats = 5; }
      if (repeats && held) {
        repeats--;
        controller.enqueue(retime(held, frame.timestamp));
        return frame.close();
      }
      controller.enqueue(frame);
    }

    function video(frame, controller) {
      const now = performance.now();
      const level = LEVELS[settings.level];
      if (!active || !settings.video) {
        if (settings.video && now < recoverUntil) {
          controller.enqueue(soften(frame, 0.7));
          return frame.close();
        }
        hold(frame.clone());
        return controller.enqueue(frame);
      }
      if (!held || (level.video && moving(settings.level, level.video) && now - heldAt >= level.gap)) {
        hold(soften(frame, level.scale));
      }
      controller.enqueue(new VideoFrame(held, { timestamp: frame.timestamp }));
      frame.close();
    }

    processor.readable.pipeThrough(new TransformStream({ transform: isAudio ? audio : video }))
      .pipeTo(output.writable)
      .catch(() => {})
      .finally(() => { if (held) held.close(); held = null; source.stop(); });

    for (const name of ['getSettings', 'getCapabilities', 'getConstraints', 'applyConstraints']) {
      if (source[name]) output[name] = source[name].bind(source);
    }
    Object.defineProperty(output, 'label', { get: () => source.label });
    source.addEventListener('ended', () => output.dispatchEvent(new Event('ended')));
    return output;
  }

  const original = md.getUserMedia.bind(md);
  md.getUserMedia = async (constraints) => {
    const stream = await original(constraints);
    const wrapped = new MediaStream(stream.getTracks().map(wrap));
    hooked = true;
    report();
    return wrapped;
  };
})();
