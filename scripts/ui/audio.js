// Audio host: owns the AudioContext and the worklet node. The engine is off until the user powers it on.
export class AudioHost {
  constructor({ onStats, onState }) {
    this.ctx = null; this.node = null; this.powered = false; this.mic = null;
    this.onStats = onStats; this.onState = onState;
    this.pendingTopo = null;
  }

  async power(on, wantInput) {
    try {
      if (on) {
        if (!this.ctx) {
          this.ctx = new AudioContext({ latencyHint: 'interactive' });
          const resumed = this.ctx.resume();            // inside the user gesture (Safari)
          await this.ctx.audioWorklet.addModule(new URL('../engine/worklet.js', import.meta.url));
          this.node = new AudioWorkletNode(this.ctx, 'cubegrid', {
            numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit',
          });
          this.node.port.onmessage = ev => { if (ev.data.t === 'stats') this.onStats(ev.data); };
          this.node.connect(this.ctx.destination);
          if (this.pendingTopo) this.node.port.postMessage({ t: 'topo', topo: this.pendingTopo });
          await resumed;
        } else await this.ctx.resume();
        this.powered = true;
        if (wantInput) this.enableInput();
      } else if (this.ctx) {
        await this.ctx.suspend();
        this.powered = false;
      }
      this.onState(this.powered ? `running · ${this.ctx.sampleRate} Hz` : 'off');
    } catch (err) {
      console.error(err);
      this.onState('audio error: ' + err.message);
    }
    return this.powered;
  }

  // Microphone/line input, requested only when a project uses an audio input cube.
  async enableInput() {
    if (this.mic || !this.ctx) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      this.mic = this.ctx.createMediaStreamSource(stream);
      this.mic.connect(this.node);
    } catch (err) { console.warn('audio input unavailable', err); this.onState('input unavailable: ' + err.message); }
  }

  sendTopology(topo) {
    this.pendingTopo = topo;
    if (this.node) this.node.port.postMessage({ t: 'topo', topo });
  }

  sendCmd(cmd) { if (this.node) this.node.port.postMessage({ t: 'cmd', cmd }); }
}
