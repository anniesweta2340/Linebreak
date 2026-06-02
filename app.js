/* ============================================================
   LINEBREAK — app.js
   Poetry critique app powered by OpenAI-compatible APIs
   ============================================================ */

'use strict';

// ----- Storage keys -----
const KEY = {
  apiKey:  'linebreak_api_key',
  model:   'linebreak_model',
  baseUrl: 'linebreak_base_url',
};

// ----- DOM helpers -----
const el = id => document.getElementById(id);

const DOM = {
  // Views
  inputView:    el('input-view'),
  loadingView:  el('loading-view'),
  resultsView:  el('results-view'),

  // Input
  poemInput:    el('poem-input'),
  wordCount:    el('word-count'),
  lineCount:    el('line-count'),
  analyseBtn:   el('analyse-btn'),
  noKeyWarning: el('no-key-warning'),
  loadingText:  el('loading-text'),

  // Results
  titleGuess:          el('title-guess'),
  genreGuess:          el('genre-guess'),
  overallScoreDisplay: el('overall-score-display'),
  scoreRingFill:       el('score-ring-fill'),
  subscoresGrid:       el('subscores-grid'),
  analysisText:        el('analysis-text'),
  strengthsList:       el('strengths-list'),
  considerationsList:  el('considerations-list'),
  kindredGrid:         el('kindred-grid'),

  // Settings
  settingsModal:        el('settings-modal'),
  apiKeyInput:          el('api-key-input'),
  modelSelect:          el('model-select'),
  baseUrlInput:         el('base-url-input'),
  saveSettingsBtn:      el('save-settings'),
  saveLabel:            el('save-label'),
  toggleKeyVisibility:  el('toggle-key-visibility'),

  // Error
  errorToast:   el('error-toast'),
  errorMessage: el('error-message'),
};

// ----- Loading messages -----
const LOADING_LINES = [
  'Reading your verse…',
  'Weighing each syllable…',
  'Consulting the muses…',
  'Deliberating on your diction…',
  'Considering the breaks and the breath…',
  'Listening for the music…',
];
let loadingInterval = null;

// =====================================================
// VIEW MANAGEMENT
// =====================================================

