const STORAGE_KEY = 'my-library-books';
const SHELVES_KEY = 'my-library-shelves';
const GOAL_KEY = 'my-library-goal';
const STATS_KEY = 'my-library-stats';
const SUPPORT_URL = 'https://yoomoney.ru/fundraise/1LU52G4O8I1.261203'; // Вставьте вашу ссылку ЮKassa!

let books = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let shelves = JSON.parse(localStorage.getItem(SHELVES_KEY) || '[]');
let goal = parseInt(localStorage.getItem(GOAL_KEY) || '12', 10);
let stats = JSON.parse(localStorage.getItem(STATS_KEY) || '{"time": 0, "log": {}}');

let currentShelf = 'all';
let currentBookId = null;
let editingBookId = null;
let readerTimerStart = null;
let currentReaderBookId = null;
let scanner = null; // Для камеры

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
const saveShelves = () => localStorage.setItem(SHELVES_KEY, JSON.stringify(shelves));
const saveStats = () => localStorage.setItem(STATS_KEY, JSON.stringify(stats));

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 2200);
}

// --- НАВИГАЦИЯ ---
function switchScreen(targetId) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-item[data-target="${targetId}"]`);
  if (navBtn) navBtn.classList.add('active');
  
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(targetId).classList.add('active');
  
  if (targetId === 'screen-stats') updateStats();
  document.querySelector('.bottom-nav').style.display = (targetId === 'screen-detail') ? 'none' : 'flex';
}
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchScreen(btn.dataset.target));
});

// --- ПОЛКИ ---
function renderShelves() {
  const container = document.getElementById('shelvesContainer');
  let html = `<button class="shelf-chip ${currentShelf === 'all' ? 'active' : ''}" data-shelf="all">Все книги</button>`;
  shelves.forEach(s => {
    html += `<button class="shelf-chip ${currentShelf === s.id ? 'active' : ''}" data-shelf="${s.id}">${escapeHtml(s.name)}</button>`;
  });
  container.innerHTML = html;
  
  document.querySelectorAll('.shelf-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      currentShelf = chip.dataset.shelf;
      renderShelves();
      renderBooks();
    });
  });

  const select = document.getElementById('inputShelf');
  select.innerHTML = `<option value="">-- Без полки --</option>` + shelves.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

  const manageList = document.getElementById('shelfListManage');
  if(shelves.length === 0) {
    manageList.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding: 20px 0;">У вас пока нет полок</p>';
  } else {
    manageList.innerHTML = shelves.map(s => `
      <div class="shelf-manage-item">
        <span>📁 ${escapeHtml(s.name)}</span>
        <button onclick="deleteShelf('${s.id}')">✖</button>
      </div>
    `).join('');
  }
}

window.deleteShelf = (id) => {
  if(confirm('Удалить эту полку? Книги из нее переместятся в "Без полки".')) {
    shelves = shelves.filter(s => s.id !== id);
    books.forEach(b => { if(b.shelfId === id) b.shelfId = null; });
    saveShelves(); save(); renderShelves(); renderBooks();
  }
};

document.getElementById('manageShelvesBtn').addEventListener('click', () => {
  renderShelves();
  document.getElementById('modalShelfManage').hidden = false;
});
document.getElementById('closeShelfManageBtn').addEventListener('click', () => document.getElementById('modalShelfManage').hidden = true);
document.getElementById('addNewShelfBtn').addEventListener('click', () => {
  const name = document.getElementById('newShelfNameInput').value.trim();
  if(!name) return;
  shelves.push({ id: Date.now().toString(36), name });
  document.getElementById('newShelfNameInput').value = '';
  saveShelves(); renderShelves();
  toast('Полка создана');
});

// --- ГЛАВНАЯ (КНИГИ) ---
function renderBooks() {
  let filtered = books;
  if (currentShelf !== 'all') {
    filtered = books.filter(b => b.shelfId === currentShelf);
  }
  
  document.getElementById('booksList').innerHTML = filtered.map(b => `
    <div class="book-card" onclick="openBookDetail('${b.id}')">
      <div class="book-cover" style="${b.cover ? `background-image:url('${b.cover}')` : ''}">
        ${b.cover ? '' : '📕'}
      </div>
      <div class="book-info">
        <div class="book-title">${escapeHtml(b.title)}</div>
        <div class="book-author">${escapeHtml(b.author || 'Неизвестный автор')}</div>
        <div class="book-meta">
          <span>📁 ${escapeHtml(shelves.find(s => s.id === b.shelfId)?.name || 'Без полки')}</span>
        </div>
        <div class="book-meta">
          <span>⏱️ ${b.readingTime || '?'} мин</span>
          <span style="color:var(--accent); font-weight:600;">${b.progress || 0}%</span>
        </div>
      </div>
    </div>
  `).join('');
}

// --- КАРТОЧКА КНИГИ ---
window.openBookDetail = (id) => {
  const b = books.find(x => x.id === id);
  if(!b) return;
  currentBookId = id;
  switchScreen('screen-detail');
  
  document.getElementById('detailTitle').textContent = b.title;
  document.getElementById('detailAuthor').textContent = b.author || 'Неизвестный автор';
  document.getElementById('detailCover').src = b.cover || 'icons/icon-192.png';
  document.getElementById('detailBlurBg').style.backgroundImage = b.cover ? `url('${b.cover}')` : 'none';
  
  const progress = b.progress || 0;
  document.getElementById('detailProgressFill').style.width = `${progress}%`;
  document.getElementById('detailProgressText').textContent = `${progress}%`;
  document.getElementById('readProgressLabel').textContent = `Вы прочитали ${progress}%`;

  document.querySelectorAll('.status-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === (b.status || 'unread'));
  });

  const impressions = ['😍 Увлекательно', '😢 Трагично', '🤔 Есть над чем подумать', '💡 Вдохновляюще', '😌 Расслабляюще', '🤯 Захватывающе', '🏆 Шедевр', '📚 Полезно', '🥱 Скучно'];
  document.getElementById('impressionsGrid').innerHTML = impressions.map((imp, i) => {
    const isActive = b.impressions?.includes(i);
    return `<button class="impression-btn ${isActive ? 'active' : ''}" onclick="toggleImpression('${b.id}', ${i})">${imp}</button>`;
  }).join('');

  document.getElementById('bookNotesInput').value = b.notes || '';

  const info = [
    { icon: '🏢', label: 'Издательство', value: b.publisher },
    { icon: '📅', label: 'Год', value: b.year },
    { icon: '🔢', label: 'ISBN', value: b.isbn },
    { icon: '🌐', label: 'Язык', value: b.language },
    { icon: '⏱️', label: 'Время чтения', value: b.readingTime ? `${b.readingTime} мин` : '' }
  ].filter(i => i.value);

  document.getElementById('bookInfoList').innerHTML = info.map(i => `
    <div class="info-row">
      <div class="info-icon">${i.icon}</div>
      <div class="info-text">
        <div class="info-label">${i.label}</div>
        <div class="info-value">${escapeHtml(i.value)}</div>
      </div>
    </div>
  `).join('');

  document.getElementById('bookDescription').innerHTML = b.description ? `<h3>Описание</h3><p>${escapeHtml(b.description)}</p>` : '';
  
  const readBtn = document.getElementById('startReadingBtn');
  readBtn.style.display = 'block'; 
  if (!b.textUrl) {
    readBtn.textContent = 'Добавьте ссылку на текст';
    readBtn.style.opacity = '0.6';
  } else {
    readBtn.textContent = b.progress > 0 ? 'Продолжить чтение' : 'Начать чтение';
    readBtn.style.opacity = '1';
  }
};

document.getElementById('backFromDetail').addEventListener('click', () => switchScreen('screen-home'));
document.getElementById('editBookBtn').addEventListener('click', () => openBookModal(currentBookId));

document.getElementById('changeShelfBtn').addEventListener('click', () => {
    const b = books.find(x => x.id === currentBookId);
    if(!b) return;
    if(shelves.length === 0) return alert('У вас пока нет полок. Создайте их в настройках.');
    const shelfNames = shelves.map((s, i) => `${i+1}. ${s.name}`).join('\n');
    const choice = prompt(`Введите номер полки для переноса (или 0, чтобы убрать с полки):\n${shelfNames}`);
    if(choice === null) return;
    const idx = parseInt(choice) - 1;
    if(idx >= 0 && idx < shelves.length) {
        b.shelfId = shelves[idx].id;
    } else {
        b.shelfId = null;
    }
    save(); renderBooks(); openBookDetail(b.id); toast('Полка изменена');
});

document.getElementById('deleteBookBtn').addEventListener('click', () => {
  if(confirm('Удалить книгу?')) {
    books = books.filter(x => x.id !== currentBookId);
    save(); renderBooks(); switchScreen('screen-home');
  }
});

document.querySelectorAll('.status-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const b = books.find(x => x.id === currentBookId);
    b.status = btn.dataset.status;
    save();
    document.querySelectorAll('.status-btn').forEach(bt => bt.classList.toggle('active', bt.dataset.status === b.status));
  });
});

window.toggleImpression = (id, index) => {
  const b = books.find(x => x.id === id);
  if(!b.impressions) b.impressions = [];
  const idx = b.impressions.indexOf(index);
  if(idx > -1) b.impressions.splice(idx, 1);
  else b.impressions.push(index);
  save(); openBookDetail(id);
};

document.getElementById('saveNotesBtn').addEventListener('click', () => {
  const b = books.find(x => x.id === currentBookId);
  b.notes = document.getElementById('bookNotesInput').value;
  save(); toast('Заметка сохранена');
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// --- МОДАЛКА КНИГИ ---
function openBookModal(editId = null) {
  editingBookId = editId;
  const modal = document.getElementById('modalBook');
  document.getElementById('modalTitle').textContent = editId ? 'Редактировать книгу' : 'Новая книга';
  renderShelves();
  
  if (editId) {
    const b = books.find(x => x.id === editId);
    document.getElementById('inputTitle').value = b.title;
    document.getElementById('inputAuthor').value = b.author || '';
    document.getElementById('inputYear').value = b.year || '';
    document.getElementById('inputPages').value = b.pages || '';
    document.getElementById('inputIsbn').value = b.isbn || '';
    document.getElementById('inputPublisher').value = b.publisher || '';
    document.getElementById('inputLanguage').value = b.language || '';
    document.getElementById('inputDesc').value = b.description || '';
    document.getElementById('inputTextUrl').value = b.textUrl || '';
    document.getElementById('inputShelf').value = b.shelfId || '';
    if(b.cover) {
      document.getElementById('coverPreview').style.backgroundImage = `url('${b.cover}')`;
      document.getElementById('coverPreview').textContent = '';
      window._pendingCover = b.cover;
    }
  } else {
    ['inputTitle','inputAuthor','inputYear','inputPages','inputIsbn','inputPublisher','inputLanguage','inputDesc','inputTextUrl','newShelfInput'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('coverPreview').style.backgroundImage = 'none';
    document.getElementById('coverPreview').textContent = '📕';
    window._pendingCover = '';
    window._pendingDescription = '';
  }
  modal.hidden = false;
}

document.getElementById('addBtn').addEventListener('click', () => openBookModal());
document.getElementById('cancelBookBtn').addEventListener('click', () => document.getElementById('modalBook').hidden = true);

document.getElementById('coverInput').addEventListener('change', e => {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = 400 / img.width;
      canvas.width = 400; canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      window._pendingCover = canvas.toDataURL('image/jpeg', 0.8);
      document.getElementById('coverPreview').style.backgroundImage = `url('${window._pendingCover}')`;
      document.getElementById('coverPreview').textContent = '';
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

// --- СКАНЕР ISBN ---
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

document.getElementById('scanIsbnBtn').addEventListener('click', async () => {
  try {
    await loadQrLib();
  } catch (e) {
    return alert('Сканер недоступен. Проверьте интернет.');
  }
  
  document.getElementById('modalScan').hidden = false;
  const target = document.getElementById('scanner');
  target.innerHTML = '';
  
  scanner = new Html5Qrcode('scanner', { formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8, Html5QrcodeSupportedFormats.UPC_A, Html5QrcodeSupportedFormats.UPC_E] });
  
  try {
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 280, height: 160 } },
      async (decodedText) => {
        await stopScan();
        document.getElementById('inputIsbn').value = decodedText;
        toast('Штрихкод считан. Ищем книгу...');
        lookupIsbn(decodedText);
      },
      () => {}
    );
  } catch (e) {
    await stopScan();
    alert('Не удалось получить доступ к камере: ' + e.message);
  }
});

async function stopScan() {
  if (scanner) {
    try { await scanner.stop(); await scanner.clear(); } catch (e) {}
    scanner = null;
  }
  document.getElementById('modalScan').hidden = true;
}
document.getElementById('closeScanBtn').addEventListener('click', stopScan);

async function lookupIsbn(isbn) {
  try {
    const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
    const data = await res.json();
    const book = data[`ISBN:${isbn}`];
    if (book) {
      document.getElementById('inputTitle').value = book.title;
      document.getElementById('inputAuthor').value = (book.authors || []).map(a => a.name).join(', ');
      if(book.cover) {
        window._pendingCover = book.cover.medium;
        document.getElementById('coverPreview').style.backgroundImage = `url('${book.cover.medium}')`;
        document.getElementById('coverPreview').textContent = '';
      }
      if(book.excerpts && book.excerpts.length > 0) {
         document.getElementById('inputDesc').value = book.excerpts[0].text;
      } else {
         autoFetchDescription();
      }
      toast('Книга найдена!');
    } else {
      toast('Книга не найдена в базе по ISBN. Заполните вручную.');
    }
  } catch(e) { toast('Ошибка поиска'); }
}

// --- АВТОМАТИЧЕСКАЯ ЗАГРУЗКА ОПИСАНИЯ ПРИ РУЧНОМ ВВОДЕ ---
let manualFetchTimeout;
const inputTitle = document.getElementById('inputTitle');
const inputAuthor = document.getElementById('inputAuthor');
const inputDesc = document.getElementById('inputDesc');

function autoFetchDescription() {
  const title = inputTitle.value.trim();
  const author = inputAuthor.value.trim();
  
  if (!title || inputDesc.value.trim() !== '') return;

  clearTimeout(manualFetchTimeout);
  manualFetchTimeout = setTimeout(async () => {
    try {
      const q = encodeURIComponent(title + (author ? ' ' + author : ''));
      const res = await fetch(`https://openlibrary.org/search.json?q=${q}&limit=1`);
      const data = await res.json();
      
      if (data.docs && data.docs.length > 0) {
        const workKey = data.docs[0].key;
        if (workKey) {
          const workRes = await fetch(`https://openlibrary.org${workKey}.json`);
          const workData = await workRes.json();
          
          let desc = '';
          if (typeof workData.description === 'string') desc = workData.description;
          else if (workData.description && workData.description.value) desc = workData.description.value;
          
          if (desc && inputDesc.value.trim() === '') {
            inputDesc.value = desc;
            toast('Описание подтянулось автоматически');
          }
        }
      }
    } catch (e) {
      console.log('Auto-fetch description error:', e);
    }
  }, 1500);
}

