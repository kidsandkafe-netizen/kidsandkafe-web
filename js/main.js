/* ╔══════════════════════════════════════════════════════════════╗
   ║  TABLÓN DE LA SEMANA  —  EDITA SOLO ESTO CADA SEMANA  👇        ║
   ║  · titulo : la frase de arriba del tablón                      ║
   ║  · cosas  : una línea por novedad (emoji + texto).             ║
   ║             pon **negrita** con <b>...</b>. Añade o quita las  ║
   ║             que quieras (1, 2, 3...).                          ║
   ║  · boton  : texto del botón rosa                               ║
   ╚══════════════════════════════════════════════════════════════╝ */
var TABLON = {
  etiqueta: '🔥 ¡Plazas limitadas!',
  titulo: '¡Llega el <em>verano</em>!',
  cosas: [
    { emo:'☀️', titulo:'Summer Camp', detalle:'Juegos, amigos y aventuras hasta la 1ª semana de septiembre' }
  ],
  gancho: 'Días completos de diversión · grupos reducidos · ¡reserva ya tu semana!',
  boton: 'Reserva tu plaza →'
};
(function(){
  var board = document.querySelector('.hero-board');
  if (!board) return;
  var k = board.querySelector('.hb-kicker'); if (k && TABLON.etiqueta) k.textContent = TABLON.etiqueta;
  var t = board.querySelector('.hb-title'); if (t) t.innerHTML = TABLON.titulo;
  var ga = board.querySelector('.hb-gancho');
  if (ga){ if (TABLON.gancho){ ga.textContent = TABLON.gancho; } else { ga.style.display = 'none'; } }
  var g = board.querySelector('.hb-go'); if (g) g.textContent = TABLON.boton;

  var stage = board.querySelector('.hb-stage');
  var dots  = board.querySelector('.hb-dots');
  if (!stage) return;
  var items = TABLON.cosas;

  var item = stage.querySelector('.hb-item');
  var emo  = item.querySelector('.hb-emo');
  var txt  = item.querySelector('.hb-txt');
  // etiqueta sobre el globo del hero: muestra la oferta de la semana
  var tagEmo = document.querySelector('.balloon-tag .balloon-tag-emo');
  var tagTxt = document.querySelector('.balloon-tag .balloon-tag-txt');
  // los puntitos solo tienen sentido si hay más de una novedad
  if (dots) dots.style.display = (items.length > 1) ? 'flex' : 'none';
  if (dots && items.length > 1) dots.innerHTML = items.map(function(){ return '<span></span>'; }).join('');
  var elDots = (dots && items.length > 1) ? dots.querySelectorAll('span') : [];

  var i = 0;
  function paint(n){
    var c = items[n];
    emo.textContent = c.emo;
    txt.innerHTML = '<b>'+c.titulo+'</b>'+c.detalle;
    if (tagEmo) tagEmo.textContent = c.emo;
    if (tagTxt) tagTxt.textContent = c.titulo;
    for (var k=0;k<elDots.length;k++){ elDots[k].classList.toggle('on', k===n); }
  }
  paint(0);
  if (items.length > 1){
    setInterval(function(){
      // sale el actual hacia la izquierda
      item.style.transition = 'opacity .3s ease, transform .3s ease';
      item.style.opacity = '0';
      item.style.transform = 'translateX(-34px)';
      setTimeout(function(){
        i = (i+1)%items.length; paint(i);
        // coloca el siguiente a la derecha (sin animar) y luego lo desliza a su sitio
        item.style.transition = 'none';
        item.style.transform = 'translateX(34px)';
        void item.offsetWidth;                     // fuerza el repintado
        item.style.transition = 'opacity .35s ease, transform .35s ease';
        item.style.opacity = '1';
        item.style.transform = 'translateX(0)';
      }, 300);
    }, 4000);
  }
})();

// reveal on scroll
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:.12,rootMargin:'0px 0px -8% 0px'});
document.querySelectorAll('[data-rv]').forEach(function(el){io.observe(el);});

// nav scrolled + progress bar
var hdr=document.getElementById('hdr'),prog=document.getElementById('prog');
function onScroll(){var y=window.scrollY||0;if(hdr)hdr.classList.toggle('scrolled',y>30);if(prog){var h=document.documentElement.scrollHeight-window.innerHeight;prog.style.width=(h>0?(y/h*100):0)+'%';}}
window.addEventListener('scroll',onScroll,{passive:true});onScroll();

// mobile menu
var nav=document.getElementById('nav');
document.querySelectorAll('.navlinks a').forEach(function(a){a.addEventListener('click',function(){if(nav)nav.classList.remove('open');});});

