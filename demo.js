/* Demostración en el navegador: el sistema completo con datos de ejemplo en memoria. Nada se guarda. */
(async () => {
  const q = new URLSearchParams(location.search);
  const negocio = (q.get('nombre') || 'Tu negocio').replace(/[<>]/g, '').trim().slice(0, 40) || 'Tu negocio';
  const carga = (src) => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.body.appendChild(s); });
  try { localStorage.removeItem('barra_token'); localStorage.removeItem('pv_usuario'); } catch { /* sin almacenamiento */ }

  const SQL = await initSqlJs({ locateFile: (f) => f });
  let bd = null;
  const archivos = new Map();
  const resumen = (texto, largo) => {
    let salida = '', vuelta = 0;
    while (salida.length < largo) {
      let h = 2166136261 ^ vuelta++;
      for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
      salida += (h >>> 0).toString(16).padStart(8, '0');
    }
    return salida.slice(0, largo);
  };
  const filas = (sql, params) => {
    const s = bd.prepare(sql);
    try {
      s.bind(params);
      const r = [];
      while (s.step()) r.push(s.getAsObject());
      return r;
    } finally { s.free(); }
  };
  const metodos = {
    cerrar: () => ({}),
    abrir: () => { if (!bd) { bd = new SQL.Database(); bd.run('PRAGMA foreign_keys=ON'); } return {}; },
    ejecutar: (sql) => { bd.run(sql); return {}; },
    consultar: (sql, p) => ({ r: filas(sql, JSON.parse(p)) }),
    cambiar: (sql, p) => { filas(sql, JSON.parse(p)); const c = bd.getRowsModified(); return { c, i: filas('SELECT last_insert_rowid() AS i', [])[0].i }; },
    copiarBase: () => ({}),
    existe: (r) => ({ x: archivos.has(r) }),
    crearDir: () => ({}),
    escribir: (r, d) => { archivos.set(r, d); return {}; },
    leer: (r) => { if (!archivos.has(r)) throw new Error('ENOENT: ' + r); return { d: archivos.get(r) }; },
    copiar: (a, b) => { archivos.set(b, archivos.get(a) || ''); return {}; },
    listar: (r) => ({ l: [...archivos.keys()].filter((k) => k.startsWith(r + '/')).map((k) => k.slice(r.length + 1)).filter((k) => !k.includes('/')) }),
    info: (r) => ({ s: (archivos.get(r) || '').length, m: Date.now(), f: true }),
    borrar: (r) => { archivos.delete(r); return {}; },
    sha256: (t) => ({ h: resumen(t, 64) }),
    derivar: (secreto, sal, largo) => ({ h: resumen(sal + ':' + secreto, largo * 2) }),
  };
  window.PV_NUCLEO = {};
  for (const [n, f] of Object.entries(metodos)) window.PV_NUCLEO[n] = (...a) => { try { return JSON.stringify(f(...a)); } catch (e) { return JSON.stringify({ e: String(e.message || e) }); } };

  await carga('backend.js');
  const r = await fetch('/api/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ barName: negocio, adminName: 'Dueño', pin: '9157', demo: true }) });
  if (!r.ok) throw new Error('setup ' + r.status + ' ' + await r.text());
  // entra de una vez como dueño: es una base de ejemplo que solo existe en esta pestaña
  const e = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Dueño', password: '9157' }) });
  const sesion = await e.json();
  try { localStorage.setItem('barra_token', sesion.token); localStorage.setItem('pv_usuario', 'Dueño'); } catch { /* sin almacenamiento */ }
  // demostración: sin ayuda inicial y sin nada que pida usuario o contraseña
  try { localStorage.setItem('pv_ayuda_' + (sesion.user ? sesion.user.id : 1), '1'); } catch { /* sin almacenamiento */ }
  new MutationObserver(() => {
    for (const b of document.querySelectorAll('button')) if (/^(Cambiar mi contraseña|Cambiar de usuario)$/.test(b.textContent.trim())) b.style.display = 'none';
  }).observe(document.body, { childList: true, subtree: true });
  await carga(document.body.dataset.app);
})().catch((e) => { console.error(e); document.getElementById('app').innerHTML = '<p style="color:#fff;font:16px system-ui;padding:24px;text-align:center">No se pudo abrir la demostración en este navegador. Prueba con Chrome actualizado.</p>'; });
