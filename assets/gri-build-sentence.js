/* GriBuild — "Build a Sentence" sürükle-bırak bileşeni (sayfa-bağımsız, kendi CSS'ini enjekte eder).
   Kullanım:
     el.innerHTML = GriBuild.itemHtml(item, stateArray);
     GriBuild.attach(root, { item:n=>item, state:n=>stateArray, changed:n=>{ yeniden çiz + kaydet } });
   item: { n, template:['_','_','?'], words:[...], order:[...], alt:[[...]] }
   state: slot başına kelime indeksi (boş slot = null).
   Etkileşim: kelimeyi kutuya sürükle; dolu kutuyu başka kutuya sürükle (yer değiştirir) ya da dışarı bırak (geri döner);
   dokunma/tıklama/klavye: kelime ilk boş kutuya gider, dolu kutu boşalır. */
(function(){
  if (window.GriBuild) return;
  var CSS = ''
    + '.gbs-line{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;margin:.25rem 0 .7rem;font-size:1rem;color:var(--text,#241c12)}'
    + '.gbs-fix{font-weight:500}.gbs-punct{margin-left:-.45em}'
    + '.gbs-line .gbs-slot{box-sizing:border-box;min-width:4.4em;min-height:2.4em;height:auto;margin:0;border:2px dashed color-mix(in srgb,var(--teal,#2C5856) 45%,transparent);border-radius:10px;display:inline-flex;align-items:center;justify-content:center;padding:.2em .7em;background:transparent;color:var(--text,#241c12);font:inherit;line-height:1.3;cursor:default;box-shadow:none;transition:border-color .12s,background .12s,transform .12s;-webkit-tap-highlight-color:transparent}'
    + '.gbs-line .gbs-slot.full{border-style:solid;border-color:var(--teal,#2C5856);background:color-mix(in srgb,var(--teal,#2C5856) 11%,transparent);font-weight:600;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none}'
    + '.gbs-line .gbs-slot.over{border-style:solid;border-color:var(--gri-gold,#B78A2E);background:color-mix(in srgb,var(--gri-gold,#B78A2E) 22%,transparent);transform:scale(1.05)}'
    + '.gbs-line .gbs-slot.dragging{opacity:.35}'
    + '.gbs-bank{display:flex;flex-wrap:wrap;gap:.45rem;min-height:2.7em;padding:.5rem;border-radius:12px;background:var(--bg-soft,#FBF6EC);border:1px dashed var(--line,#E3D8C3);transition:border-color .12s}'
    + '.gbs-bank.over{border-color:var(--teal,#2C5856)}'
    + '.gbs-chip{box-sizing:border-box;margin:0;height:auto;min-height:2.3em;border:1px solid var(--line,#E3D8C3);background:var(--bg-card,#fff);color:var(--text,#241c12);border-radius:10px;padding:.35em .85em;font:inherit;font-size:.96rem;line-height:1.3;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none;box-shadow:0 1px 2px rgba(40,30,20,.08);transition:border-color .12s,opacity .12s;-webkit-tap-highlight-color:transparent}'
    + '.gbs-chip:hover{border-color:var(--teal,#2C5856)}'
    + '.gbs-chip.used{opacity:.22;cursor:default;box-shadow:none;border-style:dashed}'
    + '.gbs-chip.dragging{opacity:.3}'
    + '.gbs-chip:focus-visible,.gbs-line .gbs-slot:focus-visible{outline:2px solid var(--gri-gold,#B78A2E);outline-offset:2px}'
    + '.gbs-ghost{position:fixed!important;left:0;top:0;z-index:99999;pointer-events:none;cursor:grabbing;opacity:.97;border-color:var(--teal,#2C5856)!important;background:var(--bg-card,#fff)!important;box-shadow:0 10px 26px rgba(20,15,10,.28)!important;font-weight:600;will-change:transform}'
    + 'html.gbs-dragging,html.gbs-dragging *{cursor:grabbing!important;-webkit-user-select:none!important;user-select:none!important}'
    + '@media (prefers-reduced-motion:reduce){.gbs-line .gbs-slot,.gbs-chip,.gbs-bank{transition:none}}';
  function inject(){ if (document.getElementById('gbs-css')) return; var s = document.createElement('style'); s.id = 'gbs-css'; s.textContent = CSS; document.head.appendChild(s); }
  function esc(s){ var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML.replace(/"/g, '&quot;'); }
  function slotCount(item){ var c = 0; for (var i = 0; i < item.template.length; i++) if (item.template[i] === '_') c++; return c; }
  function normState(item, st){ var n = slotCount(item); for (var i = 0; i < n; i++) if (st[i] === undefined) st[i] = null; return st; }

  function itemHtml(item, st){
    inject(); st = st || []; var si = 0;
    var line = item.template.map(function(t){
      if (t !== '_') return '<span class="gbs-fix' + (/^[,;:.!?]+$/.test(t) ? ' gbs-punct' : '') + '" lang="en">' + esc(t) + '</span>';
      var idx = si++, ci = st[idx], full = (ci != null);
      return '<button type="button" class="gbs-slot' + (full ? ' full' : '') + '" data-gbs-n="' + item.n + '" data-gbs-slot="' + idx + '" lang="en" aria-label="' + (full ? esc(item.words[ci]) : ('Empty box ' + (idx + 1))) + '">' + (full ? esc(item.words[ci]) : '&nbsp;') + '</button>';
    }).join('');
    var used = {}; st.forEach(function(ci){ if (ci != null) used[ci] = 1; });
    var bank = item.words.map(function(w, ci){
      return '<button type="button" class="gbs-chip' + (used[ci] ? ' used' : '') + '" data-gbs-n="' + item.n + '" data-gbs-chip="' + ci + '"' + (used[ci] ? ' disabled aria-hidden="true"' : '') + ' lang="en">' + esc(w) + '</button>';
    }).join('');
    return '<div class="gbs-line">' + line + '</div><div class="gbs-bank" data-gbs-bank="' + item.n + '">' + bank + '</div>';
  }
  function filled(item, st){ st = st || []; var n = slotCount(item); for (var i = 0; i < n; i++) if (st[i] == null) return false; return true; }
  function correct(item, st){
    st = st || []; if (!filled(item, st)) return false;
    var n = slotCount(item), mine = [];
    for (var i = 0; i < n; i++) mine.push(String(item.words[st[i]]).toLowerCase());
    var cands = [item.order].concat(item.alt || []);
    return cands.some(function(o){ if (!o || o.length !== n) return false; for (var j = 0; j < n; j++) if (String(o[j]).toLowerCase() !== mine[j]) return false; return true; });
  }
  function sentence(item, st){
    st = st || []; var si = 0;
    return item.template.map(function(t){ if (t !== '_') return t; var ci = st[si++]; return ci != null ? item.words[ci] : '___'; }).join(' ').replace(/\s+([?.!,])/g, '$1');
  }

  function attach(root, api){
    inject();
    var g = null, justDragged = false;
    function slotAt(x, y){
      var el = document.elementFromPoint(x, y), s = el && el.closest ? el.closest('.gbs-slot') : null;
      return (s && root.contains(s) && s.getAttribute('data-gbs-n') === String(g.n)) ? s : null;
    }
    function bankAt(x, y){
      var el = document.elementFromPoint(x, y), b = el && el.closest ? el.closest('.gbs-bank') : null;
      return (b && root.contains(b) && b.getAttribute('data-gbs-bank') === String(g.n)) ? b : null;
    }
    function setOver(el){ if (g.over === el) return; if (g.over) g.over.classList.remove('over'); g.over = el; if (el) el.classList.add('over'); }
    function startDrag(){
      g.drag = true;
      var r = g.el.getBoundingClientRect(); g.ox = g.x - r.left; g.oy = g.y - r.top;
      var gh = document.createElement('div'); gh.className = 'gbs-chip gbs-ghost'; gh.setAttribute('lang', 'en'); gh.textContent = g.el.textContent;
      gh.style.width = r.width + 'px'; gh.style.minHeight = r.height + 'px'; gh.style.display = 'flex'; gh.style.alignItems = 'center'; gh.style.justifyContent = 'center';
      document.body.appendChild(gh); g.ghost = gh;
      g.el.classList.add('dragging'); document.documentElement.classList.add('gbs-dragging');
    }
    function move(e){
      if (!g || e.pointerId !== g.id) return;
      var dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.drag){ if (dx * dx + dy * dy < 36) return; startDrag(); }
      if (e.cancelable) e.preventDefault();
      g.ghost.style.transform = 'translate3d(' + (e.clientX - g.ox) + 'px,' + (e.clientY - g.oy) + 'px,0)';
      var s = slotAt(e.clientX, e.clientY);
      setOver(s || (g.isSlot ? bankAt(e.clientX, e.clientY) : null));
    }
    function cleanup(){
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel);
      if (!g) return;
      if (g.ghost && g.ghost.parentNode) g.ghost.parentNode.removeChild(g.ghost);
      if (g.over) g.over.classList.remove('over');
      g.el.classList.remove('dragging'); document.documentElement.classList.remove('gbs-dragging');
    }
    function cancel(e){ if (!g || (e && e.pointerId !== g.id)) return; cleanup(); g = null; }
    function up(e){
      if (!g || e.pointerId !== g.id) return;
      var gg = g, target = gg.drag ? slotAt(e.clientX, e.clientY) : null;
      cleanup(); g = null;
      if (!gg.drag) return;                       // dokunma/tıklama: click olayı halleder
      justDragged = true; setTimeout(function(){ justDragged = false; }, 60);
      var item = api.item(gg.n); if (!item) return;
      var st = normState(item, api.state(gg.n));
      if (gg.isSlot){
        var from = gg.idx;
        if (target){ var to = +target.getAttribute('data-gbs-slot'); if (to !== from){ var tmp = st[to]; st[to] = st[from]; st[from] = (tmp == null ? null : tmp); } }
        else st[from] = null;                     // kutunun dışına bırakıldı: kelime havuza döner
      } else if (target){
        st[+target.getAttribute('data-gbs-slot')] = gg.idx;   // doluysa eski kelime kendiliğinden havuza döner
      } else return;
      api.changed(gg.n);
    }
    root.addEventListener('pointerdown', function(e){
      if (g) return; if (e.button != null && e.button !== 0) return;
      var el = e.target.closest ? e.target.closest('.gbs-chip,.gbs-slot') : null;
      if (!el || !root.contains(el) || el.disabled) return;
      var isSlot = el.classList.contains('gbs-slot'); if (isSlot && !el.classList.contains('full')) return;
      g = { el: el, n: +el.getAttribute('data-gbs-n'), isSlot: isSlot, idx: +(isSlot ? el.getAttribute('data-gbs-slot') : el.getAttribute('data-gbs-chip')), x: e.clientX, y: e.clientY, id: e.pointerId, drag: false, ghost: null, over: null };
      document.addEventListener('pointermove', move, { passive: false }); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel);
    });
    root.addEventListener('dragstart', function(e){ if (e.target.closest && e.target.closest('.gbs-chip,.gbs-slot')) e.preventDefault(); });
    root.addEventListener('click', function(e){
      var el = e.target.closest ? e.target.closest('.gbs-chip,.gbs-slot') : null;
      if (!el || !root.contains(el) || el.disabled) return;
      if (justDragged){ e.preventDefault(); return; }
      var n = +el.getAttribute('data-gbs-n'), item = api.item(n); if (!item) return;
      var st = normState(item, api.state(n));
      if (el.classList.contains('gbs-chip')){
        var ci = +el.getAttribute('data-gbs-chip'), placed = false;
        for (var i = 0; i < st.length; i++){ if (st[i] == null){ st[i] = ci; placed = true; break; } }
        if (!placed) return;
      } else {
        var si = +el.getAttribute('data-gbs-slot'); if (st[si] == null) return; st[si] = null;
      }
      api.changed(n);
    });
  }
  window.GriBuild = { itemHtml: itemHtml, attach: attach, correct: correct, filled: filled, sentence: sentence, slotCount: slotCount };
})();
