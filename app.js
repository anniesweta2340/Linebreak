/* ============================================================
   LINEBREAK — app.js
   Supports OpenAI and Anthropic APIs
   ============================================================ */

'use strict';

// ----- Storage keys -----
const KEY = {
  provider:     'linebreak_provider',
  openaiKey:    'linebreak_openai_key',
  anthropicKey: 'linebreak_anthropic_key',
  model:        'linebreak_model',
  baseUrl:      'linebreak_base_url',
};

// ----- Model lists per provider -----
const MODELS = {
  openai: [
    { value: 'gpt-4o',           label: 'GPT-4o — best quality'     },
    { value: 'gpt-4o-mini',      label: 'GPT-4o Mini — fast & cheap'},
    { value: 'gpt-4-turbo',      label: 'GPT-4 Turbo'               },
    { value: 'gpt-3.5-turbo',    label: 'GPT-3.5 Turbo — budget'    },
  ],
  anthropic: [
    { value: 'claude-opus-4-8',          label: 'Claude Opus 4 — most capable' },
    { value: 'claude-sonnet-4-6',        label: 'Claude Sonnet 4 — balanced'   },
    { value: 'claude-haiku-4-5-20251001',label: 'Claude Haiku 4 — fastest'     },
  ],
};

// ----- DOM helpers -----
const el = id => document.getElementById(id);

const DOM = {
  // Views
  inputView:    el('input-view'),
  loadingView:  el('loading-view'),
  resultsView:  el('results-view'),

  // Input page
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
  settingsModal:      el('settings-modal'),
  providerToggle:     el('provider-toggle'),
  openaiKeyInput:     el('openai-key-input'),
  anthropicKeyInput:  el('anthropic-key-input'),
  modelSelect:        el('model-select'),
  baseUrlGroup:       el('base-url-group'),
  baseUrlInput:       el('base-url-input'),
  saveSettingsBtn:    el('save-settings'),
  saveLabel:          el('save-label'),

  // Error
  errorToast:   el('error-toast'),
  errorMessage: el('error-message'),
};

// =====================================================
// LOADING MESSAGES
// =====================================================

const LOADING_LINES = [
  'Reading your verse…',
  'Weighing each syllable…',
  'Consulting the muses…',
  'Deliberating on your diction…',
  'Considering the breaks and the breath…',
  'Listening for the music…',
];
let loadingInterval = null;

function startLoadingMessages() {
  let i = 0;
  DOM.loadingText.textContent = LOADING_LINES[0];
  loadingInterval = setInterval(() => {
    i = (i + 1) % LOADING_LINES.length;
    DOM.loadingText.textContent = LOADING_LINES[i];
  }, 2800);
}

function stopLoadingMessages() {
  clearInterval(loadingInterval);
  loadingInterval = null;
}

// =====================================================
// VIEW MANAGEMENT
// =====================================================

function showView(name) {
  DOM.inputView.hidden   = name !== 'input';
  DOM.loadingView.hidden = name !== 'loading';
  DOM.resultsView.hidden = name !== 'results';

  if (name === 'loading') startLoadingMessages();
  else stopLoadingMessages();

  if (name === 'results') window.scrollTo({ top: 0, behavior: 'instant' });
}

// =====================================================
// SETTINGS
// =====================================================

function activeProvider() {
  return localStorage.getItem(KEY.provider) || 'openai';
}

function openSettings() {
  // Populate fields from storage
  DOM.openaiKeyInput.value    = localStorage.getItem(KEY.openaiKey)    || '';
  DOM.anthropicKeyInput.value = localStorage.getItem(KEY.anthropicKey) || '';
  DOM.baseUrlInput.value      = localStorage.getItem(KEY.baseUrl)      || '';

  // Sync provider toggle UI
  syncProviderToggle(activeProvider());
  // Populate model list for current provider, restoring saved value
  populateModels(activeProvider(), localStorage.getItem(KEY.model));

  DOM.settingsModal.hidden = false;
  // Focus the relevant key input
  const provider = activeProvider();
  (provider === 'anthropic' ? DOM.anthropicKeyInput : DOM.openaiKeyInput).focus();
}

function closeSettings() {
  DOM.settingsModal.hidden = true;
}

function saveSettings() {
  const provider = activeProvider();
  localStorage.setItem(KEY.provider,     provider);
  localStorage.setItem(KEY.openaiKey,    DOM.openaiKeyInput.value.trim());
  localStorage.setItem(KEY.anthropicKey, DOM.anthropicKeyInput.value.trim());
  localStorage.setItem(KEY.model,        DOM.modelSelect.value);
  localStorage.setItem(KEY.baseUrl,      DOM.baseUrlInput.value.trim());

  DOM.saveLabel.textContent = 'Saved ✓';
  DOM.saveSettingsBtn.classList.add('saved');
  setTimeout(() => {
    DOM.saveLabel.textContent = 'Save Settings';
    DOM.saveSettingsBtn.classList.remove('saved');
    closeSettings();
  }, 900);

  refreshKeyWarning();
}

