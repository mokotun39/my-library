const STORAGE_KEY = 'my-library-books';
const SHELVES_KEY = 'my-library-shelves';
const GOAL_KEY = 'my-library-goal';
const THEME_KEY = 'my-library-theme';
const SUPPORT_URL = 'https://yoomoney.ru/...'; // Вставьте вашу ссылку ЮKassa

let books = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let shelves = JSON.parse(localStorage.getItem(SHELVES_KEY) || '[]');
let goal = parseInt(localStorage.getItem(GOAL_KEY) || '12', 10);
let currentFilter = 'all';
let currentShelf = 'all';
let searchQuery = '';
let loanTarget = null;
let currentRating = 0;
let currentBookId = null; // Для заметок

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
const saveShelves = () => localStorage.setItem(SHELVES_KEY, JSON.stringify(shelves));
const saveGoal = () => localStorage.setItem(GOAL_KEY, goal.toString());

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 2200);
}

// Навигация
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.target).classList.add('active');
    if (btn.dataset.target === 'screen-stats') updateStats();
  });
});

// Тема
function applyTheme(isDark) {
  document.body.classList.toggle('light-reader', !isDark);
  if (!isDark) {
    document.documentElement.style.setProperty('--bg', '#f4ecd8');
    document.documentElement.style.setProperty('--bg-card', '#fff');
    document.documentElement.style.setProperty('--text', '#5b4636');
    document.documentElement.style.setProperty('--border', '#dcd3c0');
    document.getElementById('themeToggle').checked = false;
  } else {
    document.documentElement.style.setProperty('--bg', '#1e1e1e');
    document.documentElement.style.setProperty('--bg-card', '#2a2a2a');
    document.documentElement.style.setProperty('--text', '#e0e0e0');
    document.documentElement.style.setProperty('--border', '#3a3a3a');
    document.getElementById('themeToggle').checked = true;
  }
}
const savedTheme = localStorage.getItem(THEME_KEY) === 'light' ? false : true;
applyTheme(savedTheme);
document.getElementById('themeToggle').addEventListener('change', (e) => {
  applyTheme(e.target.checked);
  localStorage.setItem(THEME_KEY, e.target.checked ? 'dark' : 'light');
});

// Статистика
function updateStats() {
  document.getElementById('statTotal').textContent = books.length;
  document.getElementById('statRead').textContent = books.filter(b => b.status === 'read').length;
  document.getElementById('statReading').textContent = books.filter(b => b.status === 'reading').length;
  document.getElementById('statLoaned').textContent = books.filter(b => b.loan).length;
  
  const readCount = books.filter(b => b.status === 'read').length;
  const progress = goal > 0 ? Math.min(100, (readCount / goal) * 100) : 0;
  document.getElementById('goalBar').style.width = `${progress}%`;
  document.getElementById('goalText').textContent = `${readCount} / ${goal} книг`;
}

// Полки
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

// Рендер книг
const listEl = document.getElementById('bookList');
const emptyEl = document.getElementById('empty');

