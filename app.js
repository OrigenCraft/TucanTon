/* ============================================================
   TucanTon — interactions
   ============================================================ */
(function(){
  'use strict';

  /* ---------- Year ---------- */
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  /* ---------- Nav: solid on scroll ---------- */
  var nav = document.getElementById('nav');
  function onScroll(){
    if (window.scrollY > 24) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  }
  window.addEventListener('scroll', onScroll, { passive:true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById('navToggle');
  var links  = document.getElementById('navLinks');
  function closeMenu(){ links.classList.remove('open'); }
  toggle.addEventListener('click', function(){ links.classList.toggle('open'); });
  links.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', closeMenu); });
  document.addEventListener('click', function(e){
    if (!links.contains(e.target) && !toggle.contains(e.target)) closeMenu();
  });

  /* ---------- Open / closed status ---------- */
  // Hours: Thu(4) Fri(5) 18-22 · Sat(6) Sun(0) 16-22 · closed Mon-Wed
  var dot = document.getElementById('openDot');
  var label = document.getElementById('openLabel');
  (function status(){
    var now = new Date();
    var d = now.getDay(), h = now.getHours() + now.getMinutes()/60;
    var open=false, txt='';
    if (d===4 || d===5){ open = (h>=18 && h<22); txt = open ? 'Abierto · cierra 10 pm' : (h<18 ? 'Hoy abrimos a las 6' : 'Cerrado por hoy'); }
    else if (d===6 || d===0){ open = (h>=16 && h<22); txt = open ? 'Abierto · cierra 10 pm' : (h<16 ? 'Hoy abrimos a las 4' : 'Cerrado por hoy'); }
    else { open=false; txt='Cerrado · abre el jueves'; }
    if (dot) dot.className = 'dot' + (open ? '' : ' closed');
    if (label) label.textContent = txt;
  })();

  /* ---------- Menú destacado data + tabs ---------- */
  var DATA = {
    burgers: [
      { n:'Tucan-Ton', d:'Res, tocino, q. amarillo, q. oaxaca, champiñones, cebolla caramelizada y pimiento morrón.', p:99, pd:144, hot:true },
      { n:'A la BBQ', d:'Res, jamón, tocino, q. amarillo, q. oaxaca y salsa BBQ sabor ahumado.', p:98, pd:143 },
      { n:'Hawaiana', d:'Res, piña, jamón, q. amarillo y q. oaxaca.', p:95, pd:145 },
      { n:'Pastor', d:'Res, queso oaxaca, piña y carne al pastor.', p:95, pd:135 },
      { n:'Texana', d:'Res, jamón, tocino, q. amarillo y q. oaxaca.', p:90, pd:135 },
      { n:'Italiana', d:'Res, q. manchego, salsa de tomate y rodajas de pepperoni.', p:86, pd:126 },
      { n:'Sencilla', d:'Carne 100% de res y queso amarillo. La clásica de siempre.', p:72, pd:112 }
    ],
    hotdogs: [
      { n:'Hot Dog TucanTon', d:'Salchicha jugosa, tocino, queso, cebolla caramelizada y aderezos de la casa.', p:65, hot:true },
      { n:'Hot Dog Sencillo', d:'Salchicha de res, pan suavecito y los toppings que te gustan.', p:45 }
    ],
    pollo: [
      { n:'Boneless (200 g)', d:'Crujiente pechuga empanizada, 1 sabor, con pepino, zanahoria y ranch.', p:115, hot:true },
      { n:'Alitas · 8 pzas', d:'1 a 2 sabores a elegir. Con bastones de verdura y ranch.', p:115 },
      { n:'Alitas · 10 pzas', d:'1 a 2 sabores a elegir.', p:125 },
      { n:'Alitas · 15 pzas', d:'1 a 3 sabores. Ideal para compartir.', p:175 },
      { n:'Alitas · 20 pzas', d:'1 a 4 sabores. Para la mesa completa.', p:225, hot:true },
      { n:'6 sabores', d:'BBQ · Mango Habanero · Búfalo · Parmesano · Pimienta Limón · Cheese.', p:null }
    ],
    frituras: [
      { n:'Papas TucanTon', d:'Condimentadas con la receta de la casa y espolvoreadas con queso parmesano.', p:80, hot:true },
      { n:'Dedos de queso', d:'Crujientes por fuera, fundidos por dentro. Orden con 8 piezas y aderezo.', p:95 },
      { n:'Papas gajo', d:'Doraditas, con cáscara y bien sazonadas.', p:75 },
      { n:'Papas a la francesa', d:'El clásico que nunca falla. Crujientes y calientitas.', p:65 }
    ],
    bebidas: [
      { n:'Mojito (sin alcohol)', d:'Tradicional, maracuyá o fruta de temporada.', p:'50 / 95', sub:'½ L / 1 L', hot:true },
      { n:'Soda Italiana', d:'Fresa, mango, maracuyá o mora azul, con perlas explosivas.', p:'49 / 89', sub:'½ L / 1 L' },
      { n:'Mojito con alcohol', d:'Ron o mezcal. Tradicional o fruta de temporada.', p:'50 / 95', sub:'½ L / 1 L' },
      { n:'Paloma', d:'Para los amantes del tequila. Tradicional o de temporada.', p:'50 / 95', sub:'½ L / 1 L' },
      { n:'Refrescos', d:'Coca-Cola, Manzanita Sol o Jarritos (600 ml).', p:33 }
    ]
  };
  window.TUCAN_MENU = DATA;

  var list = document.getElementById('menuList');
  var legend = document.getElementById('menuLegend');
  function money(p){
    if (p===null || p===undefined) return '';
    if (typeof p === 'string') return '$' + p;
    return '$' + p;
  }
  function render(cat){
    var items = DATA[cat] || [];
    if (legend) legend.style.display = (cat === 'burgers') ? 'flex' : 'none';
    list.innerHTML = items.map(function(it, idx){
      var price;
      if (it.p===null || it.p===undefined){
        price = '<span class="menu-price" style="color:var(--orange-deep)">elige</span>';
      } else if (it.pd){
        price = '<span class="menu-price dual"><span class="pv">'+money(it.p)+'</span><span class="pv pv-dob">'+money(it.pd)+'</span></span>';
      } else {
        price = '<span class="menu-price">'+money(it.p)+(it.sub?'<small> '+it.sub+'</small>':'')+'</span>';
      }
      var addBtn = (it.p!==null && it.p!==undefined)
        ? '<button class="add-btn" data-cat="'+cat+'" data-id="'+idx+'">'+
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Agregar</button>'
        : '';
      return '<div class="menu-item">'+
        '<div class="mi-main"><h4>'+it.n+'</h4>'+(it.hot?'<span class="hot">★ top</span>':'')+
        '<p>'+it.d+'</p></div>'+
        '<div class="mi-right">'+ price + addBtn +'</div>'+
      '</div>';
    }).join('');
  }
  render('burgers');

  var tabs = document.getElementById('menuTabs');
  tabs.addEventListener('click', function(e){
    var btn = e.target.closest('.menu-tab');
    if (!btn) return;
    tabs.querySelectorAll('.menu-tab').forEach(function(b){ b.classList.remove('active'); });
    btn.classList.add('active');
    render(btn.dataset.cat);
    // re-trigger reveal for freshly rendered rows
    list.querySelectorAll('.menu-item').forEach(function(el,i){
      el.style.opacity = 0; el.style.transform='translateY(10px)';
      setTimeout(function(){ el.style.transition='.4s ease'; el.style.opacity=1; el.style.transform='none'; }, 40*i);
    });
  });

  /* ---------- Reveal on scroll (scroll-based: reliable on first paint) ---------- */
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  function revealCheck(){
    var h = window.innerHeight || document.documentElement.clientHeight;
    for (var i=reveals.length-1; i>=0; i--){
      var el = reveals[i];
      var top = el.getBoundingClientRect().top;
      if (top < h * 0.9){
        el.classList.add('in');
        reveals.splice(i,1);
      }
    }
  }
  window.addEventListener('scroll', revealCheck, { passive:true });
  window.addEventListener('resize', revealCheck);
  revealCheck();
  // safety: ensure above-the-fold content shows even if events are throttled
  window.addEventListener('load', revealCheck);

  /* Failsafe: in non-compositing contexts (background tabs, some embeds) CSS
     transitions can freeze, leaving revealed content stuck at opacity 0.
     If we detect that, drop the transition so content is always visible. */
  setTimeout(function(){
    var probe = document.querySelector('.reveal.in');
    if (probe && parseFloat(getComputedStyle(probe).opacity) < 0.05){
      var s = document.createElement('style');
      s.textContent = '.reveal{opacity:1 !important;transform:none !important;transition:none !important}';
      document.head.appendChild(s);
    }
  }, 1100);

})();