// Sync which provider button is highlighted and show/hide base-url
function syncProviderToggle(provider) {
  DOM.providerToggle.querySelectorAll('.provider-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.provider === provider);
  });
  // Base URL only makes sense for OpenAI-compatible endpoints
  DOM.baseUrlGroup.classList.toggle('hidden', provider === 'anthropic');
}

// Populate model <select> for a given provider, optionally restoring a saved value
function populateModels(provider, savedValue) {
  const options = MODELS[provider] || MODELS.openai;
  DOM.modelSelect.innerHTML = '';
  options.forEach(({ value, label }) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    DOM.modelSelect.appendChild(opt);
  });
  // Restore saved model if it belongs to this provider's list
  if (savedValue && options.some(o => o.value === savedValue)) {
    DOM.modelSelect.value = savedValue;
  }
}

function refreshKeyWarning() {
  const provider = activeProvider();
  const hasKey = provider === 'anthropic'
    ? !!localStorage.getItem(KEY.anthropicKey)
    : !!localStorage.getItem(KEY.openaiKey);
  DOM.noKeyWarning.hidden = hasKey;
}

// Provider toggle click handler (inside settings modal)
DOM.providerToggle.addEventListener('click', e => {
  const btn = e.target.closest('.provider-btn');
  if (!btn) return;
  const provider = btn.dataset.provider;
  // Persist immediately so activeProvider() returns the right value
  localStorage.setItem(KEY.provider, provider);
  syncProviderToggle(provider);
  // Switch model list; try to keep a sensible default
  populateModels(provider, null);
});

// Key visibility toggles
wireKeyToggle('toggle-openai-key',    DOM.openaiKeyInput);
wireKeyToggle('toggle-anthropic-key', DOM.anthropicKeyInput);

function wireKeyToggle(btnId, inputEl) {
  const btn = el(btnId);
  let visible = false;
  btn.addEventListener('click', () => {
    visible = !visible;
    inputEl.type = visible ? 'text' : 'password';
    btn.querySelector('svg').innerHTML = visible ? SVG_EYE_OFF : SVG_EYE_ON;
  });
}

const SVG_EYE_ON  = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
const SVG_EYE_OFF = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';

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
  DOM.analyseBtn.disabled   = text.trim().length < 10;
}

// =====================================================
// PROMPTS
// =====================================================

function buildSystemPrompt() {
  return `You are a literary critic and poetry workshop facilitator with the sensibility of a literary magazine editor. Your analyses are specific, honest, and literary. You reference actual images, line breaks, and word choices from the poem under analysis. You are constructive but never sycophantic. Hollow praise is worse than useful criticism.`;
}

