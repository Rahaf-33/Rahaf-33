/* التصدير: PNG و PDF (ملف يُبنى يدوياً، صفحة لكل شهادة) و MP4 عبر WebCodecs. */
const Export = (() => {
  const blobOf = (cv, type, q) => new Promise((r, j) => cv.toBlob(b => b ? r(b) : j(new Error('canvas')), type, q));
  async function png(d) { const cv = Cert.render(d, 3508); const b = await blobOf(cv, 'image/png'); cv.width = cv.height = 0; return b; }
  async function pdf(list, onStep) {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0; const put = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; }, obj = (n, head, body) => { off[n] = len; put(`${n} 0 obj\n${head}\n`); if (body) { put('stream\n'); put(body); put('\nendstream\n'); } put('endobj\n'); };
    put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${list.length}/Kids[${list.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    for (let i = 0; i < list.length; i++) {
      onStep?.(i, list.length); await new Promise(r => setTimeout(r));
      const cv = Cert.render(list[i], 3508), W = cv.width, H = cv.height, j = new Uint8Array(await (await blobOf(cv, 'image/jpeg', .93)).arrayBuffer()); cv.width = cv.height = 0;
      const [pw, ph] = W > H ? [841.89, 595.28] : [595.28, 841.89], n = 3 + i * 3, ct = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`;
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`); obj(n + 1, `<</Length ${ct.length}>>`, ct); obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>`, j);
    }
    const x = len, N = off.length; put(`xref\n0 ${N}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function pickCodec(w, h, fps, bitrate) {
    if (typeof VideoEncoder === 'undefined') return null;
    for (const [codec, mux] of [['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['avc1.42001f', 'avc'], ['vp09.00.40.08', 'vp9'], ['av01.0.08M.08', 'av1']]) { const cfg = { codec, width: w, height: h, bitrate, framerate: fps }; if (mux === 'avc') cfg.avc = { format: 'avc' }; try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return { cfg, mux }; } catch { } }
    return null;
  }
  async function mp4(F, { w, h, sound, signal, onStep }) {
    const fps = 30, pick = await pickCodec(w, h, fps, w * h * fps * .13); if (!pick) throw { code: 'no_codec' };
    let aud = null; const pcm = await Sound.offline(sound, F.idx.length).catch(() => null);
    if (pcm && typeof AudioEncoder !== 'undefined') { const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) aud = cfg; } catch { } }
    const target = new Mp4Muxer.ArrayBufferTarget(), mux = new Mp4Muxer.Muxer({ target, fastStart: 'in-memory', video: { codec: pick.mux, width: w, height: h, frameRate: fps }, ...(aud ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } } : {}) });
    let err = null; const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => err = e }); ve.configure(pick.cfg);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { alpha: false }), g = { c, W: w, H: h, S: 1, th: F.th, pad: {} }, N = Math.floor(filmLength(F.idx.length) * fps);
    try {
      if (aud) { const ae = new AudioEncoder({ output: (k, m) => mux.addAudioChunk(k, m), error: e => err = e }); ae.configure(aud); const L = pcm.getChannelData(0), R = pcm.getChannelData(1), B = 4800; for (let i = 0; i < L.length; i += B) { const n = Math.min(B, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: i / 48000 * 1e6, data: d }); ae.encode(a); a.close(); } await ae.flush(); ae.close(); }
      for (let i = 0; i < N; i++) {
        if (signal?.aborted) throw { code: 'cancelled' }; if (err) throw err;
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; film(g, i / fps, F); const f = new VideoFrame(cv, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
        while (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4)); if (i % 4 === 0) { onStep?.(i / N); await new Promise(r => setTimeout(r)); }
      }
      await ve.flush(); if (err) throw err;
    } finally { try { ve.close(); } catch { } cv.width = cv.height = 0; }
    mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), codec: pick.mux, audio: !!aud };
  }
  return { png, pdf, mp4 };
})();
