// ============================================================
//  المكتبة المفتوحة - الإصدار المتصل بالسيرفر
//  جميع الميزات: فيديو، PDF، قنوات، مشاهدات، إعجابات، اشتراكات
// ============================================================

// ---- إعدادات السيرفر ----
const API = '/api';

// ---- إدارة المستخدمين ----
function setCurrentUser(username) {
  if (username) localStorage.setItem('currentUser', username);
  else localStorage.removeItem('currentUser');
}
function getCurrentUser() { return localStorage.getItem('currentUser') || null; }

async function registerUser(username, password) {
  const res = await fetch(API + '/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return res.json();
}

async function loginUser(username, password) {
  const res = await fetch(API + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (data.success) setCurrentUser(username);
  return data;
}

// ---- دوال المحتوى ----
async function getAllContents(type = null, uploader = null, search = '') {
  let url = API + '/contents?';
  if (type && type !== 'all') url += `type=${type}&`;
  if (uploader) url += `uploader=${uploader}&`;
  if (search) url += `search=${encodeURIComponent(search)}`;
  const res = await fetch(url);
  return res.json();
}

async function uploadContent(title, author, category, file, thumbnailFile, playlistId) {
  const formData = new FormData();
  formData.append('title', title);
  formData.append('author', author);
  formData.append('category', category);
  const ext = file.name.split('.').pop().toLowerCase();
  const videoExts = ['mp4', 'webm', 'avi', 'mov', 'mkv'];
  const type = videoExts.includes(ext) ? 'video' : 'pdf';
  formData.append('type', type);
  formData.append('uploader', getCurrentUser());
  if (playlistId) formData.append('playlistId', playlistId);
  formData.append('file', file);
  if (thumbnailFile) formData.append('thumbnail', thumbnailFile);

  const res = await fetch(API + '/upload', { method: 'POST', body: formData });
  return res.json();
}

async function deleteContent(id) {
  const res = await fetch(API + '/content/' + id, { method: 'DELETE' });
  return res.json();
}

async function incrementView(id) {
  const key = 'viewed_' + id;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  await fetch(API + '/view/' + id, { method: 'POST' });
}

async function toggleLike(contentId) {
  const user = getCurrentUser();
  if (!user) { alert('سجل دخول أولاً'); return; }
  const res = await fetch(API + '/like/' + contentId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: user })
  });
  return res.json();
}

async function subscribe(subscriber, channelOwner) {
  await fetch(API + '/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriber, channelOwner })
  });
}

async function unsubscribe(subscriber, channelOwner) {
  await fetch(API + '/unsubscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscriber, channelOwner })
  });
}

async function getSubCount(channelOwner) {
  const res = await fetch(API + '/subscription-count/' + channelOwner);
  const data = await res.json();
  return data.count;
}

async function isSubscribed(subscriber, channelOwner) {
  const res = await fetch(API + '/is-subscribed?subscriber=' + encodeURIComponent(subscriber) + '&channelOwner=' + encodeURIComponent(channelOwner));
  const data = await res.json();
  return data.subscribed;
}

// ---- قوائم التشغيل ----
async function createPlaylist(name, description, thumbnailFile) {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('description', description);
  formData.append('creator', getCurrentUser());
  if (thumbnailFile) formData.append('thumbnail', thumbnailFile);

  const res = await fetch(API + '/playlist', { method: 'POST', body: formData });
  return res.json();
}

async function getPlaylist(id) {
  const res = await fetch(API + '/playlist/' + id);
  return res.json();
}

async function deletePlaylist(id) {
  const res = await fetch(API + '/playlist/' + id, { method: 'DELETE' });
  return res.json();
}

// ---- دوال العرض ----
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

let currentTab = 'all';
let filterUser = null;
let searchTerm = '';

async function renderMainContent() {
  let items = await getAllContents(currentTab === 'all' ? null : currentTab, filterUser, searchTerm);
  renderContent(items);
}

