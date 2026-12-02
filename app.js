const STORAGE_KEY = 'my-library-books';
const SHELVES_KEY = 'my-library-shelves';
const GOAL_KEY = 'my-library-goal';
const STATS_KEY = 'my-library-stats'; // { time: 0, log: { '2023-10-25': 15 } }
const SUPPORT_URL = 'https://yoomoney.ru/fundraise/1LU52G4O8I1.261203'; // Вставьте вашу ссылку ЮKassa

let books = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let shelves = JSON.parse(localStorage.getItem(SHELVES_KEY) || '[]');
let goal = parseInt(localStorage.getItem(GOAL_KEY) || '12', 10);
let stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{"time": 0, "log": {}}');

let currentFilter = 'all';
let currentShelf = 'all';
let searchQuery = '';
let currentBookId = null;
let currentRating = 0;
let editingBookId = null;

// Таймер
let timerInterval = null;
let timerSeconds = 0;
let isTimerRunning = false;

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
const saveShelves = () => localStorage.setItem(SHELVES_KEY, JSON.stringify(shelves));
const saveGoal = () => localStorage.setItem(GOAL_KEY, goal.toString());
const saveStats = () => localStorage.setItem(STATS_KEY, JSON.stringify(stats));

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 2200);
}

// Навигация
function switchScreen(targetId) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-btn[data-target="${targetId}"]`);
  if (navBtn) navBtn.classList.add('active');
  
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(targetId).classList.add('active');
  
  if (targetId === 'screen-stats') updateStats();
  document.getElementById('bottomNav').style.display = (targetId === 'screen-detail') ? 'none' : 'flex';
}
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchScreen(btn.dataset.target));
});

// --- Полки ---
function renderShelves() {
  const container = document.getElementById('shelvesContainer');
  let html = `<div class="shelf-chip ${currentShelf === 'all' ? 'active' : ''}" data-shelf="all">Все книги</div>`;
  shelves.forEach(s => {
    html += `<div class="shelf-chip ${currentShelf === s.id ? 'active' : ''}" data-shelf="${s.id}">${escapeHtml(s.name)}</div>`;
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
    shelves.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  if (shelves.find(s => s.id === currentVal)) select.value = currentVal;
  
  const manageList = document.getElementById('shelfManageList');
  manageList.innerHTML = shelves.map(s => `
    <div class="search-item" style="justify-content: space-between;">
      <span>📁 ${escapeHtml(s.name)}</span>
      <button onclick="deleteShelf('${s.id}')" style="background:none; border:none; color:var(--danger); cursor:pointer;">🗑️</button>
    </div>
  `).join('') || '<p style="color:var(--text-muted); text-align:center;">Нет полок</p>';
}
window.deleteShelf = (id) => {
  if(!confirm('Удалить полку? Книги останутся, но без полки.')) return;
  shelves = shelves.filter(s => s.id !== id);
  books.forEach(b => { if(b.shelfId === id) b.shelfId = null; });
  saveShelves(); save(); render(); renderShelves();
};
document.getElementById('createShelfBtn').addEventListener('click', () => {
  const name = document.getElementById('newShelfInput').value.trim();
  if(!name) return;
  shelves.push({ id: Date.now().toString(36), name });
  document.getElementById('newShelfInput').value = '';
  saveShelves(); renderShelves();
});
// --- Книги ---
const listEl = document.getElementById('bookList');
const emptyEl = document.getElementById('empty');

function render() {
  let filtered = books.filter(b => {
    if (currentShelf !== 'all' && b.shelfId !== currentShelf) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!`${b.title} ${b.author || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  
  emptyEl.hidden = filtered.length > 0;
  
  listEl.innerHTML = filtered.map(b => {
    const shelf = shelves.find(s => s.id === b.shelfId);
    return `
    <div class="book-card" onclick="openDetail('${b.id}')">
      <div class="book-cover" style="${b.cover ? `background-image:url('${b.cover}')` : ''}">
        ${b.cover ? '' : '📕'}
      </div>
      <div class="book-info">
        <div class="book-title">${escapeHtml(b.title)}</div>
        <div class="book-author">${escapeHtml(b.author || 'Неизвестный автор')}</div>
        <div class="book-meta">
          ${shelf ? `<span>📁 ${escapeHtml(shelf.name)}</span>` : ''}
          ${b.readingTime ? `<span>⏱️ ${b.readingTime}</span>` : ''}
        </div>
        ${b.rating ? `<div class="book-rating">${'★'.repeat(b.rating)}${'☆'.repeat(5-b.rating)}</div>` : ''}
      </div>
    </div>
  `}).join('');
}

