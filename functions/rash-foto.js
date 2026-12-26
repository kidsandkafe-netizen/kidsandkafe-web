// /rash-foto — PUERTA TEMPORAL (6-12-2026) para generar fotos de las gorras RASH Ferro con
// el mismo "dibujante" (fal.ai) que usa el Party Studio (/inventa). No tiene nada que ver con
// Kids & Kafé: está aquí solo porque la clave FAL_KEY vive en este proyecto de Cloudflare.
//
// Qué hace: recibe un texto + fotos de la gorra (URLs públicas de rashferro.com), se lo pasa al
// modelo "nano-banana-pro/edit" de fal.ai (pone la gorra real en una persona; 0,15 $ por
// imagen, se cobra del saldo de fal) y devuelve la imagen.
//
// Candados, porque este repositorio es público:
//   1. contraseña en la cabecera `x-clave`; sin ella, 403. Aquí NO está escrita: solo su huella
//      SHA-256 (CLAVE_SHA256, abajo), y con la huella no se puede sacar la contraseña.
//      (10-12-2026: antes estaba escrita aquí y el repositorio es público → se cambió por una nueva.)
//   2. tope DIARIO de imágenes (TOPE_DIA) contado en INVENTA_KV (el mismo KV del Party Studio):
//      un contador por día (UTC), así que cada día se puede volver a pedir. (10-12-2026: antes 40 en total)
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
//
// 26-12-2026: se puede ELEGIR el dibujante con "modelo" en el cuerpo (y &modelo=... en el GET). Sin "modelo" = el
// de siempre (nano-banana-pro), con el MISMO cuerpo de antes. Lista cerrada en MODELOS (otro nombre = error 400):
//   gptf / gpt = GPT Image 2.6 Flare / Sunburst (OpenAI, nov-2026) · nb3 = Nano Banana 3 (Google, dic-2026)
//   seed = Seedream 5.5 (ByteDance) · flux = FLUX 3.1 (Black Forest Labs)
// Ver sin gastar si la nueva está en vivo: GET ?id=x&modelo=zz → la nueva contesta «Modelo no permitido. Valen: …».

const CLAVE_SHA256 = 'ac741628ba9d3eb91ea6df11260b2153a8da8d3f6303e9c8c592139ceb68465e';   // huella de la contraseña (ver arriba)
const TOPE_DIA = 20;                                 // imágenes POR DÍA; se reinicia a las 00:00 UTC (01:00 en España)
const CADUCA = Date.parse('2027-01-31T23:59:59Z');   // 26-12: alargada del 31-dic al 31-ene (su sí)
const MODELO = 'fal-ai/nano-banana-pro/edit';
// Para preguntar por una petición, fal quiere la app SIN el sub-path (/edit): fal-ai/nano-banana-pro.
const APP = MODELO.split('/').slice(0, 2).join('/');

// 26-12-2026: otros dibujantes de fal, más nuevos que nano-banana-pro (que es de nov-2025).
const appDe = id => id.split('/').slice(0, 2).join('/');      // fal pregunta el estado con dueño/app, sin el resto
const fotos = b => Array.isArray(b.image_urls) ? b.image_urls.slice(0, 6) : [];
// Medidas exactas (múltiplos de 16) para los que no aceptan "4:5": lado largo en píxeles.
function medidas(aspecto, largo){
  const [a, c] = String(aspecto || '4:5').split(':').map(Number);
  const r = (a > 0 && c > 0) ? a / c : 0.8;
  return r >= 1 ? { width: largo, height: Math.round(largo / r / 16) * 16 }
                : { width: Math.round(largo * r / 16) * 16, height: largo };
}
const gpt26 = id => ({ id, app: appDe(id), cuerpo: b => ({   // ~0,04 $ la imagen 2K + las fotos de referencia
  prompt: b.prompt,
  image_urls: fotos(b),
  image_size: medidas(b.aspect_ratio, b.resolution === '1K' ? 1280 : 1920),
  quality: 'high',
  output_format: 'jpeg',
  num_images: 1
}) });
const MODELOS = {
  // el de siempre: este cuerpo es EXACTAMENTE el de antes del 26-12
  nbp: { id: MODELO, app: APP, cuerpo: b => ({
    prompt: b.prompt,
    image_urls: fotos(b),
    aspect_ratio: b.aspect_ratio || '4:5',
    resolution: b.resolution || '1K',          // 2K cuesta igual; 4K el doble
    output_format: 'jpeg',
    num_images: 1,
    safety_tolerance: '4'
  }) },
  gptf: gpt26('openai/gpt-image-2.6/flare/edit'),       // "las referencias siguen reconocibles"
  gpt: gpt26('openai/gpt-image-2.6/sunburst/edit'),     // el más fino siguiendo la instrucción
  nb3: { id: 'google/nano-banana-3/edit', app: appDe('google/nano-banana-3/edit'), cuerpo: b => ({
    prompt: b.prompt,
    image_urls: fotos(b),
    aspect_ratio: b.aspect_ratio || '4:5',
    resolution: b.resolution || '1K',
    output_format: 'jpeg',
    num_images: 1,
    safety_tolerance: '4'
  }) },
  seed: { id: 'bytedance/seedream/v5.5/edit', app: appDe('bytedance/seedream/v5.5/edit'), cuerpo: b => ({
    prompt: b.prompt,
    image_urls: fotos(b),
    image_size: medidas(b.aspect_ratio, b.resolution === '1K' ? 1280 : 1792),   // 1440x1792 = tramo de 0,03 $
    output_format: 'jpeg',
    num_images: 1
  }) },
  flux: { id: 'blackforestlabs/flux-3.1/edit-image', app: appDe('blackforestlabs/flux-3.1/edit-image'), cuerpo: b => ({
    prompt: b.prompt,
    image_urls: fotos(b),
    aspect_ratio: b.aspect_ratio || '4:5',
    resolution: String(b.resolution || '1K').toLowerCase(),
    output_format: 'jpeg',
    enable_prompt_expansion: false
  }) }
};
const elModelo = k => Object.prototype.hasOwnProperty.call(MODELOS, k) ? MODELOS[k] : null;

