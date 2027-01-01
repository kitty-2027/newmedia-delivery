const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const IMG_RE = /\.(jpg|jpeg|png|webp|gif|svg|bmp)$/i;
const VIDEO_RE = /\.(mp4|mov|webm)$/i;
const HTML_RE = /\.html?$/i;
const PDF_RE = /\.pdf$/i;
const asset = (url) => url;
const fileUrl = (f) => f ? (FILE_MAP[f.id] ? FILE_MAP[f.id].url : './uploads/' + encodeURIComponent(f.stored)) : '#';
const dlAttr = (f) => f ? ' download="' + esc(f.name || (FILE_MAP[f.id] || {}).name || '') + '"' : '';

let state = null;

function previewInfo(file) {
  const src = asset(fileUrl(file));
  if (IMG_RE.test(file.ext)) return { type: 'image', src, label: '点击查看大图' };
  if (VIDEO_RE.test(file.ext)) return { type: 'video', src, label: '在线播放视频' };
  if (HTML_RE.test(file.ext) || PDF_RE.test(file.ext)) return { type: 'iframe', src, label: '在线预览' };
  if (file.ext === '.zip' && file.previewEntry) return { type: 'iframe', src: asset('/preview-site/' + file.id + '/'), label: '在线预览网页包' };
  const glyph = /\.(docx?|txt|md)$/i.test(file.ext) ? '📝'
    : /\.xlsx?$/i.test(file.ext) ? '📊'
    : /\.pptx?$/i.test(file.ext) ? '📽'
    : /\.(glb|gltf|fbx|obj|dae|usdz|3ds|stl)$/i.test(file.ext) ? '🧊'
    : file.ext === '.zip' ? '📦' : '📄';
  return { type: 'doc', glyph, label: (file.ext || 'FILE').replace('.', '').toUpperCase() };
}

function renderCard(file) {
  const info = previewInfo(file);
  let preview;
  if (info.type === 'image') {
    preview = `<img src="${info.src}" alt="${esc(file.caption || file.name)}" data-img="${file.id}" loading="lazy" />`;
  } else if (info.type === 'video') {
    preview = `<video src="${info.src}" controls preload="metadata" playsinline></video>`;
  } else if (info.type === 'doc') {
    preview = `<div class="doc-icon"><span class="glyph">${info.glyph}</span><span>${esc(info.label)}</span></div>`;
  } else {
    preview = `<div class="doc-icon"><span class="glyph">${file.ext === '.zip' ? '📦' : '🌐'}</span><span>${esc(info.label)}</span></div>`;
  }
  const previewBtn = info.type === 'iframe'
    ? `<button class="btn btn-mini" data-preview="${esc(info.src)}" data-name="${esc(file.name)}" data-type="iframe">在线预览</button>`
    : info.type === 'video'
      ? `<button class="btn btn-mini" data-preview="${esc(info.src)}" data-name="${esc(file.name)}" data-type="video">放大播放</button>`
      : info.type === 'image'
        ? `<button class="btn btn-mini" data-img="${file.id}">放大预览</button>`
        : '';
  return `<article class="item">
    <div class="item-preview ${info.type === 'doc' || info.type === 'iframe' ? 'doc' : ''}">${preview}</div>
    <div class="item-meta">
      <div class="item-name" title="${esc(file.name)}">${esc(file.name)}</div>
      ${file.caption ? `<div class="item-caption">${esc(file.caption)}</div>` : ''}
      <div class="item-size">${fmtSize(file.size)}</div>
      <div class="item-actions">
        ${previewBtn}
        <a class="btn btn-mini btn-primary" href="${fileUrl(file)}"${dlAttr(file)} data-file-id="${file.id}">一键下载</a>
      </div>
    </div>
  </article>`;
}

function renderLinks(links) {
  if (!links || !links.length) return '';
  return `<div class="link-group">
    <div class="group-head"><div class="group-title"><span class="group-dot final"></span>作品链接</div><span class="group-count">${links.length} 条</span></div>
    <div class="link-list">${links.map((l) => `<a class="link-card" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">
      <span class="link-glyph">🔗</span>
      <span class="link-text"><strong>${esc(l.title)}</strong><small>${esc(l.url)}</small></span>
      <span class="link-go">打开 ↗</span>
    </a>`).join('')}</div>
  </div>`;
}