// hero parallax
var hv=document.querySelector('.hero-visual');
window.addEventListener('scroll',function(){if(window.innerWidth>900&&hv){hv.style.transform='translateY('+(window.scrollY*0.06)+'px)';}},{passive:true});

// card tilt
document.querySelectorAll('.zona,.pcard').forEach(function(c){
  c.addEventListener('mousemove',function(e){var r=c.getBoundingClientRect();var x=(e.clientX-r.left)/r.width-.5;var y=(e.clientY-r.top)/r.height-.5;c.style.transform='translateY(-8px) perspective(700px) rotateX('+(-y*5)+'deg) rotateY('+(x*5)+'deg)';});
  c.addEventListener('mouseleave',function(){c.style.transform='';});
});

// gallery lightbox
var lb=document.getElementById('lightbox');
if(lb){var lbimg=lb.querySelector('img');
  document.querySelectorAll('.gal img').forEach(function(im){im.addEventListener('click',function(){lbimg.src=im.src;lb.classList.add('on');});});
  lb.addEventListener('click',function(){lb.classList.remove('on');});
}

// youtube facade (carga el iframe al pulsar)
var yt=document.getElementById('ytvideo');
if(yt){yt.addEventListener('click',function(){
  var id=yt.getAttribute('data-yt');
  if(!id||id==='YOUR_VIDEO_ID'){ alert('Pega aquí el enlace de tu vídeo de YouTube 🙂'); return; }
  yt.innerHTML='<iframe src="https://www.youtube.com/embed/'+id+'?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>';
});}

// boletín (suscripción) — abre el correo; luego conectamos Mailchimp/Brevo
function suscribirBoletin(e){e.preventDefault();var em=document.getElementById('news-email').value;
  window.location.href='mailto:kidsandkafe@gmail.com?subject=Suscripción al boletín&body=Quiero suscribirme al boletín: '+encodeURIComponent(em);
  return false;}

// Botón flotante "Reservar" (en todas las páginas)
(function(){
  var rf=document.createElement('a');
  rf.href = (location.pathname.indexOf('contacto')>-1) ? '#app' : 'contacto.html#app';
  rf.className='reserve-float';
  rf.textContent='📅 Reservar';
  rf.setAttribute('aria-label','Reservar');
  document.body.appendChild(rf);

  /* El botón se aparta solo cuando tapa algo importante.
     Es fixed: flota por encima y no ocupa sitio, así que no hay margen que
     lo esquive. La única cura es que mire lo que tiene debajo.
     Al apartarse se pone pointer-events:none (ver .reserve-float.tapado en
     style.css): así el navegador deja de contarlo al preguntar "¿quién hay
     en este punto?" y en la vuelta siguiente ve lo de debajo y sabe cuándo
     puede volver. Si se apartara moviéndose, preguntaría por el sitio
     equivocado; por eso solo se desvanece, no se mueve. */
  var ESTORBA='a,button,.btn,h1,h2,h3,h4,.pk-big,.price,.opt-precio';
  /* Solo se aparta de cosas del TAMAÑO de un botón o un título.
     Medido: sin este límite el botón se escondía el 49% del recorrido en la
     portada, porque ahí hay tarjetas enteras que son un enlace gigante y
     contaban como estorbo. Tapar la esquina de una tarjeta de 700x400 no
     molesta a nadie; tapar un botón de "Consultar" sí. Con el límite baja
     al 32% en la portada y se queda en el 27% de cumpleaños. */
  var MAX_AREA=60000;
  var pedido=null;

  function tapaAlgo(){
    var c=rf.getBoundingClientRect();
    if(!c.width) return false;
    var pts=[[c.left+6,c.top+4],[c.left+6,c.bottom-4],
             [c.left+c.width/2,c.top+c.height/2],
             [c.right-6,c.top+4],[c.right-6,c.bottom-4],
             [c.left+c.width/2,c.top+2]];
    for(var i=0;i<pts.length;i++){
      var bajo=document.elementsFromPoint(pts[i][0],pts[i][1]);
      for(var j=0;j<bajo.length;j++){
        var e=bajo[j];
        if(e===rf||e===document.body||e===document.documentElement) continue;
        if(!e.closest) continue;
        if(e.closest('.reserve-float,.wa-float,header')) continue;
        var m=e.closest(ESTORBA);
        if(!m) continue;
        var r=m.getBoundingClientRect();
        if(r.width*r.height>MAX_AREA) continue;
        return true;
      }
    }
    return false;
  }

  function repasa(){
    pedido=null;
    rf.classList.toggle('tapado', tapaAlgo());
  }
  /* Se agrupan los avisos de scroll cada 60 ms con un temporizador normal.
     Se probó con requestAnimationFrame y es más fino, pero el navegador lo
     congela cuando la pestaña no está pintando y el botón se quedaba sin
     enterarse. Un temporizador siempre corre. */
  function pide(){ if(!pedido) pedido=setTimeout(repasa,60); }

  addEventListener('scroll',pide,{passive:true});
  addEventListener('resize',pide);
  setTimeout(repasa,300);
})();

