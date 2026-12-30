import { loadGhostscriptWASM } from '@bentopdf/gs-wasm';
import JSZip from 'jszip';
import './style.css';

const GS_VERSION = '0.1.1';
const GS_BASE_URL = `https://cdn.jsdelivr.net/npm/@bentopdf/gs-wasm@${GS_VERSION}/assets/`;
const MAX_FILES = 60;

const state = {
  files: [],
  busy: false,
  loaded: false,
  gsPromise: null,
  gs: null,
};

const app = document.querySelector('#app');
app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Outline Studio 홈">
        <span class="brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2.75h8l4.5 4.5v14H6z"/><path d="M14 2.75v5h4.5M8.8 12h6.5M8.8 15.5h6.5M8.8 19h4"/></svg></span>
        <span>OUTLINE <b>STUDIO</b></span>
      </a>
      <div class="top-meta"><span class="status-dot"></span> 브라우저 로컬 처리</div>
    </header>

    <main>
      <section class="intro">
        <div class="eyebrow">PDF PREPRESS TOOL</div>
        <h1>PDF 글자 깨기</h1>
        <p class="lead">PDF 안의 글꼴을 벡터 윤곽선으로 변환해<br class="desktop-only" /> 다른 컴퓨터와 출력 환경에서도 글꼴 대체 없이 열리도록 준비합니다.</p>
      </section>

      <section class="workspace" aria-label="PDF 변환 작업">
        <div id="dropzone" class="dropzone" tabindex="0" role="button" aria-label="PDF 파일 선택 또는 끌어다 놓기">
          <div class="upload-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15.5v3A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-3"/></svg></div>
          <div class="drop-title">PDF 파일을 여기에 끌어다 놓으세요</div>
          <div class="drop-sub">또는 아래 버튼으로 파일 선택 · 여러 파일 동시 처리 가능</div>
          <button id="browseBtn" class="btn btn-primary" type="button">파일 선택</button>
          <input id="fileInput" type="file" accept="application/pdf,.pdf" multiple hidden />
          <div class="drop-foot">PDF 형식 · 최대 ${MAX_FILES}개 파일</div>
        </div>

        <div id="queuePanel" class="queue-panel hidden">
          <div class="queue-head">
            <div><h2>작업 파일</h2><span id="fileCount" class="muted">0개</span></div>
            <button id="clearBtn" class="text-btn" type="button">목록 비우기</button>
          </div>
          <div id="fileList" class="file-list"></div>
        </div>

        <div class="action-row">
          <div class="privacy-note"><span class="lock-icon">⌑</span><span><b>파일은 업로드되지 않습니다.</b><br />변환은 사용자 브라우저 안에서만 수행됩니다.</span></div>
          <button id="convertBtn" class="btn btn-dark" type="button" disabled>
            <span class="btn-icon">✧</span> 글자 깨기 시작
          </button>
        </div>

        <div id="progressPanel" class="progress-panel hidden" aria-live="polite">
          <div class="progress-top"><span id="progressLabel">변환 준비 중</span><span id="progressPct">0%</span></div>
          <div class="progress-track"><div id="progressBar" class="progress-bar"></div></div>
          <div id="progressDetail" class="progress-detail">브라우저에서 변환 엔진을 준비하고 있습니다.</div>
        </div>

        <div id="resultPanel" class="result-panel hidden">
          <div class="result-heading"><span class="success-mark">✓</span><div><h2>변환이 완료되었습니다</h2><p id="resultSummary">파일을 다운로드할 수 있습니다.</p></div></div>
          <button id="zipBtn" class="btn btn-primary zip-btn hidden" type="button">모든 결과 ZIP 다운로드</button>
          <div id="resultList" class="result-list"></div>
        </div>

        <div id="errorBox" class="error-box hidden" role="alert"></div>
      </section>

      <section class="info-grid">
        <article class="info-card"><div class="info-number">01</div><h3>글꼴을 윤곽선으로</h3><p>문자 모양을 벡터 선으로 변환해 출력 환경의 글꼴 설치 여부에 덜 의존하도록 만듭니다.</p></article>
        <article class="info-card"><div class="info-number">02</div><h3>원본은 그대로</h3><p>원본 파일은 수정하지 않습니다. 변환 결과는 별도 파일로 내려받습니다.</p></article>
        <article class="info-card"><div class="info-number">03</div><h3>일괄 처리</h3><p>여러 PDF를 한 번에 처리하고, 결과를 개별 파일 또는 ZIP으로 저장합니다.</p></article>
      </section>

      <aside class="warning"><strong>출력 전 확인</strong><span>변환 후 텍스트 선택·검색·편집은 불가능해집니다. 비트맵 글꼴은 이미지로 남을 수 있으며, 투명도·색상·문서 정보가 달라질 수 있습니다. 인쇄 전 결과물을 반드시 열어 확인하고 원본 PDF를 보관하세요.</span></aside>
    </main>

    <footer><span>OUTLINE STUDIO · INTERNAL WORKSPACE</span><a href="https://github.com/alam00000/bentopdf-gs-wasm" target="_blank" rel="noreferrer">변환 엔진 및 라이선스 정보 ↗</a></footer>
  </div>