function renderGroup(title, kind, files, links) {
  const cards = files.length
    ? `<div class="grid">${files.map(renderCard).join('')}</div>`
    : `<div class="empty">尚未上传${esc(title)}</div>`;
  return `<div>
    <div class="group-head">
      <div class="group-title"><span class="group-dot ${kind === 'final' ? 'final' : ''}"></span>${esc(title)}</div>
      <span class="group-count">${files.length} 个文件</span>
    </div>
    ${cards}
    ${kind === 'final' ? renderLinks(links) : ''}
  </div>`;
}

function renderTicket() {
  const files = state.ticket || [];
  $('#ticketCount').textContent = files.length ? files.length + ' 张' : '待上传';
  $('#ticketContent').innerHTML = files.length
    ? `<div class="grid">${files.map(renderCard).join('')}</div>`
    : '<div class="empty">尚未上传抽题凭条截图（请在管理后台上传）</div>';
}

function checklistStatus(sec, item) {
  if (item.info) return { done: true, info: true, entries: [] };
  const entries = [
    ...sec.links.filter((l) => l.requirementId === item.id),
    ...sec.process.filter((f) => f.requirementId === item.id),
    ...sec.final.filter((f) => f.requirementId === item.id)
  ];
  return { done: entries.length > 0, entries };
}

function renderChecklist(sec) {
  const list = sec.checklist || [];
  if (!list.length) return '';
  const doneCount = list.filter((i) => !i.info && checklistStatus(sec, i).done).length;
  const rows = list.map((item) => {
    const st = checklistStatus(sec, item);
    if (item.info) {
      return `<div class="check-row info"><span class="check-mark">—</span><div><div class="check-label">${esc(item.label)}</div></div><span class="check-badge info">无需单独上传</span></div>`;
    }
    const actions = st.entries.map((e) => {
      if (e.url) return `<a class="btn btn-mini" href="${esc(e.url)}" target="_blank" rel="noopener">打开链接 ↗</a>`;
      return `<a class="btn btn-mini" href="${fileUrl(FILE_MAP[e.id])}"${dlAttr(FILE_MAP[e.id])}>下载成品</a>`;
    }).join('');
    return `<div class="check-row ${st.done ? 'done' : ''}">
      <span class="check-mark">${st.done ? '✓' : '☐'}</span>
      <div class="check-main">
        <div class="check-label">${esc(item.label)}</div>
        ${item.hint ? `<div class="check-hint">${esc(item.hint)}</div>` : ''}
      </div>
      <div class="check-actions">
        <span class="check-badge ${st.done ? 'ok' : ''}">${st.done ? '已挂网' : '未挂网'}</span>
        ${actions}
      </div>
    </div>`;
  }).join('');
  return `<div class="checklist-box">
    <div class="group-head">
      <div class="group-title"><span class="group-dot"></span>必交物料核对清单</div>
      <span class="group-count">已挂网 ${doneCount} / ${list.filter((i) => !i.info).length} 项</span>
    </div>
    <div class="check-list">${rows}</div>
  </div>`;
}

