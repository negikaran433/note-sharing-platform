const PROJECT_URL = 'https://bhhjojvfmborsxkazxtn.supabase.co';
const PROJECT_KEY = 'sb_publishable_TPOFwee11lDH0vFWOhbgFw_7-aTz4Z-';
const configured = !PROJECT_URL.startsWith('YOUR_') && !PROJECT_KEY.startsWith('YOUR_');
const supabaseClient = configured ? window.supabase?.createClient(PROJECT_URL, PROJECT_KEY) : null;
const byId = id => document.getElementById(id);
const state = { user: null, notes: [], authMode: 'login', pendingDelete: null };
const tabs = ['dashboard', 'browse', 'upload', 'profile'];
const titles = ['Dashboard', 'Browse Notes', 'Upload Material', 'My Profile'];

function readTheme() {
  try { return localStorage.getItem('edu_dark') === '1'; }
  catch { return false; }
}

function saveTheme(dark) {
  try { localStorage.setItem('edu_dark', dark ? '1' : '0'); }
  catch { /* Theme still works for this visit if storage is unavailable. */ }
}

function notify(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  byId('toastContainer').append(toast);
  setTimeout(() => toast.remove(), 3500);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function dateLabel(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
}

function isRecent(value) {
  const age = Date.now() - new Date(value).getTime();
  return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
}

function setAuthMode(mode) {
  state.authMode = mode;
  document.querySelector('.auth-box h2').textContent = mode === 'signup' ? 'Create your account' : 'Welcome back';
  document.querySelector('.auth-sub').textContent = mode === 'signup'
    ? 'Join NOTESY to share and discover study materials.'
    : 'Sign in to access your notes, or create an account to get started.';
  byId('authPass').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  byId('authName').required = mode === 'signup';
  document.querySelectorAll('[data-auth]').forEach(button => {
    button.classList.toggle('active', button.dataset.auth === mode);
  });
  byId('authNameWrap').style.display = mode === 'signup' ? 'block' : 'none';
  byId('authBtn').textContent = mode === 'signup' ? 'Create account' : 'Log in';
  byId('authMsg').textContent = '';
}

async function authenticate() {
  const email = byId('authEmail').value.trim();
  const password = byId('authPass').value;
  const name = byId('authName').value.trim();
  const message = byId('authMsg');
  const button = byId('authBtn');
  message.className = 'auth-msg error';
  if (!email || !password || (state.authMode === 'signup' && !name)) {
    message.textContent = 'Please fill in all the fields.';
    return;
  }
  button.disabled = true;
  message.textContent = state.authMode === 'signup' ? 'Creating your account…' : 'Signing in…';
  try {
    if (state.authMode === 'signup') {
      const { data, error } = await supabaseClient.auth.signUp({
        email, password, options: { data: { full_name: name } }
      });
      if (error) throw error;
      if (data.session) await openApp(data.session.user);
      else {
        message.className = 'auth-msg success';
        message.textContent = 'Check your email to confirm your account.';
      }
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await openApp(data.user);
    }
  } catch (error) {
    message.textContent = error.message || 'Could not sign in. Please try again.';
  } finally {
    button.disabled = false;
  }
}

function showTab(tab) {
  if (!tabs.includes(tab)) return;
  tabs.forEach((name, index) => {
    const section = byId('tab' + name[0].toUpperCase() + name.slice(1));
    section.style.display = name === tab ? '' : 'none';
    byId(['navDash', 'navBrowse', 'navUpload', 'navProfile'][index])
      .classList.toggle('active', name === tab);
  });
  byId('pageTitle').textContent = titles[tabs.indexOf(tab)];
  byId('sidebar').classList.remove('open');
  if (tab === 'browse') renderBrowse();
}

async function openApp(user) {
  state.user = user;
  const name = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Student';
  const initials = name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
  byId('loginPage').style.display = 'none';
  byId('appShell').style.display = 'block';
  for (const id of ['sidebarName', 'profileName']) byId(id).textContent = name;
  for (const id of ['sidebarEmail', 'profileEmailDisp']) byId(id).textContent = user.email || '';
  for (const id of ['sidebarAvatar', 'profileAvatar']) byId(id).textContent = initials;
  byId('profileJoined').textContent = 'Joined ' + dateLabel(user.created_at);
  byId('pageSubtitle').textContent = 'Welcome back, ' + name.split(' ')[0] + '!';
  buildUploadForm('uploadFormDash');
  buildUploadForm('uploadFormFull');
  showTab('dashboard');
  await loadNotes();
}

async function loadNotes() {
  const { data, error } = await supabaseClient.from('NOTESY').select('*')
    .order('created_at', { ascending: false });
  if (error) {
    notify('Could not load notes: ' + error.message, 'error');
    return;
  }
  state.notes = data || [];
  renderOverview();
  renderBrowse();
}

function noteCard(note) {
  const hasFile = Boolean(note.file_path);
  const own = note.user_id === state.user?.id;
  return `<div class="note-card">
    <div class="note-card-top">
      <div class="note-file-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></svg></div>
      <div class="note-meta">
        <div class="note-title">${escapeHtml(note.title)}</div>
        <div class="note-date">${dateLabel(note.created_at)}</div>
      </div>
      <span class="badge">${escapeHtml(note.subject)}</span>
    </div>
    <div class="note-desc">${escapeHtml(note.content)}</div>
    <div class="note-actions">
      ${hasFile ? `<button class="btn btn-teal btn-sm" data-download="${escapeHtml(note.id)}">Download</button>` : ''}
      ${own ? `<button class="btn btn-danger btn-sm" data-delete="${escapeHtml(note.id)}">Delete</button>` : ''}
      <span class="note-uploader">by ${escapeHtml(note.uploader_name || 'Anonymous')}</span>
    </div>
  </div>`;
}

function renderList(id, notes, emptyText) {
  byId(id).innerHTML = notes.length
    ? notes.map(noteCard).join('')
    : `<div class="empty-state"><h4>${emptyText}</h4><p>Study materials will appear here.</p></div>`;
}

function renderOverview() {
  const mine = state.notes.filter(note => note.user_id === state.user?.id);
  byId('subjectCount').textContent = new Set(state.notes.map(note => note.subject).filter(Boolean)).size;
  byId('totalNotes').textContent = state.notes.length;
  byId('myNotes').textContent = mine.length;
  byId('recentCount').textContent = state.notes.filter(note => isRecent(note.created_at)).length;
  byId('pTotalUploads').textContent = mine.length;
  byId('pTotalSubjects').textContent = new Set(mine.map(note => note.subject)).size;
  byId('pThisWeek').textContent = mine.filter(note => isRecent(note.created_at)).length;
  renderList('recentNotesList', state.notes.slice(0, 4), 'No materials yet');
  renderList('myNotesList', mine, 'No uploads yet');
  const counts = new Map();
  mine.forEach(note => counts.set(note.subject, (counts.get(note.subject) || 0) + 1));
  const max = Math.max(1, ...counts.values());
  byId('subjectBreakdown').innerHTML = [...counts].map(([subject, count]) => `
    <div class="subj-bar-row">
      <span class="subj-bar-label">${escapeHtml(subject)}</span>
      <div class="subj-bar-track"><div class="subj-bar-fill" style="width:${count / max * 100}%"></div></div>
      <span class="subj-bar-count">${count}</span>
    </div>`).join('') || '<p>No subjects yet.</p>';
}

function renderBrowse() {
  const select = byId('subjectFilter');
  const selected = select.value;
  const subjects = [...new Set(state.notes.map(note => note.subject).filter(Boolean))].sort();
  select.replaceChildren(new Option('All subjects', ''));
  subjects.forEach(subject => select.add(new Option(subject, subject)));
  select.value = subjects.includes(selected) ? selected : '';
  const query = byId('searchInput').value.trim().toLowerCase();
  const notes = state.notes.filter(note =>
    (!select.value || note.subject === select.value) &&
    (!query || [note.title, note.content].some(text => String(text || '').toLowerCase().includes(query)))
  );
  renderList('allNotesList', notes, 'No matching notes');
}

function buildUploadForm(containerId) {
  const container = byId(containerId);
  container.innerHTML = `<form class="form-grid">
    <div class="field-group"><label class="field-label" for="title_${containerId}">Title</label>
      <input id="title_${containerId}" name="title" required placeholder="e.g. Chapter 5 notes"></div>
    <div class="field-group"><label class="field-label" for="desc_${containerId}">Description</label>
      <textarea id="desc_${containerId}" name="content" required placeholder="What is in this material?"></textarea></div>
    <div class="field-group"><label class="field-label" for="subj_${containerId}">Subject</label>
      <input id="subj_${containerId}" name="subject" required placeholder="e.g. Mathematics"></div>
    <div class="field-group"><label class="field-label" for="file_${containerId}">File</label>
      <div class="file-drop"><input type="file" id="file_${containerId}" name="file" required
        accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip">
        <div class="file-drop-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7h7l2 2h9v11H3zM12 17v-5m-3 3 3-3 3 3"/></svg></div><div class="file-drop-text">Drop a file or click to browse</div>
        <div class="file-drop-hint">PDF, Word, PowerPoint, images or ZIP — max 50 MB</div>
      </div><p class="selected-file" aria-live="polite"></p></div>
    <button class="btn btn-primary" type="submit">Upload material</button>
  </form>`;
  const form = container.querySelector('form');
  const input = form.elements.file;
  input.addEventListener('change', () => {
    form.querySelector('.selected-file').textContent = input.files[0]?.name || '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    uploadMaterial(form);
  });
}

async function uploadMaterial(form) {
  const file = form.elements.file.files[0];
  if (!file || !state.user) return;
  if (file.size > 50 * 1024 * 1024) {
    notify('Please choose a file smaller than 50 MB.', 'error');
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Uploading…';
  const path = `${state.user.id}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  try {
    const bucket = supabaseClient.storage.from('NOTESY_Bucket');
    const { error: uploadError } = await bucket.upload(path, file);
    if (uploadError) throw uploadError;
    const { error } = await supabaseClient.from('NOTESY').insert({
      title: form.elements.title.value.trim(),
      content: form.elements.content.value.trim(),
      subject: form.elements.subject.value.trim(),
      file_path: path,
      user_id: state.user.id,
      uploader_name: state.user.user_metadata?.full_name || state.user.email?.split('@')[0] || 'Student'
    });
    if (error) {
      await bucket.remove([path]);
      throw error;
    }
    form.reset();
    form.querySelector('.selected-file').textContent = '';
    notify('Material uploaded successfully.', 'success');
    await loadNotes();
  } catch (error) {
    notify(error.message || 'Upload failed.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = 'Upload material';
  }
}

function openDelete(id) {
  state.pendingDelete = state.notes.find(note => String(note.id) === id && note.user_id === state.user?.id);
  if (state.pendingDelete) byId('deleteModal').classList.add('open');
}

async function downloadMaterial(id) {
  const note = state.notes.find(item => String(item.id) === id);
  if (!note?.file_path) return;
  try {
    const { data, error } = await supabaseClient.storage.from('NOTESY_Bucket')
      .createSignedUrl(note.file_path, 60, { download: true });
    if (error) throw error;
    window.location.href = data.signedUrl;
  } catch (error) {
    notify(error.message || 'Could not download the file.', 'error');
  }
}

async function confirmDelete() {
  const note = state.pendingDelete;
  if (!note || note.user_id !== state.user?.id) return;
  const button = document.querySelector('[data-action="confirm-delete"]');
  button.disabled = true;
  try {
    const { error } = await supabaseClient.from('NOTESY').delete().eq('id', note.id).eq('user_id', state.user.id);
    if (error) throw error;
    const path = note.file_path;
    if (path) {
      const { error: storageError } = await supabaseClient.storage.from('NOTESY_Bucket').remove([decodeURIComponent(path)]);
      if (storageError) notify('Note removed, but the stored file could not be deleted.', 'error');
    }
    notify('Material deleted.', 'success');
    await loadNotes();
  } catch (error) {
    notify(error.message || 'Delete failed.', 'error');
  } finally {
    button.disabled = false;
    state.pendingDelete = null;
    byId('deleteModal').classList.remove('open');
  }
}

document.addEventListener('click', async event => {
  const target = event.target.closest('[data-auth], [data-tab], [data-action], [data-delete], [data-download]');
  if (!target) return;
  if (target.dataset.auth) setAuthMode(target.dataset.auth);
  if (target.dataset.tab) showTab(target.dataset.tab);
  if (target.dataset.download) await downloadMaterial(target.dataset.download);
  if (target.dataset.delete) openDelete(target.dataset.delete);
  switch (target.dataset.action) {
    case 'auth': await authenticate(); break;
    case 'menu': byId('sidebar').classList.toggle('open'); break;
    case 'theme': {
      const dark = document.body.classList.toggle('dark');
      saveTheme(dark);
      break;
    }
    case 'logout': {
      const { error } = await supabaseClient.auth.signOut();
      if (error) notify(error.message, 'error');
      else location.reload();
      break;
    }
    case 'cancel-delete':
      state.pendingDelete = null;
      byId('deleteModal').classList.remove('open');
      break;
    case 'confirm-delete': await confirmDelete(); break;
  }
});

byId('searchInput').addEventListener('input', renderBrowse);
byId('subjectFilter').addEventListener('change', renderBrowse);
byId('authForm').addEventListener('submit', event => {
  event.preventDefault();
  authenticate();
});
document.querySelector('.sidebar-profile').addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    showTab('profile');
  }
});
if (readTheme()) document.body.classList.add('dark');

async function start() {
  if (!supabaseClient) {
    const message = byId('authMsg');
    message.className = 'auth-msg error';
    message.textContent = 'Add your Supabase project URL and publishable key in script.js, then refresh.';
    byId('authBtn').disabled = true;
    return;
  }
  byId('authMsg').textContent = '';
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) notify(error.message, 'error');
  if (data.session) await openApp(data.session.user);
  const { count } = await supabaseClient.from('NOTESY').select('*', { count: 'exact', head: true });
  byId('statTotal').textContent = count ?? '—';
}

start().catch(() => notify('Could not connect to Supabase. Check your configuration.', 'error'));