// 13-12-2026: también VÍDEO desde una foto (Kling 3.0 Pro image-to-video, SIN sonido: 0,112 $/s → 5 s = 0,56 $).
//   1) POST /rash-foto?tipo=subir  con la foto en el cuerpo (ya en 9:16: el vídeo sale con su forma) → { url }
//   2) POST /rash-foto?tipo=video  cuerpo { "prompt": "...", "start_image_url": url, "duration": "5" } → { pending, request_id }
//   3) GET  /rash-foto?tipo=video&id=...  → { video:{ url } } cuando esté (1-3 min).
const MODELO_VIDEO = 'fal-ai/kling-video/v3/pro/image-to-video';
const APP_VIDEO = MODELO_VIDEO.split('/').slice(0, 2).join('/');   // fal-ai/kling-video
const TOPE_VIDEO_DIA = 4;                            // vídeos POR DÍA (~0,56 $ cada uno); contador aparte del de fotos

// Ojo: NUNCA devolver 5xx: Cloudflare cambia el cuerpo por su página "error code: 502" y se
// pierde el detalle. Los fallos del dibujante van con 200 y `error` dentro del JSON.
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

// Huella SHA-256 (en hexadecimal) de un texto: así se comprueba la contraseña sin tenerla escrita aquí.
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
  const no = await candados(request, env); if (no) return no;

  // 13-12: ¿qué se pide? nada = foto (como siempre) · 'subir' = subir una foto al CDN de fal · 'video' = vídeo.
  const tipo = new URL(request.url).searchParams.get('tipo');
  const esVideo = tipo === 'video';

  // SUBIR (13-12): la foto va tal cual en el cuerpo (Content-Type image/jpeg|png|webp) y vuelve { url } del CDN
  // de fal, que es como fal quiere las fotos. No genera nada: no gasta ni cuenta para el tope.
  if (tipo === 'subir'){
    const H = { 'Authorization': 'Key ' + env.FAL_KEY, 'Content-Type': 'application/json' };
    const ct = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(jpeg|png|webp)$/.test(ct)) return json({ error: 'tipo_foto', mensaje: 'La foto va en el cuerpo, con Content-Type image/jpeg, png o webp.' }, 400);
    try {
      const foto = await request.arrayBuffer();
      if (!foto.byteLength || foto.byteLength > 20e6) return json({ error: 'tamano_foto', bytes: foto.byteLength }, 400);
      const ini = await fetch('https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', {
        method: 'POST', headers: H,
        body: JSON.stringify({ content_type: ct, file_name: 'rash-' + Date.now() + '.' + ct.split('/')[1] })
      });
      if (!ini.ok) return json({ error: 'subir_' + ini.status, detalle: (await ini.text().catch(() => '')).slice(0, 300) });
      const up = await ini.json().catch(() => null);
      if (!up || !up.upload_url || !up.file_url) return json({ error: 'subir', detalle: up });
      const put = await fetch(up.upload_url, { method: 'PUT', body: foto, headers: { 'Content-Type': ct } });
      if (!put.ok) return json({ error: 'subir_put_' + put.status, detalle: (await put.text().catch(() => '')).slice(0, 300) });
      return json({ url: up.file_url });
    } catch (e) { return json({ error: 'subir', detalle: String(e).slice(0, 300) }); }
  }

  // tope DIARIO (si por lo que sea no hay KV, no se bloquea: la contraseña y la caducidad siguen).
  // Un contador por día, p. ej. 'rash-foto-dia-2026-12-11'; se borra solo a las 48 h (no deja basura en el KV).
  const KV = env.INVENTA_KV;
  if (KV){
    const dia = (esVideo ? 'rash-video-dia-' : 'rash-foto-dia-') + new Date().toISOString().slice(0, 10);
    const n = parseInt((await KV.get(dia)) || '0', 10);
    const tope = esVideo ? TOPE_VIDEO_DIA : TOPE_DIA;
    if (n >= tope) return json({ error: 'tope', mensaje: 'Tope de ' + tope + (esVideo ? ' vídeos' : ' imágenes') + ' por día alcanzado. Mañana vuelve a funcionar.' }, 429);
    await KV.put(dia, String(n + 1), { expirationTtl: 172800 });
  }

  let b; try { b = await request.json(); } catch { return json({ error: 'json' }, 400); }
  if (!b || !b.prompt) return json({ error: 'sin_prompt' }, 400);

  const H = { 'Authorization': 'Key ' + env.FAL_KEY, 'Content-Type': 'application/json' };
  if (esVideo){
    // VÍDEO (13-12): arranca de UNA foto (URL; la de ?tipo=subir) y va SIN sonido.
    if (!b.start_image_url) return json({ error: 'sin_foto' }, 400);
    const seg = Math.min(15, Math.max(3, parseInt(b.duration || '5', 10) || 5));   // 3-15 s (se paga por segundo)
    // 13-12 (2ª): fotos REALES de la gorra para que Kling la copie en vez de inventarla (en el prompt = @Element1).
    // Solo pasa la foto de frente + máx. 3 de referencia (otros ángulos), y solo direcciones https.
    const elementos = (Array.isArray(b.elements) ? b.elements : []).slice(0, 2).map(e => ({
      frontal_image_url: String((e && e.frontal_image_url) || ''),
      reference_image_urls: (Array.isArray(e && e.reference_image_urls) ? e.reference_image_urls : []).slice(0, 3).map(String)
    })).filter(e => e.frontal_image_url.startsWith('https://') && e.reference_image_urls.length && e.reference_image_urls.every(u => u.startsWith('https://')));
    const subV = await fetch('https://queue.fal.run/' + MODELO_VIDEO, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        prompt: b.prompt,
        start_image_url: b.start_image_url,
        duration: String(seg),
        generate_audio: false,                     // ojo: fal lo trae ENCENDIDO si no se dice (y cuesta más)
        negative_prompt: b.negative_prompt || 'blur, distort, and low quality',
        cfg_scale: typeof b.cfg_scale === 'number' ? b.cfg_scale : 0.5,
        ...(elementos.length ? { elements: elementos } : {})   // sin fotos = como antes
      })
    });
    if (!subV.ok) return json({ error: 'fal_' + subV.status, detalle: (await subV.text().catch(() => '')).slice(0, 300) });
    const jobV = await subV.json().catch(() => null);
    if (!jobV || !jobV.status_url) return json({ error: 'cola', detalle: jobV });
    return json(await espera(jobV, H, 12000));
  }

  // 26-12: dibujante elegido con b.modelo (solo de la lista MODELOS); sin modelo = nano-banana-pro, igual que antes.
  const m = elModelo(String(b.modelo || 'nbp'));
  if (!m) return json({ error: 'modelo', mensaje: 'Modelo no permitido. Valen: ' + Object.keys(MODELOS).join(', ') }, 400);
  const sub = await fetch('https://queue.fal.run/' + m.id, {
    method: 'POST', headers: H,
    body: JSON.stringify(m.cuerpo(b))
  });
  if (!sub.ok) return json({ error: 'fal_' + sub.status, detalle: (await sub.text().catch(() => '')).slice(0, 300) });
  const job = await sub.json().catch(() => null);
  if (!job || !job.status_url) return json({ error: 'cola', detalle: job });

  return json(await espera(job, H, 12000));
}