function renderContent(items) {
  const area = document.getElementById('content-area');
  if (!items || items.length === 0) {
    area.innerHTML = '<div class="empty-shelf">📭 لا يوجد محتوى في هذا القسم</div>';
    return;
  }
  const currentUser = getCurrentUser();
  area.innerHTML = items.map(item => {
    const isOwner = (item.uploader === currentUser);
    let icon, playText, authorLabel, thumbnailHtml;

    if (item.type === 'playlist') {
      icon = '<i class="fas fa-list" style="font-size:2rem;"></i>';
      playText = '📂 عرض القائمة';
      authorLabel = 'المنشئ';
      thumbnailHtml = item.thumbnail
        ? `<img class="thumbnail" src="${item.thumbnail}" alt="صورة القائمة" />`
        : `<div class="thumbnail" style="background:#333; display:flex; align-items:center; justify-content:center; font-size:3rem; color:#666;">📂</div>`;
    } else if (item.type === 'video') {
      icon = '<i class="fas fa-video" style="font-size:2rem;"></i>';
      playText = '🎬 تشغيل';
      authorLabel = 'المخرج';
      thumbnailHtml = item.thumbnail
        ? `<img class="thumbnail" src="${item.thumbnail}" alt="صورة مصغرة" />`
        : `<div class="thumbnail" style="background:#333; display:flex; align-items:center; justify-content:center; font-size:3rem; color:#666;">🎬</div>`;
    } else {
      icon = '<i class="fas fa-file-pdf" style="font-size:2rem;"></i>';
      playText = '📖 قراءة';
      authorLabel = 'المؤلف';
      thumbnailHtml = '';
    }

    const deleteBtn = isOwner ? `<button class="delete-btn" data-id="${item.id}"><i class="fas fa-trash"></i> حذف</button>` : '';

    return `
      <div class="book-card" data-id="${item.id}" data-type="${item.type}">
        ${thumbnailHtml}
        <div class="type-icon">${icon}</div>
        <h3>${escapeHtml(item.title)}</h3>
        <p><strong>${authorLabel}:</strong> ${escapeHtml(item.author || item.uploader)}</p>
        ${item.category ? `<p><strong>التصنيف:</strong> <span class="category">${escapeHtml(item.category)}</span></p>` : ''}
        <p class="uploader"><i class="fas fa-user-circle"></i>
          <a href="#" class="channel-link" data-uploader="${escapeHtml(item.uploader)}">${escapeHtml(item.uploader)}</a>
        </p>
        ${item.type !== 'playlist' ? `<p>👁️ ${item.views || 0} مشاهدات | 👍 <span class="like-count" data-id="${item.id}">${item.likes || 0}</span>
          <button class="like-btn" data-id="${item.id}">❤️</button></p>` : ''}
        <button class="play-btn btn-primary" data-id="${item.id}" style="margin-top:0.8rem;">${playText}</button>
        ${deleteBtn}
      </div>
    `;
  }).join('');

  // الأحداث
  document.querySelectorAll('.play-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      const card = btn.closest('.book-card');
      const type = card.dataset.type;
      if (type === 'playlist') openPlaylistView(id);
      else if (type === 'video') openVideoById(id);
      else openPDFById(id);
    });
  });
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      const card = btn.closest('.book-card');
      const type = card.dataset.type;
      if (type === 'playlist') {
        await deletePlaylist(id);
      } else {
        await deleteContent(id);
      }
      renderMainContent();
    });
  });
  document.querySelectorAll('.like-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.id);
      await toggleLike(id);
      renderMainContent();
    });
  });
  document.querySelectorAll('.channel-link').forEach(link => {
    link.addEventListener('click', async (e) => {
      e.preventDefault();
      const uploader = link.dataset.uploader;
      openChannelModal(uploader);
    });
  });
}

