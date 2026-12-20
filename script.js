import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

/* ── CONFIG ── */
const SB_URL  = "https://szvtxjvljqwphceivzmo.supabase.co";
const SB_KEY  = "sb_publishable_OBtqjItEQW2DSiu6Rj9HIQ_khTtnpd1";
const supabase = createClient(SB_URL, SB_KEY);

/* ── STATE ── */
let currentUser   = null;
let allNotes      = [];
let pendingDelete = null;
let authMode      = 'login';

/* ── HELPERS ── */
const $ = id => document.getElementById(id);
const SUBJECT_EMOJI = { OC:'🔬', SP:'🗣️', ECO:'📊', BK:'📖', IT:'💻' };
const FILE_ICON = url => {
  if (!url) return '📄';
  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  if (['pdf'].includes(ext)) return '📕';
  if (['doc','docx'].includes(ext)) return '📝';
  if (['ppt','pptx'].includes(ext)) return '📊';
  if (['jpg','jpeg','png','gif','webp'].includes(ext)) return '🖼️';
  if (['zip','rar'].includes(ext)) return '📦';
  return '📄';
};
const fmtDate = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
};
const initials = str => {
  if (!str) return '?';
  return str.split(' ').map(w=>w[0]||'').join('').toUpperCase().slice(0,2) || '?';
};
const isThisWeek = iso => {
  const d = new Date(iso), now = new Date();
  return (now - d) < 7*24*60*60*1000;
};
window.uploadNote = async (cid) => {
  const title   = $(`title_${cid}`)?.value.trim();
  const content = $(`desc_${cid}`)?.value.trim();
  const subj    = $(`subj_${cid}`)?.value;
  const file    = $(`file_${cid}`)?.files[0];
  const btn     = $(`upbtn_${cid}`);

  if (!title || !content || !file) {
    showToast('Please fill in all fields and choose a file.', 'error');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Uploading…';

  const prog = $(`prog_${cid}`), bar = $(`progbar_${cid}`);
  prog.classList.add('visible');

  let pct = 0;
  const interval = setInterval(() => {
    pct = Math.min(pct + 3, 85);
    bar.style.width = pct + '%';
  }, 80);

  const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;

  // ✅ FIXED BUCKET NAME HERE
  const { error: upErr } = await supabase.storage
    .from('NOTESY_Bucket')
    .upload(fileName, file);

  if (upErr) {
    clearInterval(interval);
    showToast(upErr.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Upload material';
    prog.classList.remove('visible');
    return;
  }

  // ✅ FIXED BUCKET NAME HERE
  const { data: urlData } = supabase.storage
    .from('NOTESY_Bucket')
    .getPublicUrl(fileName);

  const name = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];

  const { error: dbErr } = await supabase.from('NOTESY').insert([{
    title,
    content,
    subject: subj,
    file_url: urlData.publicUrl,
    user_id: currentUser.id,
    uploader_name: name
  }]);

  clearInterval(interval);
  bar.style.width = '100%';

  if (dbErr) {
    showToast(dbErr.message, 'error');
  } else {
    showToast('Material uploaded successfully! 🎉', 'success');

    $(`title_${cid}`).value = '';
    $(`desc_${cid}`).value  = '';
    $(`file_${cid}`).value  = '';
    $(`fsel_${cid}`).classList.remove('visible');

    await loadNotes();
  }

  setTimeout(() => {
    prog.classList.remove('visible');
    bar.style.width = '0%';
  }, 600);

  btn.disabled = false;
  btn.textContent = 'Upload material';
};
/* ── TOAST ── */
window.showToast = (msg, type='info') => {
  const tc = $('toastContainer');
  const t  = document.createElement('div');
  t.className = `toast ${type}`;
  const icons = { success:'✅', error:'❌', info:'ℹ️' };
  t.innerHTML = `<span>${icons[type]||'ℹ️'}</span><span>${msg}</span>`;
  tc.appendChild(t);
  setTimeout(()=>{ t.style.animation='toastOut 0.3s ease forwards'; setTimeout(()=>t.remove(),300); }, 3000);
};

/* ── AUTH TABS ── */
window.switchAuthTab = mode => {
  authMode = mode;
  document.querySelectorAll('.auth-tab').forEach((el,i)=>el.classList.toggle('active', (mode==='login'&&i===0)||(mode==='signup'&&i===1)));
  $('authBtn').textContent = mode === 'login' ? 'Log in' : 'Create account';
  $('authNameWrap').style.display = mode === 'signup' ? 'block' : 'none';
  $('authMsg').textContent = '';
};

/* ── HANDLE AUTH ── */
window.handleAuth = async () => {
  const email = $('authEmail').value.trim();
  const pass  = $('authPass').value;
  const name  = $('authName')?.value.trim() || '';
  const msg   = $('authMsg');

  if (!email || !pass) { msg.className='auth-msg error'; msg.textContent='Please enter email and password.'; return; }

  if (authMode === 'signup') {
    const { error } = await supabase.auth.signUp({
      email, password: pass,
      options: { data: { full_name: name } }
    });
    if (error) { msg.className='auth-msg error'; msg.textContent = error.message; }
    else        { msg.className='auth-msg success'; msg.textContent = '✅ Check your email to confirm!'; }
  } else {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
    if (error) { msg.className='auth-msg error'; msg.textContent = error.message; }
    else        { await initApp(data.user); }
  }
};

/* ── LOGOUT ── */
window.handleLogout = async () => {
  await supabase.auth.signOut();
  location.reload();
};

/* ── DARK MODE ── */
window.toggleDark = () => {
  document.body.classList.toggle('dark');
  localStorage.setItem('edu_dark', document.body.classList.contains('dark') ? '1' : '0');
};

/* ── INIT ── */
async function initApp(user) {
  currentUser = user;
  $('loginPage').style.display  = 'none';
  $('appShell').style.display   = 'block';

  // sidebar profile
  const name  = user.user_metadata?.full_name || user.email.split('@')[0];
  const avLet = initials(name);
  $('sidebarAvatar').textContent  = avLet;
  $('sidebarName').textContent    = name;
  $('sidebarEmail').textContent   = user.email;
  $('profileAvatar').textContent  = avLet;
  $('profileName').textContent    = name;
  $('profileEmailDisp').textContent = user.email;
  $('profileJoined').textContent  = 'Joined ' + fmtDate(user.created_at);
  $('pageSubtitle').textContent   = `Good day, ${name.split(' ')[0]}!`;

  // dark mode
  if (localStorage.getItem('edu_dark') === '1') document.body.classList.add('dark');

  // render upload forms
  buildUploadForm('uploadFormDash');
  buildUploadForm('uploadFormFull');

  await loadNotes();
  renderDashboard();
  renderProfile();
}

/* ── CHECK SESSION ── */
(async () => {
  const { data } = await supabase.auth.getSession();
  if (data.session) await initApp(data.session.user);

  // show login stat
  const { count } = await supabase.from('NOTESY').select('*', { count:'exact', head:true });
  const el = $('statTotal');
  if (el) el.textContent = count ?? '—';
})();

/* ── LOAD NOTES ── */
async function loadNotes() {
  const { data, error } = await supabase
  .from('NOTESY')
  .select('*');
  if (error) { showToast('Failed to load notes.', 'error'); return; }
  allNotes = data || [];
  updateStats();
  renderDashboard();
  renderProfile();
  if ($('tabBrowse').style.display !== 'none') filterAndRender();
}

/* ── STATS ── */
function updateStats() {
  $('totalNotes').textContent  = allNotes.length;
  const mine = allNotes.filter(n => n.user_id === currentUser?.id);
  $('myNotes').textContent     = mine.length;
  $('recentCount').textContent = allNotes.filter(n => isThisWeek(n.created_at)).length;
  $('pTotalUploads').textContent = mine.length;
  $('pTotalSubjects').textContent = [...new Set(mine.map(n=>n.subject))].length;
  $('pThisWeek').textContent   = mine.filter(n=>isThisWeek(n.created_at)).length;
}

/* ── RENDER NOTE CARD ── */
function noteCard(n, showDelete = false) {
  const isOwner = currentUser && n.user_id === currentUser.id;
  const deleteBtnHtml = (showDelete || isOwner)
? `<button class="btn btn-danger btn-sm" onclick="window.openDeleteModal('${n.id}','${(n.file_url||'').replace(/'/g,"\\'")}')">🗑 Delete</button>`    : '';
  return `
    <div class="note-card" id="note-${n.id}">
      <div class="note-card-top">
        <div class="note-file-icon">${FILE_ICON(n.file_url)}</div>
        <div class="note-meta">
          <div class="note-title">${n.title}</div>
          <div class="note-date">${fmtDate(n.created_at)}</div>
        </div>
        <span class="badge badge-${n.subject}">${SUBJECT_EMOJI[n.subject]||''} ${n.subject}</span>
      </div>
      <div class="note-desc">${n.content}</div>
      <div class="note-actions">
        ${n.file_url ? `<a href="${n.file_url}" target="_blank" class="btn btn-teal btn-sm">📥 Download</a>` : ''}
        ${deleteBtnHtml}
        <span class="note-uploader">by ${n.uploader_name || 'Anonymous'}</span>
      </div>
    </div>`;
}

/* ── RENDER DASHBOARD ── */
function renderDashboard() {
  const container = $('recentNotesList');
  if (!container) return;
  const recent = allNotes.slice(0, 4);
  if (!recent.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><h4>No materials yet</h4><p>Be the first to upload!</p></div>`;
  } else {
    container.innerHTML = recent.map(n => noteCard(n)).join('');
  }
}

/* ── RENDER PROFILE ── */
function renderProfile() {
  const mine = allNotes.filter(n => n.user_id === currentUser?.id);
  const myList = $('myNotesList');
  if (!myList) return;
  if (!mine.length) {
    myList.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><h4>No uploads yet</h4><p>Start sharing study materials!</p></div>`;
  } else {
    myList.innerHTML = mine.map(n => noteCard(n, true)).join('');
  }

  // breakdown bars
  const breakdown = $('subjectBreakdown');
  if (!breakdown) return;
  const subjects = ['OC','SP','ECO','BK','IT'];
  const max = Math.max(...subjects.map(s => mine.filter(n=>n.subject===s).length), 1);
  breakdown.innerHTML = subjects.map(s => {
    const cnt = mine.filter(n=>n.subject===s).length;
    const pct = Math.round((cnt/max)*100);
    return `<div class="subj-bar-row">
      <span class="subj-bar-label">${s}</span>
      <div class="subj-bar-track"><div class="subj-bar-fill" style="width:${pct}%"></div></div>
      <span class="subj-bar-count">${cnt}</span>
    </div>`;
  }).join('');
  updateStats();
}

/* ── BROWSE / FILTER ── */
window.filterAndRender = () => {
  const q    = $('searchInput')?.value.toLowerCase() || '';
  const subj = $('subjectFilter')?.value || '';
  const list = $('allNotesList');
  if (!list) return;
  let filtered = allNotes;
  if (subj) filtered = filtered.filter(n => n.subject === subj);
  if (q)    filtered = filtered.filter(n =>
    n.title?.toLowerCase().includes(q) || n.content?.toLowerCase().includes(q)
  );
  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><h4>No results</h4><p>Try a different search or subject filter.</p></div>`;
  } else {
    list.innerHTML = filtered.map(n => noteCard(n)).join('');
  }
};

/* ── BUILD UPLOAD FORM ── */
function buildUploadForm(containerId) {
  const c = $(containerId);
  if (!c) return;
  c.innerHTML = `
    <div class="form-grid">
      <div class="field-group">
        <label class="field-label">Title</label>
        <input type="text" id="title_${containerId}" placeholder="e.g. Chapter 5 – Cell Biology">
      </div>
      <div class="field-group">
        <label class="field-label">Description</label>
        <textarea id="desc_${containerId}" placeholder="Brief summary of what's inside…"></textarea>
      </div>
      <div class="field-group">
        <label class="field-label">Subject</label>
        <input
          type="text"
          id="subj_${containerId}"
          placeholder="Enter subject name (e.g. Mathematics, Physics, Chemistry)"
        >
      </div>
      <div class="field-group">
        <label class="field-label">File</label>
        <div class="file-drop" id="drop_${containerId}">
          <input type="file" id="file_${containerId}" accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.zip">
          <div class="file-drop-icon">📂</div>
          <div class="file-drop-text">Drop file here or click to browse</div>
          <div class="file-drop-hint">PDF, Word, PowerPoint, images — max 50 MB</div>
        </div>
        <div class="file-selected" id="fsel_${containerId}">
          <span>📎</span>
          <span class="file-selected-name" id="fsname_${containerId}"></span>
          <button class="btn btn-ghost btn-sm" onclick="clearFile('${containerId}')">✕</button>
        </div>
      </div>
      <div class="progress-bar-wrap" id="prog_${containerId}">
        <div class="progress-bar" id="progbar_${containerId}"></div>
      </div>
      <button class="btn btn-primary" id="upbtn_${containerId}" onclick="uploadNote('${containerId}')">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        Upload material
      </button>
    </div>`;

  // file input listener
  $(`file_${containerId}`)?.addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) {
      $(`fsname_${containerId}`).textContent = f.name;
      $(`fsel_${containerId}`).classList.add('visible');
    }
  });

  // drag/drop visual
  const drop = $(`drop_${containerId}`);
  drop?.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag-over'); });
  drop?.addEventListener('dragleave', ()=> drop.classList.remove('drag-over'));
  drop?.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag-over'); });
}

window.clearFile = cid => {
  $(`file_${cid}`).value = '';
  $(`fsel_${cid}`).classList.remove('visible');
};

/* ── UPLOAD NOTE ── */
window.uploadNote = async (cid) => {
  const title   = $(`title_${cid}`)?.value.trim();
  const content = $(`desc_${cid}`)?.value.trim();
  const subj    = $(`subj_${cid}`)?.value;
  const file    = $(`file_${cid}`)?.files[0];
  const btn     = $(`upbtn_${cid}`);

  if (!title || !content || !file) { showToast('Please fill in all fields and choose a file.', 'error'); return; }

  btn.disabled = true;
  btn.textContent = 'Uploading…';
  const prog = $(`prog_${cid}`), bar = $(`progbar_${cid}`);
  prog.classList.add('visible');

  // animate bar
  let pct = 0;
  const interval = setInterval(()=>{ pct = Math.min(pct+3, 85); bar.style.width=pct+'%'; }, 80);

  const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;

  const { error: upErr } = await supabase.storage.from('NOTESY_Bucket').upload(fileName, file);
  if (upErr) {
    clearInterval(interval);
    showToast(upErr.message, 'error');
    btn.disabled = false; btn.textContent = 'Upload material';
    prog.classList.remove('visible');
    return;
  }
const { data: urlData } = supabase.storage
  .from('NOTESY_Bucket')
  .getPublicUrl(fileName);

const name = currentUser.user_metadata?.full_name ||
             currentUser.email.split('@')[0];

const { error: dbErr } = await supabase
  .from('NOTESY')
  .insert([{
    title,
    content,
    subject: subj,
    file_url: urlData.publicUrl,
    user_id: currentUser.id,
    uploader_name: name
  }]);

if (dbErr) {
  console.error(dbErr);
  showToast(dbErr.message, 'error');
  return;
}
  clearInterval(interval);
  bar.style.width = '100%';

  if (dbErr) {
    showToast(dbErr.message, 'error');
  } else {
    showToast('Material uploaded successfully! 🎉', 'success');
    // reset form
    $(`title_${cid}`).value = '';
    $(`desc_${cid}`).value  = '';
    $(`file_${cid}`).value  = '';
    $(`fsel_${cid}`).classList.remove('visible');
    await loadNotes();
  }

  setTimeout(()=>{ prog.classList.remove('visible'); bar.style.width='0%'; }, 600);
  btn.disabled = false; btn.textContent = 'Upload material';
  // rebuild so button text renders properly
  btn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Upload material`;
};
window.openDeleteModal = (id, url) => {
  pendingDelete = { id, url };
  $('deleteModal').classList.add('open');
};

window.closeDeleteModal = () => {
  pendingDelete = null;
  $('deleteModal').classList.remove('open');
};
window.confirmDelete = async () => {
  alert("confirmDelete is running");

  if (!pendingDelete) {
    alert("pendingDelete is null");
    return;
  }

  alert("ID: " + pendingDelete.id);

  const { id, url } = pendingDelete;
  closeDeleteModal();

  try {
    // Remove file from Storage
    if (url) {
      const path = url.split('/NOTESY_Bucket/')[1]?.split('?')[0];

      if (path) {
        const { error: storageError } = await supabase.storage
          .from('NOTESY_Bucket')
          .remove([path]);

        if (storageError) {
          console.error('Storage delete error:', storageError);
        }
      }
    }

    // Remove row from database
    const result = await supabase
  .from('NOTESY')
  .delete()
  .eq('id', id);

console.log('DELETE RESULT:', result);

const error = result.error;

    if (error) {
      console.error('Database delete error:', error);
      showToast('Delete failed: ' + error.message, 'error');
      return;
    }

    // Animate out
    const el = $(`note-${id}`);
    if (el) {
      el.style.transition = 'all 0.3s';
      el.style.opacity = '0';
      el.style.height = '0';
      el.style.padding = '0';
      el.style.margin = '0';

      setTimeout(() => el.remove(), 300);
    }

    showToast('Material deleted.', 'success');

    await loadNotes();

  } catch (err) {
    console.error(err);
    showToast('Delete failed.', 'error');
  }
};
/* ── TABS ── */
const TABS = ['Dashboard','Browse','Upload','Profile'];
window.showTab = tab => {
  // hide all
  $('tabDashboard').style.display = tab==='dashboard' ? '' : 'none';
  $('tabBrowse').style.display    = tab==='browse'    ? '' : 'none';
  $('tabUpload').style.display    = tab==='upload'    ? '' : 'none';
  $('tabProfile').style.display   = tab==='profile'   ? '' : 'none';

  // nav active
  ['navDash','navBrowse','navUpload','navProfile'].forEach((id,i) => {
    const tabs = ['dashboard','browse','upload','profile'];
    $(id).classList.toggle('active', tabs[i]===tab);
  });

  // topbar text
  const titles = { dashboard:'Dashboard', browse:'Browse Notes', upload:'Upload Material', profile:'My Profile' };
  $('pageTitle').textContent = titles[tab] || '';

  if (tab==='browse') filterAndRender();
  if (tab==='profile') renderProfile();

  // close mobile sidebar
  $('sidebar').classList.remove('open');
};s
