// /rash-foto — PUERTA TEMPORAL (6-12-2026) para generar fotos de las gorras RASH Ferro con
// el mismo "dibujante" (fal.ai) que usa el Party Studio (/inventa). No tiene nada que ver con
// Kids & Kafé: está aquí solo porque la clave FAL_KEY vive en este proyecto de Cloudflare.
//
// Qué hace: recibe un texto + fotos de la gorra (URLs públicas de rashferro.com), se lo pasa al
// modelo "nano-banana-pro/edit" de fal.ai (pone la gorra real en una persona; 0,15 $ por
// imagen, se cobra del saldo de fal) y devuelve la imagen.
//
// Candados, porque este repositorio es público:
//   1. contraseña en la cabecera `x-clave` (CLAVE, abajo); sin ella, 403.
//   2. tope TOTAL de imágenes (TOPE) contado en INVENTA_KV (el mismo KV del Party Studio).
//   3. caduca sola (CADUCA): después de esa fecha contesta 410 aunque siga subida.
// Cuando se acabe el trabajo: BORRAR este archivo del repositorio.
//
// Uso (desde un terminal):
//   POST https://www.kidsandkafe.es/rash-foto   cabeceras: x-clave, content-type: application/json
//        cuerpo: { "prompt": "...", "image_urls": ["https://rashferro.com/spin360/17.jpg"],
//                  "aspect_ratio": "4:5", "resolution": "1K" }
//        → { images:[{url}], description } o, si tarda más de ~12 s, { pending:true, request_id }
//        (Cloudflare corta las respuestas largas: por eso el POST no espera más y se recoge con GET)
//   GET  https://www.kidsandkafe.es/rash-foto?id=<request_id>   (misma cabecera x-clave)
//        → el resultado cuando esté.

const CLAVE  = 'el3IgA2bOo8glev7wTJ-cLYuIgEtBRkw';
const TOPE   = 40;                                   // imágenes en total, de por vida de la puerta
const CADUCA = Date.parse('2026-12-31T23:59:59Z');
const MODELO = 'fal-ai/nano-banana-pro/edit';
// Para preguntar por una petición, fal quiere la app SIN el sub-path (/edit): fal-ai/nano-banana-pro.
const APP = MODELO.split('/').slice(0, 2).join('/');

// Ojo: NUNCA devolver 5xx: Cloudflare cambia el cuerpo por su página "error code: 502" y se
// pierde el detalle. Los fallos del dibujante van con 200 y `error` dentro del JSON.
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function candados(request, env){
  if (Date.now() > CADUCA) return json({ error: 'caducado', mensaje: 'Esta puerta ya ha caducado. Bórrala del repositorio.' }, 410);
  if (request.headers.get('x-clave') !== CLAVE) return json({ error: 'no' }, 403);
  if (!env.FAL_KEY) return json({ error: 'sin_clave', mensaje: 'Falta FAL_KEY en Cloudflare.' });
  return null;
}

async function espera(job, H, ms){
  // Igual que en /inventa: se pregunta el estado hasta que acaba o se agota el tiempo.
  const fin = Date.now() + ms;
  while (Date.now() < fin){
    await new Promise(r => setTimeout(r, 1500));
    const st = await fetch(job.status_url, { headers: H }).then(r => r.json()).catch(() => null);
    if (!st) continue;
    if (st.status === 'COMPLETED'){ const r = await fetch(job.response_url, { headers: H }); const d = await r.json().catch(() => ({})); if (!r.ok) d.error = 'fal_' + r.status; return d; }
    if (st.status === 'FAILED' || st.status === 'CANCELLED') return { error: 'fal_' + st.status, detalle: st };
  }
  return { pending: true, request_id: job.request_id };
}

export async function onRequestPost({ request, env }){
  const no = candados(request, env); if (no) return no;

  // tope total (si por lo que sea no hay KV, no se bloquea: la contraseña y la caducidad siguen)
  const KV = env.INVENTA_KV;
  if (KV){
    const n = parseInt((await KV.get('rash-foto-total')) || '0', 10);
    if (n >= TOPE) return json({ error: 'tope', mensaje: 'Tope de ' + TOPE + ' imágenes alcanzado. Sube TOPE en rash-foto.js si hace falta.' }, 429);
    await KV.put('rash-foto-total', String(n + 1));
  }

  let b; try { b = await request.json(); } catch { return json({ error: 'json' }, 400); }
  if (!b || !b.prompt) return json({ error: 'sin_prompt' }, 400);

  const H = { 'Authorization': 'Key ' + env.FAL_KEY, 'Content-Type': 'application/json' };
  const sub = await fetch('https://queue.fal.run/' + MODELO, {
    method: 'POST', headers: H,
    body: JSON.stringify({
      prompt: b.prompt,
      image_urls: Array.isArray(b.image_urls) ? b.image_urls.slice(0, 6) : [],
      aspect_ratio: b.aspect_ratio || '4:5',
      resolution: b.resolution || '1K',          // 2K cuesta igual; 4K el doble
      output_format: 'jpeg',
      num_images: 1,
      safety_tolerance: '4'
    })
  });
  if (!sub.ok) return json({ error: 'fal_' + sub.status, detalle: (await sub.text().catch(() => '')).slice(0, 300) });
  const job = await sub.json().catch(() => null);
  if (!job || !job.status_url) return json({ error: 'cola', detalle: job });

  return json(await espera(job, H, 12000));
}

export async function onRequestGet({ request, env }){
  const no = candados(request, env); if (no) return no;
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return json({ error: 'sin_id' }, 400);
  const H = { 'Authorization': 'Key ' + env.FAL_KEY };
  const base = 'https://queue.fal.run/' + APP + '/requests/' + encodeURIComponent(id);
  const st = await fetch(base + '/status', { headers: H }).then(r => r.json()).catch(() => null);
  if (!st) return json({ error: 'estado' });
  if (st.status !== 'COMPLETED') return json({ pending: true, request_id: id, estado: st.status });
  const r = await fetch(base, { headers: H }); const d = await r.json().catch(() => ({})); if (!r.ok) d.error = 'fal_' + r.status; return json(d);
}
