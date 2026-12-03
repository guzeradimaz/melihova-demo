// Lead demos backend: orders + live status via SSE. No deps.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = +process.env.PORT || 8796;
const DATA = process.env.DATA || path.join(__dirname, 'data.json');
const MAX_ORDERS = 300;
const STATUSES = ['paid', 'accepted', 'baking', 'ready', 'courier', 'delivered'];

let db = { orders: [] };
try { db = JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch {}
let saveTimer = null;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => fs.writeFile(DATA, JSON.stringify(db), () => {}), 300); };

const clients = new Set(); // { res, demo, orderId|null }
function push(demo, order) {
  const msg = `data: ${JSON.stringify(order)}\n\n`;
  for (const c of clients) if (c.demo === demo && (!c.orderId || c.orderId === order.id)) c.res.write(msg);
}
setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 25000);

const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const num = (v, lo, hi) => { const x = +v; return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo; };

const hits = new Map();
function limited(ip) {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60000);
  h.push(now); hits.set(ip, h);
  return h.length > 30;
}

function body(req) {
  return new Promise((ok, bad) => {
    let s = '';
    req.on('data', d => { s += d; if (s.length > 20000) { bad(new Error('big')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { bad(e); } });
  });
}
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  // /demo/<demo>/api/...
  const m = url.pathname.match(/^\/demo\/([a-z0-9-]{1,40})\/api\/(.*)$/);
  if (!m) return send(res, 404, { error: 'not found' });
  const [, demo, route] = m;
  const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;

  try {
    if (req.method === 'GET' && route === 'orders') {
      return send(res, 200, db.orders.filter(o => o.demo === demo).slice(-100));
    }
    if (req.method === 'GET' && route.startsWith('orders/')) {
      const o = db.orders.find(o => o.demo === demo && o.id === route.slice(7));
      return o ? send(res, 200, o) : send(res, 404, { error: 'no order' });
    }
    if (req.method === 'POST' && route === 'orders') {
      if (limited(ip)) return send(res, 429, { error: 'slow down' });
      const b = await body(req);
      const o = {
        id: crypto.randomBytes(4).toString('hex'),
        no: 2400 + db.orders.filter(o => o.demo === demo).length + 1,
        demo, created: Date.now(), status: 'paid', history: [{ s: 'paid', t: Date.now() }],
        cake: str(b.cake, 60), img: str(b.img, 40), kg: num(b.kg, 0.5, 5), filling: str(b.filling, 60),
        decor: Array.isArray(b.decor) ? b.decor.slice(0, 6).map(x => str(x, 40)) : [],
        inscription: str(b.inscription, 40), note: str(b.note, 240),
        date: str(b.date, 12), slot: str(b.slot, 20),
        recipient: str(b.recipient, 60), rphone: str(b.rphone, 30), address: str(b.address, 120),
        sender: str(b.sender, 60), contact: str(b.contact, 80),
        country: str(b.country, 40), tz: str(b.tz, 40), lang: str(b.lang, 4),
        totalByn: num(b.totalByn, 0, 5000), paid: str(b.paid, 20), cardCountry: str(b.cardCountry, 30),
        photo: null,
      };
      db.orders.push(o);
      if (db.orders.length > MAX_ORDERS) db.orders.splice(0, db.orders.length - MAX_ORDERS);
      save(); push(demo, o);
      return send(res, 200, o);
    }
    const st = route.match(/^orders\/([a-f0-9]{8})\/status$/);
    if (req.method === 'POST' && st) {
      if (limited(ip)) return send(res, 429, { error: 'slow down' });
      const o = db.orders.find(o => o.demo === demo && o.id === st[1]);
      if (!o) return send(res, 404, { error: 'no order' });
      const b = await body(req);
      if (!STATUSES.includes(b.status)) return send(res, 400, { error: 'bad status' });
      o.status = b.status; o.history.push({ s: b.status, t: Date.now() });
      if (b.photo) o.photo = str(b.photo, 40);
      save(); push(demo, o);
      return send(res, 200, o);
    }
    if (req.method === 'GET' && route === 'stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write(': hi\n\n');
      const c = { res, demo, orderId: url.searchParams.get('order') || null };
      clients.add(c); req.on('close', () => clients.delete(c));
      return;
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 400, { error: 'bad request' }); }
}).listen(PORT, '127.0.0.1', () => console.log('lead-demos api on', PORT));