function showView(name) {
  DOM.inputView.hidden   = name !== 'input';
  DOM.loadingView.hidden = name !== 'loading';
  DOM.resultsView.hidden = name !== 'results';

  if (name === 'loading') {
    startLoadingMessages();
  } else {
    stopLoadingMessages();
  }

  if (name === 'results') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function startLoadingMessages() {
  let i = 0;
  DOM.loadingText.textContent = LOADING_LINES[0];
  loadingInterval = setInterval(() => {
    i = (i + 1) % LOADING_LINES.length;
    DOM.loadingText.textContent = LOADING_LINES[i];
  }, 2800);
}

function stopLoadingMessages() {
  if (loadingInterval) {
    clearInterval(loadingInterval);
    loadingInterval = null;
  }
}

// =====================================================
// SETTINGS
// =====================================================

function openSettings() {
  DOM.apiKeyInput.value  = localStorage.getItem(KEY.apiKey)  || '';
  DOM.modelSelect.value  = localStorage.getItem(KEY.model)   || 'gpt-4o';
  DOM.baseUrlInput.value = localStorage.getItem(KEY.baseUrl) || '';
  DOM.settingsModal.hidden = false;
  DOM.apiKeyInput.focus();
}

function closeSettings() {
  DOM.settingsModal.hidden = true;
}

function saveSettings() {
  const trimKey = DOM.apiKeyInput.value.trim();
  const trimUrl = DOM.baseUrlInput.value.trim();

  localStorage.setItem(KEY.apiKey,  trimKey);
  localStorage.setItem(KEY.model,   DOM.modelSelect.value);
  localStorage.setItem(KEY.baseUrl, trimUrl);

  // Brief "Saved ✓" feedback
  DOM.saveLabel.textContent = 'Saved ✓';
  DOM.saveSettingsBtn.classList.add('saved');
  setTimeout(() => {
    DOM.saveLabel.textContent = 'Save Settings';
    DOM.saveSettingsBtn.classList.remove('saved');
    closeSettings();
  }, 900);

  refreshKeyWarning();
}

function refreshKeyWarning() {
  const hasKey = !!localStorage.getItem(KEY.apiKey);
  DOM.noKeyWarning.hidden = hasKey;
}

// Toggle API key field visibility
let keyVisible = false;
DOM.toggleKeyVisibility.addEventListener('click', () => {
  keyVisible = !keyVisible;
  DOM.apiKeyInput.type = keyVisible ? 'text' : 'password';
  const svg = DOM.toggleKeyVisibility.querySelector('svg');
  svg.innerHTML = keyVisible
    ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'
    : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
});

// =====================================================
// POEM METADATA
// =====================================================

DOM.poemInput.addEventListener('input', updateMeta);

function updateMeta() {
  const text  = DOM.poemInput.value;
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  const lines = text.trim() === ''
    ? 0
    : text.split('\n').filter(l => l.trim() !== '').length;

  DOM.wordCount.textContent = `${words} word${words !== 1 ? 's' : ''}`;
  DOM.lineCount.textContent = `${lines} line${lines !== 1 ? 's' : ''}`;

  // Enable button only when there's meaningful content
  DOM.analyseBtn.disabled = text.trim().length < 10;
}

// =====================================================
// PROMPT & API CALL
// =====================================================

function buildSystemPrompt() {
  return `You are a literary critic and poetry workshop facilitator with the sensibility of a literary magazine editor. Your analyses are specific, honest, and literary. You reference actual images, line breaks, and word choices from the poem under analysis. You are constructive but never sycophantic. Hollow praise is worse than useful criticism.`;
}

function buildUserPrompt(poem) {
  return `Analyse the following poem. Return a single valid JSON object with no markdown code fences, no surrounding text — just the raw JSON. Use this exact structure:

{
  "titleGuess": "a poetic title you would give this work if it were untitled",
  "genreGuess": "the genre, style, or form (e.g. 'Free Verse Elegy', 'Confessional Lyric', 'Imagist Meditation', 'Sonnetic Fragment')",
  "overallScore": <number 1.0–10.0, one decimal place>,
  "scores": {
    "diction": <integer 1–10>,
    "flow": <integer 1–10>,
    "intentionality": <integer 1–10>,
    "mood": <integer 1–10>
  },
  "analysis": "3–5 sentences. Be specific to this poem's actual lines, images, and word choices. Honest about weaknesses. No generic praise.",
  "strengths": ["specific strength referencing the poem", "another specific strength", "a third"],
  "considerations": ["a specific suggestion for improvement", "another consideration", "a third"],
  "kindredVoices": [
    {"poet": "Full Name", "reason": "1–2 sentences on the specific stylistic or thematic connection."},
    {"poet": "Full Name", "reason": "…"},
    {"poet": "Full Name", "reason": "…"}
  ]
}

Poem:
${poem}`;
}

async function fetchAnalysis(poem) {
  const apiKey  = localStorage.getItem(KEY.apiKey);
  const model   = localStorage.getItem(KEY.model)   || 'gpt-4o';
  const rawBase = localStorage.getItem(KEY.baseUrl)  || '';
  const baseUrl = rawBase ? rawBase.replace(/\/+$/, '') : 'https://api.openai.com/v1';

  // Only pass response_format for known OpenAI endpoints (not all providers support it)
  const isOpenAI = !rawBase || rawBase.includes('openai.com');

  const body = {
    model,
    messages: [
      { role: 'system', content: buildSystemPrompt() },
      { role: 'user',   content: buildUserPrompt(poem) },
    ],
    temperature: 0.72,
    max_tokens:  1400,
  };

  if (isOpenAI) {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let errMsg = `API error ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch (_) { /* ignore parse error */ }
    throw new Error(errMsg);
  }

  const data = await response.json();
  const raw  = data?.choices?.[0]?.message?.content;
  if (!raw) throw new Error('The API returned an empty response. Please try again.');

  return parseJSON(raw);
}

function parseJSON(raw) {
  // Direct parse first
  try { return JSON.parse(raw); } catch (_) { /* fall through */ }

  // Extract JSON object from surrounding text (some models add markdown fences)
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch (_) { /* fall through */ }
  }

  throw new Error('Could not parse the response as JSON. The model may have returned unexpected formatting. Try again.');
}

// =====================================================
// ANALYSE HANDLER
// =====================================================

async function handleAnalyse() {
  const poem = DOM.poemInput.value.trim();

  if (!poem || poem.split(/\s+/).length < 3) {
    showError('Please enter a poem with at least a few words before analysing.');
    return;
  }

  const apiKey = localStorage.getItem(KEY.apiKey);
  if (!apiKey) {
    showError('No API key found — please add one in Settings before analysing.');
    openSettings();
    return;
  }

  showView('loading');

  try {
    const result = await fetchAnalysis(poem);
    renderResults(result);
    showView('results');
  } catch (err) {
    showView('input');
    showError(err.message || 'Something went wrong. Please try again.');
  }
}

// =====================================================
// RENDER RESULTS
// =====================================================

const SCORE_DEFS = [
  { key: 'diction',        label: 'Diction'       },
  { key: 'flow',           label: 'Flow'          },
  { key: 'intentionality', label: 'Intentionality'},
  { key: 'mood',           label: 'Mood'          },
];

// Circumference for r=50: 2π×50 ≈ 314.159
const CIRC = 2 * Math.PI * 50;

function renderResults(data) {
  // Title & genre
  DOM.titleGuess.textContent = sanitize(data.titleGuess || 'Untitled');
  DOM.genreGuess.textContent = sanitize(data.genreGuess || '');

  // Overall score ring
  const overall = parseFloat(data.overallScore) || 0;
  DOM.overallScoreDisplay.textContent = overall.toFixed(1);
  // Animate ring on next frame so transition fires
  requestAnimationFrame(() => {
    const offset = CIRC - (Math.min(overall, 10) / 10) * CIRC;
    DOM.scoreRingFill.style.strokeDashoffset = offset;
  });

  // Sub-score cards
  DOM.subscoresGrid.innerHTML = '';
  SCORE_DEFS.forEach(({ key, label }) => {
    const score = Math.min(10, Math.max(0, parseInt(data.scores?.[key]) || 0));
    const card  = document.createElement('div');
    card.className = 'subscore-card';
    card.innerHTML = `
      <p class="subscore-label">${sanitize(label)}</p>
      <p class="subscore-value">${score}<sup>/10</sup></p>
      <div class="score-bar" role="progressbar" aria-valuenow="${score}" aria-valuemin="0" aria-valuemax="10" aria-label="${label} score">
        <div class="score-bar-fill" data-target="${score * 10}%"></div>
      </div>
    `;
    DOM.subscoresGrid.appendChild(card);
  });

  // Animate score bars after render
  requestAnimationFrame(() => {
    document.querySelectorAll('.score-bar-fill').forEach(bar => {
      bar.style.width = bar.dataset.target;
    });
  });

  // Analysis
  DOM.analysisText.textContent = data.analysis || '';

  // Strengths
  renderList(DOM.strengthsList, data.strengths);

  // Considerations
  renderList(DOM.considerationsList, data.considerations);

  // Kindred Voices
  DOM.kindredGrid.innerHTML = '';
  (data.kindredVoices || []).forEach(voice => {
    const card = document.createElement('div');
    card.className = 'kindred-card';
    card.innerHTML = `
      <p class="kindred-poet">${sanitize(voice.poet || '')}</p>
      <p class="kindred-reason">${sanitize(voice.reason || '')}</p>
    `;
    DOM.kindredGrid.appendChild(card);
  });
}

function renderList(container, items) {
  container.innerHTML = '';
  (items || []).forEach(item => {
    const li = document.createElement('li');
    li.textContent = item;
    container.appendChild(li);
  });
}

// Basic XSS guard — textContent already protects most cases,
// but sanitize is used for innerHTML slots
function sanitize(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =====================================================
// ERROR TOAST
// =====================================================

let errorDismissTimer = null;

function showError(msg) {
  DOM.errorMessage.textContent = msg;
  DOM.errorToast.hidden = false;
  clearTimeout(errorDismissTimer);
  errorDismissTimer = setTimeout(dismissError, 7000);
}

function dismissError() {
  DOM.errorToast.hidden = true;
  clearTimeout(errorDismissTimer);
}

// =====================================================
// EVENT LISTENERS
// =====================================================

// Settings
el('open-settings').addEventListener('click', openSettings);
el('open-settings-inline').addEventListener('click', openSettings);
el('close-settings').addEventListener('click', closeSettings);
DOM.saveSettingsBtn.addEventListener('click', saveSettings);

// Close modal on backdrop or Escape
DOM.settingsModal.addEventListener('click', e => {
  if (e.target === DOM.settingsModal || e.target.classList.contains('modal-backdrop')) {
    closeSettings();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !DOM.settingsModal.hidden) closeSettings();
});

// Analyse
DOM.analyseBtn.addEventListener('click', handleAnalyse);

// Allow Ctrl/Cmd + Enter to submit from textarea
DOM.poemInput.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    if (!DOM.analyseBtn.disabled) handleAnalyse();
  }
});

// Back to input
el('back-btn').addEventListener('click', () => showView('input'));

// Dismiss error
el('dismiss-error').addEventListener('click', dismissError);

// =====================================================
// INIT
// =====================================================

refreshKeyWarning();
updateMeta();
