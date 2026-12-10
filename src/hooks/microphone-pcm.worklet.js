const outputRate = 16_000;
const chunkSamples = outputRate / 5; // 200 ms, 6,400 bytes
const taps = 96;
const phases = 64;

function lowPass(inputRate) {
  const cutoff = 0.45 * outputRate / inputRate;
  return Array.from({ length: phases + 1 }, (_, phase) => {
    const kernel = new Float32Array(taps);
    let sum = 0;
    for (let lag = 0; lag < taps; lag++) {
      const offset = lag - (taps - 1) / 2 - phase / phases;
      const angle = 2 * Math.PI * cutoff * offset;
      const sinc = angle === 0 ? 1 : Math.sin(angle) / angle;
      const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * lag / (taps - 1));
      kernel[lag] = sinc * window;
      sum += kernel[lag];
    }
    return kernel.map((weight) => weight / sum);
  });
}

class MicrophonePcmProcessor extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.maxSamples = Math.floor(outputRate * processorOptions.durationMs / 1000);
    this.samples = 0;
    this.levelWindow = processorOptions.measureLevel ? Math.round(sampleRate / 20) : 0;
    this.levelSamples = 0;
    this.levelEnergy = 0;
    this.finished = false;
    this.chunk = new DataView(new ArrayBuffer(chunkSamples * 2));
    this.chunkBytes = 0;
    this.phase = 0;
    this.cursor = 0;
    // Keep the filter history and fractional output position across render blocks.
    this.history = new Float32Array(taps);
    this.kernels = sampleRate > outputRate ? lowPass(sampleRate) : null;
    this.port.onmessage = ({ data }) => {
      if (data !== "flush" || this.finished) return;
      this.finished = true;
      this.sendChunk();
      this.port.postMessage("flushed");
    };
  }

  sendChunk() {
    if (!this.chunkBytes) return;
    const buffer = this.chunkBytes === this.chunk.byteLength
      ? this.chunk.buffer
      : this.chunk.buffer.slice(0, this.chunkBytes);
    this.port.postMessage(buffer, [buffer]);
    this.chunk = new DataView(new ArrayBuffer(chunkSamples * 2));
    this.chunkBytes = 0;
  }

  writeSample(sample) {
    const clamped = Math.max(-1, Math.min(1, sample));
    const pcm = Math.round(clamped * (clamped < 0 ? 32_768 : 32_767));
    this.chunk.setInt16(this.chunkBytes, pcm, true);
    this.chunkBytes += 2;
    this.samples++;
    if (this.chunkBytes === this.chunk.byteLength) this.sendChunk();
  }

  process(inputs) {
    if (this.finished) return false;
    // The worklet input uses Web Audio's explicit mono speaker mix.
    // Unwritten outputs stay silent, even though the graph is connected.
    const mono = inputs[0]?.[0];
    if (!mono) return true;
    for (const sample of mono) {
      if (this.samples >= this.maxSamples) break;
      if (this.levelWindow) {
        this.levelEnergy += sample * sample;
        if (++this.levelSamples === this.levelWindow) {
          this.port.postMessage(Math.sqrt(this.levelEnergy / this.levelSamples));
          this.levelSamples = 0;
          this.levelEnergy = 0;
        }
      }
      if (!this.kernels) {
        this.writeSample(sample);
        continue;
      }

      this.history[this.cursor] = sample;
      this.cursor = (this.cursor + 1) % taps;
      this.phase += outputRate;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const kernel = this.kernels[Math.round(this.phase * phases / outputRate)];
      let filtered = 0;
      let index = this.cursor;
      for (const weight of kernel) {
        index = index === 0 ? taps - 1 : index - 1;
        filtered += this.history[index] * weight;
      }
      this.writeSample(filtered);
    }
    return true;
  }
}

registerProcessor("microphone-pcm", MicrophonePcmProcessor);
