// Servidor del modo cooperativo de Reinos del Río.
// Cada sala es un Durable Object que solo reenvía mensajes:
//   - el anfitrión (quien crea la sala) corre la partida y manda el estado a todos;
//   - los invitados mandan sus acciones (construir, mover al héroe, poderes...) al anfitrión.
// GET /                    → "ok" (para comprobar que está en línea)
// GET /sala/CODIGO?rol=host|guest  (WebSocket) → entra a la sala.
const MAX_INVITADOS = 3;
const CORS = { "Access-Control-Allow-Origin": "*" };

export class Sala {
  constructor(state) { this.state = state; }
  socks() { return this.state.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() || {} })); }
  host() { const h = this.socks().find(s => s.a.rol === "host"); return h && h.ws; }

  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Se necesita WebSocket", { status: 426, headers: CORS });
    const url = new URL(req.url);
    const rol = url.searchParams.get("rol") === "host" ? "host" : "guest";
    const all = this.socks();
    if (rol === "host" && all.some(s => s.a.rol === "host")) return new Response("ocupada", { status: 409, headers: CORS });
    let id = 0;
    if (rol === "guest") {
      if (!all.some(s => s.a.rol === "host")) return new Response("no existe", { status: 404, headers: CORS });
      const used = new Set(all.map(s => s.a.id));
      id = [1, 2, 3].find(n => !used.has(n));
      if (!id || all.filter(s => s.a.rol === "guest").length >= MAX_INVITADOS) return new Response("llena", { status: 403, headers: CORS });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ rol, id });
    server.send(JSON.stringify({ t: "hola", id }));
    if (rol === "guest") { const h = this.host(); if (h) h.send(JSON.stringify({ t: "entra", id })); }
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > 200000) return;
    const a = ws.deserializeAttachment() || {};
    if (a.rol === "host") {
      // "@2|{...}" va solo al invitado 2; lo demás va a todos los invitados.
      let to = 0, body = msg;
      if (msg[0] === "@") { to = +msg[1]; body = msg.slice(3); }
      for (const s of this.socks()) if (s.a.rol === "guest" && (!to || s.a.id === to)) { try { s.ws.send(body); } catch (e) {} }
    } else {
      if (msg.length > 4000) return;
      const h = this.host();
      if (h) { try { h.send('{"t":"in","id":' + a.id + ',"m":' + msg + "}"); } catch (e) {} }
    }
  }

  webSocketClose(ws) { this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) {
    const a = ws.deserializeAttachment() || {};
    if (a.rol === "host") {
      for (const s of this.socks()) if (s.ws !== ws) { try { s.ws.send('{"t":"cerrada"}'); s.ws.close(1000, "fin"); } catch (e) {} }
    } else {
      const h = this.host();
      if (h && h !== ws) { try { h.send(JSON.stringify({ t: "sale", id: a.id })); } catch (e) {} }
    }
    try { ws.close(1000, "fin"); } catch (e) {}
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/sala\/([A-Z0-9]{4,8})$/);
    if (m) return env.SALAS.get(env.SALAS.idFromName(m[1])).fetch(req);
    if (url.pathname === "/") return new Response("ok", { headers: CORS });
    return new Response("no", { status: 404, headers: CORS });
  }
};