function render() {
  const { profile, sections } = state;
  document.title = profile.title || '个人作品交付页';
  $('#navTitle').textContent = profile.title || '个人作品交付页';
  $('#heroTitle').textContent = profile.title || '个人作品交付页';
  $('#heroSubtitle').textContent = profile.subtitle || '';
  $('#heroNote').textContent = profile.note || '';

  const info = [
    ['姓名', profile.name], ['学号', profile.studentId],
    ['班级', profile.className], ['课程', profile.course]
  ].filter(([, v]) => v);
  $('#profileList').innerHTML = info.length
    ? info.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
    : '<div><dt>提示</dt><dd>请前往管理后台填写个人信息</dd></div>';

  $('#topNav').innerHTML = `<a href="#profile">个人信息</a><a href="#ticket">抽题凭条</a>` +
    sections.map((s) => `<a href="#${esc(s.id)}">${esc(s.code || '题目 ' + s.index)}</a>`).join('');

  renderTicket();

  $('#sections').innerHTML = sections.map((sec) => `<section class="section" id="${esc(sec.id)}">
    <div class="section-head">
      <div>
        <div class="section-name">
          <span class="section-num">${sec.index}</span>
          <h2 class="section-title">${esc(sec.title || '题目 ' + sec.index)}</h2>
        </div>
        ${sec.requirement ? `<p class="section-req">${esc(sec.requirement)}</p>` : ''}
      </div>
      <a class="btn btn-sm" href="./downloads/${encodeURIComponent(sec.id)}.zip" download>打包下载本题</a>
    </div>
    <div class="section-body">
      ${renderChecklist(sec)}
      ${renderGroup('过程性截图', 'process', sec.process)}
      ${renderGroup('最终成品', 'final', sec.final, sec.links)}
    </div>
  </section>`).join('');

  state.imagePools = { ticket: (state.ticket || []).filter((f) => IMG_RE.test(f.ext)) };
  sections.forEach((sec) => {
    state.imagePools[sec.id] = [...sec.process, ...sec.final].filter((f) => IMG_RE.test(f.ext));
  });
}

// ===== 灯箱 =====
const lightbox = $('#lightbox');
let lbPool = [], lbIndex = 0;
function showLightbox(pool, id) {
  lbPool = pool;
  lbIndex = Math.max(0, pool.findIndex((f) => f.id === id));
  updateLightbox();
  lightbox.hidden = false;
}
function updateLightbox() {
  const f = lbPool[lbIndex];
  if (!f) return;
  $('#lbImg').src = asset(fileUrl(f));
  $('#lbCaption').textContent = (f.caption ? f.caption + ' · ' : '') + f.name;
  $('#lbDownload').href = fileUrl(f); $('#lbDownload').setAttribute('download', f.name || '');
}
$('#lbClose').onclick = () => { lightbox.hidden = true; };
$('#lbPrev').onclick = () => { lbIndex = (lbIndex - 1 + lbPool.length) % lbPool.length; updateLightbox(); };
$('#lbNext').onclick = () => { lbIndex = (lbIndex + 1) % lbPool.length; updateLightbox(); };
lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.hidden = true; });
document.addEventListener('keydown', (e) => {
  if (lightbox.hidden) return;
  if (e.key === 'Escape') lightbox.hidden = true;
  if (e.key === 'ArrowLeft') $('#lbPrev').click();
  if (e.key === 'ArrowRight') $('#lbNext').click();
});

// ===== 网页 / PDF / 视频预览 =====
const pm = $('#previewModal');
function openPreview(src, name, fileId, type) {
  $('#pmTitle').textContent = name;
  $('#pmOpen').href = src;
  $('#pmDownload').href = fileUrl(FILE_MAP[fileId]); $('#pmDownload').setAttribute('download', (FILE_MAP[fileId] || {}).name || '');
  const frame = $('#pmFrame'), video = $('#pmVideo');
  if (type === 'video') {
    frame.hidden = true; frame.src = 'about:blank';
    video.hidden = false; video.src = src; video.play().catch(() => {});
  } else {
    video.hidden = true; video.pause(); video.removeAttribute('src');
    frame.hidden = false; frame.src = src;
  }
  pm.hidden = false;
}
$('#pmClose').onclick = () => {
  pm.hidden = true;
  $('#pmFrame').src = 'about:blank';
  const video = $('#pmVideo'); video.pause(); video.removeAttribute('src');
};
pm.addEventListener('click', (e) => { if (e.target === pm) $('#pmClose').click(); });

document.addEventListener('click', (e) => {
  const imgBtn = e.target.closest('[data-img]');
  if (imgBtn) {
    const sec = imgBtn.closest('.section') || $('#ticket');
    const pool = state.imagePools[sec.id] || [];
    showLightbox(pool, imgBtn.dataset.img);
    return;
  }
  const pvBtn = e.target.closest('[data-preview]');
  if (pvBtn) {
    const card = pvBtn.closest('.item');
    const dl = card.querySelector('a[data-file-id]');
    openPreview(pvBtn.dataset.preview, pvBtn.dataset.name, dl ? dl.dataset.fileId : '', pvBtn.dataset.type);
  }
});

state = window.SITE_DATA; render();
