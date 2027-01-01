registerProcessor('liberty', class extends AudioWorkletProcessor {
constructor(options) {
super();
const { bytes, seed } = options.processorOptions;
const w = this.w = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
w.start(sampleRate, seed);
this.at = 0;
this.port.onmessage = ({ data }) => {
new Float32Array(w.memory.buffer, w.ears(), 16).set(data.subarray(0, 16));
w.hear();
for (let i = 16; i + 2 < data.length; i += 3) w.step(data[i], data[i + 1], data[i + 2]);
};
}
process(_, [out]) {
this.w.render();
const o = new Float32Array(this.w.memory.buffer, this.w.out(), 256);
out[0].set(o.subarray(0, 128));
out[1]?.set(o.subarray(128));
return true;
}
});
