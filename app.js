// ============================================================
// Константы и состояние
// ============================================================
const STORAGE_KEY = 'my-library-books';
const THEME_KEY = 'my-library-theme';
const SUPPORT_URL = 'https://yoomoney.ru/...'; // ← замените на вашу ссылку из ЮKassa

let books = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let currentFilter = 'all';
let searchQuery = '';
let loanTarget = null;
let scanner = null;

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(books));

// ============================================================
// Хелперы
// ============================================================
function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.hidden = true, 2200);
}

// ============================================================
// Тема
// ============================================================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeBtn').textContent = theme === 'dark' ? '☀️' : '🌙';
  document.getElementById('themeColorMeta').setAttribute('content', theme === 'dark' ? '#1a1611' : '#6b4423');
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(cur);
  localStorage.setItem(THEME_KEY, cur);
}
applyTheme(localStorage.getItem(THEME_KEY) || 'light');
document.getElementById('themeBtn').addEventListener('click', toggleTheme);

// ============================================================
// Рендер списка
// ============================================================
const listEl = document.getElementById('bookList');
const emptyEl = document.getElementById('empty');

function applyFilters(arr) {
  return arr.filter(b => {
    if (currentFilter === 'loaned' && !b.loan) return false;
    if (currentFilter !== 'all' && currentFilter !== 'loaned' && b.status !== currentFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${b.title} ${b.author || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function render() {
  const filtered = applyFilters(books);
  emptyEl.hidden = filtered.length > 0;
  emptyEl.textContent = searchQuery
    ? 'Ничего не найдено по запросу «' + searchQuery + '»'
    : 'Пока пусто. Нажмите «+», чтобы добавить первую книгу.';

  listEl.innerHTML = filtered.map(b => `
    <div class="book" data-id="${b.id}">
      <div class="book-cover" style="${b.cover ? `background-image:url('${b.cover}')` : ''}">
        ${b.cover ? '' : '📕'}
      </div>
      <div class="book-info">
        <div class="book-title">${escapeHtml(b.title)}</div>
        ${b.author ? `<div class="book-author">${escapeHtml(b.author)}</div>` : ''}
        ${b.location ? `<div class="book-location">📍 ${escapeHtml(b.location)}</div>` : ''}
        ${b.loan ? `<div class="book-loan">👤 У ${escapeHtml(b.loan.to)}${b.loan.note ? ' · ' + escapeHtml(b.loan.note) : ''}</div>` : ''}
        <div class="book-actions">
          <button data-action="unread"  class="${b.status==='unread'?'active':''}">Не прочитано</button>
          <button data-action="reading" class="${b.status==='reading'?'active':''}">Читаю</button>
          <button data-action="read"    class="${b.status==='read'?'active':''}">Прочитано</button>
          ${b.loan
            ? `<button data-action="return" class="loan-btn">↩ Вернуть</button>`
            : `<button data-action="loan" class="loan-btn">👤 Выдать</button>`}
          <button data-action="delete" class="del">Удалить</button>
        </div>
      </div>
    </div>
  `).join('');
}

// ============================================================
// Действия с книгой
// ============================================================
listEl.addEventListener('click', e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.closest('.book').dataset.id;
  const book = books.find(b => b.id === id);
  if (!book) return;
  const action = btn.dataset.action;

  if (action === 'delete') {
    if (confirm(`Удалить «${book.title}»?`)) {
      books = books.filter(b => b.id !== id);
      save(); render();
    }
  } else if (action === 'loan') {
    loanTarget = id;
    document.getElementById('loanTo').value = '';
    document.getElementById('loanNote').value = '';
    document.getElementById('loanModal').hidden = false;
  } else if (action === 'return') {
    book.loan = null;
    save(); render();
    toast('Книга возвращена');
  } else {
    book.status = action;
    save(); render();
  }
});

// Выдача
document.getElementById('loanCancel').addEventListener('click', () => {
  document.getElementById('loanModal').hidden = true;
});
document.getElementById('loanSave').addEventListener('click', () => {
  const to = document.getElementById('loanTo').value.trim();
  if (!to) return alert('Введите имя');
  const book = books.find(b => b.id === loanTarget);
  if (book) {
    book.loan = { to, note: document.getElementById('loanNote').value.trim(), since: new Date().toISOString() };
    save(); render();
    toast(`Выдано: ${to}`);
  }
  document.getElementById('loanModal').hidden = true;
});

// ============================================================
// Фильтры и поиск
// ============================================================
document.querySelectorAll('.filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.status;
    render();
  });
});

document.getElementById('searchInput').addEventListener('input', e => {
  searchQuery = e.target.value.trim();
  render();
});

// ============================================================
// Меню (экспорт/импорт)
// ============================================================
const menuEl = document.getElementById('menu');
document.getElementById('menuBtn').addEventListener('click', e => {
  e.stopPropagation();
  menuEl.hidden = !menuEl.hidden;
});
document.addEventListener('click', e => {
  if (!menuEl.hidden && !menuEl.contains(e.target) && e.target.id !== 'menuBtn') {
    menuEl.hidden = true;
  }
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const data = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), books }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `library-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  menuEl.hidden = true;
  toast('Бэкап сохранён');
});

document.getElementById('importBtn').addEventListener('click', () => {
  document.getElementById('importFile').click();
  menuEl.hidden = true;
});
document.getElementById('importFile').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const incoming = Array.isArray(parsed) ? parsed : parsed.books;
      if (!Array.isArray(incoming)) throw new Error('bad format');
      if (!confirm(`Импортировать ${incoming.length} книг(и)? Текущие данные останутся, дубликаты по названию и автору будут пропущены.`)) return;
      let added = 0;
      incoming.forEach(b => {
        if (!b.title) return;
        const dup = books.some(x => x.title === b.title && (x.author || '') === (b.author || ''));
        if (dup) return;
        books.push({
          id: b.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          title: b.title,
          author: b.author || '',
          isbn: b.isbn || '',
          location: b.location || '',
          note: b.note || '',
          cover: b.cover || '',
          status: b.status || 'unread',
          loan: b.loan || null,
          addedAt: b.addedAt || new Date().toISOString(),
        });
        added++;
      });
      save(); render();
      toast(`Импортировано: ${added}`);
    } catch (err) {
      alert('Не удалось прочитать файл: ' + err.message);
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

// ============================================================
// Модалка добавления
// ============================================================
const modal = document.getElementById('modal');
const openModal = () => { modal.hidden = false; setTimeout(() => document.getElementById('titleInput').focus(), 50); };
const closeModal = () => {
  modal.hidden = true;
  ['isbnInput','titleInput','authorInput','locationInput','noteInput']
    .forEach(id => document.getElementById(id).value = '');
  window._pendingCover = '';
};
document.getElementById('addBtn').addEventListener('click', openModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

// Открыть добавление через shortcut PWA
if (new URLSearchParams(location.search).get('action') === 'add') {
  setTimeout(openModal, 300);
}

// ============================================================
// ISBN поиск
// ============================================================
async function lookupIsbn(isbn) {
  const clean = String(isbn).replace(/[^0-9X]/gi, '');
  if (!clean) return alert('Введите ISBN');
  const btn = document.getElementById('lookupBtn');
  const old = btn.textContent;
  btn.textContent = '⏳'; btn.disabled = true;
  try {
    const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${clean}&format=json&jscmd=data`);
    const data = await res.json();
    const book = data[`ISBN:${clean}`];
    if (!book) return alert('Книга не найдена. Введите данные вручную.');
    document.getElementById('isbnInput').value = clean;
    document.getElementById('titleInput').value = book.title || '';
    document.getElementById('authorInput').value = (book.authors || []).map(a => a.name).join(', ');
    window._pendingCover = book.cover?.medium || book.cover?.small || '';
    toast('Данные найдены!');
  } catch (err) {
    alert('Ошибка поиска. Проверьте интернет.');
  } finally {
    btn.textContent = old; btn.disabled = false;
  }
}
document.getElementById('lookupBtn').addEventListener('click', () => lookupIsbn(document.getElementById('isbnInput').value));