function applyFilters(arr) {
  return arr.filter(b => {
    if (currentShelf !== 'all' && b.shelf !== currentShelf) return false;
    if (currentFilter === 'loaned' && !b.loan) return false;
    if (currentFilter === 'wishlist' && !b.wishlist) return false;
    if (currentFilter !== 'all' && currentFilter !== 'loaned' && currentFilter !== 'wishlist' && b.status !== currentFilter) return false;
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
        ${b.loan ? `<div class="book-loan">👤 У ${escapeHtml(b.loan.to)} (до ${b.loan.dueDate || '?'})</div>` : ''}
        ${b.rating ? `<div class="book-rating">${'★'.repeat(b.rating)}${'☆'.repeat(5-b.rating)}</div>` : ''}
        <div class="book-actions">
          ${b.textUrl ? `<button data-action="read-now" style="background:var(--accent); color:#fff;">📖 Читать</button>` : ''}
          <button data-action="notes" title="Заметки и цитаты">📝</button>
          <button data-action="read" class="${b.status==='read'?'active':''}" title="Отметить прочитанным">✔️</button>
          <button data-action="reading" class="${b.status==='reading'?'active':''}" title="Читаю">📖</button>
          <button data-action="loan" class="loan-btn" title="Выдать">${b.loan ? '↩️' : '👤'}</button>
          <button data-action="wishlist" class="${b.wishlist?'active':''}" title="В желаемое">❤️</button>
          <button data-action="delete" class="del">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

// Действия с книгой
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
      document.getElementById('loanDate').value = '';
      document.getElementById('loanModal').hidden = false;
    }
  } else if (action === 'read') {
    book.status = book.status === 'read' ? 'unread' : 'read';
    save(); render();
  } else if (action === 'reading') {
    book.status = 'reading';
    save(); render();
  } else if (action === 'wishlist') {
    book.wishlist = !book.wishlist;
    save(); render();
  } else if (action === 'read-now') {
    openReader(book);
  } else if (action === 'notes') {
    currentBookId = id;
    openNotes(id);
  }
});
// Читалка
let currentFontSize = 1.1;
function openReader(book) {
  document.getElementById('readerModal').hidden = false;
  document.getElementById('readerTitle').textContent = book.title;
  const textEl = document.getElementById('readerText');
  textEl.textContent = 'Загрузка...';
  textEl.style.fontSize = `${currentFontSize}rem`;
  
  fetch(`https://corsproxy.io/?${encodeURIComponent(book.textUrl)}`)
    .then(res => res.text())
    .then(text => { textEl.textContent = text; })
    .catch(err => { textEl.textContent = 'Не удалось загрузить текст: ' + err.message; });
}

document.getElementById('closeReader').addEventListener('click', () => {
  document.getElementById('readerModal').hidden = true;
});

document.getElementById('fontDecrease').addEventListener('click', () => {
  if (currentFontSize > 0.6) {
    currentFontSize -= 0.1;
    document.getElementById('readerText').style.fontSize = `${currentFontSize}rem`;
  }
});
document.getElementById('fontIncrease').addEventListener('click', () => {
  if (currentFontSize < 2.5) {
    currentFontSize += 0.1;
    document.getElementById('readerText').style.fontSize = `${currentFontSize}rem`;
  }
});
document.getElementById('readerThemeToggle').addEventListener('click', () => {
  const reader = document.getElementById('readerModal');
  reader.classList.toggle('light-reader');
});

// Сохранение цитаты (упрощенно - сохраняем весь выделенный текст)
document.getElementById('addQuoteBtn').addEventListener('click', () => {
  const selection = window.getSelection().toString().trim();
  if (!selection) return toast('Выделите текст для цитаты');
  const book = books.find(b => b.id === currentBookId);
  if (book) {
    if (!book.notes) book.notes = [];
    book.notes.push({ type: 'quote', text: selection, date: new Date().toISOString() });
    save();
    toast('Цитата сохранена!');
  }
});

// Заметки
function openNotes(bookId) {
  const book = books.find(b => b.id === bookId);
  if (!book) return;
  document.getElementById('notesTitle').textContent = `Заметки: ${book.title}`;
  const list = document.getElementById('notesList');
  if (book.notes && book.notes.length > 0) {
    list.innerHTML = book.notes.map(n => `
      <div class="note-item">
        <div class="note-text">${n.type === 'quote' ? '«' + escapeHtml(n.text) + '»' : escapeHtml(n.text)}</div>
        <div class="note-date">${new Date(n.date).toLocaleDateString()}</div>
      </div>
    `).join('');
  } else {
    list.innerHTML = '<p style="color: var(--text-muted);">Пока нет заметок. Выделите текст в читалке и нажмите 📝.</p>';
  }
  document.getElementById('notesModal').hidden = false;
}
document.getElementById('closeNotesBtn').addEventListener('click', () => {
  document.getElementById('notesModal').hidden = true;
});

