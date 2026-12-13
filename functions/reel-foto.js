// /reel-foto — PUERTA TEMPORAL (13-12-2026) para hacer las imágenes y clips de los REELS de la app
// Kids & Kafé con el mismo "dibujante" (fal.ai) que usan el Party Studio (/inventa) y /rash-foto.
// Está aquí porque la clave FAL_KEY vive en este proyecto de Cloudflare (y nadie la puede leer).
//
// Qué hace:
//   · FOTO desde texto (sin image_urls)  → modelo "nano-banana-pro"       (0,15 $ por imagen)
//   · FOTO a partir de fotos (image_urls) → modelo "nano-banana-pro/edit"  (0,15 $ por imagen)
//   · VÍDEO desde una foto (?tipo=video)  → Kling 3.0 Pro, SIN sonido      (0,112 $/s → 5 s = 0,56 $)
// Lo paga el saldo de fal.ai.
//
// Candados, porque este repositorio es público:
//   1. contraseña en la cabecera `x-clave`; sin ella, 403. Aquí NO está escrita: solo su huella
//      SHA-256 (CLAVE_SHA256). La contraseña está solo en el Mac de Barbara (~/.reel_key).
//   2. tope DIARIO: TOPE_DIA fotos y TOPE_VIDEO_DIA vídeos (contados en INVENTA_KV).
//   3. caduca sola (CADUCA): después de esa fecha contesta 410 aunque siga subida.
// Cuando se acaben los reels: BORRAR este archivo del repositorio.
//
// Uso:
//   POST /reel-foto              cuerpo { "prompt": "...", "aspect_ratio": "9:16", "resolution": "1K",
//                                         "image_urls": [opcional] }
//   POST /reel-foto?tipo=video   cuerpo { "prompt": "...", "start_image_url": "...", "duration": "5" }
//        → { images:[{url}] } / { video:{url} } o, si tarda más de ~12 s, { pending:true, request_id }
//   GET  /reel-foto?id=<request_id>            (foto)
//   GET  /reel-foto?tipo=video&id=<request_id> (vídeo)
//   Siempre con la cabecera x-clave.

const CLAVE_SHA256 = '05891f511b3cd180abea29ba2589203212d5ae9b5998015b97930cb173d7dd2f';   // huella de la contraseña (ver arriba)
const TOPE_DIA = 8;                  // fotos POR DÍA (≈ 1,20 $ como mucho)
const TOPE_VIDEO_DIA = 2;            // vídeos POR DÍA (≈ 1,12 $ como mucho)
const CADUCA = Date.parse('2026-12-31T23:59:59Z');

const MODELO_TEXTO = 'fal-ai/nano-banana-pro';
const MODELO_EDIT = 'fal-ai/nano-banana-pro/edit';
const APP_FOTO = 'fal-ai/nano-banana-pro';                         // para preguntar el estado (sin /edit)
const MODELO_VIDEO = 'fal-ai/kling-video/v3/pro/image-to-video';
const APP_VIDEO = 'fal-ai/kling-video';
// VOZ en español (ElevenLabs) y HABLA (Kling Avatar: una foto + un audio = la persona hablando con la boca sincronizada)
const MODELO_VOZ = 'fal-ai/elevenlabs/tts/multilingual-v2';
const MODELO_VOZ_V3 = 'fal-ai/elevenlabs/tts/eleven-v3';
const APP_VOZ = 'fal-ai/elevenlabs';
const MODELO_HABLA = 'fal-ai/kling-video/ai-avatar/v2/standard';
const APP_HABLA = 'fal-ai/kling-video';
const TOPE_VOZ_DIA = 12;             // frases de voz POR DÍA (céntimos)
const TOPE_HABLA_DIA = 4;            // clips hablando POR DÍA

// Ojo: NUNCA devolver 5xx: Cloudflare cambia el cuerpo por su página "error code: 502".
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

async function sha256hex(txt){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt || ''));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function candados(request, env){
  if (Date.now() > CADUCA) return json({ error: 'caducado', mensaje: 'Esta puerta ya ha caducado. Bórrala del repositorio.' }, 410);
  if ((await sha256hex(request.headers.get('x-clave'))) !== CLAVE_SHA256) return json({ error: 'no' }, 403);
  if (!env.FAL_KEY) return json({ error: 'sin_clave', mensaje: 'Falta FAL_KEY en Cloudflare.' });
  return null;
}