inputTitle.addEventListener('blur', autoFetchDescription);
inputAuthor.addEventListener('blur', autoFetchDescription);

document.getElementById('fetchDescBtn').addEventListener('click', async () => {
  const title = inputTitle.value.trim();
  const author = inputAuthor.value.trim();
  const isbn = document.getElementById('inputIsbn').value.trim();
  if(!title && !isbn) return alert('Сначала введите название или ISBN');
  toast('Ищем описание...');
  try {
    let workKey = null;
    if (isbn) {
      const res = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
      const data = await res.json();
      const book = data[`ISBN:${isbn}`];
      if (book && book.url) workKey = book.url.replace('https://openlibrary.org', '');
    }
    if (!workKey && title) {
       const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(title+' '+author)}&limit=1`);
       const data = await res.json();
       if(data.docs && data.docs.length > 0) workKey = data.docs[0].key;
    }
    if (workKey) {
      const res = await fetch(`https://openlibrary.org${workKey}.json`);
      const data = await res.json();
      let desc = '';
      if (typeof data.description === 'string') desc = data.description;
      else if (data.description && data.description.value) desc = data.description.value;
      if(desc) {
        inputDesc.value = desc;
        toast('Описание найдено!');
      } else {
        toast('Описание не найдено');
      }
    } else {
      toast('Книга не найдена в базе');
    }
  } catch(e) { toast('Ошибка сети'); }
});