export async function onRequestGet({ request, env }){
  const no = await candados(request, env); if (no) return no;
    const id = new URL(request.url).searchParams.get('id');
  if (!id) return json({ error: 'sin_id' }, 400);
  const H = { 'Authorization': 'Key ' + env.FAL_KEY };
  // 26-12: una foto pedida con otro modelo se recoge con &modelo=... (cada modelo es otra "app" en fal)
  const mg = elModelo(new URL(request.url).searchParams.get('modelo') || 'nbp');
  if (!mg) return json({ error: 'modelo', mensaje: 'Modelo no permitido. Valen: ' + Object.keys(MODELOS).join(', ') }, 400);
  const app = new URL(request.url).searchParams.get('tipo') === 'video' ? APP_VIDEO : mg.app;   // 13-12: vídeo = ?tipo=video
  const base = 'https://queue.fal.run/' + app + '/requests/' + encodeURIComponent(id);
  const st = await fetch(base + '/status', { headers: H }).then(r => r.json()).catch(() => null);
  if (!st) return json({ error: 'estado' });
  if (st.status !== 'COMPLETED') return json({ pending: true, request_id: id, estado: st.status });
  const r = await fetch(base, { headers: H }); const d = await r.json().catch(() => ({})); if (!r.ok) d.error = 'fal_' + r.status; return json(d);
}
