/* Môi trường tối thiểu để chạy nguyên src/band-comm/relay-client.js của desktop trong WebView: fetch và WebSocket đi qua vỏ Android
 * (trang web không gửi được header X-Admin-Secret vì CORS). Nạp trước relay-client.js. */
'use strict';
const BandNet = (() => {
  const socks = {}; let n = 0;
  class Sock {
    constructor(url, o) { this.id = ++n; this.on = {}; socks[this.id] = this; host('ws.open', { id: this.id, url, headers: (o && o.headers) || {} }); }
    addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }
    emit(t, e) { (this.on[t] || []).forEach((f) => f(e || {})); }
    send(text) { host('ws.send', { id: this.id, text }); }
    close() { host('ws.close', { id: this.id }); }
  }
  hostOn.ws = (m) => { const s = socks[m.id]; if (!s) return; if (m.type === 'close') delete socks[m.id]; s.emit(m.type, { data: m.data }); };
  const fetch = async (url, o) => { const r = await net(url, o); return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => JSON.parse(r.body) }; };
  return { fetch, WebSocket: Sock, require: () => AppConfig, process: { env: {} } };
})();