`;

const $ = (selector) => document.querySelector(selector);
const dropzone = $('#dropzone');
const fileInput = $('#fileInput');
const fileList = $('#fileList');
const queuePanel = $('#queuePanel');
const convertBtn = $('#convertBtn');
const progressPanel = $('#progressPanel');
const resultPanel = $('#resultPanel');
const errorBox = $('#errorBox');
const resultList = $('#resultList');
const zipBtn = $('#zipBtn');

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
}

function safeName(name) {
  return name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_').trim() || 'document';
}

function setError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function resetResults() {
  resultPanel.classList.add('hidden');
  progressPanel.classList.add('hidden');
  resultList.innerHTML = '';
  zipBtn.classList.add('hidden');
  state.files.forEach((item) => { item.output = null; item.error = null; item.status = '대기 중'; });
}

function addFiles(fileCollection) {
  clearError();
  resetResults();
  const incoming = Array.from(fileCollection || []);
  const pdfs = incoming.filter((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
  if (pdfs.length !== incoming.length) setError('PDF 파일만 추가할 수 있습니다. PDF가 아닌 파일은 제외했습니다.');
  const remaining = MAX_FILES - state.files.length;
  if (remaining <= 0) {
    setError(`한 번에 최대 ${MAX_FILES}개 파일까지 추가할 수 있습니다.`);
    return;
  }
  for (const file of pdfs.slice(0, remaining)) {
    if (!state.files.some((item) => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)) {
      state.files.push({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, file, output: null, status: '대기 중', error: null });
    }
  }
  if (pdfs.length > remaining) setError(`최대 ${MAX_FILES}개 제한으로 일부 파일은 추가하지 않았습니다.`);
  renderQueue();
}

function renderQueue() {
  queuePanel.classList.toggle('hidden', state.files.length === 0);
  convertBtn.disabled = state.files.length === 0 || state.busy;
  $('#fileCount').textContent = `${state.files.length}개`;
  fileList.innerHTML = '';
  state.files.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'file-row';
    const icon = document.createElement('div');
    icon.className = 'pdf-icon';
    icon.textContent = 'PDF';
    const meta = document.createElement('div');
    meta.className = 'file-meta';
    const name = document.createElement('div');
    name.className = 'file-name';
    name.textContent = item.file.name;
    const details = document.createElement('div');
    details.className = 'file-details';
    details.textContent = `${formatBytes(item.file.size)} · ${item.status}`;
    meta.append(name, details);
    const remove = document.createElement('button');
    remove.className = 'remove-btn';
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `${item.file.name} 제거`);
    remove.disabled = state.busy;
    remove.addEventListener('click', () => {
      state.files = state.files.filter((entry) => entry.id !== item.id);
      renderQueue();
    });
    row.append(icon, meta, remove);
    fileList.append(row);
  });
}

function updateProgress(percent, label, detail) {
  $('#progressBar').style.width = `${Math.max(0, Math.min(100, percent))}%`;
  $('#progressPct').textContent = `${Math.round(percent)}%`;
  $('#progressLabel').textContent = label;
  $('#progressDetail').textContent = detail;
}

async function getGhostscript() {
  if (state.gs) return state.gs;
  if (!state.gsPromise) {
    state.gsPromise = loadGhostscriptWASM({ baseUrl: GS_BASE_URL });
  }
  state.gs = await state.gsPromise;
  if (!state.gs?.FS?.writeFile || !state.gs?.FS?.readFile || !state.gs?.callMain) {
    throw new Error('변환 엔진이 예상한 파일 시스템 인터페이스를 제공하지 않습니다. 엔진 로딩을 확인해 주세요.');
  }
  state.loaded = true;
  return state.gs;
}

function unlinkIfExists(fs, path) {
  try { fs.unlink(path); } catch { /* 파일이 없으면 무시 */ }
}

async function convertOne(item, index, total, gs) {
  const fs = gs.FS;
  const token = `${Date.now()}-${index}-${Math.floor(Math.random() * 1e6)}`;
  const inputPath = `/tmp/input-${token}.pdf`;
  const outputPath = `/tmp/outlined-${token}.pdf`;
  item.status = '변환 중';
  renderQueue();
  const sourceBytes = new Uint8Array(await item.file.arrayBuffer());
  try {
    fs.writeFile(inputPath, sourceBytes);
    const args = [
      '-dNOSAFER',
      '-dBATCH',
      '-dNOPAUSE',
      '-sDEVICE=pdfwrite',
      '-dNoOutputFonts',
      '-dCompressPages=true',
      '-dCompatibilityLevel=1.7',
      `-sOutputFile=${outputPath}`,
      inputPath,
    ];
    gs.callMain(args);
    const outputBytes = fs.readFile(outputPath);
    if (!outputBytes || outputBytes.length < 100) throw new Error('변환 결과가 비어 있거나 올바른 PDF가 아닙니다.');
    item.output = new Blob([outputBytes], { type: 'application/pdf' });
    item.outputName = `${safeName(item.file.name)}_outline.pdf`;
    item.status = '완료';
  } catch (error) {
    item.error = error;
    item.status = '오류';
    throw error;
  } finally {
    unlinkIfExists(fs, inputPath);
    unlinkIfExists(fs, outputPath);
    renderQueue();
  }
}

function renderResults() {
  resultList.innerHTML = '';
  const completed = state.files.filter((item) => item.output);
  const failed = state.files.filter((item) => item.error);
  $('#resultSummary').textContent = `${completed.length}개 완료${failed.length ? ` · ${failed.length}개 실패` : ''}`;
  zipBtn.classList.toggle('hidden', completed.length < 2);
  completed.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'result-row';
    const left = document.createElement('div');
    left.className = 'result-file';
    const icon = document.createElement('span');
    icon.className = 'result-file-icon';
    icon.textContent = 'PDF';
    const nameWrap = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'result-file-name';
    name.textContent = item.outputName;
    const size = document.createElement('div');
    size.className = 'result-file-size';
    size.textContent = formatBytes(item.output.size);
    nameWrap.append(name, size);
    left.append(icon, nameWrap);
    const download = document.createElement('button');
    download.className = 'download-btn';
    download.type = 'button';
    download.textContent = '다운로드 ↓';
    download.addEventListener('click', () => downloadBlob(item.output, item.outputName));
    row.append(left, download);
    resultList.append(row);
  });
  failed.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'result-row result-failed';
    const label = document.createElement('div');
    label.textContent = `${item.file.name} · 변환 실패`;
    const reason = document.createElement('small');
    reason.textContent = item.error?.message || '파일을 처리할 수 없습니다.';
    row.append(label, reason);
    resultList.append(row);
  });
  resultPanel.classList.remove('hidden');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function downloadZip() {
  const zip = new JSZip();
  state.files.filter((item) => item.output).forEach((item) => zip.file(item.outputName, item.output));
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, `PDF_outline_${new Date().toISOString().slice(0, 10)}.zip`);
}

async function startConversion() {
  if (state.busy || state.files.length === 0) return;
  clearError();
  resetResults();
  state.busy = true;
  convertBtn.disabled = true;
  convertBtn.innerHTML = '<span class="spinner"></span> 변환 중';
  progressPanel.classList.remove('hidden');
  updateProgress(2, '변환 엔진 준비 중', '처음 실행할 때는 브라우저가 Ghostscript WebAssembly 파일을 내려받습니다.');
  renderQueue();
  try {
    const gs = await getGhostscript();
    let completed = 0;
    for (let i = 0; i < state.files.length; i += 1) {
      const item = state.files[i];
      updateProgress((i / state.files.length) * 100, `${i + 1}/${state.files.length} 파일 변환 중`, item.file.name);
      try {
        await convertOne(item, i, state.files.length, gs);
      } catch (error) {
        console.error('PDF conversion failed:', item.file.name, error);
      }
      completed += 1;
      updateProgress((completed / state.files.length) * 100, '변환 진행 중', `${completed} / ${state.files.length}개 처리 완료`);
    }
    updateProgress(100, '작업 완료', '결과 파일을 다운로드할 수 있습니다.');
    renderResults();
  } catch (error) {
    console.error(error);
    setError(`변환 엔진을 준비하거나 실행하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. (${error?.message || '알 수 없는 오류'})`);
    updateProgress(0, '변환 실패', '브라우저 콘솔에 추가 오류 정보가 기록되었습니다.');
  } finally {
    state.busy = false;
    convertBtn.disabled = state.files.length === 0;
    convertBtn.innerHTML = '<span class="btn-icon">✧</span> 다시 변환하기';
    renderQueue();
  }
}

$('#browseBtn').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (event) => {
  addFiles(event.target.files);
  fileInput.value = '';
});
$('#clearBtn').addEventListener('click', () => {
  if (state.busy) return;
  state.files = [];
  clearError();
  resetResults();
  renderQueue();
});
convertBtn.addEventListener('click', startConversion);
zipBtn.addEventListener('click', downloadZip);

dropzone.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    fileInput.click();
  }
});
for (const eventName of ['dragenter', 'dragover']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add('dragging');
  });
}
for (const eventName of ['dragleave', 'drop']) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove('dragging');
  });
}
dropzone.addEventListener('drop', (event) => addFiles(event.dataTransfer.files));

renderQueue();
