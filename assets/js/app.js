(function () {
  'use strict';

  const D = window.SL_DEFAULT;
  const KEYS = {
    products: 'stendland.products',
    settings: 'stendland.settings',
    cart: 'stendland.cart',
    orders: 'stendland.orders'
  };

  /* =========================================================
     Утилиты
     ========================================================= */
  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const fmtPrice = (n) => Number(n || 0).toLocaleString('ru-RU') + ' ₽';
  const telHref = (v) => {
    const digits = String(v == null ? '' : v).replace(/^tel:/i, '').replace(/[^\d+]/g, '');
    return digits ? 'tel:' + digits : '#';
  };
  const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

  const normText = (s) => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const tokenize = (s) => normText(s).split(' ').filter(Boolean);
  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function highlight(text, tokens) {
    const src = String(text == null ? '' : text);
    if (!Array.isArray(tokens) || !tokens.length) return esc(src);
    const parts = tokens.map(t => escRe(t).replace(/е/g, '[её]'));
    const re = new RegExp(parts.join('|'), 'gi');
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(src.slice(last, m.index)) + '<mark class="hl">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  function read(key) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* хранилище недоступно */ }
  }

  const BADGES = { hit: 'Хит продаж', new: 'Новинка', sale: 'Акция' };

  /* =========================================================
     Хранилище
     ========================================================= */
  const store = {
    products() {
      const stored = read(KEYS.products);
      return Array.isArray(stored) ? stored : D.products.slice();
    },
    saveProducts(list) { write(KEYS.products, list); },
    settings() { return Object.assign({}, D.settings, read(KEYS.settings) || {}); },
    saveSettings(s) { write(KEYS.settings, s); },
    cart() { return read(KEYS.cart) || {}; },
    saveCart(c) { write(KEYS.cart, c); },
    cartCount() { return Object.values(store.cart()).reduce((a, b) => a + (Number(b) || 0), 0); },
    addToCart(id, qty) {
      const c = store.cart();
      c[id] = (c[id] || 0) + (qty || 1);
      store.saveCart(c);
      updateCartBadge();
    },
    setQty(id, qty) {
      const c = store.cart();
      if (qty <= 0) delete c[id]; else c[id] = qty;
      store.saveCart(c);
      updateCartBadge();
    },
    reset() {
      try { localStorage.removeItem(KEYS.products); localStorage.removeItem(KEYS.settings); } catch (e) {}
    },
    categoryName(id) {
      const c = D.categories.find(x => x.id === id);
      return c ? c.name : 'Прочее';
    },
    category(id) { return D.categories.find(x => x.id === id); }
  };

  /* =========================================================
     Иконки
     ========================================================= */
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cart: '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="17.5" cy="20" r="1.4"/>',
    phone: '<path d="M5 4h3.5l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    pin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'arrow-right': '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6.5 7l.8 12a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12"/><path d="M10 11v5M14 11v5"/>',
    star: '<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.4l-5.7 3 1.1-6.4L2.8 9.5l6.4-.9L12 2.8Z" fill="currentColor" stroke="none"/>',
    leaf: '<path d="M5 19c0-8 5-14 15-15 0 10-5 15-13 15"/><path d="M5 19c3-4 7-7 11-9"/>',
    truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17.5" cy="18" r="1.8"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2.2-.8 2.2-1.8 0-.8-.4-1.3-.4-2 0-1 .8-1.7 1.8-1.7H18a3.6 3.6 0 0 0 3-3.6C21 6.7 17 3 12 3Z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="7.8" r="1"/>',
    ruler: '<path d="m3 16 13-13 5 5L8 21l-5-5Z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>',
    shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    school: '<path d="M3 10 12 4l9 6v10H3V10Z"/><path d="M9 20v-6h6v6"/><path d="M12 4V2"/>',
    kids: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/>',
    info: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    access: '<circle cx="12" cy="5" r="2"/><path d="M12 8v6h5l2 5"/><path d="M12 11H8a4 4 0 0 0 0 8h3"/>',
    flag: '<path d="M5 21V4"/><path d="M5 5c4-2 7 2 11 0v9c-4 2-7-2-11 0"/>',
    nav: '<path d="M12 21V3"/><path d="M5 6.5h10.5L18 9l-2.5 2.5H5z"/><path d="M19 13.5H8.5L6 16l2.5 2.5H19z"/>',
    street: '<path d="M4 21V9l8-6 8 6v12"/><path d="M9 21v-7h6v7"/><path d="M2 21h20"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.2" fill="currentColor" stroke="none"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.5a3 3 0 0 1 0 5.8M17 14.5a5.5 5.5 0 0 1 4 5.5"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4l1.5-2"/><path d="M20 20v-5h-5"/>',
    save: '<path d="M5 3h11l3 3v15H5V3Z"/><path d="M8 3v6h7V3M8 21v-7h8v7"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    file: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    clock2: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  function icon(name, extraClass) {
    return `<svg class="${extraClass || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
  }
  function stars(count) {
    let out = '';
    for (let i = 0; i < (count || 5); i++) out += icon('star');
    return out;
  }

  /* =========================================================
     Логотип и декор
     ========================================================= */
  function logoMark() {
    return `<svg class="logo__mark" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 25V14" stroke="#66B232" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M24 19c-6.8 0-11.2-3.4-12.4-9.2 6.6 0 11.2 3.2 12.4 9.2Z" fill="#7AC943"/>
      <path d="M24 15.5C24 8.8 28.4 4.6 35 4.6c0 6.8-4.4 10.9-11 10.9Z" fill="#66B232"/>
      <rect x="35" y="14" width="5" height="5" rx="1.3" fill="#6A2DB5" opacity=".45"/>
      <rect x="39" y="21" width="3.4" height="3.4" rx="1" fill="#7AC943"/>
      <circle cx="37" cy="8.5" r="2" fill="#6A2DB5" opacity=".55"/>
      <path d="M5 26.5c6.6-3.1 13-2.6 19 1.5V44c-6-3.6-12.4-3.6-19-1V26.5Z" fill="#6A2DB5"/>
      <path d="M43 26.5c-6.6-3.1-13-2.6-19 1.5V44c6-3.6 12.4-3.6 19-1V26.5Z" fill="#8A4BD1"/>
      <path d="M9 31c3.6-1.6 7.2-1.6 10.5 0M9 36c3.6-1.6 7.2-1.6 10.5 0M28.5 31c3.3-1.6 6.9-1.6 10.5 0M28.5 36c3.3-1.6 6.9-1.6 10.5 0" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  const leafSvg = (cls) => `<svg class="${cls || ''}" viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 58C14 50 6 32 9 12c18 0 36 9 39 28 1.5 9-1.5 15-6 18-3-1.5-7.5-4.5-10 0Z" fill="#7AC943"/><path d="M17 48c9-13 19-22 29-29" stroke="#fff" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  const waveSvg = (cls) => `<svg class="${cls || ''}" viewBox="0 0 600 400" fill="none" aria-hidden="true"><path d="M-40 120C90 20 220 210 350 120S560 40 660 130" stroke="#6A2DB5" stroke-opacity=".13" stroke-width="2"/><path d="M-40 160C90 60 220 250 350 160S560 80 660 170" stroke="#6A2DB5" stroke-opacity=".08" stroke-width="2"/><path d="M-40 200C90 100 220 290 350 200S560 120 660 210" stroke="#7AC943" stroke-opacity=".25" stroke-width="2"/></svg>`;

  /* =========================================================
     Иллюстрации товаров (SVG)
     ========================================================= */
  const CAT_ART = {
    school: { main: '#6A2DB5', soft: '#EDE3FB', accent: '#7AC943' },
    kindergarten: { main: '#66B232', soft: '#E5F6D5', accent: '#6A2DB5' },
    info: { main: '#6A2DB5', soft: '#EDE3FB', accent: '#7AC943' },
    safety: { main: '#30205C', soft: '#E4DDF3', accent: '#7AC943' },
    accessible: { main: '#66B232', soft: '#E5F6D5', accent: '#6A2DB5' },
    patriotic: { main: '#6A2DB5', soft: '#E9DDF9', accent: '#7AC943' },
    navigation: { main: '#30205C', soft: '#E6E0F4', accent: '#7AC943' },
    street: { main: '#5A22A0', soft: '#E9DDF9', accent: '#7AC943' }
  };

  function miniBoard(x, y, w, h, fillMain, soft, main) {
    const pad = w < 84 ? 7 : 10, headerH = w < 84 ? 20 : 26, gap = w < 84 ? 5 : 7;
    const cols = w < 84 ? 1 : 2, rows = 2;
    const pw = (w - pad * 2 - gap * (cols - 1)) / cols;
    const ph = (h - headerH - pad * 2 - gap * (rows - 1)) / rows;
    let pockets = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = x + pad + c * (pw + gap);
        const py = y + headerH + pad + r * (ph + gap);
        pockets += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="5" fill="${soft}" stroke="#fff"/>`;
        if (pw > 26) {
          pockets += `<rect x="${(px + 5).toFixed(1)}" y="${(py + 7).toFixed(1)}" width="${(pw - 12).toFixed(1)}" height="3.5" rx="1.75" fill="${main}" opacity=".45"/><rect x="${(px + 5).toFixed(1)}" y="${(py + 15).toFixed(1)}" width="${Math.max(6, pw - 18).toFixed(1)}" height="3" rx="1.5" fill="${main}" opacity=".22"/>`;
        }
      }
    }
    return `<rect x="${x + 3}" y="${y + 5}" width="${w}" height="${h}" rx="11" fill="${main}" opacity=".10"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="#ECE5F7"/>
      <path d="M${x} ${y + 10}a10 10 0 0 1 10-10h${w - 20}a10 10 0 0 1 10 10v${headerH - 10}H${x}V${y + 10}Z" fill="${fillMain}"/>
      <rect x="${x + 9}" y="${y + (headerH - 15) / 2}" width="${Math.round(w * 0.46)}" height="${w < 84 ? 5 : 7}" rx="${w < 84 ? 2.5 : 3.5}" fill="#fff" opacity=".9"/>
      ${pockets}`;
  }

  function productArt(p, opts) {
    opts = opts || {};
    const cat = CAT_ART[p.category] || CAT_ART.info;
    const green = opts.color === 'green';
    const main = green ? '#66B232' : cat.main;
    const soft = green ? '#E5F6D5' : cat.soft;
    const accent = green ? '#6A2DB5' : cat.accent;
    const v = opts.variant != null
      ? ((opts.variant % 4) + 4) % 4
      : hashStr(String(p.id || p.sku || 'standland')) % 4;

    const bg = `<ellipse cx="160" cy="132" rx="134" ry="96" fill="${soft}" opacity=".8"/>
      <circle cx="46" cy="48" r="15" fill="${accent}" opacity=".14"/>
      <rect x="266" y="176" width="18" height="18" rx="5" fill="${main}" opacity=".16"/>
      <rect x="32" y="190" width="12" height="12" rx="3.5" fill="${accent}" opacity=".3"/>`;
    const decor = `<path d="M276 30c6-10 16-15 28-14-1 12-7 22-20 25-4 1-7-5-8-11Z" fill="${accent}" opacity=".9"/><path d="M280 36c7-6 14-10 21-12" stroke="#fff" stroke-opacity=".65" stroke-width="1.8" stroke-linecap="round"/>`;

    let body = '';
    if (v === 0) {
      let pockets = '';
      const xs = [86, 138, 190];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const x = xs[c], y = 80 + r * 60;
          pockets += `<rect x="${x}" y="${y}" width="44" height="52" rx="7" fill="${soft}" stroke="#fff" stroke-width="1.5"/>
            <rect x="${x + 8}" y="${y + 9}" width="22" height="4" rx="2" fill="${main}" opacity=".7"/>
            <rect x="${x + 8}" y="${y + 19}" width="28" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
            <rect x="${x + 8}" y="${y + 28}" width="20" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
            <circle cx="${x + 35}" cy="${y + 42}" r="4" fill="${accent}" opacity=".85"/>`;
        }
      }
      body = `<rect x="74" y="32" width="180" height="184" rx="16" fill="${main}" opacity=".10"/>
        <rect x="70" y="26" width="180" height="184" rx="14" fill="#fff" stroke="#ECE5F7"/>
        <path d="M70 40a14 14 0 0 1 14-14h152a14 14 0 0 1 14 14v26H70V40Z" fill="${main}"/>
        <rect x="86" y="39" width="86" height="9" rx="4.5" fill="#fff" opacity=".92"/>
        <rect x="86" y="55" width="52" height="5" rx="2.5" fill="#fff" opacity=".45"/>
        <circle cx="230" cy="46" r="8" fill="${accent}"/>
        ${pockets}`;
    } else if (v === 1) {
      body = miniBoard(38, 72, 62, 130, accent, soft, main)
        + miniBoard(108, 28, 124, 176, main, soft, main)
        + miniBoard(242, 72, 62, 130, accent, soft, main);
    } else if (v === 2) {
      let small = '';
      for (let i = 0; i < 4; i++) {
        const x = 54 + i * 55;
        small += `<rect x="${x}" y="94" width="47" height="46" rx="7" fill="${soft}" stroke="#fff" stroke-width="1.5"/>
          <rect x="${x + 8}" y="103" width="22" height="4" rx="2" fill="${main}" opacity=".65"/>
          <rect x="${x + 8}" y="113" width="30" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
          <rect x="${x + 8}" y="122" width="18" height="3.5" rx="1.75" fill="${accent}" opacity=".6"/>`;
      }
      body = `<rect x="43" y="53" width="240" height="150" rx="16" fill="${main}" opacity=".10"/>
        <rect x="40" y="48" width="240" height="150" rx="14" fill="#fff" stroke="#ECE5F7"/>
        <path d="M40 62a14 14 0 0 1 14-14h212a14 14 0 0 1 14 14v20H40V62Z" fill="${main}"/>
        <rect x="56" y="57" width="92" height="9" rx="4.5" fill="#fff" opacity=".92"/>
        <rect x="56" y="72" width="48" height="4.5" rx="2.25" fill="#fff" opacity=".45"/>
        <circle cx="252" cy="63" r="7" fill="${accent}"/>
        ${small}
        <rect x="54" y="150" width="212" height="36" rx="8" fill="${soft}" stroke="#fff" stroke-width="1.5"/>
        <rect x="66" y="160" width="70" height="5" rx="2.5" fill="${main}" opacity=".5"/>
        <rect x="66" y="171" width="130" height="4" rx="2" fill="${main}" opacity=".22"/>
        <circle cx="246" cy="168" r="6" fill="${accent}" opacity=".85"/>`;
    } else {
      body = `<rect x="76" y="40" width="176" height="172" rx="14" fill="${main}" opacity=".10"/>
        <rect x="72" y="34" width="176" height="172" rx="12" fill="#fff" fill-opacity=".75" stroke="${main}" stroke-opacity=".3" stroke-width="1.5"/>
        <circle cx="86" cy="48" r="5" fill="#fff" stroke="${main}" stroke-width="1.6"/>
        <circle cx="234" cy="48" r="5" fill="#fff" stroke="${main}" stroke-width="1.6"/>
        <circle cx="86" cy="192" r="5" fill="#fff" stroke="${main}" stroke-width="1.6"/>
        <circle cx="234" cy="192" r="5" fill="#fff" stroke="${main}" stroke-width="1.6"/>
        <rect x="104" y="56" width="112" height="9" rx="4.5" fill="${main}" opacity=".85"/>
        <rect x="122" y="72" width="76" height="5" rx="2.5" fill="${main}" opacity=".3"/>
        <rect x="90" y="94" width="64" height="88" rx="8" fill="${soft}" stroke="#fff" stroke-width="1.5"/>
        <rect x="166" y="94" width="64" height="88" rx="8" fill="${soft}" stroke="#fff" stroke-width="1.5"/>
        <rect x="100" y="106" width="28" height="4.5" rx="2.25" fill="${main}" opacity=".6"/>
        <rect x="100" y="118" width="42" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
        <rect x="100" y="128" width="34" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
        <circle cx="138" cy="162" r="7" fill="${accent}" opacity=".85"/>
        <rect x="176" y="106" width="28" height="4.5" rx="2.25" fill="${main}" opacity=".6"/>
        <rect x="176" y="118" width="42" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
        <rect x="176" y="128" width="34" height="3.5" rx="1.75" fill="${main}" opacity=".25"/>
        <circle cx="214" cy="162" r="7" fill="${accent}" opacity=".85"/>`;
    }

    return `<svg viewBox="0 0 320 240" fill="none" role="img" aria-label="${esc(p.name || 'Стенд')}">${bg}${body}${decor}</svg>`;
  }

  function productVisual(p, opts) {
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`;
    return productArt(p, opts);
  }

  /* =========================================================
     Шапка, подвал, модалки
     ========================================================= */
  function updateCartBadge() {
    const n = store.cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.textContent = n;
      el.classList.toggle('is-empty', n === 0);
    });
  }

  function renderHeader() {
    const host = document.getElementById('site-header');
    if (!host) return;
    const s = store.settings();
    const megaCols = D.categories.map(c => `
      <div class="mega__col">
        <a class="mega__title" href="catalog.html?cat=${c.id}"><span class="ic">${icon(c.icon)}</span>${esc(c.name)}</a>
        <div class="mega__links">${(c.sub || []).map(x => `<a href="catalog.html?cat=${c.id}">${esc(x)}</a>`).join('')}</div>
        <a class="mega__all" href="catalog.html?cat=${c.id}">Все стенды раздела ${icon('arrow-right')}</a>
      </div>`).join('');

    const mobCats = D.categories.map(c => `<a href="catalog.html?cat=${c.id}"><span class="ic">${icon(c.icon)}</span>${esc(c.name)}</a>`).join('');

    host.innerHTML = `
      <div class="topbar">
        <div class="container topbar__in">
          <div class="topbar__left">
            <span class="topbar__tag"><i></i>${esc(s.city)} · доставка по всей России</span>
            <span class="topbar__dot">•</span>
            <span>${esc(s.hours)}</span>
          </div>
          <div class="topbar__right">
            <span class="topbar__tag topbar__hide">Работаем по 44-ФЗ и 223-ФЗ</span>
            <a class="topbar__hide" href="mailto:${esc(s.email)}">${esc(s.email)}</a>
            <a href="${esc(telHref(s.phoneHref))}">${esc(s.phone)}</a>
          </div>
        </div>
      </div>
      <header class="header">
        <div class="container header__in">
          <a class="logo" href="index.html" aria-label="Стендлэнд — на главную">
            ${logoMark()}<span class="logo__text">стенд<i>лэнд</i></span>
          </a>
          <form class="search" action="catalog.html" method="get" role="search">
            <input type="search" name="q" placeholder="Найти стенд, табличку, комплект…" aria-label="Поиск по каталогу">
            <button class="search__btn" type="submit" aria-label="Найти">${icon('search')}</button>
          </form>
          <div class="header__actions">
            <a class="header__phone" href="${esc(telHref(s.phoneHref))}"><span>Звонок бесплатный</span><b>${esc(s.phone)}</b></a>
            <button class="btn btn--violet btn--sm btn--header" type="button" data-open-modal="request">Запросить КП</button>
            <a class="cart-btn" href="cart.html" aria-label="Корзина">${icon('cart')}<span class="cart-btn__count" data-cart-count>0</span></a>
            <button class="burger" type="button" id="burger" aria-label="Открыть меню">${icon('menu')}</button>
          </div>
        </div>
        <nav class="nav" aria-label="Основная навигация">
          <div class="container nav__in">
            <button class="nav__catalog" type="button" id="mega-toggle" aria-expanded="false">${icon('grid')}Каталог стендов ${icon('chevron-down', 'chev')}</button>
            <ul class="nav__links">
              <li><a href="index.html#about">О компании</a></li>
              <li><a href="index.html#works">Наши работы</a></li>
              <li><a href="index.html#reviews">Отзывы</a></li>
              <li><a href="index.html#delivery">Оплата и доставка</a></li>
              <li><a href="index.html#faq">Вопросы и ответы</a></li>
              <li><a href="index.html#contacts">Контакты</a></li>
            </ul>
            <span class="nav__spacer"></span>
            <a class="nav__extra" href="admin.html">${icon('edit')}<b>Редактировать сайт</b></a>
          </div>
        </nav>
        <div class="mega" id="mega">
          <div class="container mega__grid">${megaCols}</div>
        </div>
      </header>
      <div class="mega-backdrop" id="mega-backdrop"></div>
      <div class="mobile-nav" id="mobile-nav" aria-hidden="true">
        <div class="mobile-nav__head">
          <a class="logo" href="index.html">${logoMark()}<span class="logo__text">стенд<i>лэнд</i></span></a>
          <button class="mobile-nav__close" type="button" id="mobile-close" aria-label="Закрыть меню">${icon('close')}</button>
        </div>
        <div class="mobile-nav__body">
          <div class="mobile-nav__links">
            <a href="catalog.html">Каталог стендов ${icon('arrow-right')}</a>
            <a href="index.html#about">О компании ${icon('arrow-right')}</a>
            <a href="index.html#works">Наши работы ${icon('arrow-right')}</a>
            <a href="index.html#reviews">Отзывы ${icon('arrow-right')}</a>
            <a href="index.html#delivery">Оплата и доставка ${icon('arrow-right')}</a>
            <a href="index.html#faq">Вопросы и ответы ${icon('arrow-right')}</a>
            <a href="index.html#contacts">Контакты ${icon('arrow-right')}</a>
          </div>
          <div>
            <div class="mobile-nav__label">Каталог</div>
            <div class="mobile-nav__cats">${mobCats}</div>
          </div>
          <div class="mobile-nav__foot">
            <a class="btn btn--green btn--block" href="${esc(telHref(s.phoneHref))}">${icon('phone')}${esc(s.phone)}</a>
            <button class="btn btn--violet btn--block" type="button" data-open-modal="request">Запросить коммерческое предложение</button>
            <a class="btn btn--ghost btn--block" href="admin.html">${icon('edit')}Редактировать сайт</a>
          </div>
        </div>
      </div>`;

    const mega = host.querySelector('#mega');
    const megaToggle = host.querySelector('#mega-toggle');
    const backdrop = host.querySelector('#mega-backdrop');
    const mobileNav = host.querySelector('#mobile-nav');

    const closeMega = () => {
      mega.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      megaToggle.setAttribute('aria-expanded', 'false');
    };
    megaToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !mega.classList.contains('is-open');
      mega.classList.toggle('is-open', open);
      backdrop.classList.toggle('is-open', open);
      megaToggle.setAttribute('aria-expanded', String(open));
    });
    backdrop.addEventListener('click', closeMega);
    mega.addEventListener('click', (e) => { if (e.target.closest('a')) closeMega(); });

    const closeMobile = () => {
      mobileNav.classList.remove('is-open');
      mobileNav.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };
    host.querySelector('#burger').addEventListener('click', () => {
      mobileNav.classList.add('is-open');
      mobileNav.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    });
    host.querySelector('#mobile-close').addEventListener('click', closeMobile);
    mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMobile));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeMega(); closeMobile(); }
    });
    updateCartBadge();
  }

  function renderFooter() {
    const host = document.getElementById('site-footer');
    if (!host) return;
    const s = store.settings();
    const catLinks = D.categories.map(c => `<a href="catalog.html?cat=${c.id}">${esc(c.name)}</a>`).join('');
    host.innerHTML = `
      <footer class="footer">
        ${waveSvg('footer__wave')}
        <div class="container footer__top">
          <div class="footer__brand">
            <a class="logo logo--light" href="index.html">${logoMark()}<span class="logo__text">стенд<i>лэнд</i></span></a>
            <p class="footer__slogan">${esc(s.heroTitle)}</p>
            <p>Информационные стенды, навигация и оформление учреждений. Собственное производство, бесплатный макет и доставка по всей России.</p>
            <div class="socials">
              <a href="https://vk.com" target="_blank" rel="noopener" aria-label="ВКонтакте"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.8 17.6c-6 0-9.4-4.1-9.6-11h3c.1 5 2.3 7.2 4 7.6V6.6h2.9v4.4c1.7-.2 3.4-2.1 4-4.4h2.9c-.5 2.8-2.4 4.7-3.8 5.5 1.4.7 3.6 2.3 4.4 5.5h-3.2c-.6-2-2.2-3.5-4.3-3.7v3.7h-.3Z"/></svg></a>
              <a href="https://t.me" target="_blank" rel="noopener" aria-label="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m20.5 4.2-17 6.6c-.8.3-.8 1.4 0 1.7l4.2 1.4 1.6 5c.2.7 1.1.9 1.6.3l2.2-2.3 4.3 3.2c.6.4 1.4.1 1.6-.6l3-14c.2-.9-.7-1.7-1.5-1.3Zm-3.6 3.4-7.3 6.6-.3 3-1.2-3.8 8.8-5.8Z"/></svg></a>
              <a href="https://wa.me" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-3.8A8 8 0 1 1 8 19l-4 1Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.7-1.2-2-2l1-1-1-2-1.5 1Z"/></svg></a>
            </div>
          </div>
          <div>
            <div class="footer__title">Каталог</div>
            <div class="footer__links">${catLinks}<a href="catalog.html">Все товары</a></div>
          </div>
          <div>
            <div class="footer__title">Компания</div>
            <div class="footer__links">
              <a href="index.html#about">О компании</a>
              <a href="index.html#works">Наши работы</a>
              <a href="index.html#reviews">Отзывы</a>
              <a href="index.html#delivery">Оплата и доставка</a>
              <a href="index.html#faq">Вопросы и ответы</a>
              <a href="index.html#contacts">Контакты</a>
            </div>
          </div>
          <div>
            <div class="footer__title">Контакты</div>
            <div class="footer__contacts">
              <a href="${esc(telHref(s.phoneHref))}">${esc(s.phone)}</a>
              <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>
              <div>${esc(s.address)}</div>
              <div>${esc(s.hours)}</div>
              <button class="btn btn--green btn--sm" type="button" data-open-modal="request">Запросить КП</button>
            </div>
          </div>
        </div>
        <div class="container footer__bottom">
          <span>© ${new Date().getFullYear()} ${esc(s.company)}. Все права защищены.</span>
          <span>${esc(s.legal)}</span>
          <span><a href="admin.html">Управление сайтом</a></span>
        </div>
      </footer>`;
  }

  function ensureModals() {
    if (document.getElementById('modal-request')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="modal" id="modal-request" role="dialog" aria-modal="true" aria-labelledby="req-title">
        <div class="modal__overlay" data-close-modal></div>
        <div class="modal__dialog">
          <button class="modal__close" type="button" data-close-modal aria-label="Закрыть">${icon('close')}</button>
          <h3 class="modal__title" id="req-title">Запросить коммерческое предложение</h3>
          <p class="modal__sub">Пришлём подборку стендов с ценами и бесплатно подготовим макет под ваше учреждение.</p>
          <form class="form js-lead-form">
            <div class="field">
              <label class="field__label" for="req-name">Ваше имя</label>
              <input class="input" id="req-name" name="name" required placeholder="Как к вам обращаться">
            </div>
            <div class="field">
              <label class="field__label" for="req-phone">Телефон</label>
              <input class="input" id="req-phone" name="phone" type="tel" required placeholder="+7 (___) ___-__-__">
            </div>
            <div class="field">
              <label class="field__label" for="req-org">Учреждение или город</label>
              <input class="input" id="req-org" name="org" placeholder="Например: школа № 14, Казань">
            </div>
            <div class="field">
              <label class="field__label" for="req-comment">Комментарий</label>
              <textarea class="input" id="req-comment" name="comment" placeholder="Какие стенды нужны, сроки, объём"></textarea>
            </div>
            <button class="btn btn--green btn--block" type="submit">Отправить заявку</button>
            <p class="form__note">Нажимая кнопку, вы соглашаетесь с политикой обработки персональных данных.</p>
          </form>
          <div class="form-success">
            <div class="form-success__icon">${icon('check')}</div>
            <h4>Заявка отправлена!</h4>
            <p>Менеджер свяжется с вами в течение 15 минут в рабочее время и пришлёт коммерческое предложение.</p>
          </div>
        </div>
      </div>
      <div class="modal" id="modal-quick" role="dialog" aria-modal="true" aria-label="Быстрый просмотр товара">
        <div class="modal__overlay" data-close-modal></div>
        <div class="modal__dialog modal__dialog--wide" id="modal-quick-dialog"></div>
      </div>
      <div class="modal" id="modal-checkout" role="dialog" aria-modal="true" aria-label="Оформление заказа">
        <div class="modal__overlay" data-close-modal></div>
        <div class="modal__dialog modal__dialog--wide" id="modal-checkout-dialog"></div>
      </div>`;
    while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);

    document.querySelectorAll('.modal').forEach(m => {
      m.addEventListener('click', (e) => { if (e.target.closest('[data-close-modal]')) closeModal(m); });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.querySelectorAll('.modal.is-open').forEach(closeModal);
    });
  }

  function openModal(id) {
    const m = typeof id === 'string' ? document.getElementById(id) : id;
    if (!m) return;
    m.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    const first = m.querySelector('input, button:not(.modal__close)');
    if (first) setTimeout(() => first.focus(), 120);
  }
  function closeModal(m) {
    m.classList.remove('is-open');
    if (!document.querySelector('.modal.is-open')) document.body.style.overflow = '';
  }

  let toastTimer = null;
  function toast(msg) {
    let el = document.getElementById('sl-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sl-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.innerHTML = `${icon('check')}<span>${esc(msg)}</span>`;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
  }

  /* =========================================================
     Карточки товаров
     ========================================================= */
  function badgeHTML(p) {
    if (!p.badge || !BADGES[p.badge]) return '';
    return `<span class="badge badge--${p.badge}">${BADGES[p.badge]}</span>`;
  }
  function priceBlock(p) {
    return `<div class="p-card__price"><b>${fmtPrice(p.price)}</b>${p.oldPrice && p.oldPrice > p.price ? `<span class="p-card__old">${fmtPrice(p.oldPrice)}</span>` : ''}</div>`;
  }
  function productCard(p, tokens) {
    const url = `product.html?id=${encodeURIComponent(p.id)}`;
    return `<article class="p-card" data-id="${esc(p.id)}">
      <div class="p-card__media">
        ${badgeHTML(p)}
        <button class="p-card__quick" type="button" data-quick="${esc(p.id)}" aria-label="Быстрый просмотр">${icon('eye')}</button>
        <a class="p-card__img" href="${url}" aria-label="${esc(p.name)}">${productVisual(p)}</a>
      </div>
      <div class="p-card__body">
        <div class="p-card__sku">Арт. ${highlight(p.sku, tokens)}</div>
        <h3 class="p-card__name"><a href="${url}">${highlight(p.name, tokens)}</a></h3>
        <div class="p-card__meta">${p.sizes ? 'Размеры: ' + esc(p.sizes) + ' · ' : ''}${esc(p.unit || 'шт')}</div>
        <div class="p-card__foot">
          ${priceBlock(p)}
          <button class="btn btn--green p-card__add" type="button" data-add="${esc(p.id)}">${icon('cart')}В корзину</button>
        </div>
      </div>
    </article>`;
  }

  function openQuick(id) {
    const p = store.products().find(x => x.id === id);
    if (!p) return;
    const dialog = document.getElementById('modal-quick-dialog');
    if (!dialog) return;
    const url = `product.html?id=${encodeURIComponent(p.id)}`;
    dialog.innerHTML = `
      <button class="modal__close" type="button" data-close-modal aria-label="Закрыть">${icon('close')}</button>
      <div class="quick">
        <div class="quick__media">${productVisual(p)}</div>
        <div>
          ${badgeHTML(p)}
          <div class="quick__sku">Арт. ${esc(p.sku)} · ${esc(store.categoryName(p.category))}</div>
          <h3 class="quick__name">${esc(p.name)}</h3>
          <p class="quick__short">${esc(p.short || '')}</p>
          <div class="quick__meta" style="font-size:13px;color:var(--muted);margin-bottom:10px">${p.sizes ? 'Размеры: ' + esc(p.sizes) : ''}</div>
          <div class="quick__price">${fmtPrice(p.price)}${p.oldPrice && p.oldPrice > p.price ? `<s>${fmtPrice(p.oldPrice)}</s>` : ''} <span style="font-size:13px;color:var(--muted);font-weight:400">/ ${esc(p.unit || 'шт')}</span></div>
          <div class="quick__actions">
            <button class="btn btn--green" type="button" data-add="${esc(p.id)}">${icon('cart')}В корзину</button>
            <a class="btn btn--outline" href="${url}">Подробнее</a>
          </div>
        </div>
      </div>`;
    openModal('modal-quick');
  }

  function openRequestModal() {
    const modal = document.getElementById('modal-request');
    if (!modal) return;
    const form = modal.querySelector('.js-lead-form');
    const success = modal.querySelector('.form-success');
    if (form) form.style.display = '';
    if (success) success.classList.remove('is-visible');
    openModal(modal);
  }

  /* =========================================================
     Заявки (формы)
     ========================================================= */
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('.js-lead-form');
    if (!form) return;
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const name = (data.name || '').trim();
    const phone = (data.phone || '').trim();
    if (!name || !phone) { toast('Заполните имя и телефон'); return; }

    const orders = read(KEYS.orders) || [];
    orders.push({ type: 'lead', at: new Date().toISOString(), data });
    write(KEYS.orders, orders);

    const parent = form.parentElement;
    let success = parent.querySelector('.form-success');
    form.style.display = 'none';
    if (success) {
      success.classList.add('is-visible');
    } else {
      const done = document.createElement('div');
      done.className = 'form-success is-visible';
      done.innerHTML = `<div class="form-success__icon">${icon('check')}</div><h4>Спасибо, заявка принята!</h4><p>Менеджер свяжется с вами в течение 15 минут в рабочее время.</p>`;
      parent.appendChild(done);
    }
    toast('Заявка отправлена — скоро свяжемся с вами');
    if (form.closest('#modal-request')) setTimeout(() => closeModal(form.closest('#modal-request')), 2600);
  });

  /* =========================================================
     Делегированные клики
     ========================================================= */
  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-modal]');
    if (openBtn) {
      const which = openBtn.getAttribute('data-open-modal');
      if (which === 'request') openRequestModal();
      else openModal(which);
      return;
    }
    const quickBtn = e.target.closest('[data-quick]');
    if (quickBtn) { openQuick(quickBtn.getAttribute('data-quick')); return; }

    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      const id = addBtn.getAttribute('data-add');
      const qtyEl = document.getElementById('product-qty');
      const qty = addBtn.hasAttribute('data-use-qty') && qtyEl ? Math.max(1, parseInt(qtyEl.textContent, 10) || 1) : 1;
      store.addToCart(id, qty);
      if (addBtn.classList.contains('p-card__add')) {
        const original = addBtn.innerHTML;
        addBtn.classList.add('is-added');
        addBtn.innerHTML = `${icon('check')}В корзине`;
        clearTimeout(addBtn._t);
        addBtn._t = setTimeout(() => { addBtn.classList.remove('is-added'); addBtn.innerHTML = original; }, 1600);
      }
      toast('Товар добавлен в корзину');
      return;
    }
  });

  /* =========================================================
     Главная
     ========================================================= */
  function initHome() {
    const products = store.products();
    const s = store.settings();

    const titleEl = document.getElementById('hero-title');
    const textEl = document.getElementById('hero-text');
    if (titleEl && s.heroTitle) {
      const words = s.heroTitle.split(' ');
      if (words.length > 2) {
        const tail = words.splice(-2).join(' ');
        titleEl.innerHTML = `${esc(words.join(' '))} <span class="hero__mark">${esc(tail)}</span>`;
      } else {
        titleEl.textContent = s.heroTitle;
      }
    }
    if (textEl && s.heroText) textEl.textContent = s.heroText;

    const catGrid = document.getElementById('home-categories');
    if (catGrid) {
      catGrid.innerHTML = D.categories.map(c => {
        const min = products.filter(p => p.category === c.id).reduce((m, p) => Math.min(m, Number(p.price) || 0), Infinity);
        const from = Number.isFinite(min) ? `от <b>${fmtPrice(min)}</b>` : 'под заказ';
        return `<a class="cat-card" href="catalog.html?cat=${c.id}">
          <div class="cat-card__icon">${icon(c.icon)}</div>
          <h3 class="cat-card__title">${esc(c.name)}</h3>
          <p class="cat-card__text">${esc(c.short)}</p>
          <div class="cat-card__foot">
            <span class="cat-card__from">${from}</span>
            <span class="cat-card__arrow">${icon('arrow-right')}</span>
          </div>
        </a>`;
      }).join('');
    }

    const tabs = document.getElementById('home-tabs');
    const grid = document.getElementById('home-products');
    if (grid) {
      const renderTab = (tab) => {
        let list = products.slice();
        if (tab === 'hit') list = list.filter(p => p.badge === 'hit');
        else if (tab === 'new') list = list.filter(p => p.badge === 'new');
        else if (tab === 'sale') list = list.filter(p => p.badge === 'sale');
        else list = list.filter(p => p.badge === 'hit').concat(list.filter(p => p.badge !== 'hit')).slice(0, 8);
        grid.innerHTML = list.slice(0, 8).map(p => productCard(p)).join('') || `<div class="empty" style="grid-column:1/-1"><h3>Товары скоро появятся</h3><p>Загляните в каталог позже или запросите подборку у менеджера.</p><a class="btn btn--green" href="catalog.html">Перейти в каталог</a></div>`;
      };
      if (tabs) {
        tabs.addEventListener('click', (e) => {
          const btn = e.target.closest('.tab');
          if (!btn) return;
          tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('is-active'));
          btn.classList.add('is-active');
          renderTab(btn.getAttribute('data-tab'));
        });
      }
      renderTab('hit');
    }

    const advGrid = document.getElementById('home-advantages');
    if (advGrid) {
      advGrid.innerHTML = D.advantages.map(a => `<div class="cat-card" style="min-height:210px">
        <div class="cat-card__icon">${icon(a.icon)}</div>
        <h3 class="cat-card__title">${esc(a.title)}</h3>
        <p class="cat-card__text">${esc(a.text)}</p>
      </div>`).join('');
    }

    const stepsGrid = document.getElementById('home-steps');
    if (stepsGrid) {
      stepsGrid.innerHTML = D.steps.map((st, i) => `<div class="step">
        <div class="step__num">${i + 1}</div>
        <h3 class="step__title">${esc(st.title)}</h3>
        <p class="step__text">${esc(st.text)}</p>
      </div>`).join('');
    }

    const delivGrid = document.getElementById('home-delivery');
    if (delivGrid) {
      delivGrid.innerHTML = D.delivery.map(d => `<div class="deliv-card">
        <div class="deliv-card__head"><div class="deliv-card__icon">${icon(d.icon)}</div><h3 class="deliv-card__title">${esc(d.title)}</h3></div>
        <ul>${d.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>`).join('');
    }

    const worksGrid = document.getElementById('home-works');
    if (worksGrid) {
      worksGrid.innerHTML = D.works.map(w => `<a class="work-card" href="catalog.html">
        <div class="work-card__art">${productArt({ id: w.id, name: w.title, category: 'info' }, { variant: w.template, color: w.color })}</div>
        <div class="work-card__overlay">
          <span class="work-card__tag">${esc(w.tag)}</span>
          <h3 class="work-card__title">${esc(w.title)}</h3>
          <p class="work-card__text">${esc(w.text)}</p>
        </div>
      </a>`).join('');
    }

    const revGrid = document.getElementById('home-reviews');
    if (revGrid) {
      revGrid.innerHTML = D.reviews.map(r => {
        const initials = r.name.split(' ').map(x => x[0]).slice(0, 2).join('');
        return `<article class="rev-card">
          <div class="rev-card__stars">${stars(r.rating)}</div>
          <p class="rev-card__text">«${esc(r.text)}»</p>
          <div class="rev-card__author">
            <div class="rev-card__avatar">${esc(initials)}</div>
            <div><div class="rev-card__name">${esc(r.name)}</div><div class="rev-card__role">${esc(r.role)}</div></div>
          </div>
        </article>`;
      }).join('');
    }

    const faqGrid = document.getElementById('home-faq');
    if (faqGrid) {
      faqGrid.innerHTML = D.faq.map((f, i) => `<details class="faq__item"${i === 0 ? ' open' : ''}>
        <summary>${esc(f.q)}<span class="faq__icon">${icon('plus')}</span></summary>
        <div class="faq__a">${esc(f.a)}</div>
      </details>`).join('');
    }

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const setHref = (id, val) => { const el = document.getElementById(id); if (el) el.setAttribute('href', val); };
    setText('cta-phone', s.phone);
    setHref('cta-phone', telHref(s.phoneHref));
    setText('cta-email', s.email);
    setHref('cta-email', 'mailto:' + s.email);
    setText('cta-address', s.address);
    setText('cta-hours', s.hours);
    setText('about-company', s.company);
  }

  /* =========================================================
     Каталог
     ========================================================= */
  function initCatalog() {
    const params = new URLSearchParams(location.search);
    const state = {
      cat: params.get('cat') || 'all',
      q: params.get('q') || '',
      sort: params.get('sort') || 'popular'
    };
    const products = store.products();
    const chipsEl = document.getElementById('catalog-chips');
    const gridEl = document.getElementById('catalog-grid');
    const foundEl = document.getElementById('catalog-found');
    const sortEl = document.getElementById('catalog-sort');
    const searchEl = document.getElementById('catalog-search');
    const titleEl = document.getElementById('catalog-title');
    if (!gridEl) return;

    if (!D.categories.some(c => c.id === state.cat)) state.cat = 'all';
    if (searchEl) searchEl.value = state.q;
    if (sortEl) sortEl.value = state.sort;

    if (chipsEl) {
      const chips = [{ id: 'all', name: 'Все товары' }].concat(D.categories);
      chipsEl.innerHTML = chips.map(c => {
        const n = c.id === 'all' ? products.length : products.filter(p => p.category === c.id).length;
        return `<button class="chip${state.cat === c.id ? ' is-active' : ''}" type="button" data-cat="${c.id}">${esc(c.name)} <small>${n}</small></button>`;
      }).join('');
      chipsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        state.cat = btn.getAttribute('data-cat');
        chipsEl.querySelectorAll('.chip').forEach(ch => ch.classList.toggle('is-active', ch === btn));
        syncUrl();
        render();
      });
    }

    function syncUrl() {
      const p = new URLSearchParams();
      if (state.cat !== 'all') p.set('cat', state.cat);
      if (state.q) p.set('q', state.q);
      if (state.sort !== 'popular') p.set('sort', state.sort);
      const qs = p.toString();
      history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
      const cat = store.category(state.cat);
      if (titleEl) titleEl.textContent = cat ? cat.name : 'Каталог стендов';
      document.title = (cat ? cat.name : 'Каталог стендов') + ' — Стендлэнд';
    }

    function render() {
      let list = products.slice();
      if (state.cat !== 'all') list = list.filter(p => p.category === state.cat);
      const tokens = tokenize(state.q);
      if (tokens.length) {
        list = list.filter(p => {
          const hay = normText([p.name, p.sku, p.short, p.desc, p.sizes, store.categoryName(p.category)].join(' '));
          return tokens.every(t => hay.includes(t));
        });
      }
      if (state.sort === 'price-asc') list.sort((a, b) => a.price - b.price);
      else if (state.sort === 'price-desc') list.sort((a, b) => b.price - a.price);
      else if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      else if (state.sort === 'new') list.sort((a, b) => (b.badge === 'new') - (a.badge === 'new'));
      else list.sort((a, b) => (b.badge === 'hit') - (a.badge === 'hit'));

      const qLabel = state.q.trim() ? ` по запросу «${esc(state.q.trim())}»` : '';
      if (foundEl) foundEl.innerHTML = `Найдено товаров${qLabel}: <b>${list.length}</b>`;
      if (!list.length) {
        gridEl.innerHTML = `<div class="empty" style="grid-column:1/-1">
          <div class="empty__icon">${icon('search')}</div>
          <h3>Ничего не нашлось</h3>
          <p>Попробуйте изменить запрос или посмотрите другие категории каталога.</p>
          <button class="btn btn--green" type="button" id="reset-filters">Сбросить фильтры</button>
        </div>`;
        const reset = document.getElementById('reset-filters');
        if (reset) reset.addEventListener('click', () => {
          state.cat = 'all'; state.q = ''; state.sort = 'popular';
          if (searchEl) searchEl.value = '';
          if (sortEl) sortEl.value = 'popular';
          if (chipsEl) chipsEl.querySelectorAll('.chip').forEach(ch => ch.classList.toggle('is-active', ch.getAttribute('data-cat') === 'all'));
          syncUrl(); render();
        });
      } else {
        gridEl.innerHTML = list.map(p => productCard(p, tokens)).join('');
      }
    }

    if (sortEl) sortEl.addEventListener('change', () => { state.sort = sortEl.value; syncUrl(); render(); });
    if (searchEl) {
      let t;
      searchEl.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => { state.q = searchEl.value.trim(); syncUrl(); render(); }, 200);
      });
    }
    syncUrl();
    render();
  }

  /* =========================================================
     Страница товара
     ========================================================= */
  function initProduct() {
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const products = store.products();
    const p = products.find(x => x.id === id) || products[0];
    const root = document.getElementById('product-root');
    if (!root) return;

    if (!p) {
      root.innerHTML = `<div class="empty"><div class="empty__icon">${icon('box')}</div><h3>Товар не найден</h3><p>Возможно, он был удалён из каталога.</p><a class="btn btn--green" href="catalog.html">Вернуться в каталог</a></div>`;
      return;
    }

    document.title = `${p.name} — Стендлэнд`;
    const crumb = document.getElementById('product-crumb');
    const crumbCat = document.getElementById('product-crumb-cat');
    if (crumb) crumb.textContent = p.name;
    if (crumbCat) {
      crumbCat.textContent = store.categoryName(p.category);
      crumbCat.setAttribute('href', `catalog.html?cat=${p.category}`);
    }

    const discount = p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const variants = [0, 1, 2].map(v => `<button class="product__thumb${v === 0 ? ' is-active' : ''}" type="button" data-thumb="${v}" aria-label="Вариант изображения ${v + 1}">${productVisual(p, { variant: v })}</button>`).join('');

    root.innerHTML = `
      <div class="product__grid">
        <div class="product__media">
          <div class="product__main" id="product-main">${productVisual(p, { variant: 0 })}</div>
          <div class="product__thumbs" id="product-thumbs">${variants}</div>
        </div>
        <div class="product__info">
          <div class="badges">${badgeHTML(p)}</div>
          <div class="product__top-line">
            <span class="product__sku">Арт. ${esc(p.sku)} · ${esc(store.categoryName(p.category))}</span>
            <span class="product__rating">${icon('star')}<b>4,9</b> · 12 отзывов</span>
          </div>
          <h1>${esc(p.name)}</h1>
          <p class="product__short">${esc(p.short || '')}</p>
          <div class="product__price-row">
            <span class="product__price-now">${fmtPrice(p.price)}</span>
            ${p.oldPrice && p.oldPrice > p.price ? `<span class="product__price-old">${fmtPrice(p.oldPrice)}</span>` : ''}
            <span class="product__unit">/ ${esc(p.unit || 'шт')}</span>
            ${discount ? `<span class="product__save">−${discount}%</span>` : ''}
          </div>
          <div class="product__buy">
            <div class="qty">
              <button class="qty__btn" type="button" id="qty-minus" aria-label="Уменьшить количество">${icon('minus')}</button>
              <span class="qty__val" id="product-qty">1</span>
              <button class="qty__btn" type="button" id="qty-plus" aria-label="Увеличить количество">${icon('plus')}</button>
            </div>
            <button class="btn btn--green btn--lg" type="button" data-add="${esc(p.id)}" data-use-qty>${icon('cart')}Добавить в корзину</button>
            <button class="btn btn--outline btn--lg" type="button" data-open-modal="request">Купить в 1 клик</button>
          </div>
          <div class="product__benefits">
            <span class="product__benefit">${icon('check')}Бесплатный дизайн-макет</span>
            <span class="product__benefit">${icon('check')}Крепёж в комплекте</span>
            <span class="product__benefit">${icon('check')}Изготовление от 2 дней</span>
            <span class="product__benefit">${icon('check')}Доставка по всей России</span>
          </div>
          <div class="product__tabs">
            <details class="product-info-block" open>
              <summary>Описание ${icon('chevron-down')}</summary>
              <div class="product-info-block__body"><p>${esc(p.desc || p.short || '')}</p></div>
            </details>
            <details class="product-info-block">
              <summary>Характеристики ${icon('chevron-down')}</summary>
              <div class="product-info-block__body">
                <table class="spec-table">
                  <tr><td>Артикул</td><td>${esc(p.sku)}</td></tr>
                  <tr><td>Категория</td><td>${esc(store.categoryName(p.category))}</td></tr>
                  <tr><td>Размеры</td><td>${esc(p.sizes || 'по согласованию')}</td></tr>
                  <tr><td>Единица измерения</td><td>${esc(p.unit || 'шт')}</td></tr>
                  <tr><td>Материалы</td><td>ПВХ 3 мм, полноцветная печать, матовая ламинация</td></tr>
                  <tr><td>Крепёж</td><td>В комплекте</td></tr>
                  <tr><td>Гарантия</td><td>5 лет</td></tr>
                </table>
              </div>
            </details>
            <details class="product-info-block">
              <summary>Оплата и доставка ${icon('chevron-down')}</summary>
              <div class="product-info-block__body">
                <p>Работаем с юридическими лицами по счёту, по 44-ФЗ и 223-ФЗ. Возможна отсрочка платежа до 90 дней. Доставка по всей России транспортными компаниями, в крупных городах — с монтажом. Срок изготовления — от 2 рабочих дней.</p>
              </div>
            </details>
          </div>
        </div>
      </div>`;

    const qtyEl = document.getElementById('product-qty');
    const changeQty = (d) => { qtyEl.textContent = Math.max(1, Math.min(999, (parseInt(qtyEl.textContent, 10) || 1) + d)); };
    document.getElementById('qty-minus').addEventListener('click', () => changeQty(-1));
    document.getElementById('qty-plus').addEventListener('click', () => changeQty(1));

    const mainEl = document.getElementById('product-main');
    const thumbsEl = document.getElementById('product-thumbs');
    thumbsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-thumb]');
      if (!btn) return;
      thumbsEl.querySelectorAll('.product__thumb').forEach(t => t.classList.toggle('is-active', t === btn));
      mainEl.innerHTML = productVisual(p, { variant: parseInt(btn.getAttribute('data-thumb'), 10) });
    });

    const relatedEl = document.getElementById('related-products');
    if (relatedEl) {
      const related = products.filter(x => x.category === p.category && x.id !== p.id).slice(0, 4);
      const fallback = products.filter(x => x.id !== p.id && !related.includes(x)).slice(0, 4 - related.length);
      const list = related.concat(fallback);
      relatedEl.innerHTML = list.length ? `<div class="sec-head" style="margin-bottom:24px"><div><span class="eyebrow"><i></i>Смотрите также</span><h2 style="font-size:30px">Похожие стенды</h2></div><a class="sec-head__link" href="catalog.html?cat=${p.category}">Весь раздел ${icon('arrow-right')}</a></div><div class="p-grid">${list.map(p => productCard(p)).join('')}</div>` : '';
    }
  }

  /* =========================================================
     Корзина
     ========================================================= */
  function initCart() {
    const root = document.getElementById('cart-root');
    if (!root) return;

    function render() {
      const cart = store.cart();
      const products = store.products();
      const items = Object.keys(cart).map(id => ({ p: products.find(x => x.id === id), qty: cart[id] })).filter(x => x.p && x.qty > 0);

      if (!items.length) {
        root.innerHTML = `<div class="cart-empty">
          <div class="empty__icon">${icon('cart')}</div>
          <h2 style="font-size:24px;margin-bottom:8px">Корзина пока пуста</h2>
          <p style="color:var(--muted);margin-bottom:22px;font-size:15px">Добавьте стенды из каталога — мы подготовим коммерческое предложение и бесплатный макет.</p>
          <a class="btn btn--green btn--lg" href="catalog.html">${icon('grid')}Перейти в каталог</a>
        </div>`;
        return;
      }

      const total = items.reduce((sum, x) => sum + Number(x.p.price) * x.qty, 0);
      const count = items.reduce((sum, x) => sum + x.qty, 0);
      const rows = items.map(({ p, qty }) => `<div class="cart-item">
        <a class="cart-item__media" href="product.html?id=${encodeURIComponent(p.id)}">${productVisual(p)}</a>
        <div>
          <h3 class="cart-item__title"><a href="product.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a></h3>
          <div class="cart-item__meta">Арт. ${esc(p.sku)}${p.sizes ? ' · ' + esc(p.sizes) : ''} · ${fmtPrice(p.price)} / ${esc(p.unit || 'шт')}</div>
          <div class="cart-item__controls">
            <div class="qty qty--sm">
              <button class="qty__btn" type="button" data-cart-minus="${esc(p.id)}" aria-label="Уменьшить">${icon('minus')}</button>
              <span class="qty__val">${qty}</span>
              <button class="qty__btn" type="button" data-cart-plus="${esc(p.id)}" aria-label="Увеличить">${icon('plus')}</button>
            </div>
            <button class="cart-item__remove" type="button" data-cart-remove="${esc(p.id)}" aria-label="Удалить товар">${icon('trash')}</button>
          </div>
        </div>
        <div class="cart-item__price"><b>${fmtPrice(p.price * qty)}</b><span>${qty} × ${fmtPrice(p.price)}</span></div>
      </div>`).join('');

      root.innerHTML = `<div class="cart-layout">
        <div>
          <div class="cart-list">${rows}</div>
          <div style="margin-top:16px"><a class="sec-head__link" href="catalog.html">${icon('arrow-right')} Продолжить покупки</a></div>
        </div>
        <aside class="cart-summary">
          <h3>Ваш заказ</h3>
          <div class="summary-row"><span>Товаров</span><b>${count} шт.</b></div>
          <div class="summary-row"><span>Стоимость товаров</span><b>${fmtPrice(total)}</b></div>
          <div class="summary-row"><span>Доставка</span><b>рассчитает менеджер</b></div>
          <div class="summary-row summary-row--total"><span>Итого</span><b>${fmtPrice(total)}</b></div>
          <button class="btn btn--green btn--block btn--lg" type="button" id="open-checkout">Оформить заказ</button>
          <p class="cart-summary__note">После оформления менеджер свяжется с вами, уточнит детали и выставит счёт. Работаем по 44-ФЗ и 223-ФЗ.</p>
        </aside>
      </div>`;

      document.getElementById('open-checkout').addEventListener('click', () => openCheckout(items, total));
    }

    root.addEventListener('click', (e) => {
      const minus = e.target.closest('[data-cart-minus]');
      const plus = e.target.closest('[data-cart-plus]');
      const rm = e.target.closest('[data-cart-remove]');
      if (minus) { const id = minus.getAttribute('data-cart-minus'); store.setQty(id, (store.cart()[id] || 1) - 1); render(); }
      if (plus) { const id = plus.getAttribute('data-cart-plus'); store.setQty(id, (store.cart()[id] || 0) + 1); render(); }
      if (rm) { store.setQty(rm.getAttribute('data-cart-remove'), 0); render(); toast('Товар удалён из корзины'); }
    });

    render();
    window._rerenderCart = render;
  }

  function openCheckout(items, total) {
    const dialog = document.getElementById('modal-checkout-dialog');
    if (!dialog) return;
    const list = items.map(({ p, qty }) => `<div class="summary-row" style="padding:5px 0"><span>${esc(p.name)} × ${qty}</span><b>${fmtPrice(p.price * qty)}</b></div>`).join('');
    dialog.innerHTML = `
      <button class="modal__close" type="button" data-close-modal aria-label="Закрыть">${icon('close')}</button>
      <h3 class="modal__title">Оформление заказа</h3>
      <p class="modal__sub">Заполните контакты — менеджер свяжется в течение 15 минут и подтвердит состав заказа.</p>
      <form class="form" id="checkout-form">
        <div class="checkout-grid">
          <div class="field">
            <label class="field__label" for="co-name">Ваше имя *</label>
            <input class="input" id="co-name" name="name" required placeholder="Иван Петров">
          </div>
          <div class="field">
            <label class="field__label" for="co-phone">Телефон *</label>
            <input class="input" id="co-phone" name="phone" type="tel" required placeholder="+7 (___) ___-__-__">
          </div>
          <div class="field">
            <label class="field__label" for="co-org">Учреждение / компания</label>
            <input class="input" id="co-org" name="org" placeholder="Школа № 14">
          </div>
          <div class="field">
            <label class="field__label" for="co-email">E-mail</label>
            <input class="input" id="co-email" name="email" type="email" placeholder="mail@school.ru">
          </div>
          <div class="field">
            <label class="field__label" for="co-city">Город</label>
            <input class="input" id="co-city" name="city" placeholder="Казань">
          </div>
          <div class="field">
            <label class="field__label" for="co-address">Адрес доставки</label>
            <input class="input" id="co-address" name="address" placeholder="Улица, дом">
          </div>
          <div class="field field--full">
            <label class="field__label">Способ оплаты</label>
            <div class="pay-options">
              <label class="pay-option"><input type="radio" name="pay" value="Счёт для юрлица" checked>Счёт для юридического лица / ИП</label>
              <label class="pay-option"><input type="radio" name="pay" value="44-ФЗ / 223-ФЗ">Закупка по 44-ФЗ или 223-ФЗ</label>
            </div>
          </div>
          <div class="field field--full">
            <label class="field__label" for="co-comment">Комментарий к заказу</label>
            <textarea class="input" id="co-comment" name="comment" placeholder="Нужен ли монтаж, фирменные цвета, сроки"></textarea>
          </div>
        </div>
        <div style="padding:14px 16px;border-radius:16px;background:var(--violet-50);margin:4px 0">
          ${list}
          <div class="summary-row summary-row--total" style="padding-bottom:0"><span>Итого</span><b style="font-size:20px">${fmtPrice(total)}</b></div>
        </div>
        <button class="btn btn--green btn--block btn--lg" type="submit">Подтвердить заказ</button>
        <p class="form__note">Нажимая кнопку, вы соглашаетесь с политикой обработки персональных данных.</p>
      </form>`;

    const form = dialog.querySelector('#checkout-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (!(data.name || '').trim() || !(data.phone || '').trim()) { toast('Заполните имя и телефон'); return; }
      const num = 'SL-' + (100000 + Math.floor(Math.random() * 899999));
      const orders = read(KEYS.orders) || [];
      orders.push({ type: 'order', number: num, at: new Date().toISOString(), total, items: items.map(({ p, qty }) => ({ id: p.id, sku: p.sku, name: p.name, qty, price: p.price })), data });
      write(KEYS.orders, orders);
      store.saveCart({});
      updateCartBadge();
      dialog.innerHTML = `<div class="order-success">
        <div class="form-success__icon">${icon('check')}</div>
        <h3 class="modal__title" style="padding:0">Заказ оформлен!</h3>
        <p class="modal__sub">Номер вашего заказа:</p>
        <div class="order-success__num">${num}</div>
        <p style="color:var(--muted);font-size:14px;max-width:420px;margin:0 auto 20px">Менеджер свяжется с вами в течение 15 минут в рабочее время, подтвердит состав заказа и выставит счёт. Сумма заказа: <b style="color:var(--violet-deep)">${fmtPrice(total)}</b>.</p>
        <a class="btn btn--green" href="catalog.html" data-close-modal>Вернуться в каталог</a>
      </div>`;
      if (window._rerenderCart) window._rerenderCart();
      dialog.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', () => closeModal(document.getElementById('modal-checkout'))));
    });

    openModal('modal-checkout');
  }

  /* =========================================================
     Появление блоков при скролле
     ========================================================= */
  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach(el => io.observe(el));
  }

  /* =========================================================
     Старт
     ========================================================= */
  function boot() {
    renderHeader();
    renderFooter();
    ensureModals();
    const page = document.body.getAttribute('data-page');
    if (page === 'home') initHome();
    if (page === 'catalog') initCatalog();
    if (page === 'product') initProduct();
    if (page === 'cart') initCart();
    initReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.SL = {
    store, icon, stars, esc, fmtPrice, toast, openModal, closeModal,
    productArt, productVisual, productCard, badgeHTML, logoMark,
    categories: D.categories, defaults: D, keys: KEYS, read, write, normText, tokenize, highlight,
    refreshChrome: () => { renderHeader(); renderFooter(); updateCartBadge(); }
  };
})();