// --- Карточка книги (Детали) ---
window.openDetail = (id) => {
  const b = books.find(x => x.id === id);
  if(!b) return;
  currentBookId = id;
  switchScreen('screen-detail');
  
  const shelf = shelves.find(s => s.id === b.shelfId);
  const timeStr = b.readingTime ? b.readingTime : (b.pages ? `~${Math.ceil(b.pages * 1.5)} мин` : 'Неизвестно');
  
  document.getElementById('detailContent').innerHTML = `
    <div class="detail-hero">
      ${b.cover ? `<img src="${b.cover}" class="detail-hero-img">` : '<div class="detail-hero-img" style="background:var(--bg-card); display:flex; align-items:center; justify-content:center; font-size:4rem;">📕</div>'}
      ${b.cover ? `<div class="detail-blur-bg" style="background-image:url('${b.cover}')"></div>` : ''}
    </div>
    <div class="detail-body">
      <div class="detail-title">${escapeHtml(b.title)}</div>
      <div class="detail-author">${escapeHtml(b.author || 'Неизвестный автор')}</div>
      <div class="detail-badges">
        ${b.year ? `<span class="badge">${b.year} г.</span>` : ''}
        ${b.pages ? `<span class="badge">${b.pages} стр.</span>` : ''}
        <span class="badge">⏱️ ${timeStr}</span>
      </div>
      
      <div class="detail-actions">
        ${b.textUrl ? `<button class="btn-primary" onclick="startReading('${b.id}')">📖 Читать</button>` : ''}
        <button class="btn-secondary" onclick="editBook('${b.id}')">✏️ Изменить</button>
      </div>

      ${b.description ? `<div class="detail-desc">${escapeHtml(b.description)}</div>` : ''}
      
      <div style="display:flex; justify-content:space-between; margin-top:20px;">
        <button class="btn-secondary" onclick="changeShelf('${b.id}')">📁 Сменить полку</button>
        <button class="btn-secondary" style="color:var(--danger);" onclick="deleteBook('${b.id}')">🗑️ Удалить</button>
      </div>
    </div>
  `;
  document.getElementById('bottomNav').style.display = 'none';
};

document.getElementById('backFromDetail').addEventListener('click', () => {
  switchScreen('screen-main');
});

window.changeShelf = (id) => {
  const b = books.find(x => x.id === id);
  if(!b) return;
  const options = shelves.map(s => `${s.id}: ${s.name}`).join('\n');
  const choice = prompt(`Введите номер полки для переноса (или оставьте пустым для удаления с полки):\n${options}`);
  // В реальном приложении здесь должен быть красивый селект, но для простоты используем prompt
  // В следующем обновлении заменим на шторку
  if (choice === null) return;
  
  const shelfName = prompt(`Или введите НОВОЕ название полки:`);
  if(shelfName) {
    const newId = Date.now().toString(36);
    shelves.push({ id: newId, name: shelfName });
    b.shelfId = newId;
    saveShelves();
  } else {
    b.shelfId = null;
  }
  };
window.deleteBook = (id) => {
  if(confirm('Удалить книгу?')) {
    books = books.filter(b => b.id !== id);
    save(); render(); switchScreen('screen-main');
  }
};

