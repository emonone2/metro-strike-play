import * as T from "three";

const variation = () => 0.92 + Math.random() * 0.16;
const frequencies = {
  glass: 3590,
  metal: 1410,
  concrete: 185,
  wood: 370,
  plastic: 680,
  rubber: 104,
  ceramic: 2200,
  train: 925,
  tile: 1650,
  wall: 238,
};
const weaponPitch = [118, 172, 74, 207];
export function acousticZone(p) {
  if (p.x > 1.55 && p.z <= -10 && p.z >= -46)
    return Math.min(Math.abs(p.z + 22), Math.abs(p.z + 34)) < 1
      ? "corridor"
      : "coach";
  return p.z < -48 || p.x < -4 ? "outside" : "platform";
}
export class Acoustics {
  constructor(ctx, master, camera) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 5;
    this.out.connect(limiter).connect(master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.rooms = {};
    for (const [zone, length, wet, first] of [
      ["outside", 0.28, 0.08, 0.09],
      ["platform", 1.24, 0.29, 0.082],
      ["corridor", 0.54, 0.4, 0.032],
      ["coach", 0.74, 0.5, 0.014],
    ]) {
      const convolver = ctx.createConvolver(),
        send = ctx.createGain();
      const ir = ctx.createBuffer(
        2,
        Math.ceil(length * ctx.sampleRate),
        ctx.sampleRate,
      );
      for (let c = 0; c < 2; c++) {
        const samples = ir.getChannelData(c);
        for (
          let i = Math.floor(first * ctx.sampleRate);
          i < samples.length;
          i++
        )
          samples[i] =
            (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
        for (let j = 1; j <= 3; j++)
          samples[Math.round(first * j * ctx.sampleRate * 0.92) + c * 18] =
            4 / j;
      }
      convolver.buffer = ir;
      send.gain.value = 0;
      send.connect(convolver).connect(this.out);
      this.rooms[zone] = { send, wet };
    }
    this.count = 0;
    this.takes = weaponPitch.map((f) => this.makeTakes(f));
    this.lastTake = 0;
    if (camera) this.engine(camera);
  }
  // Three tracks the moving motor emitter. The existing room sends handle
  // transient sounds, including footsteps and the separate rail joints.
  engine(camera) {
    T.AudioContext.setContext(this.ctx);
    const listener = new T.AudioListener();
    listener.gain.disconnect();
    listener.gain.connect(this.out);
    camera.add(listener);
    this.emitter = new T.PositionalAudio(listener);
    camera.parent.add(this.emitter);
    this.emitter.setRefDistance(4).setRolloffFactor(0.76);
    const bus = this.ctx.createGain();
    this.motorGain = bus.gain;
    bus.gain.value = 0;
    this.emitter.setNodeSource(bus);
    this.tones = [1, 2.02, 4.04].map((ratio, i) => {
      const osc = this.ctx.createOscillator(),
        gain = this.ctx.createGain();
      gain.gain.value = [0.44, 0.18, 0.062][i];
      osc.type = i === 1 ? "triangle" : "sine";
      osc.connect(gain).connect(bus);
      osc.start();
      return { osc, ratio };
    });
    const wheels = this.ctx.createBufferSource();
    wheels.buffer = this.noise;
    wheels.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 510;
    wheels.connect(filter).connect(bus);
    wheels.start();
    // A quiet filtered air bed follows gusts along the open platform.
    const air = this.ctx.createBufferSource();
    air.buffer = this.noise;
    air.loop = true;
    air.playbackRate.value = 0.72;
    this.airFilter = this.ctx.createBiquadFilter();
    this.airFilter.type = "lowpass";
    this.airFilter.Q.value = 0.32;
    const wind = this.ctx.createGain();
    this.airLevel = wind.gain;
    this.airLevel.value = 0;
    air.connect(this.airFilter).connect(wind).connect(this.out);
    air.start();
    this.rail = 0;
  }
  motor(train, p, dt, clock) {
    if (!this.emitter) return;
    const gust =
      0.5 +
      0.5 * Math.sin((p.z - train.stationZ) * 0.52 + p.x * 0.43 + clock * 1.64);
    this.airLevel.setTargetAtTime(
      (p.x > 1.7 ? 0.011 : 0.049) * (0.65 + 0.6 * gust),
      this.ctx.currentTime,
      0.18,
    );
    this.airFilter.frequency.setTargetAtTime(
      325 + 230 * gust,
      this.ctx.currentTime,
      0.25,
    );
    const speed = Math.abs(train.speed);
    const closest = T.MathUtils.clamp(
      p.z,
      train.trainZ - 45,
      train.trainZ - 11,
    );
    this.emitter.position.set(3.5, 0.33, closest);
    this.motorGain.setTargetAtTime(
      0.44 * Math.min(1, speed / 10),
      this.ctx.currentTime,
      0.13,
    );
    for (const { osc, ratio } of this.tones)
      osc.frequency.setTargetAtTime(
        (37 + speed * 6.9) * ratio,
        this.ctx.currentTime,
        0.08,
      );
    this.rail += speed * dt;
    if (this.rail > 4.8) {
      this.rail -= 4.8;
      this.voice(this.emitter.position, 163, 0.21, 0.34, true);
      this.voice(this.emitter.position, 468, 0.118, 0.16, true, 0.093);
      if (train.state === "DECELERATING")
        this.voice(this.emitter.position, 1470, 0.7, 0.044);
    }
  }
  trainEvent(event, p) {
    const bay = new T.Vector3(1.62, 1.9, p.z < -29 ? -43 : -15);
    if (event === "DOORS_CLOSING" || event === "DOORS_OPENING") {
      for (let i = 0; i < 3; i++)
        this.voice(bay, i === 1 ? 1380 : 1040, 0.22, 0.28, false, i * 0.24);
      this.voice(
        bay,
        812,
        1.33,
        0.34,
        true,
        event === "DOORS_CLOSING" ? 0.88 : 0,
      );
    }
    if (event === "STOPPED") this.voice(bay, 1230, 0.94, 0.42, true);
    if (event === "DOORS_OPEN" || event === "DEPARTING")
      this.voice(bay, 167, 0.19, 0.32);
  }
  // Render short, original pressure-wave samples once. Alternate takes on
  // consecutive shots, independently of the noise and mechanical layers.
  makeTakes(f) {
    const rate = this.ctx.sampleRate;
    return [0, 1, 2, 3].map((i) => {
      const take = this.ctx.createBuffer(1, Math.ceil(0.21 * rate), rate);
      const samples = take.getChannelData(0);
      let low = 0;
      for (let n = 0; n < samples.length; n++) {
        const t = n / rate;
        low = low * 0.89 + 0.11 * (Math.random() * 2 - 1);
        samples[n] =
          Math.tanh(
            low * 6 +
              Math.sin((t + 1.4 * t * Math.exp(-55 * t)) * 6.28 * (f + i * 3)),
          ) * Math.exp(-t * (22 + i));
      }
      return take;
    });
  }
  update(camera, level) {
    this.count = 0;
    this.out.gain.value = level;
    const zone = acousticZone(camera.position);
    if (this.zone !== zone) {
      for (const [id, r] of Object.entries(this.rooms))
        r.send.gain.setTargetAtTime(
          id === zone ? r.wet : 0,
          this.ctx.currentTime,
          0.065,
        );
      this.zone = zone;
    }
    const l = this.ctx.listener,
      p = camera.position,
      d = camera.getWorldDirection(new T.Vector3());
    l.setPosition(p.x, p.y, p.z);
    l.setOrientation(d.x, d.y, d.z, 0, 1, 0);
  }
  // Each source owns a short envelope. Only the four room buses live between events.
  voice(p, f, duration, amp, noise = false, delay = 0, sample = null) {
    if (++this.count > 52 || amp <= 0) return;
    const c = this.ctx,
      start = c.currentTime + delay,
      stop = start + duration,
      level = c.createGain();
    const source =
      noise || sample ? c.createBufferSource() : c.createOscillator();
    const hz = f * variation();
    if (sample) {
      source.buffer = sample;
      source.playbackRate.value = variation();
      source.connect(level);
    } else if (noise) {
      source.buffer = this.noise;
      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = hz;
      filter.Q.value = 0.58;
      source.connect(filter).connect(level);
    } else {
      source.type = f < 400 ? "triangle" : "sine";
      source.frequency.setValueAtTime(hz, start);
      source.frequency.exponentialRampToValueAtTime(
        hz * (hz < 400 ? 0.26 : 0.91),
        stop,
      );
      source.connect(level);
    }
    level.gain.setValueAtTime(0.00001, start);
    level.gain.exponentialRampToValueAtTime(amp, start + 0.002);
    level.gain.exponentialRampToValueAtTime(0.00001, stop);
    let out = level;
    if (p) {
      const pan = c.createPanner();
      pan.panningModel = "equalpower";
      pan.refDistance = 2.4;
      pan.rolloffFactor = 0.67;
      pan.setPosition(p.x, p.y, p.z);
      level.connect(pan);
      out = pan;
    }
    out.connect(this.out);
    for (const r of Object.values(this.rooms)) out.connect(r.send);
    source.onended = () => {
      out.disconnect();
      source.disconnect();
    };
    source.start(start, noise ? Math.random() * 0.32 : 0);
    source.stop(stop);
  }
  weapon(i, action, p) {
    const f = weaponPitch[i];
    if (action === "fire") {
      this.lastTake = (this.lastTake + 1 + Math.floor(Math.random() * 3)) % 4;
      this.voice(p, f, 0.24, 0.32, false, 0, this.takes[i][this.lastTake]);
      this.voice(p, 4210 + f, 0.083, 0.092, false, 0.031);
      if (this.zone === "platform" || this.zone === "outside")
        this.voice(
          p,
          f * 4,
          0.42,
          this.zone === "outside" ? 0.052 : 0.129,
          true,
          0.151 + Math.random() * 0.06,
        );
      this.voice(p, f, [0.29, 0.19, 0.44, 0.21][i], 0.62);
      this.voice(p, 1550 + f * 4, i === 2 ? 0.45 : 0.22, 1.12, true);
      this.voice(p, 4900, 0.08, 0.69, true);
      this.voice(p, f * 11, 0.105, 0.15, true, 0.048);
      this.voice(p, f * 5, 0.066, 0.072, false, 0.073);
    } else {
      const [ratio, length, delay] = {
        empty: [17, 0.046, 0],
        handle: [6, 0.12, 0.055],
        reload: [8, 0.26, 0.12],
        insert: [5, 0.14, 0.039],
      }[action];
      this.voice(p, f * ratio, length, 0.32, true);
      this.voice(p, f * ratio * 0.72, length * 0.68, 0.103, false, delay);
    }
  }
  impact(kind, p, power = 1) {
    const f = frequencies[kind] ?? 780;
    this.voice(p, f * 1.45, 0.155, 0.42 * power, true);
    this.voice(
      p,
      f,
      kind === "metal" || kind === "train" ? 0.45 : 0.16,
      0.19 * power,
    );
    if (kind === "glass") this.voice(p, f * 0.77, 0.12, 0.095, false, 0.031);
  }
  break(kind, p, size) {
    this.voice(p, kind === "glass" ? 4300 : 620, 0.53, 0.85, true);
    for (let j = 0; j < Math.ceil(5 * size); j++)
      this.voice(
        p,
        kind === "glass"
          ? 1600 + Math.random() * 4500
          : 320 + Math.random() * 500,
        0.11 + Math.random() * 0.2,
        0.11,
        false,
        0.025 + Math.random() * 0.34,
      );
  }
  contact(kind, surface, p, strength, weapon, phase) {
    const f = frequencies[surface] ?? 600;
    if (kind === "shell") {
      if (phase === "settle") {
        this.voice(p, f * 0.85, 0.139, 0.042, true);
        this.voice(p, 3310, 0.065, 0.025, false, 0.046);
        return;
      }
      if (phase === "strike") this.voice(p, 4800, 0.31, strength * 0.098);
      if (phase === "bounce") strength *= 0.55;
      this.voice(p, f * 0.65 + weaponPitch[weapon] * 17, 0.18, 0.17 * strength);
      this.voice(p, f, 0.099, 0.105 * strength, true);
    } else
      this.voice(
        p,
        kind === "glass" ? 3600 + f * 0.4 : f * 0.78,
        0.146,
        0.155 * strength,
        kind !== "glass",
      );
  }
}
