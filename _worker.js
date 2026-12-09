const WAIT_MS = 10000; // samakan dengan WAIT di index.html (detik x 1000)

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });

function cleanUrl(u) {
  try {
    const x = new URL(String(u || '').trim());
    return /^https?:$/.test(x.protocol) && x.href.length <= 2000 ? x.href : '';
  } catch { return ''; }
}

function newId() {
  const abc = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}

async function handle(request, env, p) {
  const m = request.method;
  const DB = env.DB;
  if (!DB) return json({ error: 'Database D1 belum terpasang (binding DB).' }, 500);

  // POST /api/links
  if (p.length === 1 && p[0] === 'links' && m === 'POST') {
    let b; try { b = await request.json(); } catch { return json({ error: 'Data tidak valid.' }, 400); }
    const channel = cleanUrl(b.channel), dest = cleanUrl(b.dest);
    const title = String(b.title || '').trim().slice(0, 120);
    if (!channel || !/youtube\.com|youtu\.be/i.test(channel)) return json({ error: 'Link channel YouTube tidak valid.' }, 400);
    if (!dest) return json({ error: 'Link tujuan tidak valid.' }, 400);
    const id = newId();
    await DB.prepare('INSERT INTO links (id,title,channel,dest,created_at) VALUES (?,?,?,?,?)')
      .bind(id, title, channel, dest, Date.now()).run();
    return json({ id });
  }

  if (p.length >= 2 && p[0] === 'links') {
    const id = p[1];
    const link = await DB.prepare('SELECT id,title,channel,dest FROM links WHERE id=?').bind(id).first();
    if (!link) return json({ error: 'Link tidak ditemukan.' }, 404);

    // GET /api/links/:id
    if (p.length === 2 && m === 'GET') return json({ title: link.title, channel: link.channel });

    // POST /api/links/:id/start
    if (p.length === 3 && p[2] === 'start' && m === 'POST') {
      const token = crypto.randomUUID();
      await DB.prepare('INSERT INTO sessions (token,link_id,started_at) VALUES (?,?,?)')
        .bind(token, id, Date.now()).run();
      return json({ token });
    }

    // POST /api/links/:id/unlock
    if (p.length === 3 && p[2] === 'unlock' && m === 'POST') {
      let b; try { b = await request.json(); } catch { b = {}; }
      const s = b.token
        ? await DB.prepare('SELECT started_at FROM sessions WHERE token=? AND link_id=?').bind(b.token, id).first()
        : null;
      if (!s) return json({ error: 'Sesi tidak ditemukan. Mulai dari langkah 1.' }, 403);
      const left = WAIT_MS - (Date.now() - s.started_at);
      if (left > 0) return json({ error: 'Belum selesai, tunggu ' + Math.ceil(left / 1000) + ' detik lagi.' }, 425);
      return json({ dest: link.dest });
    }
  }

  return json({ error: 'Tidak ditemukan.' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(5).split('/').filter(Boolean);
      return handle(request, env, p);
    }
    return env.ASSETS.fetch(request);
  },
};