// --- Статистика ---
function updateStats() {
  document.getElementById('statTotal').textContent = books.length;
  document.getElementById('statRead').textContent = books.filter(b => b.status === 'read').length;
  
  const readCount = books.filter(b => b.status === 'read').length;
  const progress = goal > 0 ? Math.min(100, (readCount / goal) * 100) : 0;
  document.getElementById('goalBar').style.width = `${progress}%`;
  document.getElementById('goalText').textContent = `${readCount} / ${goal} книг`;
  
  // Время
  const h = Math.floor(stats.time / 60);
  const m = stats.time % 60;
  document.getElementById('statTotalTime').textContent = `${h} ч ${m} мин`;
  
  // Календарь (последние 28 дней для компактности)
  const cal = document.getElementById('readingCalendar');
  let html = '';
  for (let i = 27; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const mins = stats.log[dateStr] || 0;
    const isToday = i === 0 ? 'today' : '';
    html += `<div class="calendar-day ${mins > 0 ? 'active' : ''} ${isToday}" title="${dateStr}: ${mins} мин">${d.getDate()}</div>`;
  }
  cal.innerHTML = html;
}

// --- Модалки ---
const modal = document.getElementById('modal');
document.getElementById('addBtn').addEventListener('click', () => {
  editingBookId = null;
  document.getElementById('modalTitle').textContent = 'Новая книга';
  resetForm();
  modal.hidden = false;
});
window.editBook = (id) => {
  const b = books.find(x => x.id === id);
  if(!b) return;
  editingBookId = id;
  document.getElementById('modalTitle').textContent = 'Редактировать книгу';
  
  document.getElementById('titleInput').value = b.title;
  document.getElementById('authorInput').value = b.author || '';
  document.getElementById('isbnInput').value = b.isbn || '';
  document.getElementById('yearInput').value = b.year || '';
  document.getElementById('pagesInput').value = b.pages || '';
  document.getElementById('descInput').value = b.description || '';
  document.getElementById('textUrlInput').value = b.textUrl || '';
  document.getElementById('shelfSelect').value = b.shelfId || '';
  
  currentRating = b.rating || 0;
  updateStars(currentRating);
  
  if(b.cover) {
    document.getElementById('coverPreview').style.backgroundImage = `url('${b.cover}')`;
    document.getElementById('coverPreview').textContent = '';
    window._pendingCover = b.cover;
  } else {
    document.getElementById('coverPreview').style.backgroundImage = 'none';
    document.getElementById('coverPreview').textContent = '📕';
    window._pendingCover = '';
  }
  
  renderShelves();
  modal.hidden = false;
};

