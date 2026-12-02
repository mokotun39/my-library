const STORAGE_KEY = 'my-library-books';
const SHELVES_KEY = 'my-library-shelves';
const SUPPORT_URL = 'https://yoomoney.ru/...';

let books = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let shelves = JSON.parse(localStorage.getItem(SHELVES_KEY) || '[]');
let currentFilter = 'all';
let currentShelf = 'all';
let searchQuery = '';
let loanTarget = null;

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
const saveShelves = () => localStorage.setItem(SHELVES_KEY, JSON.stringify(shelves));

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 2200);
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.target).classList.add('active');
    if (btn.dataset.target === 'screen-stats') updateStats();
  });
});

function updateStats() {
  document.getElementById('statTotal').textContent = books.length;
  document.getElementById('statRead').textContent = books.filter(b => b.status === 'read').length;
  document.getElementById('statLoaned').textContent = books.filter(b => b.loan).length;
}

function renderShelves() {
  const container = document.getElementById('shelvesContainer');
  let html = `<div class="shelf-chip ${currentShelf === 'all' ? 'active' : ''}" data-shelf="all">Все полки</div>`;
  shelves.forEach(s => {
    html += `<div class="shelf-chip ${currentShelf === s ? 'active' : ''}" data-shelf="${escapeHtml(s)}">${escapeHtml(s)}</div>`;
  });
  container.innerHTML = html;
  
  document.querySelectorAll('.shelf-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      currentShelf = chip.dataset.shelf;
      renderShelves();
      render();
    });
  });

  const select = document.getElementById('shelfSelect');
  const currentVal = select.value;
  select.innerHTML = `<option value="">-- Без полки --</option>` + 
    shelves.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
  if (shelves.includes(currentVal)) select.value = currentVal;
}

const listEl = document.getElementById('bookList');
const emptyEl = document.getElementById('empty');

function applyFilters(arr) {
  return arr.filter(b => {
    if (currentShelf !== 'all' && b.shelf !== currentShelf) return false;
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
  
  listEl.innerHTML = filtered.map(b => `
    <div class="book" data-id="${b.id}">
      <div class="book-cover" style="${b.cover ? `background-image:url('${b.cover}')` : ''}">
        ${b.cover ? '' : '📕'}
      </div>
      <div class="book-info">
        <div class="book-title">${escapeHtml(b.title)}</div>
        ${b.author ? `<div class="book-author">${escapeHtml(b.author)}</div>` : ''}
        ${b.shelf ? `<div class="book-location">📁 ${escapeHtml(b.shelf)}</div>` : ''}
        ${b.loan ? `<div class="book-loan">👤 У ${escapeHtml(b.loan.to)}</div>` : ''}
        <div class="book-actions">
          <button data-action="read" class="${b.status==='read'?'active':''}">✔️</button>
          <button data-action="loan" class="loan-btn">${b.loan ? '↩️' : '👤'}</button>
          <button data-action="delete" class="del">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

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
    if (book.loan) { book.loan = null; save(); render(); toast('Возвращено'); }
    else {
      loanTarget = id;
      document.getElementById('loanTo').value = '';
      document.getElementById('loanModal').hidden = false;
    }
  } else if (action === 'read') {
    book.status = book.status === 'read' ? 'unread' : 'read';
    save(); render();
  }
});

document.getElementById('searchInput').addEventListener('input', e => {
  searchQuery = e.target.value.trim(); render();
});
document.querySelectorAll('.filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.status; render();
  });
});

const modal = document.getElementById('modal');
document.getElementById('addBtn').addEventListener('click', () => {
  modal.hidden = false;
  renderShelves();
});
document.getElementById('cancelBtn').addEventListener('click', () => {
  modal.hidden = true;
  document.getElementById('searchResults').innerHTML = '';
  ['titleInput','authorInput','isbnInput','locationInput','newShelfInput','titleSearchInput'].forEach(id => document.getElementById(id).value = '');
  window._pendingCover = '';
});
document.getElementById('searchTitleBtn').addEventListener('click', async () => {
  const q = document.getElementById('titleSearchInput').value.trim();
  if (!q) return;
  const btn = document.getElementById('searchTitleBtn');
  btn.textContent = '...'; btn.disabled = true;
  try {
    const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`);
    const data = await res.json();
    const results = document.getElementById('searchResults');
    results.innerHTML = data.docs.map(doc => `
      <div class="search-item" data-title="${escapeHtml(doc.title)}" data-author="${escapeHtml((doc.author_name||[]).join(', '))}" data-cover="${doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ''}" data-isbn="${doc.isbn ? doc.isbn[0] : ''}">
        ${doc.cover_i ? `<img src="https://covers.openlibrary.org/b/id/${doc.cover_i}-S.jpg">` : '<div style="width:40px;height:60px;background:#333;border-radius:4px;"></div>'}
        <div class="info">
          <div class="title">${escapeHtml(doc.title)}</div>
          <div class="author">${escapeHtml((doc.author_name||[]).join(', '))}</div>
        </div>
      </div>
    `).join('');
    
    document.querySelectorAll('.search-item').forEach(item => {
      item.addEventListener('click', () => {
        document.getElementById('titleInput').value = item.dataset.title;
        document.getElementById('authorInput').value = item.dataset.author;
        document.getElementById('isbnInput').value = item.dataset.isbn;
        window._pendingCover = item.dataset.cover;
        document.getElementById('searchResults').innerHTML = '';
      });
    });
  } catch (e) {
    alert('Ошибка поиска');
  } finally {
    btn.textContent = '🔍 Найти'; btn.disabled = false;
  }
});

document.getElementById('saveBtn').addEventListener('click', () => {
  const title = document.getElementById('titleInput').value.trim();
  if (!title) return alert('Введите название');
  
  let shelf = document.getElementById('shelfSelect').value;
  const newShelf = document.getElementById('newShelfInput').value.trim();
  if (newShelf) {
    shelf = newShelf;
    if (!shelves.includes(newShelf)) {
      shelves.push(newShelf);
      saveShelves();
    }
  }

  books.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title,
    author: document.getElementById('authorInput').value.trim(),
    isbn: document.getElementById('isbnInput').value.trim(),
    location: document.getElementById('locationInput').value.trim(),
    shelf: shelf,
    cover: window._pendingCover || '',
    status: 'unread',
    loan: null,
    addedAt: new Date().toISOString(),
  });
  save(); render(); modal.hidden = true;
  toast('Книга добавлена');
});

document.getElementById('loanCancel').addEventListener('click', () => document.getElementById('loanModal').hidden = true);
document.getElementById('loanSave').addEventListener('click', () => {
  const to = document.getElementById('loanTo').value.trim();
  if (!to) return alert('Введите имя');
  const book = books.find(b => b.id === loanTarget);
  if (book) {
    book.loan = { to, note: '', since: new Date().toISOString() };
    save(); render(); toast(`Выдано: ${to}`);
  }
  document.getElementById('loanModal').hidden = true;
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const data = JSON.stringify({ books, shelves }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `library-backup.json`; a.click();
  toast('Бэкап сохранён');
});
document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', e => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.books) { books = data.books; save(); }
      if (data.shelves) { shelves = data.shelves; saveShelves(); }
      render(); renderShelves(); toast('Данные загружены');
    } catch (err) { alert('Ошибка файла'); }
    e.target.value = '';
  };
  reader.readAsText(file);
});

document.getElementById('supportBtn').addEventListener('click', () => {
  if (SUPPORT_URL.includes('...')) return alert('Добавьте ссылку ЮKassa в app.js');
  window.open(SUPPORT_URL, '_blank');
});

render();
renderShelves();