// El globo del hero reacciona al ratón (parallax suave)
(function(){
  var hero=document.querySelector('.hero'), balloon=document.querySelector('.balloon');
  if(!hero||!balloon||window.innerWidth<=900) return;
  hero.addEventListener('mousemove',function(e){
    var r=hero.getBoundingClientRect();
    var x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
    balloon.style.transition='transform .25s ease-out';
    balloon.style.transform='translate('+(x*30)+'px,'+(y*22)+'px) rotate('+(x*5)+'deg)';
  });
  hero.addEventListener('mouseleave',function(){ balloon.style.transition='transform .6s ease'; balloon.style.transform=''; });
})();

/* ╔══════════════════════════════════════════════════════════════╗
   ║  COOKIES + LEGAL  —  banner de consentimiento + enlaces pie    ║
   ║  · Bloquea el mapa de Google hasta que el usuario acepta.      ║
   ║  · Aislado en su propio try/catch: si algo fallara, el resto   ║
   ║    de la web sigue funcionando igual.                          ║
   ║  · Sin innerHTML: todo se construye con métodos DOM seguros.   ║
   ╚══════════════════════════════════════════════════════════════╝ */
(function(){
  try {
    var KEY='kk_cookie_consent';
    // idioma según carpeta (/ca/ /en/); prefijo para enlazar a las páginas legales (solo existen en la raíz)
    var p=location.pathname;
    var lang = /\/en\//.test(p) ? 'en' : (/\/ca\//.test(p) ? 'ca' : 'es');
    var pre  = (lang==='es') ? '' : '../';
    var T = {
      es:{ txt:'Usamos cookies técnicas necesarias y, solo si aceptas, contenido de Google Maps.', more:'Política de cookies', ok:'Aceptar', no:'Solo necesarias', legal:['Aviso legal','Privacidad','Cookies'], mapTxt:'Para ver el mapa, acepta las cookies de Google Maps.', mapBtn:'Ver el mapa', mapLink:'Abrir en Google Maps' },
      ca:{ txt:'Fem servir galetes tècniques necessàries i, només si acceptes, contingut de Google Maps.', more:'Política de galetes', ok:'Acceptar', no:'Només necessàries', legal:['Avís legal','Privadesa','Galetes'], mapTxt:'Per veure el mapa, accepta les galetes de Google Maps.', mapBtn:'Veure el mapa', mapLink:'Obrir a Google Maps' },
      en:{ txt:'We use necessary technical cookies and, only if you accept, Google Maps content.', more:'Cookie policy', ok:'Accept', no:'Only necessary', legal:['Legal notice','Privacy','Cookies'], mapTxt:'To see the map, accept Google Maps cookies.', mapBtn:'Show map', mapLink:'Open in Google Maps' }
    };
    var t = T[lang];
    var LINKS = [pre+'aviso-legal.html', pre+'privacidad.html', pre+'cookies.html'];

    function getConsent(){ try{ return localStorage.getItem(KEY); }catch(e){ return null; } }
    function setConsent(v){ try{ localStorage.setItem(KEY,v); }catch(e){} }
    // helper DOM seguro: crea elemento con estilo y TEXTO (nunca HTML)
    function mk(tag,css,txt){ var e=document.createElement(tag); if(css)e.style.cssText=css; if(txt!=null)e.textContent=txt; return e; }

    // ── estilos (inyectados, sin tocar style.css) ──
    var st=document.createElement('style');
    st.textContent =
      '#kk-cookie{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:9999;max-width:640px;width:calc(100% - 24px);background:#fff;border-radius:18px;box-shadow:0 18px 50px -14px rgba(90,60,45,.45);padding:16px 18px;font-family:Inter,system-ui,sans-serif;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;border:1px solid #E1ECCD}'+
      '#kk-cookie p{margin:0;flex:1 1 260px;font-size:13.5px;line-height:1.5;color:#3f3a34}'+
      '#kk-cookie a.kk-more{color:#5E8240;font-weight:700;text-decoration:underline}'+
      '#kk-cookie .kk-btns{display:flex;gap:8px;flex:0 0 auto}'+
      '#kk-cookie button{border:none;border-radius:12px;padding:10px 16px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit}'+
      '#kk-cookie .kk-no{background:#F2F7E8;color:#5A463C}'+
      '#kk-cookie .kk-ok{background:#6B8268;color:#fff}'+
      '.kk-mapblock{background:#F2F7E8;border:1px dashed #C2D29C;border-radius:18px;padding:26px 20px;text-align:center;color:#5A463C;font-family:Inter,sans-serif}'+
      '.kk-mapblock p{margin:0 0 12px;font-size:14px}'+
      '.kk-mapblock .kk-map-ok{background:#6B8268;color:#fff;border:none;border-radius:12px;padding:11px 18px;font-weight:700;cursor:pointer;font-family:inherit;font-size:14px}'+
      '.kk-mapblock a{display:inline-block;margin-top:10px;color:#5E8240;font-weight:700;text-decoration:underline;font-size:13px}';
    document.head.appendChild(st);

    // ── 1) enlaces legales en el pie (todas las páginas) ──
    (function(){
      var foot=document.querySelector('footer');
      if(!foot || foot.querySelector('.kk-legal-links')) return;
      var bar=mk('div','text-align:center;padding:14px 16px 4px;font-size:13px;font-family:Inter,sans-serif;display:flex;gap:16px;justify-content:center;flex-wrap:wrap');
      bar.className='kk-legal-links';
      t.legal.forEach(function(lbl,i){
        var a=mk('a','color:rgba(255,255,255,.75);text-decoration:none;font-weight:600',lbl);
        a.href=LINKS[i]; bar.appendChild(a);
      });
      (foot.querySelector('.wrap')||foot).appendChild(bar);
    })();

    // ── 2) bloqueo del mapa hasta aceptar ──
    function loadMaps(){
      document.querySelectorAll('iframe[data-src]').forEach(function(f){
        f.src=f.getAttribute('data-src'); f.removeAttribute('data-src');
      });
      document.querySelectorAll('.kk-mapblock').forEach(function(b){
        var url=b.getAttribute('data-map');
        var f=mk('iframe','border:0;display:block'); f.title='Kids & Kafé map';
        f.width='100%'; f.height='420'; f.loading='lazy';
        f.setAttribute('referrerpolicy','no-referrer-when-downgrade'); f.src=url;
        b.parentNode.replaceChild(f,b);
      });
    }
    function blockMaps(){
      document.querySelectorAll('iframe[data-src]').forEach(function(f){
        var url=f.getAttribute('data-src');
        var d=mk('div'); d.className='kk-mapblock'; d.setAttribute('data-map',url);
        var btn=mk('button','',t.mapBtn); btn.className='kk-map-ok'; btn.type='button';
        var a=mk('a',null,t.mapLink+' ↗'); a.href=url.replace('&output=embed',''); a.target='_blank'; a.rel='noopener';
        d.appendChild(mk('p',null,'🗺️ '+t.mapTxt));
        d.appendChild(btn); d.appendChild(document.createElement('br')); d.appendChild(a);
        btn.addEventListener('click',function(){ setConsent('all'); loadMaps(); });
        f.parentNode.replaceChild(d,f);
      });
    }

    // ── 3) banner ──
    function showBanner(){
      if(document.getElementById('kk-cookie')) return;
      var box=mk('div'); box.id='kk-cookie';
      var pEl=mk('p',null,'🍪 '+t.txt+' ');
      var more=mk('a',null,t.more); more.className='kk-more'; more.href=LINKS[2];
      pEl.appendChild(more); pEl.appendChild(document.createTextNode('.'));
      var btns=mk('div'); btns.className='kk-btns';
      var no=mk('button',null,t.no); no.className='kk-no'; no.type='button';
      var ok=mk('button',null,t.ok); ok.className='kk-ok'; ok.type='button';
      btns.appendChild(no); btns.appendChild(ok);
      box.appendChild(pEl); box.appendChild(btns);
      document.body.appendChild(box);
      ok.addEventListener('click',function(){ setConsent('all'); box.remove(); loadMaps(); });
      no.addEventListener('click',function(){ setConsent('necessary'); box.remove(); });
    }

    // ── arranque ──
    var c=getConsent();
    if(c==='all'){ loadMaps(); }
    else { blockMaps(); if(c!=='necessary') showBanner(); }

    // API pública para el botón "cambiar preferencias" en cookies.html
    window.KKCookies={ reset:function(){ try{localStorage.removeItem(KEY);}catch(e){} location.reload(); } };
  } catch(err){ /* si algo falla, la web sigue igual */ }
})();

