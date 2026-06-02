/* ============================================================
   TucanTon — Sistema de pedidos (cliente, sin servidor)
   Requiere window.TUCAN_MENU (definido en app.js) y los nodos
   del modal/carrito definidos en index.html.
   ============================================================ */
(function(){
  'use strict';

  var WA_NUMBER = '5217772578866';
  var STORE_KEY = 'tucan_cart_v1';

  var REMOVES = ['Sin cebolla', 'Sin jitomate', 'Sin lechuga', 'Sin pepinillos', 'Sin chile'];
  var SAUCES  = ['BBQ', 'Búfalo', 'Mango Habanero', 'Parmesano', 'Pimienta Limón', 'Cheese'];
  var CHEESE_BACON = 25;

  var CAT_PREFIX = { burgers:'Hamburguesa ', hotdogs:'' };

  function money(n){ return '$' + (Math.round(n)); }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  function isPapas(item){ return /papas/i.test(item.n); }

  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  /* ---------- sizes / precio base ---------- */
  function buildSizes(item){
    if (item.pd){ return [{label:'Sencilla', price:item.p}, {label:'Doble', price:item.pd}]; }
    if (typeof item.p === 'string' && item.p.indexOf('/') > -1){
      var prices = item.p.split('/').map(function(s){ return parseInt(s.replace(/[^0-9]/g,''),10); });
      var labels = (item.sub||'').split('/').map(function(s){ return s.trim(); });
      return prices.map(function(p,i){ return {label: labels[i] || ('Opción '+(i+1)), price:p}; });
    }
    return null;
  }
  function isOrderable(item){ return item.p !== null && item.p !== undefined; }

  /* ---------- estado del carrito ---------- */
  var cart = [];
  try{ cart = JSON.parse(localStorage.getItem(STORE_KEY)) || []; }catch(e){ cart = []; }
  function save(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(cart)); }catch(e){} }

  var deliveryOption = null; // null, 'pickup' o 'eat-here'
  var pickupTime = '';
  var arrivalTime = '';
  var deliveryConfirmed = false;

  /* ---------- nodos ---------- */
  var backdrop = document.getElementById('omBackdrop');
  var modal    = document.getElementById('omModal');
  var drawer   = document.getElementById('cartDrawer');
  var cartItemsEl = document.getElementById('cartItems');
  var cartTotalEl = document.getElementById('cartTotal');
  var cartWaBtn   = document.getElementById('cartWa');
  var badge       = document.getElementById('cartBadge');
  var toastEl     = document.getElementById('toast');

  var modalOpen = false, drawerOpen = false;

  function openBackdrop(){ backdrop.classList.add('open'); }
  function maybeCloseBackdrop(){ if (!modalOpen && !drawerOpen) backdrop.classList.remove('open'); }

  /* ============================================================
     MODAL DE PERSONALIZACIÓN
     ============================================================ */
  var draft = null; // { cat, item, sizes, sizeIdx, qty, removes:Set, sauce, cheeseBacon, img }

  var CARD_IMG = {
    burgers:'assets/burger.png', hotdogs:'assets/hotdog.png',
    frituras:null, bebidas:null, pollo:null
  };
  function itemImg(cat, item){
    if (cat==='pollo') return /boneless/i.test(item.n) ? 'assets/boneless.png' : 'assets/wings.png';
    if (cat==='frituras') return /dedos/i.test(item.n) ? 'assets/cheesesticks.png' : 'assets/fries.png';
    if (cat==='bebidas') return 'assets/mojito.png';
    return CARD_IMG[cat] || 'assets/burger.png';
  }

  function openModal(cat, item){
    // si no ha seleccionado tipo de entrega, hacerlo primero
    if(!deliveryConfirmed){
      openSelectDeliveryModal(function(){ openModal(cat, item); });
      return;
    }

    var sizes = buildSizes(item);
    draft = { cat:cat, item:item, sizes:sizes, sizeIdx:0, qty:1, removes:{}, sauce:(cat==='pollo'?SAUCES[0]:null), cheeseBacon:false, combo:false };

    var showRemoves = (cat==='burgers' || cat==='hotdogs');
    var showSauce   = (cat==='pollo');
    var showCheese  = (cat==='frituras' && isPapas(item));
    var showExtraNote = (cat==='burgers' || cat==='hotdogs');

    var html = '';
    html += '<div class="om-head">';
    html += '<div class="om-hero"><img src="'+itemImg(cat,item)+'" alt=""></div>';
    html += '<button class="om-close" id="omClose" aria-label="Cerrar">×</button>';
    html += '</div>';
    html += '<div class="om-body">';
    html += '<div class="om-title">'+esc(item.n)+'</div>';
    html += '<p class="om-desc">'+esc(item.d)+'</p>';

    // tamaño / size
    if (sizes){
      html += '<div class="om-sec"><span class="lbl">Elige el tamaño</span>';
      html += '<div class="opt-grid">';
      sizes.forEach(function(s,i){
        html += '<label class="opt radio'+(i===0?' checked':'')+'" data-size="'+i+'">'+
          '<span class="box">'+CHECK+'</span>'+esc(s.label)+
          '<span class="price-tag">'+money(s.price)+'</span></label>';
      });
      html += '</div></div>';
    }

    // quitar ingredientes
    if (showRemoves){
      html += '<div class="om-sec"><span class="lbl">¿Quitar algo? <span class="hint">opcional</span></span>';
      html += '<div class="opt-grid">';
      REMOVES.forEach(function(r){
        html += '<label class="opt" data-remove="'+esc(r)+'">'+
          '<span class="box">'+CHECK+'</span>'+esc(r)+'</label>';
      });
      html += '</div></div>';
    }

    // salsa
    if (showSauce){
      html += '<div class="om-sec"><span class="lbl">Elige tu salsa</span>';
      html += '<div class="opt-grid">';
      SAUCES.forEach(function(sa,i){
        html += '<label class="opt radio'+(i===0?' checked':'')+'" data-sauce="'+esc(sa)+'">'+
          '<span class="box">'+CHECK+'</span>'+esc(sa)+'</label>';
      });
      html += '</div></div>';
    }

    // queso y tocino (+$25)
    if (showCheese){
      html += '<div class="om-sec"><span class="lbl">Extras</span>';
      html += '<label class="opt" data-cheese="1">'+
        '<span class="box">'+CHECK+'</span>Con queso y tocino'+
        '<span class="price-tag">+'+money(CHEESE_BACON)+'</span></label>';
      html += '</div>';
    }

    // combo (+$50) solo para hamburguesas
    if (cat === 'burgers'){
      html += '<div class="om-sec"><span class="lbl">Agregar combo</span>';
      html += '<label class="opt" data-combo="1">'+
        '<span class="box">'+CHECK+'</span>Combo TucanTon (papas + bebida)'+
        '<span class="price-tag">+$50</span></label>';
      html += '</div>';
    }

    // aviso ingredientes extra
    if (showExtraNote){
      html += '<div class="extra-note"><span class="ic">🍔</span><span>'+
        '<b>Cada ingrediente extra tiene un costo de $10</b> (excepto carne doble). '+
        'Especifícalo en el campo de detalles.</span></div>';
    }

    // notas
    html += '<div class="om-sec"><span class="lbl">Indicaciones especiales <span class="hint">opcional</span></span>';
    html += '<textarea class="note-field" id="omNote" placeholder="Ej: sin picante, salsa aparte, agregar tocino extra..."></textarea></div>';

    // cantidad
    html += '<div class="om-sec om-qtyrow"><span class="lbl" style="margin:0">Cantidad</span>';
    html += '<div class="qty-stepper"><button id="qMinus" aria-label="Quitar uno">−</button>'+
            '<span class="qv" id="qVal">1</span><button id="qPlus" aria-label="Agregar uno">+</button></div></div>';

    html += '</div>'; // body

    // footer
    html += '<div class="om-foot">'+
      '<button class="btn btn-primary" id="omAdd">Agregar al pedido · <span class="om-addtotal" id="omAddTotal"></span></button>'+
      '</div>';

    modal.innerHTML = html;
    wireModal();
    updateModalTotal();

    modalOpen = true;
    openBackdrop();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(){
    modalOpen = false;
    modal.classList.remove('open');
    if (!drawerOpen) document.body.style.overflow = '';
    maybeCloseBackdrop();
  }

  function currentUnit(){
    var base = draft.sizes ? draft.sizes[draft.sizeIdx].price : draft.item.p;
    if (typeof base === 'string') base = parseInt(base.replace(/[^0-9]/g,''),10) || 0;
    if (draft.cheeseBacon) base += CHEESE_BACON;
    if (draft.combo) base += 50;
    return base;
  }
  function updateModalTotal(){
    var el = document.getElementById('omAddTotal');
    if (el) el.textContent = money(currentUnit() * draft.qty);
  }

  function wireModal(){
    document.getElementById('omClose').onclick = closeModal;

    modal.querySelectorAll('[data-size]').forEach(function(l){
      l.onclick = function(){
        modal.querySelectorAll('[data-size]').forEach(function(x){ x.classList.remove('checked'); });
        l.classList.add('checked');
        draft.sizeIdx = parseInt(l.getAttribute('data-size'),10);
        updateModalTotal();
      };
    });
    modal.querySelectorAll('[data-remove]').forEach(function(l){
      l.onclick = function(){
        var r = l.getAttribute('data-remove');
        if (draft.removes[r]){ delete draft.removes[r]; l.classList.remove('checked'); }
        else { draft.removes[r] = true; l.classList.add('checked'); }
      };
    });
    modal.querySelectorAll('[data-sauce]').forEach(function(l){
      l.onclick = function(){
        modal.querySelectorAll('[data-sauce]').forEach(function(x){ x.classList.remove('checked'); });
        l.classList.add('checked');
        draft.sauce = l.getAttribute('data-sauce');
      };
    });
    var ch = modal.querySelector('[data-cheese]');
    if (ch) ch.onclick = function(){
      draft.cheeseBacon = !draft.cheeseBacon;
      ch.classList.toggle('checked', draft.cheeseBacon);
      updateModalTotal();
    };

    var co = modal.querySelector('[data-combo]');
    if (co) co.onclick = function(){
      draft.combo = !draft.combo;
      co.classList.toggle('checked', draft.combo);
      updateModalTotal();
    };

    document.getElementById('qMinus').onclick = function(){ if (draft.qty>1){ draft.qty--; syncQty(); } };
    document.getElementById('qPlus').onclick  = function(){ if (draft.qty<50){ draft.qty++; syncQty(); } };

    document.getElementById('omAdd').onclick = addDraftToCart;
  }
  function syncQty(){
    document.getElementById('qVal').textContent = draft.qty;
    document.getElementById('qMinus').disabled = draft.qty<=1;
    updateModalTotal();
  }

  function addDraftToCart(){
    var noteEl = document.getElementById('omNote');
    var line = {
      uid: 'l' + Date.now() + Math.random().toString(36).slice(2,6),
      cat: draft.cat,
      name: (CAT_PREFIX[draft.cat]||'') + draft.item.n,
      size: draft.sizes ? draft.sizes[draft.sizeIdx].label : null,
      qty: draft.qty,
      removes: Object.keys(draft.removes),
      sauce: draft.sauce,
      cheeseBacon: draft.cheeseBacon,
      combo: draft.combo,
      note: (noteEl && noteEl.value.trim()) || '',
      unit: currentUnit()
    };
    cart.push(line);
    save();
    renderCart();
    bumpBadge();
    closeModal();
    showToast('Agregado a tu pedido');
  }

  /* ============================================================
     CARRITO
     ============================================================ */
  function lineSubtotal(l){ return l.unit * l.qty; }
  function cartCount(){ return cart.reduce(function(a,l){ return a + l.qty; }, 0); }
  function cartTotal(){ return cart.reduce(function(a,l){ return a + lineSubtotal(l); }, 0); }

  function specsList(l){
    var items = [];
    if (l.removes && l.removes.length) items.push({t:l.removes.join(', ')});
    if (l.sauce) items.push({t:'Salsa: '+l.sauce});
    if (l.cheeseBacon) items.push({t:'Con queso y tocino (+'+money(CHEESE_BACON)+')'});
    if (l.combo) items.push({t:'+ Combo (papas + bebida) (+$50)'});
    if (l.note) items.push({t:l.note, note:true});
    return items;
  }

  function renderCart(){
    if (!cart.length){
      cartItemsEl.innerHTML = '<div class="cart-empty"><span class="em">🛒</span>'+
        'Tu pedido está vacío.<br>Agrega algo rico del menú 🦜</div>';
    } else {
      cartItemsEl.innerHTML = cart.map(function(l){
        var specs = specsList(l).map(function(s){
          return '<li'+(s.note?' class="note"':'')+'>'+esc(s.t)+'</li>';
        }).join('');
        var sizeTxt = l.size ? ' <span>('+esc(l.size)+')</span>' : '';
        return '<div class="cl" data-uid="'+l.uid+'">'+
          '<div class="cl-top"><div class="cl-name">'+esc(l.name)+sizeTxt+'</div>'+
            '<button class="cl-del" data-del="'+l.uid+'" aria-label="Eliminar">🗑</button></div>'+
          (specs ? '<ul class="cl-specs">'+specs+'</ul>' : '')+
          '<div class="cl-bottom">'+
            '<div class="cl-qty"><button data-dec="'+l.uid+'" aria-label="Menos">−</button>'+
              '<span class="v">'+l.qty+'</span>'+
              '<button data-inc="'+l.uid+'" aria-label="Más">+</button></div>'+
            '<div class="cl-sub">'+money(lineSubtotal(l))+'</div>'+
          '</div></div>';
      }).join('');
    }
    cartTotalEl.textContent = money(cartTotal());
    cartWaBtn.disabled = !cart.length;
  }

  function findLine(uid){ for (var i=0;i<cart.length;i++) if (cart[i].uid===uid) return i; return -1; }

  cartItemsEl.addEventListener('click', function(e){
    var inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'), del = e.target.closest('[data-del]');
    if (inc){ var i=findLine(inc.getAttribute('data-inc')); if(i>-1 && cart[i].qty<50){ cart[i].qty++; save(); renderCart(); } }
    else if (dec){ var j=findLine(dec.getAttribute('data-dec')); if(j>-1){ if(cart[j].qty>1) cart[j].qty--; else cart.splice(j,1); save(); renderCart(); } }
    else if (del){ var k=findLine(del.getAttribute('data-del')); if(k>-1){ cart.splice(k,1); save(); renderCart(); } }
  });

  function openDrawer(){ drawerOpen=true; openBackdrop(); drawer.classList.add('open'); document.body.style.overflow='hidden'; renderCart(); }
  function closeDrawer(){ drawerOpen=false; drawer.classList.remove('open'); if(!modalOpen) document.body.style.overflow=''; maybeCloseBackdrop(); }

  /* ============================================================
     SELECCIÓN DE ENTREGA (primer paso)
     ============================================================ */
  var selectDeliveryCallback = null;

  function openSelectDeliveryModal(callback){
    selectDeliveryCallback = callback;
    var html = '<div class="om-head"><h2 style="padding:20px;margin:0;text-align:center">¿Dónde recibirás tu pedido?</h2><button class="om-close" id="selectDeliveryClose" aria-label="Cerrar">×</button></div>';
    html += '<div class="om-body">';
    html += '<div class="opt-grid">';
    html += '<label class="opt radio" data-delivery="pickup"><span class="box">'+CHECK+'</span>Para recoger en el negocio</label>';
    html += '<label class="opt radio" data-delivery="eat-here"><span class="box">'+CHECK+'</span>Para comer aquí</label>';
    html += '</div>';
    html += '</div>';

    modal.innerHTML = html;
    modalOpen = true;
    openBackdrop();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    document.getElementById('selectDeliveryClose').onclick = function(){
      closeModal();
      deliveryConfirmed = false;
    };

    modal.querySelectorAll('[data-delivery]').forEach(function(l){
      l.onclick = function(){
        var opt = l.getAttribute('data-delivery');
        openSelectTimeModal(opt);
      };
    });
  }

  function openSelectTimeModal(delivOpt){
    deliveryOption = delivOpt;
    var isPickup = delivOpt === 'pickup';
    var timeValue = isPickup ? pickupTime : arrivalTime;
    var inputId = isPickup ? 'selectPickupTime' : 'selectArrivalTime';

    var html = '<div class="om-head"><h2 style="padding:20px;margin:0;text-align:center">'+
      (isPickup ? '¿A qué hora quieres recoger?' : '¿A qué hora llegarás?')+
      '</h2></div>';
    html += '<div class="om-body">';
    html += timePickerHTML(timeValue, inputId);
    html += '<div style="background:var(--sage-50);border-radius:var(--radius-sm);padding:14px;margin-top:16px;font-size:0.9rem;color:var(--ink-soft);line-height:1.5">';
    html += '<strong>Nota importante:</strong> Los pedidos se preparan por orden de llegada. Procuraremos tener tu pedido listo para cuando '+
      (isPickup ? 'lo recojas' : 'llegues')+', pero ten en cuenta que siempre puede demorar un poco. ¡Gracias por tu paciencia! 🙏';
    html += '</div>';
    html += '</div>';
    html += '<div class="om-foot" style="display:flex;gap:10px">';
    html += '<button class="btn btn-ghost" id="selectTimeBack" style="flex:1">Atrás</button>';
    html += '<button class="btn btn-wa" id="selectTimeConfirm" style="flex:1">Continuar</button>';
    html += '</div>';

    modal.innerHTML = html;

    // manejar botones de tiempo
    modal.querySelectorAll('[data-action]').forEach(function(btn){
      btn.onclick = function(e){
        e.preventDefault();
        var action = btn.getAttribute('data-action');
        var inp = modal.querySelector('#'+inputId);
        if(!inp) return;
        var parts = (inp.value || '18:00').split(':');
        var h = parseInt(parts[0]) || 18;
        var m = parseInt(parts[1]) || 0;

        if(action === 'inc-hour') { h = (h + 1) % 24; }
        else if(action === 'dec-hour') { h = (h - 1 + 24) % 24; }
        else if(action === 'inc-min') { m = (m + 15) % 60; }
        else if(action === 'dec-min') { m = (m - 15 + 60) % 60; }

        inp.value = String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0');
        modal.querySelector('#'+inputId+'-hour').textContent = String(h).padStart(2,'0');
        modal.querySelector('#'+inputId+'-min').textContent = String(m).padStart(2,'0');
        if(isPickup) pickupTime = inp.value;
        else arrivalTime = inp.value;
      };
    });

    // actualizar displays
    var parts = (timeValue || '18:00').split(':');
    var h = String(parseInt(parts[0]) || 18).padStart(2,'0');
    var m = String(parseInt(parts[1]) || 0).padStart(2,'0');
    modal.querySelector('#'+inputId+'-hour').textContent = h;
    modal.querySelector('#'+inputId+'-min').textContent = m;
    if(isPickup) pickupTime = h + ':' + m;
    else arrivalTime = h + ':' + m;

    document.getElementById('selectTimeBack').onclick = function(){
      openSelectDeliveryModal(selectDeliveryCallback);
    };

    document.getElementById('selectTimeConfirm').onclick = function(){
      deliveryConfirmed = true;
      closeModal();
      if(selectDeliveryCallback) selectDeliveryCallback();
    };
  }

  /* ============================================================
     SELECTOR DE HORA
     ============================================================ */
  function timePickerHTML(timeValue, inputId){
    var h = '18', m = '00';
    if(timeValue){
      var parts = timeValue.split(':');
      h = parts[0] || '18';
      m = parts[1] || '00';
    }
    var html = '<div class="time-picker">';
    html += '<div class="time-unit">';
    html += '<label>Hora</label>';
    html += '<div class="time-controls">';
    html += '<button type="button" class="time-btn" data-action="inc-hour" data-input="'+inputId+'">+</button>';
    html += '</div>';
    html += '<div class="time-display" id="'+inputId+'-hour">'+h.padStart(2,'0')+'</div>';
    html += '<div class="time-controls">';
    html += '<button type="button" class="time-btn" data-action="dec-hour" data-input="'+inputId+'">−</button>';
    html += '</div>';
    html += '</div>';
    html += '<div class="time-separator">:</div>';
    html += '<div class="time-unit">';
    html += '<label>Minutos</label>';
    html += '<div class="time-controls">';
    html += '<button type="button" class="time-btn" data-action="inc-min" data-input="'+inputId+'">+</button>';
    html += '</div>';
    html += '<div class="time-display" id="'+inputId+'-min">'+m.padStart(2,'0')+'</div>';
    html += '<div class="time-controls">';
    html += '<button type="button" class="time-btn" data-action="dec-min" data-input="'+inputId+'">−</button>';
    html += '</div>';
    html += '</div>';
    html += '<input type="hidden" id="'+inputId+'" value="'+timeValue+'">';
    html += '</div>';
    return html;
  }


  /* ============================================================
     WHATSAPP
     ============================================================ */
  function buildMessage(){
    var L = [];
    L.push('🦜 *PEDIDO TUCANTON*');
    L.push('━━━━━━━━━━━━━━');
    cart.forEach(function(l, idx){
      var head = (idx+1) + '. *' + l.name + '*' + (l.size ? ' ('+l.size+')' : '') + '  ×' + l.qty;
      L.push(head);
      if (l.removes && l.removes.length) L.push('   • ' + l.removes.join(', '));
      if (l.sauce) L.push('   • Salsa: ' + l.sauce);
      if (l.cheeseBacon) L.push('   • Con queso y tocino (+' + money(CHEESE_BACON) + ')');
      if (l.combo) L.push('   • + Combo (papas + bebida) (+$50)');
      if (l.note) L.push('   • Nota: ' + l.note);
      L.push('   Subtotal: ' + money(lineSubtotal(l)));
      L.push('');
    });
    L.push('━━━━━━━━━━━━━━');
    L.push('*TOTAL: ' + money(cartTotal()) + '*');
    L.push('');
    if(deliveryOption === 'pickup'){
      L.push('*Tipo de pedido:* Para recoger en el negocio');
      if(pickupTime) L.push('*Hora de recogida:* ' + pickupTime);
    } else {
      L.push('*Tipo de pedido:* Para comer aquí');
      if(arrivalTime) L.push('*Hora de llegada:* ' + arrivalTime);
    }
    L.push('');
    L.push('_Pedido enviado desde la página de TucanTon_');
    return L.join('\n');
  }
  function sendWhatsApp(){
    if (!cart.length) return;
    var url = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(buildMessage());
    window.open(url, '_blank');
  }

  /* ============================================================
     UI helpers
     ============================================================ */
  function bumpBadge(){ badge.classList.remove('show'); void badge.offsetWidth; var c=cartCount(); badge.textContent=c; if(c>0) badge.classList.add('show'); }
  var toastT;
  function showToast(msg){
    toastEl.querySelector('.tx').textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ toastEl.classList.remove('show'); }, 2200);
  }

  /* ============================================================
     ENGANCHES
     ============================================================ */
  // botones "Agregar" en el menú (delegado, sobrevive cambios de pestaña)
  document.getElementById('menuList').addEventListener('click', function(e){
    var btn = e.target.closest('.add-btn');
    if (!btn) return;
    var cat = btn.getAttribute('data-cat');
    var id  = parseInt(btn.getAttribute('data-id'),10);
    var item = window.TUCAN_MENU && window.TUCAN_MENU[cat] && window.TUCAN_MENU[cat][id];
    if (item) openModal(cat, item);
  });

  document.getElementById('cartBtn').onclick = openDrawer;
  document.getElementById('cartClose').onclick = closeDrawer;
  cartWaBtn.onclick = function(){
    if (!cart.length) return;
    sendWhatsApp();
  };
  backdrop.onclick = function(){ if (modalOpen) closeModal(); if (drawerOpen) closeDrawer(); };
  document.addEventListener('keydown', function(e){ if (e.key==='Escape'){ if(modalOpen) closeModal(); else if(drawerOpen) closeDrawer(); } });

  // expón helper para que app.js dispare el render del botón si hace falta
  window.TUCAN_ORDER = { isOrderable: isOrderable, buildSizes: buildSizes };

  renderCart();
})();