// Поиск и фильтры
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
// Добавление книги
const modal = document.getElementById('modal');
document.getElementById('addBtn').addEventListener('click', () => {
  modal.hidden = false;
  renderShelves();
  resetForm();
});
document.getElementById('cancelBtn').addEventListener('click', () => {
  modal.hidden = true;
  resetForm();
});
function resetForm() {
  document.getElementById('searchResults').innerHTML = '';
  ['titleInput','authorInput','isbnInput','locationInput','newShelfInput','titleSearchInput','textUrlInput'].forEach(id => document.getElementById(id).value = '');
  window._pendingCover = '';
  currentRating = 0;
  updateStars(0);
}

// Рейтинг
document.querySelectorAll('#ratingStars span').forEach(star => {
  star.addEventListener('click', (e) => {
    currentRating = parseInt(e.target.dataset.value);
    updateStars(currentRating);
  });
});
function updateStars(rating) {
  document.querySelectorAll('#ratingStars span').forEach(star => {
    star.classList.toggle('active', parseInt(star.dataset.value) <= rating);
  });
}

// API Поиск по названию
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
// Сохранение книги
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
    textUrl: document.getElementById('textUrlInput').value.trim(),
    shelf: shelf,
    cover: window._pendingCover || '',
    status: 'unread',
    rating: currentRating,
    notes: [],
    loan: null,
    wishlist: false,
    addedAt: new Date().toISOString(),
  });
  save(); render(); modal.hidden = true;
  toast('Книга добавлена');
});

// Выдача
document.getElementById('loanCancel').addEventListener('click', () => document.getElementById('loanModal').hidden = true);
document.getElementById('loanSave').addEventListener('click', () => {
  const to = document.getElementById('loanTo').value.trim();
  const dueDate = document.getElementById('loanDate').value;
  if (!to) return alert('Введите имя');
  const book = books.find(b => b.id === loanTarget);
  if (book) {
    book.loan = { to, dueDate, since: new Date().toISOString() };
    save(); render(); toast(`Выдано: ${to}`);
  }
  document.getElementById('loanModal').hidden = true;
});

// Экспорт/Импорт
document.getElementById('exportJsonBtn').addEventListener('click', () => {
  const data = JSON.stringify({ books, shelves, goal }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `library-backup.json`; a.click();
  toast('Бэкап сохранён');
});

document.getElementById('exportCsvBtn').addEventListener('click', () => {
  const headers = ['Название', 'Автор', 'ISBN', 'Полка', 'Статус', 'Оценка', 'Выдано'];
  const rows = books.map(b => [b.title, b.author, b.isbn, b.shelf, b.status, b.rating, b.loan ? b.loan.to : '']);
  const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `library-export.csv`; a.click();
  toast('CSV сохранён');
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
      if (data.goal) { goal = data.goal; saveGoal(); }
      render(); renderShelves(); updateStats(); toast('Данные загружены');
    } catch (err) { alert('Ошибка файла'); }
    e.target.value = '';
  };
  reader.readAsText(file);
});

// Поддержка
document.getElementById('supportBtn').addEventListener('click', () => {
  if (SUPPORT_URL.includes('...')) return alert('Добавьте ссылку ЮKassa в app.js');
  window.open(SUPPORT_URL, '_blank');
});

// Цель
document.getElementById('setGoalBtn').addEventListener('click', () => {
  document.getElementById('goalInput').value = goal;
  document.getElementById('goalModal').hidden = false;
});
document.getElementById('goalCancel').addEventListener('click', () => document.getElementById('goalModal').hidden = true);
document.getElementById('goalSave').addEventListener('click', () => {
  goal = parseInt(document.getElementById('goalInput').value, 10) || 12;
  saveGoal(); updateStats();
  document.getElementById('goalModal').hidden = true;
});

// Инициализация
render();
renderShelves();
updateStats();