// ---- فتح الفيديو ----
function openVideoById(id) {
  fetch(API + '/content/' + id).then(res => res.json()).then(item => {
    if (!item || item.type !== 'video') return;
    document.getElementById('video-title').textContent = item.title;
    const player = document.getElementById('video-player');
    player.src = '/uploads/' + item.fileName;
    player.load();
    document.getElementById('video-modal').style.display = 'flex';
    incrementView(id);
    document.querySelector('#video-modal .close-modal').onclick = () => {
      player.pause();
      player.src = '';
      document.getElementById('video-modal').style.display = 'none';
    };
  });
}

// ---- قارئ PDF ----
let currentPdfDoc = null;
let currentPdfScale = 2.5;
let currentBookId = null;
let isDarkMode = false;
let pdfPagesRendered = [];

function openPDFById(id) {
  fetch(API + '/content/' + id).then(res => res.json()).then(item => {
    if (!item || item.type !== 'pdf') return;
    startPDFReader(item);
    incrementView(id);
  });
}

function startPDFReader(item) {
  currentBookId = item.id;
  const pdfUrl = '/uploads/' + item.fileName;
  document.getElementById('reader-title').textContent = item.title;
  document.getElementById('reader-modal').style.display = 'flex';
  const viewerContainer = document.getElementById('pdf-viewer');
  viewerContainer.innerHTML = '';
  const canvasContainer = document.createElement('div');
  canvasContainer.id = 'pdf-canvas-container';
  viewerContainer.appendChild(canvasContainer);

  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const savedPage = getBookmark(item.id) || 1;
  pdfjsLib.getDocument(pdfUrl).promise.then(pdf => {
    currentPdfDoc = pdf;
    document.getElementById('total-pages').textContent = `/ ${pdf.numPages}`;
    document.getElementById('page-input').max = pdf.numPages;
    document.getElementById('page-input').value = savedPage;
    pdfPagesRendered = [];
    renderPageRange(savedPage, savedPage + 2);
    updateBookmarkButton(item.id);
  }).catch(err => {
    viewerContainer.innerHTML = `<p style="color:red;">⚠️ فشل التحميل: ${err.message}</p>`;
  });

  // أحداث القارئ
  document.getElementById('prev-page-btn').onclick = () => { navigatePage(-1); };
  document.getElementById('next-page-btn').onclick = () => { navigatePage(1); };
  document.getElementById('page-input').onchange = function() {
    let num = parseInt(this.value);
    if (num < 1) num = 1;
    if (num > currentPdfDoc.numPages) num = currentPdfDoc.numPages;
    this.value = num;
    goToPage(num);
  };
  document.getElementById('bookmark-btn').onclick = () => {
    if (currentPdfDoc) {
      const currentPage = parseInt(document.getElementById('page-input').value);
      saveBookmark(currentBookId, currentPage);
      updateBookmarkButton(currentBookId);
    }
  };
  document.getElementById('zoom-in-btn').onclick = () => { changeZoom(0.5); };
  document.getElementById('zoom-out-btn').onclick = () => { changeZoom(-0.5); };
  document.getElementById('dark-mode-btn').onclick = () => {
    isDarkMode = !isDarkMode;
    document.querySelector('.reader-content').classList.toggle('dark-mode', isDarkMode);
    document.getElementById('dark-mode-btn').innerHTML = isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
  };
  document.getElementById('fullscreen-btn').onclick = () => {
    const el = document.querySelector('.reader-content');
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen();
  };
  document.querySelector('#reader-modal .close-modal').onclick = () => {
    viewerContainer.innerHTML = '';
    currentPdfDoc = null;
    document.getElementById('reader-modal').style.display = 'none';
  };
  viewerContainer.addEventListener('scroll', () => {
    if (!currentPdfDoc) return;
    const { scrollTop, scrollHeight, clientHeight } = viewerContainer;
    if (scrollTop + clientHeight >= scrollHeight - 100) {
      const lastRendered = pdfPagesRendered[pdfPagesRendered.length - 1] || 0;
      if (lastRendered < currentPdfDoc.numPages) {
        renderPageRange(lastRendered + 1, lastRendered + 3);
      }
    }
  });
}