function resetForm() {
  document.getElementById('searchResults').innerHTML = '';
  ['titleInput','authorInput','isbnInput','locationInput','newShelfInput','titleSearchInput','textUrlInput','yearInput','pagesInput','descInput'].forEach(id => {
    const el = document.getElementById(id);
    if(el) el.value = '';
  });
  window._pendingCover = '';
  document.getElementById('coverPreview').style.backgroundImage = 'none';
  document.getElementById('coverPreview').textContent = '📕';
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
// Загрузка обложки (сжатие)
document.getElementById('coverInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 400;
      const scale = MAX_WIDTH / img.width;
      canvas.width = MAX_WIDTH;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      
      window._pendingCover = dataUrl;
      document.getElementById('coverPreview').style.backgroundImage = `url('${dataUrl}')`;
      document.getElementById('coverPreview').textContent = '';
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

// Поиск по API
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
      <div class="search-item" data-title="${escapeHtml(doc.title)}" data-author="${escapeHtml((doc.author_name||[]).join(', '))}" data-cover="${doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ''}" data-isbn="${doc.isbn ? doc.isbn[0] : ''}" data-year="${doc.first_publish_year || ''}" data-pages="${doc.number_of_pages_median || ''}">
        ${doc.cover_i ? `<img src="https://covers.openlibrary.org/b/id/${doc.cover_i}-S.jpg">` : '<div style="width:40px;height:60px;background:#333;border-radius:4px;"></div>'}
        <div class="info" style="flex:1">
          <div class="title" style="font-weight:600;">${escapeHtml(doc.title)}</div>
          <div class="author" style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml((doc.author_name||[]).join(', '))}</div>
        </div>
      </div>
    `).join('');
    
    document.querySelectorAll('.search-item').forEach(item => {
      item.addEventListener('click', () => {
        document.getElementById('titleInput').value = item.dataset.title;
        document.getElementById('authorInput').value = item.dataset.author;
        document.getElementById('isbnInput').value = item.dataset.isbn;
        document.getElementById('yearInput').value = item.dataset.year;
        document.getElementById('pagesInput').value = item.dataset.pages;
        if(item.dataset.cover) {
          window._pendingCover = item.dataset.cover;
          document.getElementById('coverPreview').style.backgroundImage = `url('${item.dataset.cover}')`;
          document.getElementById('coverPreview').textContent = '';
        }
        document.getElementById('searchResults').innerHTML = '';
      });
    });
  } catch (e) {
    alert('Ошибка поиска');
  } finally {
    btn.textContent = '🔍'; btn.disabled = false;
  }
});
// Сканер ISBN
let scanner = null;
document.getElementById('scanIsbnBtn').addEventListener('click', async () => {
  document.getElementById('scanModal').hidden = false;
  if (!window.Html5Qrcode) {
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      s.onload = res; document.head.appendChild(s);
    });
  }
  scanner = new Html5Qrcode("scanner", { formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8] });
  try {
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 150 } }, 
      (text) => {
        stopScan();
        document.getElementById('isbnInput').value = text;
        lookupIsbn(text);
      }, () => {});
  } catch(e) { stopScan(); alert('Ошибка камеры'); }
});
async function stopScan() {
  if(scanner) { await scanner.stop(); await scanner.clear(); scanner = null; }
  document.getElementById('scanModal').hidden = true;
}
document.getElementById('scanClose').addEventListener('click', stopScan);

async function lookupIsbn(isbn) {
  try {
    const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
    const data = await res.json();
    const book = data[`ISBN:${isbn}`];
    if(book) {
      document.getElementById('titleInput').value = book.title;
      document.getElementById('authorInput').value = (book.authors || []).map(a => a.name).join(', ');
      if(book.cover) {
        window._pendingCover = book.cover.medium;
        document.getElementById('coverPreview').style.backgroundImage = `url('${book.cover.medium}')`;
        document.getElementById('coverPreview').textContent = '';
      }
      toast('Книга найдена!');
    } else {
      toast('Книга не найдена в базе');
    }
  } catch(e) { toast('Ошибка поиска'); }
}

// Сохранение книги
document.getElementById('saveBtn').addEventListener('click', () => {
  const title = document.getElementById('titleInput').value.trim();
  if (!title) return alert('Введите название');
  
  const pages = parseInt(document.getElementById('pagesInput').value) || 0;
  const readingTime = pages > 0 ? `~${Math.ceil(pages * 1.5)} мин` : '';

  if (editingBookId) {
    const b = books.find(x => x.id === editingBookId);
    b.title = title;
    b.author = document.getElementById('authorInput').value.trim();
    b.isbn = document.getElementById('isbnInput').value.trim();
    b.year = document.getElementById('yearInput').value;
    b.pages = pages;
    b.description = document.getElementById('descInput').value.trim();
    b.textUrl = document.getElementById('textUrlInput').value.trim();
    b.shelfId = document.getElementById('shelfSelect').value || null;
    b.rating = currentRating;
    b.cover = window._pendingCover || '';
    b.readingTime = readingTime;
    save(); render(); modal.hidden = true; openDetail(editingBookId);
  } else {
    books.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title,
      author: document.getElementById('authorInput').value.trim(),
      isbn: document.getElementById('isbnInput').value.trim(),
      year: document.getElementById('yearInput').value,
      pages: pages,
      description: document.getElementById('descInput').value.trim(),
      textUrl: document.getElementById('textUrlInput').value.trim(),
      shelfId: document.getElementById('shelfSelect').value || null,
      cover: window._pendingCover || '',
      rating: currentRating,
      readingTime,
      status: 'unread',
      addedAt: new Date().toISOString(),
    });
    save(); render(); modal.hidden = true; toast('Книга добавлена');
  }
});
// ЧИТАЛКА
let currentFontSize = 1.1;
let isHeaderVisible = true;

window.startReading = (id) => {
  const b = books.find(x => x.id === id);
  if(!b || !b.textUrl) return;
  
  document.getElementById('readerModal').hidden = false;
  document.getElementById('readerTitle').textContent = b.title;
  const textEl = document.getElementById('readerText');
  textEl.innerHTML = '<p style="text-align:center;">Загрузка текста...</p>';
  textEl.style.fontSize = `${currentFontSize}rem`;
  
  fetch(`https://corsproxy.io/?${encodeURIComponent(b.textUrl)}`)
    .then(res => res.text())
    .then(text => {
      const paragraphs = text.split('\n').filter(p => p.trim() !== '');
      textEl.innerHTML = paragraphs.map(p => `<p>${escapeHtml(p)}</p>`).join('');
    })
    .catch(err => {
      textEl.innerHTML = `<p style="text-align:center; color:var(--danger);">Не удалось загрузить текст: ${err.message}</p>`;
    });
};