document.getElementById('saveBookBtn').addEventListener('click', () => {
  const title = inputTitle.value.trim();
  if(!title) return alert('Введите название');
  
  let shelfId = document.getElementById('inputShelf').value;
  const newShelf = document.getElementById('newShelfInput').value.trim();
  if(newShelf) {
    const newId = Date.now().toString(36);
    shelves.push({ id: newId, name: newShelf });
    saveShelves();
    shelfId = newId;
  }

  const pages = parseInt(document.getElementById('inputPages').value) || 0;
  const readingTime = pages > 0 ? Math.ceil(pages * 1.5) : 0;
  const description = inputDesc.value.trim() || window._pendingDescription || '';

  if (editingBookId) {
    const b = books.find(x => x.id === editingBookId);
    Object.assign(b, {
      title, shelfId: shelfId || null, author: inputAuthor.value.trim(),
      year: document.getElementById('inputYear').value, pages,
      isbn: document.getElementById('inputIsbn').value.trim(), publisher: document.getElementById('inputPublisher').value.trim(),
      language: document.getElementById('inputLanguage').value.trim(), description,
      textUrl: document.getElementById('inputTextUrl').value.trim(),
      cover: window._pendingCover || '', readingTime
    });
    save(); renderBooks(); document.getElementById('modalBook').hidden = true; openBookDetail(editingBookId);
  } else {
    const newBook = {
      id: Date.now().toString(36), title, shelfId: shelfId || null,
      author: inputAuthor.value.trim(),
      year: document.getElementById('inputYear').value, pages,
      isbn: document.getElementById('inputIsbn').value.trim(), publisher: document.getElementById('inputPublisher').value.trim(),
      language: document.getElementById('inputLanguage').value.trim(), description,
      textUrl: document.getElementById('inputTextUrl').value.trim(),
      cover: window._pendingCover || '', readingTime, status: 'unread', progress: 0, addedAt: new Date().toISOString()
    };
    books.push(newBook);
    save(); renderBooks(); document.getElementById('modalBook').hidden = true; toast('Книга добавлена');
  }
});