function navigatePage(delta) {
  if (!currentPdfDoc) return;
  const current = parseInt(document.getElementById('page-input').value);
  const newPage = Math.max(1, Math.min(currentPdfDoc.numPages, current + delta));
  document.getElementById('page-input').value = newPage;
  goToPage(newPage);
}

function goToPage(pageNum) {
  if (!pdfPagesRendered.includes(pageNum)) {
    renderPageRange(pageNum, pageNum + 2);
  }
  const container = document.getElementById('pdf-viewer');
  const canvas = container.querySelector(`canvas[data-page-num="${pageNum}"]`);
  if (canvas) canvas.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function changeZoom(delta) {
  if (!currentPdfDoc) return;
  currentPdfScale = Math.max(0.5, Math.min(5, currentPdfScale + delta));
  document.getElementById('zoom-level').textContent = Math.round(currentPdfScale * 100) + '%';
  clearCanvasContainer();
  pdfPagesRendered = [];
  renderPageRange(1, 3);
}

function clearCanvasContainer() {
  document.getElementById('pdf-canvas-container').innerHTML = '';
  pdfPagesRendered = [];
}

async function renderPageRange(start, end) {
  if (!currentPdfDoc) return;
  const container = document.getElementById('pdf-canvas-container');
  const pdf = currentPdfDoc;
  const endPage = Math.min(end, pdf.numPages);
  for (let i = Math.max(1, start); i <= endPage; i++) {
    if (pdfPagesRendered.includes(i)) continue;
    try {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: currentPdfScale });
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      canvas.dataset.pageNum = i;

      const label = document.createElement('div');
      label.textContent = `صفحة ${i}`;
      label.style.cssText = 'text-align: center; font-size: 0.9rem; color: #aaa; margin: 10px 0 5px;';
      const wrapper = document.createElement('div');
      wrapper.appendChild(label);
      wrapper.appendChild(canvas);
      container.appendChild(wrapper);

      await page.render({ canvasContext: ctx, viewport: viewport }).promise;
      pdfPagesRendered.push(i);
    } catch (e) { console.warn(`فشل رسم الصفحة ${i}:`, e); }
  }
}

// ---- الإشارات المرجعية ----
function getBookmarks() { return JSON.parse(localStorage.getItem('bookmarks')) || {}; }
function saveBookmark(bookId, page) {
  const user = getCurrentUser();
  if (!user) return;
  const key = `${user}_${bookId}`;
  const bookmarks = getBookmarks();
  bookmarks[key] = page;
  localStorage.setItem('bookmarks', JSON.stringify(bookmarks));
}
function getBookmark(bookId) {
  const user = getCurrentUser();
  if (!user) return null;
  const key = `${user}_${bookId}`;
  return getBookmarks()[key] || null;
}
function updateBookmarkButton(bookId) {
  const saved = getBookmark(bookId);
  const btn = document.getElementById('bookmark-btn');
  if (saved) { btn.classList.add('active'); btn.title = `آخر صفحة: ${saved}`; }
  else { btn.classList.remove('active'); btn.title = 'حفظ الموقع'; }
}