/* ╔══ NAVIDAD 2026-27 · franja de cierres + avisos con fecha (17-dic-2026) ══╗
   ║ · Franja verde fina arriba, dentro del menú; se esconde al bajar.      ║
   ║ · Se quita SOLA el 7-ene-2027. No sale en cumpleaños. En casal, sin    ║
   ║   enlace (ya estás en el Christmas Camp).                              ║
   ║ · .xnote (contacto) y .xfaq (FAQ de inicio) llevan data-hasta y se     ║
   ║   quitan solos en esa fecha. Solo esas dos clases: los data-hasta de   ║
   ║   talleres/actividades siguen con su propio script.                    ║
   ║ · Aislado en su propio try/catch: si algo falla, la web sigue igual.   ║
   ╚════════════════════════════════════════════════════════════════════════╝ */
(function(){
  try {
    var ahora=Date.now();

    // 1) Avisos escritos en la página: se quitan solos en su fecha
    document.querySelectorAll('.xnote[data-hasta], .xfaq[data-hasta]').forEach(function(el){
      var h=Date.parse(el.getAttribute('data-hasta'));
      if(!isNaN(h) && ahora>h) el.remove();
    });

    // 2) La franja de arriba
    var HASTA=Date.parse('2027-01-07T00:00:00+01:00');
    if(ahora>HASTA) return;
    var p=location.pathname;
    if(/cumpleanos/.test(p)) return;
    var hdr=document.getElementById('hdr');
    if(!hdr || hdr.querySelector('.xbar')) return;
    var lang=/\/en\//.test(p)?'en':(/\/ca\//.test(p)?'ca':'es');
    var T={
      es:{h:'Navidad:', l:' cerramos el 25 y 26 de diciembre y el 1 y 6 de enero · El resto de días, abiertos', s:' cerrado 25 y 26 dic, 1 y 6 ene'},
      en:{h:'Christmas:', l:" we're closed on 25 and 26 December and on 1 and 6 January · Open as usual on all other days", s:' closed 25–26 Dec, 1 & 6 Jan'},
      ca:{h:'Nadal:', l:" tanquem el 25 i 26 de desembre i l'1 i 6 de gener · La resta de dies, oberts", s:' tancat 25 i 26 des., 1 i 6 gen.'}
    }[lang];

    var st=document.createElement('style');
    st.textContent=
      '.xbar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;background:#1F4D36;color:#FFF7EC;font:600 13.5px/1.35 "Nunito",system-ui,sans-serif;padding:9px 16px;text-align:center}'+
      '.xbar b{font-weight:800;color:#F3DA96}.xbar .st{color:#F3DA96;font-size:12px}'+
      '.xbar a{color:#F3DA96;font-weight:800;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}'+
      '.xbar .s{display:none}'+
      'header.scrolled .xbar{display:none}'+
      '@media (max-width:560px){.xbar{font-size:12.5px;padding:8px 12px;gap:4px 8px}.xbar .l{display:none}.xbar .s{display:inline}}'+
      'header .xbar{margin-top:-6px}';
    document.head.appendChild(st);

    function mk(tag,cls,txt){ var e=document.createElement(tag); if(cls) e.className=cls; if(txt) e.textContent=txt; return e; }
    var bar=mk('div','xbar'); bar.setAttribute('role','note');
    bar.appendChild(mk('span','st','✦'));
    var l=mk('span','l'); l.appendChild(mk('b','',T.h)); l.appendChild(document.createTextNode(T.l)); bar.appendChild(l);
    var s=mk('span','s'); s.appendChild(mk('b','',T.h)); s.appendChild(document.createTextNode(T.s)); bar.appendChild(s);
    if(!/casal/.test(p)){ var a=mk('a','','Christmas Camp →'); a.href='casal.html'; bar.appendChild(a); }
    hdr.insertBefore(bar, hdr.firstChild);

    // 3) Que el título de arriba no quede tapado: se suma el alto de la franja
    //    al hueco superior de la primera sección (se mide, no se adivina)
    var first=document.querySelector('.hero, .phero, .xhero, .legal-wrap');
    if(first){
      var pend=false;
      var ajusta=function(){
        var hb=bar.offsetHeight;
        if(!hb){ pend=true; return; }   // escondida (has bajado): se ajusta al volver arriba
        pend=false;
        first.style.paddingTop='';
        var base=parseFloat(getComputedStyle(first).paddingTop)||0;
        first.style.paddingTop=(base+hb)+'px';
      };
      ajusta();
      window.addEventListener('resize', ajusta);
      window.addEventListener('scroll', function(){ if(pend) ajusta(); }, {passive:true});
    }
  } catch(err){ /* si algo falla, la web sigue igual */ }
})();
