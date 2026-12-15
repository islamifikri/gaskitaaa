/* GasKita - storefront */
(function () {
  const { rp, esc } = GK;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let filter = 'all', query = '', current = null;

  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
  const getCart = () => GK.get(GK.K.c, []);
  function saveCart(c) { GK.set(GK.K.c, c); renderCart(); }
  const find = id => GK.products().find(p => p.id === id);

  function renderSettings() {
    const s = GK.settings();
    $$('[data-s]').forEach(e => (e.textContent = s[e.dataset.s] || ''));
    $$('[data-wa]').forEach(a => (a.href = 'https://wa.me/' + s.wa));
  }

  function renderProducts() {
    const list = GK.products().filter(p => (filter === 'all' || p.type === filter) && (p.name + ' ' + p.desc).toLowerCase().includes(query));
    $('#grid').innerHTML = list.length ? list.map(p => `
      <article class="card">
        <img src="${esc(GK.img(p))}" alt="${esc(p.name)}" loading="lazy">
        <div class="card-b">
          <span class="tag">${esc(p.type)}</span>
          <h3>${esc(p.name)}</h3>
          <p class="muted">${p.stock > 0 ? 'Stok ' + p.stock : 'Stok habis'}</p>
          <p class="price">${rp(p.price)}</p>
          <div class="row"><button class="btn ghost" data-act="detail" data-id="${p.id}">Detail</button>
          <button class="btn" data-act="add" data-id="${p.id}" ${p.stock < 1 ? 'disabled' : ''}>Tambah ke keranjang</button></div>
        </div></article>`).join('') : '<p class="empty">Produk tidak ditemukan. Hapus kata kunci atau pilih Semua jenis.</p>';
  }

  function addToCart(id, qty) {
    const p = find(id), c = getCart(); if (!p) return;
    const it = c.find(x => x.id === id), have = it ? it.qty : 0;
    if (have + qty > p.stock) { toast('Stok ' + p.name + ' hanya ' + p.stock); return; }
    if (it) it.qty += qty; else c.push({ id, qty });
    saveCart(c); toast(p.name + ' masuk keranjang');
  }

  function cartLines() { return getCart().map(i => ({ p: find(i.id), qty: i.qty })).filter(l => l.p); }
  function renderCart() {
    const lines = cartLines(), sub = lines.reduce((a, l) => a + l.p.price * l.qty, 0);
    $('#cartCount').textContent = lines.reduce((a, l) => a + l.qty, 0);
    $('#cartItems').innerHTML = lines.length ? lines.map(l => `
      <div class="line"><img src="${esc(GK.img(l.p))}" alt=""><div><strong>${esc(l.p.name)}</strong><div class="muted">${rp(l.p.price)}</div>
      <div class="qty"><button data-q="-1" data-id="${l.p.id}" aria-label="Kurangi">−</button><span>${l.qty}</span><button data-q="1" data-id="${l.p.id}" aria-label="Tambah">+</button>
      <button class="link" data-rm="${l.p.id}">Hapus</button></div></div><b>${rp(l.p.price * l.qty)}</b></div>`).join('')
      : '<p class="empty">Keranjang masih kosong. Pilih tabung gas dari daftar produk.</p>';
    $('#cartSub').textContent = rp(sub);
    $('#toCheckout').disabled = !lines.length;
  }
  const toggleCart = open => { $('#cart').classList.toggle('open', open); $('#scrim').classList.toggle('on', open); };

  function openProduct(id) {
    const p = find(id); if (!p) return; current = id;
    $('#pdBody').innerHTML = `<img src="${esc(GK.img(p))}" alt="${esc(p.name)}"><div><span class="tag">${esc(p.type)}</span><h2>${esc(p.name)}</h2>
      <p>${esc(p.desc)}</p><p class="price">${rp(p.price)}</p><p class="muted">${p.stock > 0 ? 'Stok tersedia: ' + p.stock : 'Stok habis'}</p>
      <label class="muted" for="pdQty">Jumlah</label><input id="pdQty" type="number" min="1" max="${p.stock}" value="1" ${p.stock < 1 ? 'disabled' : ''}>
      <button class="btn" id="pdAdd" ${p.stock < 1 ? 'disabled' : ''}>Tambah ke keranjang</button></div>`;
    $('#dlgProduct').showModal();
  }

  function checkoutTotals() {
    const sub = cartLines().reduce((a, l) => a + l.p.price * l.qty, 0);
    const method = $('input[name=method]:checked').value, fee = method === 'delivery' ? Number(GK.settings().fee || 0) : 0;
    $('#sumSub').textContent = rp(sub); $('#sumFee').textContent = rp(fee); $('#sumTotal').textContent = rp(sub + fee);
    $('#fAddrWrap').style.display = method === 'delivery' ? '' : 'none';
    return { sub, fee, total: sub + fee, method };
  }
  function openCheckout() {
    toggleCart(false); $('#coForm').hidden = false; $('#coDone').hidden = true; $$('.err').forEach(e => (e.textContent = ''));
    $('#coLines').innerHTML = cartLines().map(l => `<li>${l.qty} × ${esc(l.p.name)} <b>${rp(l.p.price * l.qty)}</b></li>`).join('');
    checkoutTotals(); $('#dlgCheckout').showModal();
  }
  const normPhone = v => { v = v.replace(/[\s-]/g, ''); return v.startsWith('+') ? v.slice(1) : v.startsWith('0') ? '62' + v.slice(1) : v; };

  function submitOrder(e) {
    e.preventDefault();
    const name = $('#fName').value.trim(), phone = $('#fPhone').value.trim(), addr = $('#fAddr').value.trim(), note = $('#fNote').value.trim();
    const t = checkoutTotals(); let ok = true;
    const err = (id, m) => { $('#' + id).textContent = m; if (m) ok = false; };
    err('eName', name.length < 3 ? 'Nama minimal 3 huruf.' : '');
    err('ePhone', /^(\+62|62|0)8[1-9][0-9]{6,11}$/.test(phone.replace(/[\s-]/g, '')) ? '' : 'Gunakan nomor WhatsApp Indonesia, contoh 081234567890.');
    err('eAddr', t.method === 'delivery' && addr.length < 8 ? 'Alamat pengantaran minimal 8 karakter.' : '');
    const lines = cartLines(); if (!lines.length) { toast('Keranjang kosong'); return; }
    for (const l of lines) if (l.qty > l.p.stock) { toast('Stok ' + l.p.name + ' tidak cukup'); ok = false; }
    if (!ok) return;
    const order = { id: 'GK-' + Date.now().toString(36).toUpperCase().slice(-6), date: new Date().toISOString(), method: t.method,
      customer: { name, phone: normPhone(phone), address: t.method === 'delivery' ? addr : '', note },
      items: lines.map(l => ({ id: l.p.id, name: l.p.name, price: l.p.price, qty: l.qty })), subtotal: t.sub, fee: t.fee, total: t.total, status: GK.STATUS[0] };
    GK.set(GK.K.o, [order, ...GK.orders()]);
    GK.set(GK.K.p, GK.products().map(p => { const l = lines.find(x => x.p.id === p.id); return l ? { ...p, stock: p.stock - l.qty } : p; }));
    saveCart([]); renderProducts();
    const s = GK.settings();
    const msg = `Halo ${s.name}, saya ingin memesan (No. ${order.id}):\n` + order.items.map(i => `- ${i.qty} × ${i.name} (${rp(i.price * i.qty)})`).join('\n') +
      `\nSubtotal: ${rp(t.sub)}\nOngkir: ${rp(t.fee)}\nTotal: ${rp(t.total)}\nMetode: ${t.method === 'delivery' ? 'Diantar ke ' + addr : 'Ambil di toko'}\nNama: ${name}\nCatatan: ${note || '-'}`;
    $('#coForm').hidden = true; $('#coDone').hidden = false;
    $('#doneId').textContent = order.id; $('#doneWa').href = 'https://wa.me/' + s.wa + '?text=' + encodeURIComponent(msg);
    e.target.reset();
  }

  function track(e) {
    e.preventDefault();
    const id = $('#tId').value.trim().toUpperCase(), ph = normPhone($('#tPhone').value.trim()), out = $('#tOut');
    const o = GK.orders().find(x => x.id === id && x.customer.phone === ph);
    if (!o) { out.innerHTML = '<p class="empty">Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor WhatsApp yang dipakai saat memesan.</p>'; return; }
    const at = GK.STATUS.indexOf(o.status);
    out.innerHTML = `<p><b>${esc(o.id)}</b> · ${rp(o.total)}</p><ol class="steps">${GK.STATUS.map((s, i) => `<li class="${i <= at ? 'on' : ''}">${s}</li>`).join('')}</ol>
      <p class="muted">Pesanan baru dianggap pasti setelah dikonfirmasi pihak toko.</p>`;
  }

  function renderArticles() {
    $('#articles').innerHTML = GK.articles().map(a => `<article class="card art" data-art="${a.id}" tabindex="0" role="button">
      ${a.image ? `<img src="${esc(a.image)}" alt="">` : ''}<div class="card-b"><h3>${esc(a.title)}</h3><p class="muted">${esc((a.content || '').slice(0, 110))}…</p><span class="link">Baca artikel</span></div></article>`).join('') || '<p class="empty">Belum ada artikel.</p>';
  }
  function openArticle(id) {
    const a = GK.articles().find(x => x.id === id); if (!a) return;
    $('#arBody').innerHTML = (a.image ? `<img src="${esc(a.image)}" alt="">` : '') + `<h2>${esc(a.title)}</h2>` + String(a.content || '').split('\n').filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
    $('#dlgArticle').showModal();
  }

  function bind() {
    $('#grid').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; b.dataset.act === 'add' ? addToCart(b.dataset.id, 1) : openProduct(b.dataset.id); });
    $('#pdBody').addEventListener('click', e => { if (e.target.id === 'pdAdd') { const q = Math.max(1, parseInt($('#pdQty').value, 10) || 1); addToCart(current, q); $('#dlgProduct').close(); } });
    $('#search').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderProducts(); });
    $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; $$('#chips button').forEach(x => x.classList.toggle('on', x === b)); renderProducts(); });
    $('#cartBtn').onclick = () => toggleCart(true); $('#cartClose').onclick = $('#scrim').onclick = () => toggleCart(false);
    $('#cartItems').addEventListener('click', e => {
      const c = getCart(), q = e.target.closest('[data-q]'), r = e.target.closest('[data-rm]');
      if (q) { const it = c.find(x => x.id === q.dataset.id), p = find(q.dataset.id), n = it.qty + Number(q.dataset.q);
        if (n > p.stock) return toast('Stok hanya ' + p.stock); if (n < 1) return saveCart(c.filter(x => x !== it)); it.qty = n; saveCart(c); }
      if (r) saveCart(c.filter(x => x.id !== r.dataset.rm));
    });
    $('#toCheckout').onclick = openCheckout; $('#coForm').addEventListener('submit', submitOrder);
    $$('input[name=method]').forEach(i => i.addEventListener('change', checkoutTotals));
    $('#trackForm').addEventListener('submit', track);
    $('#articles').addEventListener('click', e => { const a = e.target.closest('[data-art]'); if (a) openArticle(a.dataset.art); });
    $('#articles').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = e.target.closest('[data-art]'); if (a) openArticle(a.dataset.art); } });
    $$('[data-close]').forEach(b => (b.onclick = () => b.closest('dialog').close()));
    $('#menuBtn').onclick = () => $('#nav').classList.toggle('open');
    $$('#nav a').forEach(a => a.addEventListener('click', () => $('#nav').classList.remove('open')));
    $$('.hero-cta').forEach(a => a.addEventListener('click', () => {}));
  }

  renderSettings(); renderProducts(); renderCart(); renderArticles(); bind();
  $('#year').textContent = new Date().getFullYear();
})();