// --- ЖИВОЙ ПОИСК ---
let searchTimeout;
document.getElementById('liveSearchInput').addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  const q = e.target.value.trim();
  const resultsEl = document.getElementById('searchResultsList');
  const spinner = document.getElementById('searchSpinner');

  if (q.length < 3) { resultsEl.innerHTML = ''; spinner.classList.add('hidden'); return; }
  
  spinner.classList.remove('hidden');
  searchTimeout = setTimeout(async () => {
    try {
      const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=10`);
      const data = await res.json();
      resultsEl.innerHTML = data.docs.map(doc => `
        <div class="book-card" onclick="prefillFromSearch('${escapeHtml(doc.title)}', '${escapeHtml((doc.author_name||[]).join(', '))}', '${doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ''}', '${doc.first_publish_year || ''}', '${doc.number_of_pages_median || ''}', '${doc.isbn ? doc.isbn[0] : ''}', '${escapeHtml(doc.publisher ? doc.publisher[0] : '')}', '${doc.key}')">
          <div class="book-cover" style="${doc.cover_i ? `background-image:url('https://covers.openlibrary.org/b/id/${doc.cover_i}-S.jpg')` : ''}">${doc.cover_i ? '' : '📕'}</div>
          <div class="book-info">
            <div class="book-title">${escapeHtml(doc.title)}</div>
            <div class="book-author">${escapeHtml((doc.author_name||[]).join(', '))}</div>
            <div class="book-meta"><span>${doc.first_publish_year || 'Год неизвестен'}</span></div>
          </div>
        </div>
      `).join('');
    } catch (err) {
      resultsEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--text-muted);">Ошибка поиска</div>';
    } finally {
      spinner.classList.add('hidden');
    }
  }, 500);
});

window.prefillFromSearch = async (title, author, cover, year, pages, isbn, publisher, workKey) => {
  openBookModal();
  inputTitle.value = title;
  inputAuthor.value = author;
  document.getElementById('inputYear').value = year;
  document.getElementById('inputPages').value = pages;
  document.getElementById('inputIsbn').value = isbn;
  document.getElementById('inputPublisher').value = publisher;
  
  if(cover) {
    window._pendingCover = cover;
    document.getElementById('coverPreview').style.backgroundImage = `url('${cover}')`;
    document.getElementById('coverPreview').textContent = '';
  }

  toast('Загружаем описание и текст...');

  if (workKey) {
    try {
      const res = await fetch(`https://openlibrary.org${workKey}.json`);
      const data = await res.json();
      let desc = '';
      if (typeof data.description === 'string') desc = data.description;
      else if (data.description && data.description.value) desc = data.description.value;
      
      inputDesc.value = desc;
      window._pendingDescription = desc;
    } catch(e) { console.log('Ошибка загрузки описания'); }
  }

  try {
    const cleanQuery = (title + ' ' + author).replace(/[^\w\sа-яА-Я]/gi, ' ').trim();
    const gutenbergRes = await fetch(`https://gutendex.com/books?search=${encodeURIComponent(cleanQuery)}`);
    const gutenbergData = await gutenbergRes.json();
    
    if (gutenbergData.results && gutenbergData.results.length > 0) {
      const book = gutenbergData.results[0];
      const txtKey = Object.keys(book.formats).find(key => key.includes('text/plain'));
      if (txtKey) {
        document.getElementById('inputTextUrl').value = book.formats[txtKey];
        toast('Найден бесплатный текст книги!');
      } else {
        toast('Описание загружено. Текст не найден.');
      }
    } else {
      toast('Описание загружено. Текст не найден.');
    }
  } catch(e) {
    console.log('Ошибка поиска текста');
    toast('Описание загружено.');
  }
};