// ============================================================
// Сканер штрих-кода (html5-qrcode)
// ============================================================
const scanModal = document.getElementById('scanModal');

async function loadQrLib() {
  if (window.Html5Qrcode) return;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
    s.onload = res;
    s.onerror = () => rej(new Error('Не удалось загрузить сканер'));
    document.head.appendChild(s);
  });
}

async function startScan() {
  try {
    await loadQrLib();
  } catch (e) {
    return alert('Сканер недоступен. Проверьте интернет.');
  }
  scanModal.hidden = false;
  const target = document.getElementById('scanner');
  target.innerHTML = '';
  scanner = new Html5Qrcode('scanner', { formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8, Html5QrcodeSupportedFormats.UPC_A, Html5QrcodeSupportedFormats.UPC_E] });
  try {
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 280, height: 160 } },
      (decodedText) => {
        stopScan();
        document.getElementById('isbnInput').value = decodedText;
        lookupIsbn(decodedText);
      },
      () => {}
    );
  } catch (e) {
    stopScan();
    alert('Не удалось получить доступ к камере: ' + e.message);
  }
}

async function stopScan() {
  if (scanner) {
    try { await scanner.stop(); await scanner.clear(); } catch (e) {}
    scanner = null;
  }
  scanModal.hidden = true;
}

document.getElementById('scanBtn').addEventListener('click', startScan);
document.getElementById('scanClose').addEventListener('click', stopScan);
scanModal.addEventListener('click', e => { if (e.target === scanModal) stopScan(); });

// ============================================================
// Сохранение книги
// ============================================================
document.getElementById('saveBtn').addEventListener('click', () => {
  const title = document.getElementById('titleInput').value.trim();
  if (!title) return alert('Введите название книги');
  books.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title,
    author: document.getElementById('authorInput').value.trim(),
    isbn: document.getElementById('isbnInput').value.trim(),
    location: document.getElementById('locationInput').value.trim(),
    note: document.getElementById('noteInput').value.trim(),
    cover: window._pendingCover || '',
    status: 'unread',
    loan: null,
    addedAt: new Date().toISOString(),
  });
  save(); render(); closeModal();
  toast('Книга добавлена');
});

// ============================================================
// Кнопка «На книжечку»
// ============================================================
document.getElementById('supportBtn').addEventListener('click', () => {
  if (SUPPORT_URL.includes('...')) {
    alert('Добавьте ссылку из ЮKassa в переменную SUPPORT_URL в app.js');
    return;
  }
  // Запоминаем, что пользователь ушёл на оплату — при возврате покажем спасибо
  localStorage.setItem('supportClickedAt', Date.now());
  window.open(SUPPORT_URL, '_blank');
});

// При возврате в приложение после оплаты — мягкая благодарность
window.addEventListener('focus', () => {
  const t = +localStorage.getItem('supportClickedAt') || 0;
  if (t && Date.now() - t > 5000 && Date.now() - t < 15 * 60 * 1000) {
    localStorage.removeItem('supportClickedAt');
    setTimeout(() => toast('Спасибо, если поддержали! 📖'), 400);
  }
});

// ============================================================
// Установка PWA
// ============================================================
let deferredPrompt;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.hidden = false;
});
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

// ============================================================
// Старт
// ============================================================
render();

// ============================================================
// Service Worker
// ============================================================
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}