function buildUserPrompt(poem) {
  return `Analyse the following poem. Return a single valid JSON object with no markdown code fences, no surrounding text — just raw JSON. Use this exact structure:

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
  "analysis": "3–5 sentences specific to this poem's actual lines, images, and word choices. Honest about weaknesses. No generic praise.",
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

// =====================================================
// API CALLS
// =====================================================

async function fetchAnalysis(poem) {
  const provider = activeProvider();
  return provider === 'anthropic'
    ? fetchAnthropic(poem)
    : fetchOpenAI(poem);
}

async function fetchOpenAI(poem) {
  const apiKey  = localStorage.getItem(KEY.openaiKey);
  const model   = localStorage.getItem(KEY.model) || 'gpt-4o';
  const rawBase = localStorage.getItem(KEY.baseUrl) || '';
  const baseUrl = rawBase ? rawBase.replace(/\/+$/, '') : 'https://api.openai.com/v1';
  const isOpenAIDomain = !rawBase || rawBase.includes('openai.com');

  const body = {
    model,
    messages: [
      { role: 'system', content: buildSystemPrompt() },
      { role: 'user',   content: buildUserPrompt(poem) },
    ],
    temperature: 0.72,
    max_tokens:  1400,
  };

  // json_object mode is supported on OpenAI endpoints (not all third-party providers)
  if (isOpenAIDomain) body.response_format = { type: 'json_object' };

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errMsg = await extractErrorMessage(response, 'openai');
    throw new Error(errMsg);
  }

  const data = await response.json();
  const raw  = data?.choices?.[0]?.message?.content;
  if (!raw) throw new Error('OpenAI returned an empty response. Please try again.');
  return parseJSON(raw);
}

async function fetchAnthropic(poem) {
  const apiKey = localStorage.getItem(KEY.anthropicKey);
  const model  = localStorage.getItem(KEY.model) || 'claude-sonnet-4-6';

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type':                          'application/json',
      'x-api-key':                             apiKey,
      'anthropic-version':                     '2023-06-01',
      // Required header for direct browser access to the Anthropic API
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens:  1400,
      temperature: 0.72,
      system:      buildSystemPrompt(),
      messages: [
        { role: 'user', content: buildUserPrompt(poem) },
      ],
    }),
  });

  if (!response.ok) {
    const errMsg = await extractErrorMessage(response, 'anthropic');
    throw new Error(errMsg);
  }

  const data = await response.json();
  const raw  = data?.content?.[0]?.text;
  if (!raw) throw new Error('Anthropic returned an empty response. Please try again.');
  return parseJSON(raw);
}

// Extract a readable error message from a failed response
async function extractErrorMessage(response, provider) {
  try {
    const body = await response.json();
    // OpenAI format: { error: { message } }
    // Anthropic format: { error: { message } }
    return body?.error?.message || `${provider === 'anthropic' ? 'Anthropic' : 'OpenAI'} API error ${response.status}`;
  } catch (_) {
    return `API error ${response.status}`;
  }
}

function parseJSON(raw) {
  try { return JSON.parse(raw); } catch (_) { /* fall through */ }

  // Some models wrap the JSON in markdown code fences despite instructions
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch (_) { /* fall through */ }
  }

  throw new Error('Could not parse the response as JSON. The model may have returned unexpected text. Please try again.');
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

  const provider = activeProvider();
  const keyStorageKey = provider === 'anthropic' ? KEY.anthropicKey : KEY.openaiKey;
  if (!localStorage.getItem(keyStorageKey)) {
    const name = provider === 'anthropic' ? 'Anthropic' : 'OpenAI';
    showError(`No ${name} API key found — please add one in Settings before analysing.`);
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
  { key: 'diction',        label: 'Diction'        },
  { key: 'flow',           label: 'Flow'           },
  { key: 'intentionality', label: 'Intentionality' },
  { key: 'mood',           label: 'Mood'           },
];

const CIRC = 2 * Math.PI * 50; // circumference for r=50

function renderResults(data) {
  DOM.titleGuess.textContent = sanitize(data.titleGuess || 'Untitled');
  DOM.genreGuess.textContent = sanitize(data.genreGuess || '');

  const overall = parseFloat(data.overallScore) || 0;
  DOM.overallScoreDisplay.textContent = overall.toFixed(1);
  requestAnimationFrame(() => {
    DOM.scoreRingFill.style.strokeDashoffset = CIRC - (Math.min(overall, 10) / 10) * CIRC;
  });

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
      </div>`;
    DOM.subscoresGrid.appendChild(card);
  });

  requestAnimationFrame(() => {
    document.querySelectorAll('.score-bar-fill').forEach(b => { b.style.width = b.dataset.target; });
  });

  DOM.analysisText.textContent = data.analysis || '';
  renderList(DOM.strengthsList, data.strengths);
  renderList(DOM.considerationsList, data.considerations);

  DOM.kindredGrid.innerHTML = '';
  (data.kindredVoices || []).forEach(voice => {
    const card = document.createElement('div');
    card.className = 'kindred-card';
    card.innerHTML = `
      <p class="kindred-poet">${sanitize(voice.poet || '')}</p>
      <p class="kindred-reason">${sanitize(voice.reason || '')}</p>`;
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

let errorTimer = null;

function showError(msg) {
  DOM.errorMessage.textContent = msg;
  DOM.errorToast.hidden = false;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(dismissError, 7000);
}

function dismissError() {
  DOM.errorToast.hidden = true;
  clearTimeout(errorTimer);
}

// =====================================================
// EVENT LISTENERS
// =====================================================

el('open-settings').addEventListener('click', openSettings);
el('open-settings-inline').addEventListener('click', openSettings);
el('close-settings').addEventListener('click', closeSettings);
DOM.saveSettingsBtn.addEventListener('click', saveSettings);

DOM.settingsModal.addEventListener('click', e => {
  if (e.target === DOM.settingsModal || e.target.classList.contains('modal-backdrop')) closeSettings();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !DOM.settingsModal.hidden) closeSettings();
});

DOM.analyseBtn.addEventListener('click', handleAnalyse);

DOM.poemInput.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    if (!DOM.analyseBtn.disabled) handleAnalyse();
  }
});

el('back-btn').addEventListener('click', () => showView('input'));
el('dismiss-error').addEventListener('click', dismissError);

// =====================================================
// INIT
// =====================================================

refreshKeyWarning();
updateMeta();