// --- ЧИТАЛКА ---
let currentFontSize = 1.15;
let isHeaderVisible = true;
let brightness = 0;

document.getElementById('startReadingBtn').addEventListener('click', () => {
  const b = books.find(x => x.id === currentBookId);
  if(!b || !b.textUrl) return alert('У этой книги нет ссылки на текст. Нажмите "Изменить" (✏️) и добавьте ссылку.');
  
  currentReaderBookId = b.id;
  document.getElementById('readerModal').hidden = false;
  document.getElementById('readerTitle').textContent = b.title;
  const textEl = document.getElementById('readerText');
  textEl.innerHTML = '<p style="text-align:center;">Загрузка текста...</p>';
  
  readerTimerStart = Date.now();

  fetch(`https://corsproxy.io/?${encodeURIComponent(b.textUrl)}`)
    .then(res => res.text())
    .then(text => {
      const paragraphs = text.split('\n').filter(p => p.trim() !== '');
      textEl.innerHTML = paragraphs.map(p => `<p>${escapeHtml(p)}</p>`).join('');
      
      setTimeout(() => {
        if (b.progress > 0) {
          const scrollWidth = textEl.scrollWidth - textEl.clientWidth;
          textEl.scrollLeft = (b.progress / 100) * scrollWidth;
        }
      }, 100);
    })
    .catch(err => {
      textEl.innerHTML = `<p style="text-align:center; color:var(--danger);">Не удалось загрузить текст. Проверьте ссылку.</p>`;
    });
});