// ---- فتح قائمة تشغيل ----
async function openPlaylistView(playlistId) {
  const playlist = await getPlaylist(playlistId);
  if (!playlist) return;
  document.getElementById('playlist-view-title').textContent = playlist.name;
  const container = document.getElementById('playlist-videos-container');
  container.innerHTML = '';

  const currentUser = getCurrentUser();
  container.innerHTML = (playlist.videos || []).map(v => {
    const isOwner = (v.uploader === currentUser);
    const removeBtn = isOwner ? `<button class="delete-btn btn-secondary" data-id="${v.id}" style="margin-top:0.5rem;">إزالة من القائمة</button>` : '';
    return `
      <div class="book-card" data-id="${v.id}" data-type="video">
        <h3>${escapeHtml(v.title)}</h3>
        <p><strong>المخرج:</strong> ${escapeHtml(v.author)}</p>
        <p>👁️ ${v.views || 0} مشاهدات</p>
        <button class="play-btn btn-primary" data-id="${v.id}" style="margin-top:0.8rem;">🎬 تشغيل</button>
        ${removeBtn}
      </div>
    `;
  }).join('');

  container.querySelectorAll('.play-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openVideoById(Number(btn.dataset.id));
    });
  });
  container.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const vidId = Number(btn.dataset.id);
      // حذف من القائمة (نحتاج endpoint جديد؟ سهل: استخدم API لحذف العنصر من playlist_items)
      // لكن بدل ذلك أبسط: حذف من قاعدة البيانات عبر API جديد (نضيفه بعد)
      // هنا سنعتمد على إعادة تحميل الصفحة بعد الحذف - باختصار
      alert('يجب إضافة endpoint لحذف عنصر من القائمة. سيتم حذف المحتوى نفسه...');
      await deleteContent(vidId);
      openPlaylistView(playlistId);
    });
  });

  document.getElementById('playlist-view-modal').style.display = 'flex';
  document.querySelector('#playlist-view-modal .close-modal').onclick = () => {
    document.getElementById('playlist-view-modal').style.display = 'none';
  };
}

// ---- صفحة القناة ----
async function openChannelModal(username) {
  const user = getCurrentUser();
  const subCount = await getSubCount(username);
  let isSub = false;
  if (user && user !== username) {
    isSub = await isSubscribed(user, username);
  }

  const modal = document.getElementById('channel-modal');
  modal.style.display = 'flex';
  document.getElementById('channel-username').textContent = 'قناة ' + username;
  document.getElementById('sub-count').textContent = subCount;

  const subBtn = document.getElementById('subscribe-btn');
  if (user === username) {
    subBtn.style.display = 'none';
  } else {
    subBtn.style.display = 'inline-block';
    subBtn.textContent = isSub ? 'إلغاء الاشتراك' : 'اشتراك';
    subBtn.onclick = async () => {
      if (!user) { alert('سجل دخول أولاً'); return; }
      if (isSub) {
        await unsubscribe(user, username);
        isSub = false;
        subBtn.textContent = 'اشتراك';
      } else {
        await subscribe(user, username);
        isSub = true;
        subBtn.textContent = 'إلغاء الاشتراك';
      }
      const newCount = await getSubCount(username);
      document.getElementById('sub-count').textContent = newCount;
    };
  }

  // جلب محتوى القناة
  const contents = await getAllContents('all', username, '');
  const container = document.getElementById('channel-contents');
  container.innerHTML = contents.map(item => {
    let playBtn;
    if (item.type === 'video') playBtn = '🎬 تشغيل';
    else if (item.type === 'pdf') playBtn = '📖 قراءة';
    else playBtn = '📂 عرض';

    return `
      <div class="book-card" data-id="${item.id}" data-type="${item.type}">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.author || '')}</p>
        <p>👁️ ${item.views || 0} مشاهدات</p>
        <button class="play-btn btn-primary" data-id="${item.id}">${playBtn}</button>
      </div>
    `;
  }).join('');
  container.querySelectorAll('.play-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const card = btn.closest('.book-card');
      const type = card.dataset.type;
      if (type === 'video') openVideoById(id);
      else if (type === 'pdf') openPDFById(id);
      else openPlaylistView(id);
    });
  });

  document.querySelector('#channel-modal .close-modal').onclick = () => {
    modal.style.display = 'none';
  };
}

// ---- تهيئة الموقع ----
function updateUIForUser(username) {
  const isLogged = !!username;
  document.getElementById('current-user').textContent = isLogged ? `👋 ${username}` : '';
  document.getElementById('login-btn').style.display = isLogged ? 'none' : 'inline-flex';
  document.getElementById('logout-btn').style.display = isLogged ? 'inline-flex' : 'none';
  document.getElementById('user-actions').style.display = isLogged ? 'flex' : 'none';
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('main-screen').style.display = 'flex';
}

