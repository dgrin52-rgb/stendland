(function () {
  'use strict';
  const SL = window.SL;
  const { store, icon, esc, fmtPrice, toast, categories, read, keys, defaults } = SL;

  const BADGE_RU = { hit: 'хит', new: 'новинка', sale: 'акция' };
  const HEADERS = ['Название', 'Артикул', 'Категория', 'Цена', 'Старая цена', 'Единица', 'Размеры', 'Статус', 'Краткое описание', 'Описание', 'Изображение'];
  const HEADER_ALIASES = {
    name: ['название', 'наименование', 'товар', 'name'],
    sku: ['артикул', 'код', 'sku'],
    category: ['категория', 'раздел', 'category'],
    price: ['цена', 'стоимость', 'price'],
    oldPrice: ['старая цена', 'старая стоимость', 'цена до', 'oldprice', 'old price'],
    unit: ['единица', 'ед', 'единица измерения', 'unit'],
    sizes: ['размеры', 'размер', 'габариты', 'sizes'],
    badge: ['статус', 'метка', 'бейдж', 'badge'],
    short: ['краткое описание', 'короткое описание', 'short'],
    desc: ['описание', 'описание товара', 'desc'],
    image: ['изображение', 'фото', 'картинка', 'ссылка на фото', 'image']
  };
  const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };

  const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

  function makeId(sku, used) {
    let base = 'p-' + String(sku || 'item').toLowerCase().split('').map(ch => TRANSLIT[ch] !== undefined ? TRANSLIT[ch] : ch).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (base === 'p-') base = 'p-' + Date.now().toString(36);
    let id = base, i = 2;
    while (used && used.has(id)) { id = base + '-' + i; i++; }
    return id;
  }

  function categoryFromText(text) {
    const n = norm(text);
    if (!n) return null;
    for (const c of categories) if (norm(c.id) === n || norm(c.name) === n) return c.id;
    for (const c of categories) if (norm(c.name).includes(n) || n.includes(norm(c.name))) return c.id;
    const map = [
      ['школ', 'school'], ['садик', 'kindergarten'], ['детск', 'kindergarten'], ['дошкол', 'kindergarten'],
      ['информац', 'info'], ['безопасн', 'safety'], ['пожар', 'safety'], ['доступн', 'accessible'], ['брайл', 'accessible'],
      ['патриот', 'patriotic'], ['символик', 'patriotic'], ['навигац', 'navigation'], ['таблич', 'navigation'],
      ['уличн', 'street'], ['стел', 'street']
    ];
    for (const [kw, id] of map) if (n.includes(kw)) return id;
    return null;
  }

  function badgeFromText(text) {
    const n = norm(text);
    if (!n) return '';
    if (n.includes('хит') || n === 'hit') return 'hit';
    if (n.includes('нов') || n === 'new') return 'new';
    if (n.includes('акц') || n.includes('распродаж') || n === 'sale') return 'sale';
    return '';
  }

  function parseNum(v) {
    if (typeof v === 'number') return v;
    const s = String(v == null ? '' : v).replace(/\u00a0|\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  /* =========================================================
     Вкладки
     ========================================================= */
  function initTabs() {
    document.querySelectorAll('.admin-tab[data-admin-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.admin-tab[data-admin-tab]').forEach(b => b.classList.toggle('is-active', b === btn));
        const name = btn.getAttribute('data-admin-tab');
        document.querySelectorAll('.admin-panel').forEach(p => p.classList.toggle('is-active', p.id === 'panel-' + name));
        if (name === 'orders') renderOrders();
      });
    });
  }

  /* =========================================================
     Таблица товаров
     ========================================================= */
  let searchQuery = '';
  let filterCat = 'all';
  let filterStatus = 'all';
  let sortBy = 'default';

  const tokenize = (s) => norm(s).split(' ').filter(Boolean);
  const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function searchHaystack(p) {
    return norm([
      p.name, p.sku, p.short, p.desc, p.sizes, p.unit,
      store.categoryName(p.category), BADGE_RU[p.badge] || ''
    ].join(' '));
  }

  function highlight(text, tokens) {
    const src = String(text == null ? '' : text);
    if (!tokens || !tokens.length) return esc(src);
    const re = new RegExp(tokens.map(t => escRe(t).replace(/е/g, '[её]')).join('|'), 'gi');
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(src.slice(last, m.index)) + '<mark class="hl">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  function matchSnippet(p, tokens) {
    if (!tokens.length) return '';
    const short = String(p.short || '');
    if (tokens.some(t => norm(short).includes(t))) return short;
    const desc = String(p.desc || '').replace(/\s+/g, ' ').trim();
    const nd = norm(desc);
    let idx = -1;
    tokens.forEach(t => { const i = nd.indexOf(t); if (i !== -1 && (idx === -1 || i < idx)) idx = i; });
    if (idx === -1) return '';
    const from = Math.max(0, idx - 35);
    const to = Math.min(desc.length, idx + 95);
    return (from > 0 ? '…' : '') + desc.slice(from, to) + (to < desc.length ? '…' : '');
  }

  function filteredProducts() {
    const tokens = tokenize(searchQuery);
    let list = store.products().slice();
    if (tokens.length) list = list.filter(p => { const hay = searchHaystack(p); return tokens.every(t => hay.includes(t)); });
    if (filterCat !== 'all') list = list.filter(p => p.category === filterCat);
    if (filterStatus !== 'all') {
      list = filterStatus === 'none'
        ? list.filter(p => !p.badge || !BADGE_RU[p.badge])
        : list.filter(p => p.badge === filterStatus);
    }
    if (sortBy === 'name') list.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'));
    else if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'sku') list.sort((a, b) => String(a.sku).localeCompare(String(b.sku), 'ru', { numeric: true }));
    return { list, tokens };
  }

  function renderProducts() {
    const all = store.products();
    const countEl = document.getElementById('admin-products-count');
    if (countEl) countEl.textContent = all.length;

    const { list: filtered, tokens } = filteredProducts();
    const tbody = document.getElementById('admin-products-body');
    if (!tbody) return;

    const filtering = tokens.length > 0 || filterCat !== 'all' || filterStatus !== 'all';
    const found = document.getElementById('admin-found');
    if (found) {
      found.hidden = !filtering;
      const text = document.getElementById('admin-found-text');
      if (text) {
        const catLabel = filterCat !== 'all' ? ` в категории «${esc(store.categoryName(filterCat))}»` : '';
        const qLabel = tokens.length ? ` по запросу «${esc(searchQuery.trim())}»` : '';
        text.innerHTML = filtered.length
          ? `Найдено: <b>${filtered.length}</b> из ${all.length}${catLabel}${qLabel}`
          : `Ничего не найдено: <b>0</b> из ${all.length}${catLabel}${qLabel}`;
      }
    }

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:34px 14px;color:var(--muted)">${filtering ? 'Ничего не найдено — измените запрос или сбросьте фильтры' : 'Товаров пока нет — добавьте первый или загрузите из Excel'}</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(p => {
      const snippet = matchSnippet(p, tokens);
      return `<tr>
      <td><b>${highlight(p.sku, tokens)}</b></td>
      <td><div class="table__name">${highlight(p.name, tokens)}</div>${snippet ? `<div class="table__hint">${highlight(snippet, tokens)}</div>` : ''}</td>
      <td>${highlight(store.categoryName(p.category), tokens)}</td>
      <td style="white-space:nowrap"><b>${fmtPrice(p.price)}</b>${p.oldPrice && p.oldPrice > p.price ? `<div style="font-size:11.5px;color:#9A92B2;text-decoration:line-through">${fmtPrice(p.oldPrice)}</div>` : ''}</td>
      <td>${p.badge && BADGE_RU[p.badge] ? `<span class="tag-pill tag-pill--${p.badge}">${BADGE_RU[p.badge]}</span>` : '<span class="tag-pill tag-pill--none">—</span>'}</td>
      <td>
        <div class="table__actions">
          <button class="icon-btn" type="button" data-edit="${esc(p.id)}" aria-label="Редактировать ${esc(p.name)}" title="Редактировать">${icon('edit')}</button>
          <button class="icon-btn icon-btn--danger" type="button" data-del="${esc(p.id)}" aria-label="Удалить ${esc(p.name)}" title="Удалить">${icon('trash')}</button>
        </div>
      </td>
    </tr>`;
    }).join('');
  }

  function openProductEditor(product) {
    const isNew = !product;
    const p = product || { id: '', sku: '', name: '', category: 'school', price: '', oldPrice: '', unit: 'шт', sizes: '', badge: '', short: '', desc: '', image: '' };
    const dialog = document.getElementById('product-edit-dialog');
    if (!dialog) return;

    const catOptions = categories.map(c => `<option value="${c.id}"${c.id === p.category ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const badgeOptions = [['', 'Без метки'], ['hit', 'Хит продаж'], ['new', 'Новинка'], ['sale', 'Акция']]
      .map(([v, l]) => `<option value="${v}"${v === (p.badge || '') ? ' selected' : ''}>${l}</option>`).join('');

    dialog.innerHTML = `
      <button class="modal__close" type="button" data-close-modal aria-label="Закрыть">${icon('close')}</button>
      <h3 class="modal__title">${isNew ? 'Новый товар' : 'Редактирование товара'}</h3>
      <p class="modal__sub">${isNew ? 'Заполните карточку — товар сразу появится в каталоге.' : 'Измените нужные поля и сохраните.'}</p>
      <form class="form" id="product-form">
        <div class="form-grid">
          <div class="field field--full">
            <label class="field__label" for="pf-name">Название *</label>
            <input class="input" id="pf-name" name="name" required value="${esc(p.name)}" placeholder="Стенд «Классный уголок» резной">
          </div>
          <div class="field">
            <label class="field__label" for="pf-sku">Артикул *</label>
            <input class="input" id="pf-sku" name="sku" required value="${esc(p.sku)}" placeholder="ШК-101">
          </div>
          <div class="field">
            <label class="field__label" for="pf-category">Категория *</label>
            <select class="input" id="pf-category" name="category">${catOptions}</select>
          </div>
          <div class="field">
            <label class="field__label" for="pf-price">Цена, ₽ *</label>
            <input class="input" id="pf-price" name="price" type="number" min="0" step="1" required value="${esc(p.price)}" placeholder="5690">
          </div>
          <div class="field">
            <label class="field__label" for="pf-oldPrice">Старая цена, ₽</label>
            <input class="input" id="pf-oldPrice" name="oldPrice" type="number" min="0" step="1" value="${esc(p.oldPrice || '')}" placeholder="Для акции">
          </div>
          <div class="field">
            <label class="field__label" for="pf-unit">Единица измерения</label>
            <input class="input" id="pf-unit" name="unit" value="${esc(p.unit || 'шт')}" placeholder="шт">
          </div>
          <div class="field">
            <label class="field__label" for="pf-badge">Статус</label>
            <select class="input" id="pf-badge" name="badge">${badgeOptions}</select>
          </div>
          <div class="field field--full">
            <label class="field__label" for="pf-sizes">Размеры</label>
            <input class="input" id="pf-sizes" name="sizes" value="${esc(p.sizes || '')}" placeholder="1,2 × 0,9 м">
          </div>
          <div class="field field--full">
            <label class="field__label" for="pf-short">Краткое описание</label>
            <input class="input" id="pf-short" name="short" value="${esc(p.short || '')}" placeholder="Одна строка для карточки товара">
          </div>
          <div class="field field--full">
            <label class="field__label" for="pf-desc">Полное описание</label>
            <textarea class="input" id="pf-desc" name="desc" placeholder="Материалы, комплектация, особенности">${esc(p.desc || '')}</textarea>
          </div>
          <div class="field field--full">
            <label class="field__label" for="pf-image">Ссылка на изображение (необязательно)</label>
            <input class="input" id="pf-image" name="image" value="${esc(p.image || '')}" placeholder="https://… Если пусто — рисуется фирменная иллюстрация">
          </div>
        </div>
        <div class="admin-actions">
          <button class="btn btn--green" type="submit">${icon('save')}Сохранить</button>
          <button class="btn btn--outline" type="button" data-close-modal>Отмена</button>
        </div>
      </form>`;

    dialog.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', () => SL.closeModal(document.getElementById('modal-product-edit'))));

    const form = dialog.querySelector('#product-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const data = Object.fromEntries(fd.entries());
      const name = (data.name || '').trim();
      const sku = (data.sku || '').trim();
      const price = parseNum(data.price);
      if (!name || !sku) { toast('Укажите название и артикул'); return; }
      if (!(price > 0)) { toast('Укажите цену больше нуля'); return; }

      const list = store.products().slice();
      const item = {
        id: p.id,
        sku,
        name,
        category: data.category || 'info',
        price,
        oldPrice: Math.max(0, parseNum(data.oldPrice)),
        unit: (data.unit || 'шт').trim() || 'шт',
        sizes: (data.sizes || '').trim(),
        badge: data.badge || '',
        short: (data.short || '').trim(),
        desc: (data.desc || '').trim(),
        image: (data.image || '').trim()
      };

      if (isNew) {
        if (list.some(x => norm(x.sku) === norm(sku))) { toast('Товар с таким артикулом уже есть'); return; }
        item.id = makeId(sku, new Set(list.map(x => x.id)));
        list.push(item);
      } else {
        const idx = list.findIndex(x => x.id === p.id);
        if (idx === -1) { toast('Товар не найден'); return; }
        if (list.some(x => x.id !== p.id && norm(x.sku) === norm(sku))) { toast('Товар с таким артикулом уже есть'); return; }
        list[idx] = item;
      }
      store.saveProducts(list);
      renderProducts();
      SL.closeModal(document.getElementById('modal-product-edit'));
      toast(isNew ? 'Товар добавлен' : 'Изменения сохранены');
    });

    SL.openModal('modal-product-edit');
    setTimeout(() => { const f = dialog.querySelector('#pf-name'); if (f) f.focus(); }, 100);
  }

  function initProducts() {
    const tbody = document.getElementById('admin-products-body');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-edit]');
        if (editBtn) {
          const p = store.products().find(x => x.id === editBtn.getAttribute('data-edit'));
          if (p) openProductEditor(p);
          return;
        }
        const delBtn = e.target.closest('[data-del]');
        if (delBtn) {
          const id = delBtn.getAttribute('data-del');
          const p = store.products().find(x => x.id === id);
          if (!p) return;
          if (window.confirm(`Удалить товар «${p.name}»?`)) {
            store.saveProducts(store.products().filter(x => x.id !== id));
            renderProducts();
            toast('Товар удалён');
          }
        }
      });
    }
    const search = document.getElementById('admin-search');
    if (search) search.addEventListener('input', () => { searchQuery = search.value; renderProducts(); });

    const catSel = document.getElementById('admin-filter-cat');
    if (catSel) {
      catSel.innerHTML = '<option value="all">Все категории</option>' + categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
      catSel.value = filterCat;
      catSel.addEventListener('change', () => { filterCat = catSel.value; renderProducts(); });
    }
    const statusSel = document.getElementById('admin-filter-status');
    if (statusSel) {
      statusSel.value = filterStatus;
      statusSel.addEventListener('change', () => { filterStatus = statusSel.value; renderProducts(); });
    }
    const sortSel = document.getElementById('admin-sort');
    if (sortSel) {
      sortSel.value = sortBy;
      sortSel.addEventListener('change', () => { sortBy = sortSel.value; renderProducts(); });
    }
    const resetBtn = document.getElementById('admin-search-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        searchQuery = ''; filterCat = 'all'; filterStatus = 'all'; sortBy = 'default';
        if (search) search.value = '';
        if (catSel) catSel.value = 'all';
        if (statusSel) statusSel.value = 'all';
        if (sortSel) sortSel.value = 'default';
        renderProducts();
        if (search) search.focus();
      });
    }
    const addBtn = document.getElementById('admin-add-product');
    if (addBtn) addBtn.addEventListener('click', () => openProductEditor(null));
    const expBtn = document.getElementById('admin-export');
    if (expBtn) expBtn.addEventListener('click', () => exportProducts(store.products(), 'stendland-katalog.xlsx'));
    renderProducts();
  }

  /* =========================================================
     Excel: экспорт, шаблон, импорт
     ========================================================= */
  function toSheetRow(p) {
    return {
      'Название': p.name || '',
      'Артикул': p.sku || '',
      'Категория': store.categoryName(p.category),
      'Цена': Number(p.price) || 0,
      'Старая цена': Number(p.oldPrice) > 0 ? Number(p.oldPrice) : '',
      'Единица': p.unit || 'шт',
      'Размеры': p.sizes || '',
      'Статус': BADGE_RU[p.badge] || '',
      'Краткое описание': p.short || '',
      'Описание': p.desc || '',
      'Изображение': p.image || ''
    };
  }

  function exportProducts(list, filename) {
    if (typeof XLSX === 'undefined') { toast('Библиотека Excel не загрузилась'); return; }
    const ws = XLSX.utils.json_to_sheet(list.map(toSheetRow), { header: HEADERS });
    ws['!cols'] = [{ wch: 42 }, { wch: 12 }, { wch: 28 }, { wch: 10 }, { wch: 12 }, { wch: 9 }, { wch: 26 }, { wch: 12 }, { wch: 46 }, { wch: 70 }, { wch: 34 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Товары');
    XLSX.writeFile(wb, filename);
  }

  const TEMPLATE_ROW = {
    name: 'Стенд «Классный уголок» резной',
    sku: 'ШК-900',
    category: 'Школьные стенды',
    price: 5690,
    oldPrice: '',
    unit: 'шт',
    sizes: '1,2 × 0,9 м',
    badge: 'хит',
    short: 'Резной стенд с карманами для расписания и объявлений.',
    desc: 'Пример заполнения строки. Замените данные на свои и загрузите файл в разделе «Импорт из Excel».',
    image: ''
  };

  let parsedRows = [];
  let parsedWarnings = [];
  let parsedErrors = [];

  function resetImport() {
    parsedRows = [];
    parsedWarnings = [];
    parsedErrors = [];
    const res = document.getElementById('import-result');
    if (res) res.innerHTML = '';
  }

  function handleFile(file) {
    if (!file) return;
    if (typeof XLSX === 'undefined') { toast('Библиотека Excel не загрузилась'); return; }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      renderImportError(`Формат «.${ext}» не поддерживается. Загрузите файл .xlsx, .xls или .csv.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true, blankrows: false });
        parseSheet(aoa, file.name);
      } catch (err) {
        renderImportError('Не удалось прочитать файл. Проверьте, что это корректная таблица Excel или CSV.');
      }
    };
    reader.onerror = () => renderImportError('Не удалось открыть файл.');
    reader.readAsArrayBuffer(file);
  }

  function parseSheet(aoa, filename) {
    parsedRows = []; parsedWarnings = []; parsedErrors = [];
    if (!aoa.length) { renderImportError('Файл пустой.'); return; }

    const headerRow = aoa[0];
    const colMap = {};
    headerRow.forEach((h, idx) => {
      const n = norm(h).replace(/[.:;()]/g, ' ').replace(/\s+/g, ' ').trim();
      for (const field in HEADER_ALIASES) {
        if (HEADER_ALIASES[field].includes(n)) colMap[field] = idx;
      }
    });
    const required = [['name', 'Название'], ['sku', 'Артикул'], ['category', 'Категория'], ['price', 'Цена']];
    const missing = required.filter(([f]) => colMap[f] == null).map(([, l]) => l);
    if (missing.length) {
      renderImportError(`В первой строке не найдены обязательные колонки: ${missing.join(', ')}. Скачайте шаблон и заполните таблицу по образцу.`);
      return;
    }

    const get = (row, f) => (colMap[f] != null && row[colMap[f]] != null ? row[colMap[f]] : '');
    const usedIds = new Set(store.products().map(x => x.id));
    const seenSku = new Set();

    aoa.slice(1).forEach((row, i) => {
      const line = i + 2;
      if (!row.some(v => String(v).trim() !== '')) return;
      const name = String(get(row, 'name')).trim();
      const sku = String(get(row, 'sku')).trim();
      if (!name || !sku) {
        parsedErrors.push(`Строка ${line}: не указано название или артикул — строка пропущена.`);
        return;
      }
      const price = parseNum(get(row, 'price'));
      if (!(price > 0)) {
        parsedErrors.push(`Строка ${line} (${sku}): не указана или некорректна цена — строка пропущена.`);
        return;
      }
      const catRaw = String(get(row, 'category')).trim();
      let category = categoryFromText(catRaw);
      if (!category) {
        category = 'info';
        parsedWarnings.push(`Строка ${line} (${sku}): категория «${catRaw || 'пусто'}» не найдена — товар добавлен в «Информационные стенды».`);
      }
      const skuKey = norm(sku);
      if (seenSku.has(skuKey)) parsedWarnings.push(`Строка ${line}: артикул ${sku} встречается в файле повторно — будет использована последняя строка.`);
      seenSku.add(skuKey);

      const oldPrice = Math.max(0, parseNum(get(row, 'oldPrice')));
      const image = String(get(row, 'image')).trim();
      parsedRows.push({
        id: makeId(sku, usedIds),
        sku, name, category, price,
        oldPrice: oldPrice > price ? oldPrice : 0,
        unit: String(get(row, 'unit')).trim() || 'шт',
        sizes: String(get(row, 'sizes')).trim(),
        badge: badgeFromText(get(row, 'badge')),
        short: String(get(row, 'short')).trim(),
        desc: String(get(row, 'desc')).trim(),
        image: /^(https?:)?\/\//i.test(image) || image.startsWith('assets/') || image.startsWith('data:image') ? image : ''
      });
      usedIds.add(parsedRows[parsedRows.length - 1].id);
    });

    // убираем дубликаты артикулов внутри файла (оставляем последний)
    const bySku = new Map();
    parsedRows.forEach(r => bySku.set(norm(r.sku), r));
    parsedRows = Array.from(bySku.values());

    if (!parsedRows.length) {
      renderImportError('В файле не найдено ни одного корректного товара.' + (parsedErrors.length ? ' ' + parsedErrors.slice(0, 3).join(' ') : ''), filename);
      return;
    }
    renderImportPreview(filename);
  }

  function renderImportError(msg, filename) {
    parsedRows = [];
    const res = document.getElementById('import-result');
    if (!res) return;
    res.innerHTML = `<div class="admin__note" style="background:#FEF3F2;border-color:#F3C6C1;margin-bottom:0">
      <svg viewBox="0 0 24 24" fill="none" stroke="#B42318" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.2"/></svg>
      <div>${filename ? `<b>${esc(filename)}.</b> ` : ''}${esc(msg)}</div>
    </div>`;
  }

  function renderImportPreview(filename) {
    const res = document.getElementById('import-result');
    if (!res) return;
    const preview = parsedRows.slice(0, 5);
    const logs = []
      .concat(parsedErrors.map(t => `<div class="err">${icon('close')}<span>${esc(t)}</span></div>`))
      .concat(parsedWarnings.map(t => `<div class="warn">${icon('info')}<span>${esc(t)}</span></div>`))
      .join('');
    res.innerHTML = `
      <div class="admin__note" style="margin-bottom:0">
        ${icon('file')}
        <div><b>${esc(filename)}</b> — распознано товаров: <b>${parsedRows.length}</b>${parsedErrors.length ? ` · пропущено строк: ${parsedErrors.length}` : ''}</div>
      </div>
      ${logs ? `<div class="import-log">${logs}</div>` : ''}
      <div class="import-preview table-wrap">
        <table class="table">
          <thead><tr><th>Артикул</th><th>Название</th><th>Категория</th><th>Цена</th><th>Статус</th></tr></thead>
          <tbody>
            ${preview.map(r => `<tr>
              <td><b>${esc(r.sku)}</b></td>
              <td><div class="table__name">${esc(r.name)}</div></td>
              <td>${esc(store.categoryName(r.category))}</td>
              <td style="white-space:nowrap"><b>${fmtPrice(r.price)}</b></td>
              <td>${r.badge ? `<span class="tag-pill tag-pill--${r.badge}">${BADGE_RU[r.badge]}</span>` : '—'}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      ${parsedRows.length > preview.length ? `<p style="font-size:13px;color:var(--muted);margin-top:8px">Показаны первые ${preview.length} из ${parsedRows.length} товаров.</p>` : ''}
      <div class="import-modes">
        <label class="import-mode"><input type="radio" name="import-mode" value="merge" checked><div><b>Добавить и обновить</b><span>Товары с тем же артикулом обновятся, новые добавятся в каталог</span></div></label>
        <label class="import-mode"><input type="radio" name="import-mode" value="replace"><div><b>Заменить весь каталог</b><span>Текущие товары будут заменены товарами из файла</span></div></label>
      </div>
      <button class="btn btn--green" type="button" id="import-apply">${icon('check')}Применить импорт (${parsedRows.length})</button>`;

    res.querySelector('#import-apply').addEventListener('click', applyImport);
  }

  function applyImport() {
    const modeEl = document.querySelector('input[name="import-mode"]:checked');
    const mode = modeEl ? modeEl.value : 'merge';
    if (!parsedRows.length) return;

    if (mode === 'replace') {
      if (!window.confirm(`Заменить весь каталог на ${parsedRows.length} товаров из файла? Текущие товары будут удалены.`)) return;
      store.saveProducts(parsedRows.map(r => Object.assign({}, r)));
    } else {
      const list = store.products().slice();
      const known = new Set(list.map(x => x.id));
      const indexBySku = new Map();
      list.forEach((p, i) => indexBySku.set(norm(p.sku), i));
      parsedRows.forEach(r => {
        const i = indexBySku.get(norm(r.sku));
        if (i != null) {
          const updated = Object.assign({}, list[i], r, { id: list[i].id });
          list[i] = updated;
        } else {
          let id = r.id;
          while (known.has(id)) id = id + '-' + Math.floor(Math.random() * 90 + 10);
          known.add(id);
          list.push(Object.assign({}, r, { id }));
        }
      });
      store.saveProducts(list);
    }

    renderProducts();
    renderOrders();
    const applied = parsedRows.length;
    resetImport();
    const fileInput = document.getElementById('import-file');
    if (fileInput) fileInput.value = '';
    const res = document.getElementById('import-result');
    if (res) {
      res.innerHTML = `<div class="admin__note" style="margin:14px 0 0">
        ${icon('check')}
        <div><b>Импорт завершён.</b> ${mode === 'replace' ? 'Каталог заменён' : 'Добавлено и обновлено'} — товаров: ${applied}. Откройте каталог на сайте, чтобы проверить результат.</div>
      </div>`;
    }
    toast(`Импорт завершён: ${applied} товаров`);
  }

  function initImport() {
    const zone = document.getElementById('import-zone');
    const input = document.getElementById('import-file');
    const pick = document.getElementById('import-pick');
    if (!zone || !input) return;

    pick.addEventListener('click', () => input.click());
    input.addEventListener('change', () => { if (input.files && input.files[0]) handleFile(input.files[0]); });
    ['dragenter', 'dragover'].forEach(evt => zone.addEventListener(evt, (e) => { e.preventDefault(); zone.classList.add('is-drag'); }));
    ['dragleave', 'drop'].forEach(evt => zone.addEventListener(evt, (e) => { e.preventDefault(); zone.classList.remove('is-drag'); }));
    zone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFile(file);
    });

    const tpl = document.getElementById('import-template');
    if (tpl) tpl.addEventListener('click', () => exportProducts([TEMPLATE_ROW], 'stendland-shablon-tovarov.xlsx'));
    const exp = document.getElementById('import-export');
    if (exp) exp.addEventListener('click', () => exportProducts(store.products(), 'stendland-katalog.xlsx'));
  }

  /* =========================================================
     Настройки
     ========================================================= */
  function fillSettings() {
    const form = document.getElementById('settings-form');
    if (!form) return;
    const s = store.settings();
    Object.keys(defaults.settings).forEach(k => {
      if (form.elements[k]) form.elements[k].value = s[k] || '';
    });
  }

  function initSettings() {
    const form = document.getElementById('settings-form');
    if (form) {
      fillSettings();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        store.saveSettings(Object.assign({}, store.settings(), data));
        SL.refreshChrome();
        toast('Настройки сохранены');
      });
    }
    const reset = document.getElementById('admin-reset');
    if (reset) {
      reset.addEventListener('click', () => {
        if (!window.confirm('Сбросить каталог и настройки к демо-данным? Ваши изменения будут удалены.')) return;
        store.reset();
        fillSettings();
        renderProducts();
        renderOrders();
        SL.refreshChrome();
        toast('Демо-данные восстановлены');
      });
    }
  }

  /* =========================================================
     Заявки и заказы
     ========================================================= */
  function renderOrders() {
    const orders = (read(keys.orders) || []).slice().reverse();
    const countEl = document.getElementById('admin-orders-count');
    if (countEl) countEl.textContent = orders.length || '';
    const host = document.getElementById('admin-orders');
    if (!host) return;
    if (!orders.length) {
      host.innerHTML = `<div class="empty" style="padding:40px 20px"><div class="empty__icon">${icon('chat')}</div><h3>Заявок пока нет</h3><p>Они появятся здесь, когда посетители отправят форму или оформят заказ из корзины.</p></div>`;
      return;
    }
    host.innerHTML = orders.map(o => {
      const d = o.at ? new Date(o.at) : new Date();
      const date = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      if (o.type === 'order') {
        const items = (o.items || []).map(it => `<div style="display:flex;justify-content:space-between;gap:12px;font-size:13.5px;padding:3px 0"><span>${esc(it.name)} × ${it.qty}</span><b>${fmtPrice(it.price * it.qty)}</b></div>`).join('');
        return `<div style="border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
            <div><span class="tag-pill tag-pill--hit">Заказ ${esc(o.number || '')}</span> <span style="font-size:12.5px;color:var(--muted);margin-left:6px">${date}</span></div>
            <b style="font-size:18px;color:var(--violet-deep)">${fmtPrice(o.total)}</b>
          </div>
          <div style="font-size:14px;font-weight:600;color:var(--violet-deep);margin-bottom:6px">${esc(o.data.name)} · ${esc(o.data.phone)}${o.data.org ? ' · ' + esc(o.data.org) : ''}</div>
          <div style="font-size:13px;color:var(--muted);margin-bottom:10px">${o.data.city ? 'Город: ' + esc(o.data.city) + ' · ' : ''}Оплата: ${esc(o.data.pay || '—')}${o.data.email ? ' · ' + esc(o.data.email) : ''}${o.data.comment ? ' · ' + esc(o.data.comment) : ''}</div>
          <div style="border-top:1px dashed var(--line);padding-top:8px">${items}</div>
        </div>`;
      }
      return `<div style="border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <span class="tag-pill tag-pill--new">Заявка</span>
          <span style="font-size:12.5px;color:var(--muted)">${date}</span>
        </div>
        <div style="font-size:14px;font-weight:600;color:var(--violet-deep);margin-bottom:4px">${esc(o.data.name)} · ${esc(o.data.phone)}${o.data.org ? ' · ' + esc(o.data.org) : ''}</div>
        ${o.data.comment ? `<div style="font-size:13.5px;color:var(--muted)">${esc(o.data.comment)}</div>` : ''}
      </div>`;
    }).join('');
  }

  /* =========================================================
     Старт
     ========================================================= */
  function init() {
    initTabs();
    initProducts();
    initImport();
    initSettings();
    renderOrders();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