document.getElementById('closeReader').addEventListener('click', () => {
  document.getElementById('readerModal').hidden = true;
  
  if (readerTimerStart) {
    const mins = Math.floor((Date.now() - readerTimerStart) / 60000);
    if (mins > 0) {
      stats.time += mins;
      const today = new Date().toISOString().split('T')[0];
      stats.log[today] = (stats.log[today] || 0) + mins;
      saveStats();
    }
    readerTimerStart = null;
  }

  const textEl = document.getElementById('readerText');
  if (currentReaderBookId && textEl.scrollWidth > textEl.clientWidth) {
    const scrollWidth = textEl.scrollWidth - textEl.clientWidth;
    const progress = Math.min(100, Math.round((textEl.scrollLeft / scrollWidth) * 100));
    const b = books.find(x => x.id === currentReaderBookId);
    if (b) {
      b.progress = Math.max(b.progress || 0, progress);
      if (b.progress === 100) b.status = 'read';
      save();
      if (currentBookId === b.id) openBookDetail(b.id);
    }
  }
});

document.getElementById('readerText').addEventListener('click', () => {
  isHeaderVisible = !isHeaderVisible;
  document.getElementById('readerHeader').classList.toggle('hidden-header', !isHeaderVisible);
});
document.getElementById('fontDecrease').addEventListener('click', () => {
  if(currentFontSize > 0.7) { currentFontSize -= 0.1; document.querySelectorAll('.reader-content p').forEach(p => p.style.fontSize = `${currentFontSize}rem`); }
});
document.getElementById('fontIncrease').addEventListener('click', () => {
  if(currentFontSize < 2.0) { currentFontSize += 0.1; document.querySelectorAll('.reader-content p').forEach(p => p.style.fontSize = `${currentFontSize}rem`); }
});