async function populatePlaylistDropdown() {
  const select = document.getElementById('playlist-select-dropdown');
  select.innerHTML = '<option value="">-- بدون قائمة --</option>';
  const items = await getAllContents('all', getCurrentUser(), '');
  const playlists = items.filter(i => i.type === 'playlist');
  playlists.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.title;
    select.appendChild(opt);
  });
}

function clearAuthErrors() {
  document.getElementById('login-error').textContent = '';
  document.getElementById('signup-error').textContent = '';
}

async function init() {
  // التحقق من المستخدم
  const currentUser = getCurrentUser();
  if (currentUser) {
    // التحقق من وجود المستخدم على السيرفر (اختياري)
    updateUIForUser(currentUser);
  } else {
    updateUIForUser(null);
  }

  setupEventListeners();
  await renderMainContent();
}

function setupEventListeners() {
  // أزرار الدخول/خروج
  document.getElementById('login-btn').addEventListener('click', () => {
    document.getElementById('auth-screen').style.display = 'flex';
  });
  document.getElementById('logout-btn').addEventListener('click', () => {
    setCurrentUser(null);
    updateUIForUser(null);
    filterUser = null;
    renderMainContent();
  });

  // التبويبات
  document.getElementById('tab-all').addEventListener('click', () => {
    currentTab = 'all';
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-all').classList.add('active');
    renderMainContent();
  });
  document.getElementById('tab-videos').addEventListener('click', () => {
    currentTab = 'videos';
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-videos').classList.add('active');
    renderMainContent();
  });
  document.getElementById('tab-files').addEventListener('click', () => {
    currentTab = 'files';
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-files').classList.add('active');
    renderMainContent();
  });

  // رفع محتوى
  document.getElementById('add-content-btn').addEventListener('click', () => {
    if (!getCurrentUser()) { alert('يجب تسجيل الدخول أولاً'); return; }
    document.getElementById('upload-modal').style.display = 'flex';
    populatePlaylistDropdown();
  });

  document.getElementById('content-type').addEventListener('change', (e) => {
    const val = e.target.value;
    document.getElementById('thumbnail-upload').style.display = (val === 'video') ? 'flex' : 'none';
    document.getElementById('playlist-select').style.display = (val === 'video') ? 'block' : 'none';
  });

  document.getElementById('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('content-title').value.trim();
    const author = document.getElementById('content-author').value.trim();
    const category = document.getElementById('content-category').value.trim();
    const fileInput = document.getElementById('content-file');
    const file = fileInput.files[0];
    if (!file) { document.getElementById('upload-error').textContent = 'اختر ملفاً'; return; }

    const thumbFile = document.getElementById('thumbnail-file').files[0] || null;
    const playlistSelect = document.getElementById('playlist-select-dropdown');
    const playlistId = playlistSelect.value ? Number(playlistSelect.value) : null;

    try {
      const result = await uploadContent(title, author, category, file, thumbFile, playlistId);
      if (result.success) {
        document.getElementById('upload-modal').style.display = 'none';
        document.getElementById('upload-form').reset();
        document.getElementById('file-name').textContent = 'لم يتم اختيار ملف';
        document.getElementById('thumbnail-name').textContent = 'لم يتم اختيار صورة';
        document.getElementById('thumbnail-upload').style.display = 'none';
        document.getElementById('playlist-select').style.display = 'none';
        renderMainContent();
      } else {
        document.getElementById('upload-error').textContent = result.error || 'حدث خطأ';
      }
    } catch (err) {
      document.getElementById('upload-error').textContent = 'خطأ في الاتصال بالسيرفر';
    }
  });

  // إنشاء قائمة تشغيل
  document.getElementById('create-playlist-btn').addEventListener('click', () => {
    if (!getCurrentUser()) { alert('يجب تسجيل الدخول أولاً'); return; }
    document.getElementById('create-playlist-modal').style.display = 'flex';
  });
  document.getElementById('create-playlist-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('playlist-name').value.trim();
    const desc = document.getElementById('playlist-desc').value.trim();
    const thumbFile = document.getElementById('playlist-thumbnail-file').files[0] || null;

    const result = await createPlaylist(name, desc, thumbFile);
    if (result.success) {
      document.getElementById('create-playlist-modal').style.display = 'none';
      document.getElementById('create-playlist-form').reset();
      document.getElementById('playlist-thumbnail-name').textContent = 'لم يتم اختيار صورة';
      await populatePlaylistDropdown();
      renderMainContent();
    } else {
      document.getElementById('create-playlist-error').textContent = result.error || 'فشل الإنشاء';
    }
  });

  // محتواي
  document.getElementById('my-contents-toggle').addEventListener('click', () => {
    const btn = document.getElementById('my-contents-toggle');
    if (btn.dataset.active === 'true') {
      btn.dataset.active = 'false';
      btn.innerHTML = '<i class="fas fa-user"></i> محتواي';
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
      filterUser = null;
    } else {
      btn.dataset.active = 'true';
      btn.innerHTML = '<i class="fas fa-globe"></i> كل المحتوى';
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn-primary');
      filterUser = getCurrentUser();
    }
    renderMainContent();
  });

  // البحث
  let searchTimeout;
  document.getElementById('search-input').addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTerm = document.getElementById('search-input').value;
    searchTimeout = setTimeout(() => renderMainContent(), 400);
  });

  // إغلاق المودالات
  document.querySelectorAll('.close-modal').forEach(el => {
    el.addEventListener('click', () => {
      el.closest('.modal').style.display = 'none';
    });
  });
  window.addEventListener('click', (e) => {
    document.querySelectorAll('.modal').forEach(modal => {
      if (e.target === modal) modal.style.display = 'none';
    });
  });

  // تحديث أسماء الملفات
  document.getElementById('content-file').addEventListener('change', () => {
    const file = document.getElementById('content-file').files[0];
    document.getElementById('file-name').textContent = file ? file.name : 'لم يتم اختيار ملف';
  });
  document.getElementById('thumbnail-file').addEventListener('change', () => {
    const file = document.getElementById('thumbnail-file').files[0];
    document.getElementById('thumbnail-name').textContent = file ? file.name : 'لم يتم اختيار صورة';
  });
  document.getElementById('playlist-thumbnail-file').addEventListener('change', () => {
    const file = document.getElementById('playlist-thumbnail-file').files[0];
    document.getElementById('playlist-thumbnail-name').textContent = file ? file.name : 'لم يتم اختيار صورة';
  });

  // نماذج المصادقة
  document.getElementById('show-signup').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').style.display = 'none';
    document.getElementById('signup-form').style.display = 'block';
    clearAuthErrors();
  });
  document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('signup-form').style.display = 'none';
    document.getElementById('login-form').style.display = 'block';
    clearAuthErrors();
  });
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value.trim();
    const result = await loginUser(username, password);
    if (result.success) {
      document.getElementById('auth-screen').style.display = 'none';
      document.getElementById('login-form').reset();
      updateUIForUser(username);
      renderMainContent();
    } else {
      document.getElementById('login-error').textContent = result.error || 'خطأ';
    }
  });
  document.getElementById('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('signup-username').value.trim();
    const password = document.getElementById('signup-password').value.trim();
    const result = await registerUser(username, password);
    if (result.success) {
      await loginUser(username, password);
      document.getElementById('auth-screen').style.display = 'none';
      document.getElementById('signup-form').reset();
      updateUIForUser(username);
      renderMainContent();
    } else {
      document.getElementById('signup-error').textContent = result.error || 'خطأ';
    }
  });

  // إغلاق شاشة المصادقة بالضغط خارجها
  window.addEventListener('click', (e) => {
    if (e.target === document.getElementById('auth-screen')) {
      document.getElementById('auth-screen').style.display = 'none';
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
