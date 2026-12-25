/** A simple original backing track, synthesised here so there is nothing to license. Returns a mono 16-bit WAV. */
export function synthMusic(seconds: number, cuts: number[], rate = 44100): Buffer {
  const n = Math.round(seconds * rate);
  const mix = new Float64Array(n);
  const beat = 60 / 104;
  const add = (at: number, len: number, f: (t: number) => number) => {
    const s = Math.round(at * rate);
    for (let i = Math.max(0, -s); i < len * rate && s + i < n; i++) mix[s + i] += f(i / rate);
  };
  const sine = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t);
  const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]]; // Am F C G
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

  for (let b = 0; b * beat < seconds; b++) {
    const chord = chords[Math.floor(b / 4) % 4];
    const t0 = b * beat;
    add(t0, 0.3, (t) => 0.55 * Math.sin(2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 13));
    add(t0 + beat / 2, 0.06, (t) => 0.09 * noise() * Math.exp(-t * 80));
    add(t0, beat, (t) => 0.2 * sine(chord[0] / 2, t) * Math.min(1, t * 80) * Math.exp(-t * 3));
    for (const k of [0, 1]) {
      const hz = chord[(b * 2 + k) % 3] * 2;
      add(t0 + (k * beat) / 2, 0.45, (t) => 0.11 * (sine(hz, t) + 0.3 * sine(hz * 2, t)) * Math.min(1, t * 200) * Math.exp(-t * 9));
    }
    if (b % 4 === 0) add(t0, beat * 4, (t) => 0.045 * chord.reduce((v, hz) => v + sine(hz, t), 0) * Math.min(1, t * 4, (beat * 4 - t) * 4));
  }
  // Soft whoosh into each cut.
  for (const c of cuts.slice(1)) {
    let lp = 0;
    add(c - 0.25, 0.4, (t) => { lp += 0.12 * (noise() - lp); return 0.7 * lp * Math.sin((Math.PI * t) / 0.4) ** 2; });
  }

  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const fade = Math.min(1, (seconds - i / rate) / 1.2);
    buf.writeInt16LE(Math.round(Math.tanh(mix[i] * fade) * 32000), 44 + i * 2);
  }
  return buf;
}