document.getElementById('closeReader').addEventListener('click', () => {
  document.getElementById('readerModal').hidden = true;
  if(isTimerRunning) toggleTimer();
});

const readerContent = document.getElementById('readerText');
const readerHeader = document.getElementById('readerHeader');

readerContent.addEventListener('click', (e) => {
  if(window.getSelection().toString().length === 0) {
    isHeaderVisible = !isHeaderVisible;
    readerHeader.classList.toggle('hidden-header', !isHeaderVisible);
  }
});

document.getElementById('fontDecrease').addEventListener('click', () => {
  if (currentFontSize > 0.7) {
    currentFontSize -= 0.1;
    document.getElementById('readerText').style.fontSize = `${currentFontSize}rem`;
  }
});
document.getElementById('fontIncrease').addEventListener('click', () => {
  if (currentFontSize < 2.0) {
    currentFontSize += 0.1;
    document.getElementById('readerText').style.fontSize = `${currentFontSize}rem`;
  }
});

let readerThemeIndex = 0;
const readerThemes = ['', 'theme-sepia', 'theme-light'];
document.getElementById('readerThemeToggle').addEventListener('click', () => {
  document.body.classList.remove('theme-sepia', 'theme-light');
  readerThemeIndex = (readerThemeIndex + 1) % readerThemes.length;
  if(readerThemes[readerThemeIndex]) {
    document.body.classList.add(readerThemes[readerThemeIndex]);
  }
  document.getElementById('readerThemeToggle').textContent = readerThemeIndex === 0 ? '☀️' : (readerThemeIndex === 1 ? '📖' : '🌙');
});

let brightness = 0;
document.getElementById('brightnessBtn').addEventListener('click', () => {
  brightness = (brightness + 0.2) % 1.2;
  document.getElementById('brightnessOverlay').style.opacity = Math.min(brightness, 0.8);
});

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
function toggleTimer() {
  const btn = document.getElementById('timerBtn');
  if (isTimerRunning) {
    clearInterval(timerInterval);
    isTimerRunning = false;
    btn.textContent = '⏱️ Пауза';
    btn.style.background = 'var(--bg-card)';
    if(timerSeconds > 0) {
      stats.time += Math.floor(timerSeconds / 60);
      const today = new Date().toISOString().split('T')[0];
      stats.log[today] = (stats.log[today] || 0) + Math.floor(timerSeconds / 60);
      saveStats();
      timerSeconds = 0;
      btn.textContent = '⏱️ 0:00';
    }
  } else {
    isTimerRunning = true;
    btn.style.background = 'var(--accent)';
    timerInterval = setInterval(() => {
      timerSeconds++;
      btn.textContent = `⏱️ ${formatTime(timerSeconds)}`;
    }, 1000);
  }
}
document.getElementById('timerBtn').addEventListener('click', toggleTimer);

// Инициализация
render();
renderShelves();
updateStats();