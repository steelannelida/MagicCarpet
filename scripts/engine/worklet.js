// AudioWorklet entry: hosts the Engine and talks to the UI by messages (spec/protocol.md).
import { Engine } from './engine.js';

const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());
const STATS_EVERY = 2048, CPU_EVERY = 24000;

registerProcessor('cubegrid', class extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.e = new Engine(sampleRate);
    const init = options && options.processorOptions;
    if (init && init.topo) this.e.setTopology(init.topo);       // deterministic start (offline rendering)
    this.since = 0; this.cpuSince = 0; this.busy = 0; this.cpu = 0;
    this.port.onmessage = ev => {
      const m = ev.data;
      if (m.t === 'topo') this.e.setTopology(m.topo);
      else if (m.t === 'cmd') this.e.command(m.cmd);
    };
  }

  process(inputs, outputs) {
    const t0 = now(), out = outputs[0], n = out[0].length;
    this.e.process(n, inputs[0], out);
    this.busy += now() - t0;
    this.since += n; this.cpuSince += n;
    if (this.cpuSince >= CPU_EVERY) {
      this.cpu = this.busy / (this.cpuSince / sampleRate * 1000);
      this.busy = 0; this.cpuSince = 0;
    }
    if (this.since >= STATS_EVERY) {
      this.since = 0;
      this.port.postMessage({ t: 'stats', cpu: this.cpu, ...this.e.takeStats() });
    }
    return true;
  }
});