let themeIndex = 0;
const themes = ['reader-dark', 'reader-sepia', 'reader-light'];
document.getElementById('readerThemeToggle').addEventListener('click', () => {
  document.body.classList.remove(...themes);
  themeIndex = (themeIndex + 1) % themes.length;
  document.body.classList.add(themes[themeIndex]);
  document.getElementById('readerThemeToggle').textContent = themeIndex === 0 ? '☀️' : (themeIndex === 1 ? '📖' : '🌙');
});

document.getElementById('brightnessBtn').addEventListener('click', () => {
  brightness = (brightness + 0.2) % 1.2;
  document.getElementById('brightnessOverlay').style.opacity = Math.min(brightness, 0.8);
});

// --- СТАТИСТИКА ---
function updateStats() {
  document.getElementById('statTotal').textContent = books.length;
  document.getElementById('statRead').textContent = books.filter(b => b.status === 'read').length;
  
  const readCount = books.filter(b => b.status === 'read').length;
  const progress = goal > 0 ? Math.min(100, (readCount / goal) * 100) : 0;
  document.getElementById('goalBar').style.width = `${progress}%`;
  document.getElementById('goalText').textContent = `${readCount} / ${goal} книг`;

  const h = Math.floor(stats.time / 60);
  const m = stats.time % 60;
  document.getElementById('statTotalTime').textContent = `${h} ч ${m} мин`;

  const cal = document.getElementById('readingCalendar');
  let html = '';
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const mins = stats.log[dateStr] || 0;
    html += `<div class="calendar-day ${mins > 0 ? 'active' : ''}" title="${mins} мин">${d.getDate()}</div>`;
  }
  cal.innerHTML = html;
}

document.getElementById('setGoalBtn').addEventListener('click', () => {
  document.getElementById('goalInput').value = goal;
  document.getElementById('modalGoal').hidden = false;
});
document.getElementById('cancelGoalBtn').addEventListener('click', () => document.getElementById('modalGoal').hidden = true);
document.getElementById('saveGoalBtn').addEventListener('click', () => {
  goal = parseInt(document.getElementById('goalInput').value, 10) || 12;
  localStorage.setItem(GOAL_KEY, goal.toString());
  updateStats();
  document.getElementById('modalGoal').hidden = true;
});

// --- НАСТРОЙКИ / ЭКСПОРТ ---
document.getElementById('exportJsonBtn').addEventListener('click', () => {
  const data = JSON.stringify({ books, shelves, stats, goal }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `library-backup.json`; a.click();
  toast('Бэкап сохранён');
});

document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', e => {
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if(data.books) books = data.books;
      if(data.shelves) shelves = data.shelves;
      if(data.stats) stats = data.stats;
      if(data.goal) goal = data.goal;
      save(); saveShelves(); saveStats();
      localStorage.setItem(GOAL_KEY, goal.toString());
      renderShelves(); renderBooks(); updateStats();
      toast('Данные загружены');
    } catch(err) { alert('Ошибка файла'); }
    e.target.value = '';
  };
  reader.readAsText(file);
});

document.getElementById('supportBtn').addEventListener('click', () => {
  if(SUPPORT_URL.includes('...')) return alert('Добавьте ссылку ЮKassa в app.js');
  window.open(SUPPORT_URL, '_blank');
});

// Инициализация
renderShelves();
renderBooks();
updateStats();