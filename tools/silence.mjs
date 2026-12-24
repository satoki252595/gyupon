// No sound of a test may come out of the machine it runs on: headless WebKit plays through the
// speakers. This goes into every page that a script or a test opens, never into the game. Everything
// ends in a gain of zero, so the audio graph, __dbg.audio() and its level meter work as always.
export const SILENCE = `(() => {
  if (typeof AudioNode === "undefined") return;
  const connect = AudioNode.prototype.connect, sinks = new WeakMap();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (!(to instanceof AudioDestinationNode) || to.context instanceof OfflineAudioContext) return connect.call(this, to, ...rest);
    let sink = sinks.get(to.context);
    if (!sink) {
      sink = to.context.createGain();
      sink.gain.value = 0;
      connect.call(sink, to);
      sinks.set(to.context, sink);
    }
    connect.call(this, sink, ...rest);
    return to;
  };
})()`;