async function espera(job, H, ms){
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
  const no = await candados(request, env); if (no) return no;
  const tipo = new URL(request.url).searchParams.get('tipo') || 'foto';
  const esVideo = tipo === 'video', esVoz = tipo === 'voz', esHabla = tipo === 'habla';

  let b; try { b = await request.json(); } catch { return json({ error: 'json' }, 400); }
  if (!b) return json({ error: 'json' }, 400);
  if (esVoz && !b.text) return json({ error: 'sin_texto' }, 400);
  if (esHabla && (!b.image_url || !b.audio_url)) return json({ error: 'sin_foto_o_audio' }, 400);
  if (!esVoz && !esHabla && !b.prompt) return json({ error: 'sin_prompt' }, 400);
  if (esVideo && !b.start_image_url) return json({ error: 'sin_foto' }, 400);

  // tope DIARIO (un contador por día UTC; se borra solo a las 48 h). Se cuenta después de validar el cuerpo.
  const KV = env.INVENTA_KV;
  if (KV){
    const pref = esVoz ? 'reel-voz-dia-' : esHabla ? 'reel-habla-dia-' : esVideo ? 'reel-video-dia-' : 'reel-foto-dia-';
    const tope = esVoz ? TOPE_VOZ_DIA : esHabla ? TOPE_HABLA_DIA : esVideo ? TOPE_VIDEO_DIA : TOPE_DIA;
    const dia = pref + new Date().toISOString().slice(0, 10);
    const n = parseInt((await KV.get(dia)) || '0', 10);
    if (n >= tope) return json({ error: 'tope', mensaje: 'Tope de ' + tope + ' (' + tipo + ') por día alcanzado. Mañana vuelve a funcionar.' }, 429);
    await KV.put(dia, String(n + 1), { expirationTtl: 172800 });
  }

  const H = { 'Authorization': 'Key ' + env.FAL_KEY, 'Content-Type': 'application/json' };

  if (esVoz){
    // b.modelo === 'v3' → ElevenLabs v3 (más expresivo, admite etiquetas como [pausa]); por defecto v2
    const esV3 = b.modelo === 'v3';
    const cuerpoVoz = esV3
      ? { text: String(b.text).slice(0, 2500), voice: b.voice || 'Aria', language_code: 'es',
          stability: typeof b.stability === 'number' ? b.stability : 0.5 }
      : { text: String(b.text).slice(0, 2500), voice: b.voice || 'Aria', language_code: 'es',
          stability: typeof b.stability === 'number' ? b.stability : 0.55,
          similarity_boost: 0.75,
          style: typeof b.style === 'number' ? b.style : 0.25,
          speed: typeof b.speed === 'number' ? Math.min(1.2, b.speed) : 1 };
    const subA = await fetch('https://queue.fal.run/' + (esV3 ? MODELO_VOZ_V3 : MODELO_VOZ), {
      method: 'POST', headers: H,
      body: JSON.stringify(cuerpoVoz)
    });
    if (!subA.ok) return json({ error: 'fal_' + subA.status, detalle: (await subA.text().catch(() => '')).slice(0, 300) });
    const jobA = await subA.json().catch(() => null);
    if (!jobA || !jobA.status_url) return json({ error: 'cola', detalle: jobA });
    return json(await espera(jobA, H, 12000));
  }

  if (esHabla){
    const subH = await fetch('https://queue.fal.run/' + MODELO_HABLA, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        image_url: b.image_url,
        audio_url: b.audio_url,
        prompt: b.prompt || 'A natural, relaxed woman speaking warmly to the camera, subtle natural head movement, gentle expressions and blinking, soft natural light, cinematic and realistic.'
      })
    });
    if (!subH.ok) return json({ error: 'fal_' + subH.status, detalle: (await subH.text().catch(() => '')).slice(0, 300) });
    const jobH = await subH.json().catch(() => null);
    if (!jobH || !jobH.status_url) return json({ error: 'cola', detalle: jobH });
    return json(await espera(jobH, H, 12000));
  }

  if (esVideo){
    const seg = Math.min(10, Math.max(3, parseInt(b.duration || '5', 10) || 5));
    const subV = await fetch('https://queue.fal.run/' + MODELO_VIDEO, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        prompt: b.prompt,
        start_image_url: b.start_image_url,
        duration: String(seg),
        generate_audio: b.audio === true,   // true → Kling genera también la voz (el diálogo va entre comillas en el prompt)
        negative_prompt: b.negative_prompt || 'blur, distort, and low quality',
        cfg_scale: 0.5
      })
    });
    if (!subV.ok) return json({ error: 'fal_' + subV.status, detalle: (await subV.text().catch(() => '')).slice(0, 300) });
    const jobV = await subV.json().catch(() => null);
    if (!jobV || !jobV.status_url) return json({ error: 'cola', detalle: jobV });
    return json(await espera(jobV, H, 12000));
  }

  const refs = Array.isArray(b.image_urls) ? b.image_urls.slice(0, 6) : [];
  const cuerpo = {
    prompt: b.prompt,
    aspect_ratio: b.aspect_ratio || '9:16',
    resolution: b.resolution || '1K',
    output_format: 'jpeg',
    num_images: 1,
    safety_tolerance: '4'
  };
  if (refs.length) cuerpo.image_urls = refs;
  const sub = await fetch('https://queue.fal.run/' + (refs.length ? MODELO_EDIT : MODELO_TEXTO), {
    method: 'POST', headers: H, body: JSON.stringify(cuerpo)
  });
  if (!sub.ok) return json({ error: 'fal_' + sub.status, detalle: (await sub.text().catch(() => '')).slice(0, 300) });
  const job = await sub.json().catch(() => null);
  if (!job || !job.status_url) return json({ error: 'cola', detalle: job });
  return json(await espera(job, H, 12000));
}

export async function onRequestGet({ request, env }){
  const no = await candados(request, env); if (no) return no;
  const q = new URL(request.url).searchParams;
  const id = q.get('id');
  if (!id) return json({ error: 'sin_id' }, 400);
  const H = { 'Authorization': 'Key ' + env.FAL_KEY };
  const t = q.get('tipo');
  const app = t === 'video' ? APP_VIDEO : t === 'voz' ? APP_VOZ : t === 'habla' ? APP_HABLA : APP_FOTO;
  const base = 'https://queue.fal.run/' + app + '/requests/' + encodeURIComponent(id);
  const st = await fetch(base + '/status', { headers: H }).then(r => r.json()).catch(() => null);
  if (!st) return json({ error: 'estado' });
  if (st.status !== 'COMPLETED') return json({ pending: true, request_id: id, estado: st.status });
  const r = await fetch(base, { headers: H }); const d = await r.json().catch(() => ({})); if (!r.ok) d.error = 'fal_' + r.status; return json(d);
}
