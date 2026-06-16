// State management
let steps = [];
let nextStepId = 1;
let isBubbleModeActive = false;
let isVoiceActive = false;
let isPlaying = false;
let isRecording = false; // Smart Recorder state
let selectedElement = null;
let currentHighlightedElement = null;
let activeBubbleId = null; // Currently editing bubble
let localVariables = {}; // Stores scraped variables during playback
let profileMemory = {}; // Stores profile details from storage
let currentWorkspace = 'default'; // Workspace management
let currentFolder = null; // Folder organization
let draggedStepIndex = null; // Drag-and-drop reordering
let isDraggingBubble = false;
let dragStartPos = { x: 0, y: 0 };
let gesturePoints = []; // Gesture recognition
let isGestureMode = false;
let hoverBubbles = []; // Hover-triggered bubbles
let auditLog = []; // Audit trail
let multiTabWorkflow = null; // Multi-tab coordination
let agentMode = false; // Autonomous agent mode
let whisperRecording = false; // Whisper dictation
let mediaRecorder = null;
let audioChunks = [];
let isOcrModeActive = false; // OCR selection mode state

// DOM References (Injected Elements)
let panelEl = null;
let triggerBtnEl = null;
let highlightEl = null;
let tooltipEl = null;
let recordingBannerEl = null;
let recognition = null;
let recordingListenersAttached = false;
let gestureCanvas = null;
let gestureCtx = null;

// Initialize
function init() {
  if (document.getElementById('bf-panel')) return; // Already initialized

  createTriggerButton();
  createPanel();
  createHighlightOverlay();
  createTooltip();
  createRecordingBanner();
  setupEventListeners();
  setupPositionTracker();
  loadProfileMemory();
}

// Load saved personal details for AI variables
function loadProfileMemory() {
  chrome.storage.local.get([
    'profileName',
    'profileEmail',
    'profilePhone',
    'profileBio',
    'groqApiKey',
    'groqModel'
  ], (result) => {
    profileMemory = {
      name: result.profileName || '',
      email: result.profileEmail || '',
      phone: result.profilePhone || '',
      bio: result.profileBio || '',
      apiKey: result.groqApiKey || '',
      model: result.groqModel || 'llama-3.3-70b-versatile'
    };
  });
}

// Create floating trigger button
function createTriggerButton() {
  triggerBtnEl = document.createElement('button');
  triggerBtnEl.className = 'bf-reset bf-trigger-btn';
  triggerBtnEl.title = 'Toggle BubbleFlow AI';
  triggerBtnEl.innerHTML = `
    <svg viewBox="0 0 24 24">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
    </svg>
  `;
  document.body.appendChild(triggerBtnEl);

  triggerBtnEl.addEventListener('click', toggleDashboard);
}

// Injects top recording active banner
function createRecordingBanner() {
  recordingBannerEl = document.createElement('div');
  recordingBannerEl.className = 'bf-reset bf-recording-banner';
  recordingBannerEl.innerHTML = `
    <div class="bf-recording-dot"></div>
    <span>🔴 SMART RECORDER ACTIVE: Click page elements & type data to record steps. Click Stop in panel.</span>
  `;
  document.body.appendChild(recordingBannerEl);
}

// Create floating dashboard panel
function createPanel() {
  panelEl = document.createElement('div');
  panelEl.id = 'bf-panel';
  panelEl.className = 'bf-reset bf-panel';
  
  const logoUrl = chrome.runtime.getURL('icons/icon32.png');
  
  panelEl.innerHTML = `
    <div class="bf-header">
      <div class="bf-logo">
        <img src="${logoUrl}" alt="BubbleFlow AI" class="bf-logo-img">
        <span class="bf-logo-text">BubbleFlow AI</span>
      </div>
      <button class="bf-close-panel" id="bf-close-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
    
    <div class="bf-body">
      <!-- Voice Assistant -->
      <div class="bf-voice-card">
        <div class="bf-voice-left">
          <span class="bf-voice-title">Voice Control</span>
          <span class="bf-voice-status" id="bf-voice-status">Offline</span>
        </div>
        <button class="bf-btn bf-btn-secondary" id="bf-voice-toggle-btn" style="padding: 6px 12px; border-radius: 8px;">
          Enable Voice
        </button>
        <div class="bf-voice-wave" id="bf-voice-wave">
          <div class="bf-wave-bar"></div>
          <div class="bf-wave-bar"></div>
          <div class="bf-wave-bar"></div>
          <div class="bf-wave-bar"></div>
          <div class="bf-wave-bar"></div>
        </div>
      </div>

      <!-- Groq AI input -->
      <div class="bf-ai-card">
        <div class="bf-ai-header">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          Ask AI to Automate
        </div>
        <div class="bf-ai-input-wrapper">
          <textarea class="bf-ai-textarea" id="bf-ai-prompt" placeholder="e.g., Fill search bar with Llama and click search"></textarea>
          <button class="bf-ai-send-btn" id="bf-ai-send-btn" title="Generate Automation">
            <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
          </button>
        </div>
        <button class="bf-btn bf-btn-secondary bf-btn-full" id="bf-ai-autofill-btn" style="border-color: #14b8a6; color: #14b8a6; font-size: 11px; padding: 6px 10px; margin-top: 4px;">
          ✨ AI Profile Auto-Fill Form
        </button>
      </div>

      <!-- Bulk CSV Loop Importer -->
      <div class="bf-data-importer-container">
        <div class="bf-ai-header" style="color: #f97316;">
          📊 Bulk Importer (Loops {{col0}}, {{col1}}...)
        </div>
        <textarea class="bf-data-importer-textarea" id="bf-csv-data" placeholder="Paste comma/tab separated rows...&#10;John,john@example.com&#10;Sarah,sarah@example.com"></textarea>
      </div>

      <!-- Panel Action Controls -->
      <div class="bf-controls">
        <button class="bf-btn bf-btn-secondary" id="bf-add-bubble-btn">
          ➕ Bubble
        </button>
        <button class="bf-btn bf-btn-secondary" id="bf-record-btn" style="color: #ef4444;">
          🔴 Record
        </button>
        <button class="bf-btn bf-btn-primary" id="bf-play-btn" style="grid-column: span 2;">
          ▶️ Play Automation
        </button>
        <button class="bf-btn bf-btn-danger bf-btn-full" id="bf-clear-btn">
          🗑️ Clear Automation
        </button>
      </div>

      <!-- Recipes Sharing -->
      <div class="bf-controls" style="grid-template-columns: 1fr 1fr; gap: 8px;">
        <button class="bf-btn bf-btn-secondary" id="bf-export-btn" style="font-size: 11px; padding: 8px 10px;">📤 Export JSON</button>
        <button class="bf-btn bf-btn-secondary" id="bf-import-btn" style="font-size: 11px; padding: 8px 10px;">📥 Import JSON</button>
        <input type="file" id="bf-import-file" style="display: none;" accept=".json">
      </div>

      <!-- Steps List -->
      <div class="bf-steps-container">
        <div class="bf-steps-header">
          <span class="bf-steps-title">Automation Steps</span>
          <span id="bf-steps-count" style="font-size: 11px; color: #9ca3af;">0 steps</span>
        </div>
        <div id="bf-steps-list">
          <div class="bf-steps-empty">
            No steps recorded yet.<br>Click <strong>Add Bubble</strong> or <strong>Record</strong> to script actions.
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(panelEl);

  // Bind panel-specific button events
  panelEl.querySelector('#bf-close-btn').addEventListener('click', toggleDashboard);
  panelEl.querySelector('#bf-add-bubble-btn').addEventListener('click', toggleBubbleMode);
  panelEl.querySelector('#bf-record-btn').addEventListener('click', toggleRecordingMode);
  panelEl.querySelector('#bf-play-btn').addEventListener('click', runPlayback);
  panelEl.querySelector('#bf-clear-btn').addEventListener('click', clearAutomation);
  panelEl.querySelector('#bf-voice-toggle-btn').addEventListener('click', toggleVoiceRecognition);
  panelEl.querySelector('#bf-ai-send-btn').addEventListener('click', generateAISteps);
  panelEl.querySelector('#bf-ai-autofill-btn').addEventListener('click', runProfileAutofill);
  
  panelEl.querySelector('#bf-export-btn').addEventListener('click', exportRecipe);
  panelEl.querySelector('#bf-import-btn').addEventListener('click', () => {
    panelEl.querySelector('#bf-import-file').click();
  });
  panelEl.querySelector('#bf-import-file').addEventListener('change', importRecipe);
  
  // Enter key submits prompt
  panelEl.querySelector('#bf-ai-prompt').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      generateAISteps();
    }
  });

  enhancePanelWithNewFeatures();
}

// Highlight overlay for elements during selection mode
function createHighlightOverlay() {
  highlightEl = document.createElement('div');
  highlightEl.className = 'bf-reset bf-selector-highlight';
  highlightEl.style.display = 'none';
  document.body.appendChild(highlightEl);
}

// Config tooltip for bubbles
function createTooltip() {
  tooltipEl = document.createElement('div');
  tooltipEl.id = 'bf-tooltip';
  tooltipEl.className = 'bf-reset bf-tooltip';
  tooltipEl.style.display = 'none';
  tooltipEl.innerHTML = `
    <div class="bf-tooltip-title">Configure Step</div>
    <div class="bf-input-group" style="display: flex; flex-direction: column; gap: 4px;">
      <select id="bf-tooltip-action">
        <option value="click">🔘 Click Element</option>
        <option value="type">⌨️ Type Words / {{vars}}</option>
        <option value="wait">⏳ Wait/Delay</option>
        <option value="scrape">📥 Scrape Text</option>
        <option value="ai">🤖 AI Process (Groq)</option>
        <option value="logic">🔀 Conditional Branch</option>
      </select>
    </div>
    <!-- Value Group (for Type and Wait) -->
    <div class="bf-input-group" id="bf-tooltip-value-group" style="display: none; flex-direction: column; gap: 4px;">
      <input type="text" id="bf-tooltip-value" placeholder="">
    </div>
    <!-- Scrape Group -->
    <div class="bf-input-group" id="bf-tooltip-scrape-group" style="display: none; flex-direction: column; gap: 4px;">
      <input type="text" id="bf-tooltip-scrape-var" placeholder="Variable name (e.g. orderNum)">
    </div>
    <!-- AI Group -->
    <div class="bf-input-group" id="bf-tooltip-ai-group" style="display: none; flex-direction: column; gap: 4px;">
      <input type="text" id="bf-tooltip-ai-prompt" placeholder="Groq Prompt (e.g. Summarize text)">
      <input type="text" id="bf-tooltip-ai-target" placeholder="Output variable or selector">
    </div>
    <!-- Logic Group -->
    <div class="bf-input-group" id="bf-tooltip-logic-group" style="display: none; flex-direction: column; gap: 4px;">
      <input type="text" id="bf-tooltip-logic-cond" placeholder="Match text (e.g. Out of Stock)">
      <input type="number" id="bf-tooltip-logic-goto" placeholder="Goto Step # if matches">
      <input type="number" id="bf-tooltip-logic-else" placeholder="Else Goto Step # (optional)">
    </div>
    <div class="bf-tooltip-buttons">
      <button class="bf-tooltip-btn bf-tooltip-delete" id="bf-tooltip-delete">Delete</button>
      <button class="bf-tooltip-btn bf-tooltip-save" id="bf-tooltip-save">Done</button>
    </div>
  `;
  document.body.appendChild(tooltipEl);

  // Tooltip event handlers
  const actionSelect = tooltipEl.querySelector('#bf-tooltip-action');
  
  actionSelect.addEventListener('change', () => {
    toggleTooltipInputFields(actionSelect.value);
  });

  tooltipEl.querySelector('#bf-tooltip-save').addEventListener('click', saveBubbleConfig);
  tooltipEl.querySelector('#bf-tooltip-delete').addEventListener('click', () => {
    deleteStep(activeBubbleId);
    hideTooltip();
  });
}

function toggleTooltipInputFields(action) {
  const valueGroup = tooltipEl.querySelector('#bf-tooltip-value-group');
  const scrapeGroup = tooltipEl.querySelector('#bf-tooltip-scrape-group');
  const aiGroup = tooltipEl.querySelector('#bf-tooltip-ai-group');
  const logicGroup = tooltipEl.querySelector('#bf-tooltip-logic-group');
  const valInput = tooltipEl.querySelector('#bf-tooltip-value');

  // Clear display states
  valueGroup.style.display = 'none';
  scrapeGroup.style.display = 'none';
  aiGroup.style.display = 'none';
  logicGroup.style.display = 'none';

  if (action === 'type') {
    valueGroup.style.display = 'flex';
    valInput.placeholder = 'Enter words (or {{name}}, {{col0}})';
  } else if (action === 'wait') {
    valueGroup.style.display = 'flex';
    valInput.placeholder = 'Delay in ms (e.g. 1000)';
  } else if (action === 'scrape') {
    scrapeGroup.style.display = 'flex';
  } else if (action === 'ai') {
    aiGroup.style.display = 'flex';
  } else if (action === 'logic') {
    logicGroup.style.display = 'flex';
  }
}

// Global click event handles click-outside rules for tooltip
function setupEventListeners() {
  document.addEventListener('mousedown', (e) => {
    // Hide tooltip if clicked outside tooltip & bubble badges
    if (tooltipEl && tooltipEl.style.display !== 'none') {
      if (!tooltipEl.contains(e.target) && !e.target.classList.contains('bf-bubble')) {
        hideTooltip();
      }
    }
  });
}

// Setup a passive scroll/resize tracker to pin bubbles dynamically to targets
function setupPositionTracker() {
  window.addEventListener('scroll', updateBubblePositions, { passive: true });
  window.addEventListener('resize', updateBubblePositions);
  setInterval(updateBubblePositions, 600);
}

// Toggle floating sidebar
function toggleDashboard() {
  init();
  if (panelEl.classList.contains('bf-open')) {
    panelEl.classList.remove('bf-open');
    triggerBtnEl.classList.remove('bf-active');
  } else {
    loadProfileMemory(); // Refresh settings configuration on open
    panelEl.classList.add('bf-open');
    triggerBtnEl.classList.add('bf-active');
  }
}

// Toggle visual bubble selection mode
function toggleBubbleMode() {
  if (isRecording) stopRecordingMode(); // Stop recording if selecting bubbles

  const addBtn = panelEl.querySelector('#bf-add-bubble-btn');
  if (isBubbleModeActive) {
    deactivateBubbleMode();
  } else {
    isBubbleModeActive = true;
    addBtn.classList.add('bf-btn-active');
    addBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      Cancel
    `;
    document.body.style.cursor = 'crosshair';
    
    // Enable visual targeting listeners
    document.addEventListener('mousemove', handleSelectionMouseMove);
    document.addEventListener('click', handleSelectionClick, true);
  }
}

function deactivateBubbleMode() {
  isBubbleModeActive = false;
  const addBtn = panelEl.querySelector('#bf-add-bubble-btn');
  addBtn.classList.remove('bf-btn-active');
  addBtn.innerHTML = `
    ➕ Bubble
  `;
  document.body.style.cursor = '';
  highlightEl.style.display = 'none';
  currentHighlightedElement = null;

  document.removeEventListener('mousemove', handleSelectionMouseMove);
  document.removeEventListener('click', handleSelectionClick, true);
}

// SMART RECORDER MODE: Click & typing listeners capture
function toggleRecordingMode() {
  if (isBubbleModeActive) deactivateBubbleMode();

  const recordBtn = panelEl.querySelector('#bf-record-btn');
  if (isRecording) {
    stopRecordingMode();
  } else {
    isRecording = true;
    recordBtn.classList.add('bf-btn-active');
    recordBtn.textContent = '⏹️ Stop';
    recordingBannerEl.classList.add('bf-recording-active');

    // Attach capture listeners
    if (!recordingListenersAttached) {
      document.addEventListener('click', handleCapturedClick, true);
      document.addEventListener('input', handleCapturedInput, true);
      recordingListenersAttached = true;
    }
  }
}

function stopRecordingMode() {
  isRecording = false;
  const recordBtn = panelEl.querySelector('#bf-record-btn');
  recordBtn.classList.remove('bf-btn-active');
  recordBtn.textContent = '🔴 Record';
  recordingBannerEl.classList.remove('bf-recording-active');

  // Detach capture listeners
  document.removeEventListener('click', handleCapturedClick, true);
  document.removeEventListener('input', handleCapturedInput, true);
  recordingListenersAttached = false;
}

// Input captures
let recordTypeTimers = {};
function handleCapturedInput(e) {
  const el = e.target;
  if (el.closest('#bf-panel') || el.closest('.bf-trigger-btn') || el.closest('.bf-bubble') || el.closest('#bf-tooltip')) {
    return;
  }

  const selector = getUniqueSelector(el);
  if (!selector) return;

  if (recordTypeTimers[selector]) clearTimeout(recordTypeTimers[selector]);

  recordTypeTimers[selector] = setTimeout(() => {
    const existingIdx = steps.findIndex(s => s.selector === selector && s.action === 'type');
    const meta = {
      text: el.innerText || '',
      tagName: el.tagName,
      name: el.name || '',
      placeholder: el.getAttribute('placeholder') || ''
    };

    if (existingIdx !== -1) {
      steps[existingIdx].value = el.value;
      renderStepsList();
    } else {
      addStep(selector, 'type', el.value, meta);
    }
  }, 400);
}

// Click captures
function handleCapturedClick(e) {
  const el = e.target;
  if (el.closest('#bf-panel') || el.closest('.bf-trigger-btn') || el.closest('.bf-bubble') || el.closest('#bf-tooltip')) {
    return;
  }

  // Skip visual text fields to keep script clean of pre-focus clicks
  if (el.tagName === 'INPUT' && ['text', 'password', 'email', 'search', 'number', 'tel'].includes(el.type)) {
    return;
  }
  if (el.tagName === 'TEXTAREA') return;

  const selector = getUniqueSelector(el);
  if (!selector) return;

  const meta = {
    text: el.innerText || el.value || '',
    tagName: el.tagName,
    name: el.name || '',
    placeholder: el.getAttribute('placeholder') || ''
  };

  addStep(selector, 'click', '', meta);
}

// Highlight element under pointer
function handleSelectionMouseMove(e) {
  if (e.target.closest('#bf-panel') || e.target.closest('.bf-trigger-btn') || e.target.closest('.bf-bubble') || e.target.closest('#bf-tooltip')) {
    highlightEl.style.display = 'none';
    currentHighlightedElement = null;
    return;
  }

  currentHighlightedElement = e.target;
  const rect = currentHighlightedElement.getBoundingClientRect();
  
  highlightEl.style.width = `${rect.width + 8}px`;
  highlightEl.style.height = `${rect.height + 8}px`;
  highlightEl.style.top = `${rect.top + window.scrollY - 4}px`;
  highlightEl.style.left = `${rect.left + window.scrollX - 4}px`;
  highlightEl.style.display = 'block';
}

// Lock element and drop bubble badge on click
function handleSelectionClick(e) {
  if (isBubbleModeActive) {
    e.preventDefault();
    e.stopPropagation();

    if (currentHighlightedElement) {
      const selector = getUniqueSelector(currentHighlightedElement);
      const action = ['INPUT', 'TEXTAREA'].includes(currentHighlightedElement.tagName) ? 'type' : 'click';
      
      const meta = {
        text: currentHighlightedElement.innerText || currentHighlightedElement.value || '',
        tagName: currentHighlightedElement.tagName,
        name: currentHighlightedElement.name || '',
        placeholder: currentHighlightedElement.getAttribute('placeholder') || ''
      };

      addStep(selector, action, '', meta);
      deactivateBubbleMode();
    }
  }
}

// Add a step to the macro database
function addStep(selector, action, value = '', meta = null) {
  if (!meta) {
    const el = document.querySelector(selector);
    meta = el ? {
      text: el.innerText || el.value || '',
      tagName: el.tagName,
      name: el.name || '',
      placeholder: el.getAttribute('placeholder') || ''
    } : { tagName: 'BUTTON', text: '', name: '', placeholder: '' };
  }

  const step = {
    id: nextStepId++,
    action: action,
    selector: selector,
    value: value,
    delay: 1000,
    meta: meta,
    logic: {
      conditionSelector: '',
      conditionText: '',
      targetStepIndex: 1,
      targetStepElse: 0,
      aiPrompt: '',
      aiTarget: '',
      scrapeVar: ''
    }
  };

  steps.push(step);
  createVisualBubble(step);
  renderStepsList();
}

// Create the floating visual badge pinned to elements
function createVisualBubble(step) {
  const bubble = document.createElement('div');
  bubble.id = `bf-bubble-${step.id}`;
  bubble.className = `bf-bubble bf-bubble-${step.action}`;
  bubble.textContent = steps.indexOf(step) + 1;
  document.body.appendChild(bubble);

  positionSingleBubble(step, bubble);

  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    showTooltip(step.id);
  });
}

// Render dynamic visual steps list in the sidebar panel
function renderStepsList() {
  const listEl = panelEl.querySelector('#bf-steps-list');
  const countEl = panelEl.querySelector('#bf-steps-count');
  
  countEl.textContent = `${steps.length} steps`;

  if (steps.length === 0) {
    listEl.innerHTML = `
      <div class="bf-steps-empty">
        No steps recorded yet.<br>Click <strong>Add Bubble</strong> or <strong>Record</strong> to script actions.
      </div>
    `;
    return;
  }

  // Generate steps list HTML
  listEl.innerHTML = steps.map((step, index) => {
    let actionIcon = '🔘';
    let detailText = 'Click';
    let extraStyle = '';

    if (step.action === 'click') {
      actionIcon = '🔘';
      detailText = 'Click';
    } else if (step.action === 'type') {
      actionIcon = '⌨️';
      detailText = `Type: <span class="bf-step-value">"${step.value}"</span>`;
    } else if (step.action === 'wait') {
      actionIcon = '⏳';
      detailText = `Wait: <span class="bf-step-value">${step.delay}ms</span>`;
    } else if (step.action === 'scrape') {
      actionIcon = '📥';
      detailText = `Scrape to: <span class="bf-step-value">${step.logic.scrapeVar || 'var'}</span>`;
    } else if (step.action === 'ai') {
      actionIcon = '🤖';
      detailText = `Groq AI: <span class="bf-step-value" style="color: #8b5cf6;">"${step.logic.aiPrompt.substring(0, 15)}..."</span>`;
    } else if (step.action === 'logic') {
      actionIcon = '🔀';
      detailText = `If text contains: <span class="bf-step-value" style="color: #eab308;">"${step.logic.conditionText}"</span> → Goto #${step.logic.targetStepIndex}`;
      extraStyle = 'bf-logic-block';
    }

    const friendlyTarget = step.selector.split(' > ').pop();

    return `
      <div class="bf-step-item ${extraStyle}" id="bf-step-item-${step.id}">
        <div class="bf-step-left">
          <div class="bf-step-number bf-bubble-${step.action}">${index + 1}</div>
          <div class="bf-step-details">
            <div class="bf-step-action">${actionIcon} ${detailText}</div>
            <div class="bf-step-target" title="${step.selector}">${friendlyTarget}</div>
          </div>
        </div>
        <div class="bf-step-actions">
          <button class="bf-step-del-btn" data-id="${step.id}" title="Remove Step">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Re-number and color bubble badges to match current order
  steps.forEach((step, index) => {
    const bubble = document.getElementById(`bf-bubble-${step.id}`);
    if (bubble) {
      bubble.textContent = index + 1;
      bubble.className = `bf-bubble bf-bubble-${step.action}`;
    }
  });

  listEl.querySelectorAll('.bf-step-del-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = parseInt(btn.getAttribute('data-id'));
      deleteStep(id);
    });
  });
}

// Delete macro automation step
function deleteStep(id) {
  const index = steps.findIndex(s => s.id === id);
  if (index !== -1) {
    steps.splice(index, 1);
    
    const bubble = document.getElementById(`bf-bubble-${id}`);
    if (bubble) bubble.remove();

    renderStepsList();
    updateBubblePositions();
  }
}

// Show configuration tooltip next to bubble badge
function showTooltip(stepId) {
  activeBubbleId = stepId;
  const step = steps.find(s => s.id === stepId);
  const bubble = document.getElementById(`bf-bubble-${stepId}`);

  if (!step || !bubble) return;

  document.querySelectorAll('.bf-bubble').forEach(b => b.classList.remove('bf-bubble-highlighted'));
  bubble.classList.add('bf-bubble-highlighted');

  // Bind values
  tooltipEl.querySelector('#bf-tooltip-action').value = step.action;
  toggleTooltipInputFields(step.action);

  tooltipEl.querySelector('#bf-tooltip-value').value = step.action === 'wait' ? step.delay : (step.value || '');
  tooltipEl.querySelector('#bf-tooltip-scrape-var').value = step.logic?.scrapeVar || '';
  tooltipEl.querySelector('#bf-tooltip-ai-prompt').value = step.logic?.aiPrompt || '';
  tooltipEl.querySelector('#bf-tooltip-ai-target').value = step.logic?.aiTarget || '';
  tooltipEl.querySelector('#bf-tooltip-logic-cond').value = step.logic?.conditionText || '';
  tooltipEl.querySelector('#bf-tooltip-logic-goto').value = step.logic?.targetStepIndex || 1;
  tooltipEl.querySelector('#bf-tooltip-logic-else').value = step.logic?.targetStepElse || 0;

  // Display and position tooltip
  tooltipEl.style.display = 'flex';
  const bubbleRect = bubble.getBoundingClientRect();
  
  const tooltipWidth = 210;
  const tooltipHeight = 160;
  let top = bubbleRect.top + window.scrollY - tooltipHeight - 10;
  let left = bubbleRect.left + window.scrollX - (tooltipWidth / 2) + (bubbleRect.width / 2);

  if (top < window.scrollY + 10) {
    top = bubbleRect.bottom + window.scrollY + 10;
  }
  if (left < 10) left = 10;
  if (left + tooltipWidth > window.innerWidth - 10) {
    left = window.innerWidth - tooltipWidth - 10;
  }

  tooltipEl.style.top = `${top}px`;
  tooltipEl.style.left = `${left}px`;
}

function hideTooltip() {
  if (tooltipEl) tooltipEl.style.display = 'none';
  document.querySelectorAll('.bf-bubble').forEach(b => b.classList.remove('bf-bubble-highlighted'));
  activeBubbleId = null;
}

// Save config details from tooltip popup
function saveBubbleConfig() {
  if (activeBubbleId === null) return;

  const step = steps.find(s => s.id === activeBubbleId);
  if (step) {
    const action = tooltipEl.querySelector('#bf-tooltip-action').value;
    const val = tooltipEl.querySelector('#bf-tooltip-value').value;

    step.action = action;
    if (action === 'type') {
      step.value = val;
    } else if (action === 'wait') {
      step.delay = parseInt(val) || 1000;
    } else if (action === 'scrape') {
      step.logic.scrapeVar = tooltipEl.querySelector('#bf-tooltip-scrape-var').value.trim();
    } else if (action === 'ai') {
      step.logic.aiPrompt = tooltipEl.querySelector('#bf-tooltip-ai-prompt').value.trim();
      step.logic.aiTarget = tooltipEl.querySelector('#bf-tooltip-ai-target').value.trim();
    } else if (action === 'logic') {
      step.logic.conditionText = tooltipEl.querySelector('#bf-tooltip-logic-cond').value.trim();
      step.logic.targetStepIndex = parseInt(tooltipEl.querySelector('#bf-tooltip-logic-goto').value) || 1;
      step.logic.targetStepElse = parseInt(tooltipEl.querySelector('#bf-tooltip-logic-else').value) || 0;
    }

    renderStepsList();
  }
  hideTooltip();
}

// Clear all visual bubbles and state
function clearAutomation() {
  steps = [];
  document.querySelectorAll('.bf-bubble').forEach(b => b.remove());
  hideTooltip();
  renderStepsList();
}

// SELF-HEALING SELECTOR ENGINE
function locateElementWithHealing(step) {
  let el = document.querySelector(step.selector);
  if (el) return el;

  console.warn(`BubbleFlow AI: Selector [${step.selector}] missing. Initializing Self-Healing...`);

  const tagName = step.meta?.tagName;
  if (!tagName) return null;

  // Search candidates
  const candidates = Array.from(document.querySelectorAll(tagName)).filter(c => {
    return !c.closest('#bf-panel') && !c.closest('.bf-trigger-btn') && !c.closest('.bf-bubble') && !c.closest('#bf-tooltip');
  });

  let bestMatch = null;
  let highestScore = 0;

  candidates.forEach(cand => {
    let score = 0;

    // Check inner text
    if (step.meta.text) {
      const candText = cand.innerText || cand.value || '';
      if (candText.includes(step.meta.text) || step.meta.text.includes(candText)) score += 0.4;
      if (candText === step.meta.text) score += 0.2;
    }

    // Check name
    if (step.meta.name && cand.name === step.meta.name) score += 0.3;

    // Check placeholder
    if (step.meta.placeholder && cand.getAttribute('placeholder') === step.meta.placeholder) score += 0.3;

    if (score > highestScore) {
      highestScore = score;
      bestMatch = cand;
    }
  });

  if (bestMatch && highestScore >= 0.4) {
    const recoveredSelector = getUniqueSelector(bestMatch);
    console.log(`BubbleFlow AI: Self-healed tag to: "${recoveredSelector}" with similarity score ${highestScore.toFixed(2)}`);
    step.selector = recoveredSelector; // Self-heal selector reference
    return bestMatch;
  }

  return null;
}

// CSV row parsing helper
function getCsvRows() {
  const csvText = panelEl.querySelector('#bf-csv-data').value.trim();
  if (!csvText) return [];
  return csvText.split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .map(line => {
      const matches = line.match(/(".*?"|[^,\t]+)/g) || [];
      return matches.map(cell => cell.replace(/^"|"$/g, '').trim());
    });
}

// Variables interpolation
function interpolateVariables(val) {
  if (!val) return '';
  let result = val;

  // CSV loops variables
  for (const [k, v] of Object.entries(localVariables)) {
    result = result.replaceAll(`{{${k}}}`, v);
  }

  // Personal profile variable memory bindings
  for (const [k, v] of Object.entries(profileMemory)) {
    result = result.replaceAll(`{{${k}}}`, v);
  }

  return result;
}

// Playback automation steps sequentially
async function runPlayback() {
  if (isPlaying) return;
  
  if (steps.length === 0) {
    alert('Please add at least one automation step before playing.');
    return;
  }

  isPlaying = true;
  loadProfileMemory(); // Refresh profiles list

  const playBtn = panelEl.querySelector('#bf-play-btn');
  const oldBtnHtml = playBtn.innerHTML;
  playBtn.classList.add('bf-btn-active');
  playBtn.innerHTML = `⏹️ Running...`;

  // Minimize dashboard during play
  panelEl.classList.remove('bf-open');

  const csvRows = getCsvRows();
  const iterationsCount = csvRows.length > 0 ? csvRows.length : 1;

  try {
    for (let r = 0; r < iterationsCount; r++) {
      // Bind CSV variables if loop data is active
      if (csvRows.length > 0) {
        csvRows[r].forEach((colVal, colIdx) => {
          localVariables[`col${colIdx}`] = colVal;
        });
      }

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        
        const item = document.getElementById(`bf-step-item-${step.id}`);
        if (item) item.classList.add('bf-step-executing');

        const bubble = document.getElementById(`bf-bubble-${step.id}`);
        if (bubble) bubble.classList.add('bf-bubble-highlighted');

        // Delay humanizer addition
        const humanDelay = (step.delay || 1000) + Math.random() * 200;

        if (step.action === 'wait') {
          await new Promise(r => setTimeout(r, humanDelay));
        } else if (step.action === 'logic') {
          // Conditional branch checks
          let conditionMatched = false;
          const condSelector = step.logic?.conditionSelector || step.selector;
          const condEl = locateElementWithHealing({ selector: condSelector, meta: step.meta });
          
          if (condEl) {
            const elText = condEl.innerText || condEl.value || '';
            if (elText.includes(step.logic?.conditionText)) conditionMatched = true;
          }

          if (conditionMatched) {
            const targetIndex = (step.logic?.targetStepIndex || 1) - 1;
            i = targetIndex - 1; // Jump index (next loop cycle increments it to correct index)
          } else if (step.logic?.targetStepElse) {
            const targetElse = (step.logic?.targetStepElse || 1) - 1;
            i = targetElse - 1;
          }
        } else {
          // Standard DOM Actions
          const element = locateElementWithHealing(step);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await new Promise(res => setTimeout(res, 250)); // Scroll delay

            if (step.action === 'click') {
              highlightTriggerElement(element);
              simulateClick(element);
            } else if (step.action === 'type') {
              highlightTriggerElement(element);
              const resolvedText = interpolateVariables(step.value);
              simulateType(element, resolvedText);
            } else if (step.action === 'scrape') {
              highlightTriggerElement(element);
              const textVal = element.innerText || element.value || '';
              if (step.logic.scrapeVar) {
                localVariables[step.logic.scrapeVar] = textVal.trim();
                console.log(`Scraped: Saved value "${textVal.trim()}" into variable {{${step.logic.scrapeVar}}}`);
              }
            } else if (step.action === 'ai') {
              highlightTriggerElement(element);
              await executeGroqStep(element, step);
            }
          } else {
            console.warn(`BubbleFlow AI: Element not found for step index ${i + 1}`);
            if (bubble) bubble.style.background = '#ef4444';
          }
        }

        await new Promise(res => setTimeout(res, humanDelay));

        if (item) item.classList.remove('bf-step-executing');
        if (bubble) {
          bubble.classList.remove('bf-bubble-highlighted');
          bubble.style.background = '';
        }
      }
    }
  } catch (err) {
    console.error('BubbleFlow AI execution error:', err);
  } finally {
    isPlaying = false;
    panelEl.classList.add('bf-open');
    playBtn.classList.remove('bf-btn-active');
    playBtn.innerHTML = oldBtnHtml;
  }
}

// Executes contextual Groq prompt for individual bubbles
async function executeGroqStep(element, step) {
  if (!profileMemory.apiKey) {
    alert('Please save your Groq API key in the extension popup.');
    return;
  }

  const elText = element.innerText || element.value || '';
  const resolvedPrompt = interpolateVariables(step.logic.aiPrompt);
  
  const systemPrompt = `You are a helper that processes text for webpage automation.
Follow the instructions exactly. Reply with ONLY the resulting processed text. Do not include quotes, wrappers, code blocks or comments.`;

  const userPrompt = `Instruction: "${resolvedPrompt}"
Page Content or Element Text:
${elText || document.body.innerText.substring(0, 1000)}`;

  // Wrap inside promise to wait API response before moving next step
  await new Promise(resolve => {
    chrome.runtime.sendMessage({
      action: 'call_groq',
      apiKey: profileMemory.apiKey,
      model: profileMemory.model,
      systemPrompt,
      userPrompt
    }, (response) => {
      if (response && response.data) {
        try {
          const aiResponseText = response.data.choices[0].message.content.trim();
          const targetExpr = step.logic.aiTarget;
          
          if (targetExpr) {
            if (targetExpr.startsWith('#') || targetExpr.startsWith('.') || targetExpr.includes(' > ')) {
              // Write response to page element
              const targetEl = document.querySelector(targetExpr);
              if (targetEl) simulateType(targetEl, aiResponseText);
            } else {
              // Store response into variable
              localVariables[targetExpr] = aiResponseText;
              console.log(`Groq AI: Saved response to local variable {{${targetExpr}}}`);
            }
          } else {
            // Write directly back to source element
            simulateType(element, aiResponseText);
          }
        } catch (e) {
          console.error('Failed to parse Groq step response', e);
        }
      }
      resolve();
    });
  });
}

// AI profile dynamic form mapper
async function runProfileAutofill() {
  loadProfileMemory();
  
  if (!profileMemory.apiKey) {
    alert('Please enter your Groq API Key in the extension settings panel.');
    return;
  }

  const formBtn = panelEl.querySelector('#bf-ai-autofill-btn');
  const oldText = formBtn.textContent;
  formBtn.disabled = true;
  formBtn.textContent = 'Mapping Form...';

  // Step 1: Scan form elements
  const elements = extractPageContext().filter(el => ['input', 'textarea', 'select'].includes(el.tagName));

  if (elements.length === 0) {
    alert('No inputs found on the active page.');
    formBtn.disabled = false;
    formBtn.textContent = oldText;
    return;
  }

  const systemPrompt = `You are an AI form autofill assistant.
You are given the user's profile details and a list of visible form elements (input fields, textareas) on the page.
Map the profile details to the corresponding form selectors. If you cannot find a match, skip it.

Return ONLY a JSON object matching this schema:
{
  "mappings": [
    {
      "selector": "exact selector string from inputs list",
      "value": "profile value to insert"
    }
  ]
}

Available Profile Details:
- Name: "${profileMemory.name}"
- Email: "${profileMemory.email}"
- Phone: "${profileMemory.phone}"
- Bio/Resume summary: "${profileMemory.bio}"

Rules:
1. ONLY utilize selectors present in the inputs list.
2. Return ONLY the raw JSON object. Do not include markdown codeblocks or comments.`;

  const userPrompt = `Webpage Inputs list:\n${JSON.stringify(elements, null, 2)}`;

  chrome.runtime.sendMessage({
    action: 'call_groq',
    apiKey: profileMemory.apiKey,
    model: profileMemory.model,
    systemPrompt,
    userPrompt
  }, (response) => {
    formBtn.disabled = false;
    formBtn.textContent = oldText;

    if (response && response.error) {
      alert(`Autofill Error: ${response.error}`);
      return;
    }

    try {
      const content = response.data.choices[0].message.content.trim();
      const cleanJson = content.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      if (parsed && Array.isArray(parsed.mappings)) {
        let count = 0;
        parsed.mappings.forEach(m => {
          const el = document.querySelector(m.selector);
          if (el) {
            highlightTriggerElement(el);
            simulateType(el, m.value);
            count++;
          }
        });
        alert(`Form auto-filled! Mapped ${count} fields.`);
      }
    } catch (err) {
      console.error('Failed to fill form', err);
      alert('Could not parse form mapping. Try again or map manually.');
    }
  });
}

// Recipe shareable JSON exports
function exportRecipe() {
  if (steps.length === 0) {
    alert('No steps recorded to export.');
    return;
  }

  const recipe = {
    appName: 'BubbleFlow AI',
    version: '1.0',
    steps: steps,
    createdAt: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bubbleflow-recipe-${Date.now()}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
}

// Recipe shareable JSON imports
function importRecipe(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const data = JSON.parse(event.target.result);
      if (data && Array.isArray(data.steps)) {
        clearAutomation();
        
        data.steps.forEach(s => {
          addStep(s.selector, s.action, s.value || '', s.meta);
          // Restore logical conditions if present
          if (s.logic) {
            const currentStep = steps[steps.length - 1];
            currentStep.logic = s.logic;
          }
        });
        
        renderStepsList();
        updateBubblePositions();
        alert('Automation Recipe loaded successfully!');
      } else {
        alert('Invalid Recipe file format.');
      }
    } catch (err) {
      console.error('Failed parsing imported JSON', err);
      alert('Error reading Recipe file.');
    }
  };
  reader.readAsText(file);
}

// Flash visual ring under page element during automation execution
function highlightTriggerElement(el) {
  const rect = el.getBoundingClientRect();
  const flash = document.createElement('div');
  flash.className = 'bf-reset';
  flash.style.position = 'absolute';
  flash.style.border = '3px solid #14b8a6';
  flash.style.borderRadius = '6px';
  flash.style.width = `${rect.width + 10}px`;
  flash.style.height = `${rect.height + 10}px`;
  flash.style.top = `${rect.top + window.scrollY - 5}px`;
  flash.style.left = `${rect.left + window.scrollX - 5}px`;
  flash.style.pointerEvents = 'none';
  flash.style.zIndex = '9999999';
  flash.style.transition = 'transform 0.4s, opacity 0.4s';
  flash.style.boxShadow = '0 0 10px #14b8a6';
  
  document.body.appendChild(flash);
  
  setTimeout(() => {
    flash.style.transform = 'scale(1.2)';
    flash.style.opacity = '0';
  }, 10);

  setTimeout(() => flash.remove(), 500);
}

// Simulates user click using custom events
function simulateClick(el) {
  el.focus();
  const mouseEvents = ['mousedown', 'mouseup', 'click'];
  mouseEvents.forEach(evtType => {
    const evt = new MouseEvent(evtType, {
      bubbles: true,
      cancelable: true,
      view: window
    });
    el.dispatchEvent(evt);
  });
  
  if (el.tagName.toLowerCase() === 'input' && (el.type === 'submit' || el.type === 'button')) {
    const form = el.closest('form');
    if (form) form.submit();
  }
}

// Simulates real input typing
function simulateType(el, val) {
  el.focus();
  el.value = val;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.blur();
}

// Recalculates screen positions of bubble badges relative to host tags
function updateBubblePositions() {
  steps.forEach(step => {
    const el = document.querySelector(step.selector);
    const bubble = document.getElementById(`bf-bubble-${step.id}`);
    
    if (el && bubble) {
      const rect = el.getBoundingClientRect();
      const absoluteTop = rect.top + window.scrollY;
      const absoluteLeft = rect.left + window.scrollX;
      
      bubble.style.top = `${absoluteTop - 12}px`;
      bubble.style.left = `${absoluteLeft - 12}px`;
      bubble.style.display = 'flex';
    } else if (bubble) {
      bubble.style.display = 'none';
    }
  });
}

// Position a single newly spawned bubble
function positionSingleBubble(step, bubble) {
  const el = document.querySelector(step.selector);
  if (el && bubble) {
    const rect = el.getBoundingClientRect();
    const absoluteTop = rect.top + window.scrollY;
    const absoluteLeft = rect.left + window.scrollX;
    bubble.style.top = `${absoluteTop - 12}px`;
    bubble.style.left = `${absoluteLeft - 12}px`;
  }
}

// Robust Unique CSS Selector generator
function getUniqueSelector(el) {
  if (el.id) {
    const isDynamic = /\d/.test(el.id) && el.id.length > 8;
    if (!isDynamic) return '#' + CSS.escape(el.id);
  }

  const identifiers = ['data-testid', 'data-qa', 'name', 'placeholder'];
  for (const attr of identifiers) {
    if (el.hasAttribute(attr)) {
      const val = el.getAttribute(attr);
      if (val) {
        const query = `${el.tagName.toLowerCase()}[${attr}="${CSS.escape(val)}"]`;
        if (document.querySelectorAll(query).length === 1) return query;
      }
    }
  }

  let path = [];
  while (el && el.nodeType === Node.ELEMENT_NODE) {
    let selector = el.tagName.toLowerCase();
    
    if (el.id === 'bf-panel' || el.classList.contains('bf-reset') || el.classList.contains('bf-bubble')) {
      break;
    }

    if (el.className) {
      const classes = Array.from(el.classList).filter(c => !c.startsWith('bf-'));
      if (classes.length > 0) {
        selector += '.' + classes.map(CSS.escape).join('.');
      }
    }

    const parent = el.parentNode;
    if (parent) {
      const siblings = Array.from(parent.children).filter(c => c.tagName === el.tagName);
      if (siblings.length > 1) {
        const index = siblings.indexOf(el) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }
    
    path.unshift(selector);
    
    try {
      if (document.querySelectorAll(path.join(' > ')).length === 1) {
        return path.join(' > ');
      }
    } catch (e) {}

    if (el.tagName.toLowerCase() === 'body') break;
    el = el.parentNode;
  }
  return path.join(' > ');
}

// Voice Assistant webkitSpeechRecognition Setup
function toggleVoiceRecognition() {
  const vToggle = panelEl.querySelector('#bf-voice-toggle-btn');
  const vStatus = panelEl.querySelector('#bf-voice-status');
  const vWave = panelEl.querySelector('#bf-voice-wave');

  if (isVoiceActive) {
    isVoiceActive = false;
    vToggle.textContent = 'Enable Voice';
    vToggle.classList.remove('bf-btn-active');
    vStatus.textContent = 'Offline';
    vWave.classList.remove('bf-voice-active');
    if (recognition) recognition.stop();
  } else {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Your browser does not support Speech Recognition. Please use Chrome.');
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      isVoiceActive = true;
      vToggle.textContent = 'Disable Voice';
      vToggle.classList.add('bf-btn-active');
      vStatus.textContent = 'Listening...';
      vWave.classList.add('bf-voice-active');
    };

    recognition.onresult = (event) => {
      const lastResultIndex = event.results.length - 1;
      const transcript = event.results[lastResultIndex][0].transcript.trim().toLowerCase();
      vStatus.textContent = `Said: "${transcript}"`;
      handleVoiceCommand(transcript);
    };

    recognition.onerror = (e) => {
      console.error('Speech Recognition error:', e);
      vStatus.textContent = `Error: ${e.error}`;
      vWave.classList.remove('bf-voice-active');
    };

    recognition.onend = () => {
      if (isVoiceActive) {
        recognition.start();
      } else {
        vToggle.textContent = 'Enable Voice';
        vToggle.classList.remove('bf-btn-active');
        vStatus.textContent = 'Offline';
        vWave.classList.remove('bf-voice-active');
      }
    };

    recognition.start();
  }
}

// Handle spoken commands
function handleVoiceCommand(phrase) {
  if (phrase === 'play' || phrase === 'run' || phrase === 'start' || phrase.includes('start automation') || phrase.includes('play steps')) {
    runPlayback();
  } else if (phrase === 'clear' || phrase === 'reset' || phrase.includes('clear automation') || phrase.includes('clear steps')) {
    clearAutomation();
  } else if (phrase.includes('add bubble') || phrase.includes('start recording') || phrase.includes('select element')) {
    if (!isBubbleModeActive) toggleBubbleMode();
  } else if (phrase.includes('cancel') || phrase.includes('stop selection')) {
    if (isBubbleModeActive) deactivateBubbleMode();
  } else if (phrase.startsWith('type ') || phrase.startsWith('dictate ')) {
    const match = phrase.match(/(?:type|dictate) (.+?) in step (\d+)/);
    if (match) {
      const text = match[1];
      const stepIdx = parseInt(match[2]) - 1;
      if (steps[stepIdx]) {
        steps[stepIdx].action = 'type';
        steps[stepIdx].value = text;
        renderStepsList();
        const vStatus = panelEl.querySelector('#bf-voice-status');
        vStatus.textContent = `Assigned Text into step ${stepIdx + 1}`;
      }
    }
  } else if (phrase.startsWith('ai ') || phrase.startsWith('hey google ') || phrase.startsWith('siri ')) {
    const prompt = phrase.replace(/^(?:ai|hey google|siri)\s+/, '');
    const promptTextarea = panelEl.querySelector('#bf-ai-prompt');
    promptTextarea.value = prompt;
    generateAISteps();
  }
}

// Groq AI layout scanning + prompting
async function generateAISteps() {
  const promptTextarea = panelEl.querySelector('#bf-ai-prompt');
  const prompt = promptTextarea.value.trim();
  const sendBtn = panelEl.querySelector('#bf-ai-send-btn');
  
  if (!prompt) {
    alert('Please describe what you want the AI to automate.');
    return;
  }

  chrome.storage.local.get(['groqApiKey', 'groqModel'], async (config) => {
    if (!config.groqApiKey) {
      alert('Please set your Groq API Key in the extension popup first.');
      return;
    }

    sendBtn.disabled = true;
    sendBtn.style.opacity = '0.5';
    promptTextarea.placeholder = 'Analyzing layout & contacting Groq AI...';
    promptTextarea.value = '';

    const elementsList = extractPageContext();

    const systemPrompt = `You are BubbleFlow AI, a macro-automation assistant.
You are given a JSON array representing visible interactive elements on the page.
Each element lists: "tagName", "type", "placeholder", "label", and "selector".
Your task is to analyze the user's natural language goal and generate a sequence of step-by-step actions (clicks, types) to complete it.

Return a JSON object in this exact schema:
{
  "steps": [
    {
      "action": "click" | "type",
      "selector": "the exact selector from the element list",
      "value": "words to type (only if action is type)"
    }
  ]
}

Rules:
1. ONLY utilize selectors present in the elements list.
2. Return ONLY the raw JSON object. Do not include markdown codeblocks or comments.
3. For filling forms, make sure to add a final "click" step on the submit or action button.`;

    const userPrompt = `User Command: "${prompt}"

Available Page Elements:
${JSON.stringify(elementsList, null, 2)}`;

    chrome.runtime.sendMessage({
      action: 'call_groq',
      apiKey: config.groqApiKey,
      model: config.groqModel || 'llama-3.3-70b-versatile',
      systemPrompt,
      userPrompt
    }, (response) => {
      sendBtn.disabled = false;
      sendBtn.style.opacity = '';
      promptTextarea.placeholder = 'e.g., Fill search bar with Llama and click search';

      if (response && response.error) {
        alert(`AI Error: ${response.error}`);
        return;
      }

      try {
        const data = response.data;
        const aiMessage = data.choices[0].message.content.trim();
        const cleanJson = aiMessage.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleanJson);

        if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
          clearAutomation();
          parsed.steps.forEach(s => {
            addStep(s.selector, s.action, s.value || '');
          });

          if (!panelEl.classList.contains('bf-open')) {
            toggleDashboard();
          }
        } else {
          alert('AI returned an empty list of steps. Try making your instructions more specific.');
        }
      } catch (err) {
        console.error('Failed to parse Groq AI response:', err);
        alert('Could not parse AI response. Please make sure the instructions are simple.');
      }
    });
  });
}

// Scans visible interactives in layout
function extractPageContext() {
  const elements = [];
  const interactiveTags = ['input', 'textarea', 'select', 'button', 'a', '[role="button"]', '[contenteditable]'];
  
  interactiveTags.forEach(tag => {
    const found = document.querySelectorAll(tag);
    found.forEach(el => {
      if (el.closest('#bf-panel') || el.closest('.bf-trigger-btn') || el.closest('.bf-bubble') || el.closest('#bf-tooltip')) {
        return;
      }
      
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      
      if (rect.width === 0 || rect.height === 0 || style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return;
      }
      
      const selector = getUniqueSelector(el);
      if (!selector) return;

      let label = '';
      if (el.tagName.toLowerCase() === 'input' && el.id) {
        const labelEl = document.querySelector(`label[for="${el.id}"]`);
        if (labelEl) label = labelEl.innerText;
      }
      if (!label) {
        label = el.innerText || el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.getAttribute('title') || el.name || '';
      }
      
      elements.push({
        tagName: el.tagName.toLowerCase(),
        type: el.type || '',
        placeholder: el.getAttribute('placeholder') || '',
        label: label.trim().substring(0, 100),
        selector: selector

// ============================================================================
// ADVANCED FEATURES IMPLEMENTATION
// ============================================================================

// Multi-Tab Automation Support
async function initMultiTabWorkflow(tabs) {
  multiTabWorkflow = {
    tabs: tabs,
    currentIndex: 0,
    sharedVars: {}
  };
  
  await chrome.runtime.sendMessage({
    action: 'multi_tab_init',
    workflow: multiTabWorkflow,
    tabs: tabs
  });
  
  logAudit('multi_tab_init', { tabCount: tabs.length });
}

async function executeMultiTabStep(step) {
  if (!multiTabWorkflow) return;
  
  // Execute step in current tab
  await executeStep(step);
  
  // Check if we need to switch tabs
  if (step.switchTab) {
    const response = await chrome.runtime.sendMessage({
      action: 'multi_tab_next'
    });
    
    if (response.completed) {
      multiTabWorkflow = null;
    }
  }
}

function shareVariableAcrossTabs(key, value) {
  chrome.runtime.sendMessage({
    action: 'multi_tab_share_var',
    key: key,
    value: value
  });
  logAudit('share_variable', { key, value });
}

async function getSharedVariable(key) {
  const response = await chrome.runtime.sendMessage({
    action: 'multi_tab_get_var',
    key: key
  });
  return response.value;
}

// Drag-to-Reorder Steps in UI
function enableStepDragDrop() {
  const stepsList = panelEl.querySelector('#bf-steps-list');
  
  stepsList.addEventListener('dragstart', (e) => {
    if (e.target.classList.contains('bf-step-item')) {
      draggedStepIndex = Array.from(stepsList.children).indexOf(e.target);
      e.target.style.opacity = '0.5';
    }
  });
  
  stepsList.addEventListener('dragend', (e) => {
    if (e.target.classList.contains('bf-step-item')) {
      e.target.style.opacity = '';
    }
  });
  
  stepsList.addEventListener('dragover', (e) => {
    e.preventDefault();
    const afterElement = getDragAfterElement(stepsList, e.clientY);
    const draggable = document.querySelector('.bf-step-item[style*="opacity"]');
    
    if (afterElement == null) {
      stepsList.appendChild(draggable);
    } else {
      stepsList.insertBefore(draggable, afterElement);
    }
  });
  
  stepsList.addEventListener('drop', (e) => {
    e.preventDefault();
    const dropIndex = Array.from(stepsList.children).indexOf(
      document.querySelector('.bf-step-item[style*="opacity"]')
    );
    
    if (draggedStepIndex !== null && draggedStepIndex !== dropIndex) {
      const [movedStep] = steps.splice(draggedStepIndex, 1);
      steps.splice(dropIndex, 0, movedStep);
      renderStepsList();
      logAudit('reorder_steps', { from: draggedStepIndex, to: dropIndex });
    }
    
    draggedStepIndex = null;
  });
}

function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.bf-step-item:not([style*="opacity"])')];
  
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    
    if (offset < 0 && offset > closest.offset) {
      return { offset: offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

// Advanced Loop Controls
function addLoopControl(stepIndex, loopConfig) {
  if (steps[stepIndex]) {
    steps[stepIndex].loop = {
      type: loopConfig.type, // 'repeat_x', 'until_condition', 'while_condition'
      count: loopConfig.count || 1,
      condition: loopConfig.condition || '',
      maxIterations: loopConfig.maxIterations || 100
    };
    renderStepsList();
    logAudit('add_loop', { stepIndex, loopConfig });
  }
}

async function executeLoopStep(step, stepIndex) {
  if (!step.loop) return false;
  
  if (step.loop.type === 'repeat_x') {
    step.loop._currentCount = (step.loop._currentCount || 0) + 1;
    if (step.loop._currentCount < step.loop.count) {
      return stepIndex - 1; // Repeat from this step
    } else {
      step.loop._currentCount = 0;
      return false;
    }
  } else if (step.loop.type === 'until_condition') {
    const conditionMet = await checkCondition(step.loop.condition);
    if (!conditionMet) {
      return stepIndex - 1; // Repeat until condition is true
    }
  } else if (step.loop.type === 'while_condition') {
    const conditionMet = await checkCondition(step.loop.condition);
    if (conditionMet) {
      return stepIndex - 1; // Continue while condition is true
    }
  }
  
  return false;
}

async function checkCondition(condition) {
  // Evaluate condition (e.g., "{{price}} < 100")
  try {
    const resolved = interpolateVariables(condition);
    return eval(resolved);
  } catch (e) {
    console.error('Condition evaluation failed:', e);
    return false;
  }
}

// Keyboard Shortcuts Handler
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'keyboard_shortcut') {
    handleKeyboardShortcut(request.command);
    sendResponse({ success: true });
  }
  
  if (request.action === 'execute_scheduled_workflow') {
    loadWorkflowAndExecute(request.workflow);
    sendResponse({ success: true });
  }
  
  if (request.action === 'execute_monitor_workflow') {
    loadWorkflowById(request.workflowId).then(executeWorkflow);
    sendResponse({ success: true });
  }
  
  return true;
});

function loadWorkflowAndExecute(workflow) {
  if (!workflow) return;
  if (Array.isArray(workflow)) {
    steps = workflow;
  } else if (workflow.steps && Array.isArray(workflow.steps)) {
    steps = workflow.steps;
  }
  renderStepsList();
  updateBubblePositions();
  runPlayback();
}

async function loadWorkflowById(workflowId) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['workspaces', 'savedRecipes'], (result) => {
      const savedRecipes = result.savedRecipes || [];
      const recipe = savedRecipes.find(r => r.id === workflowId);
      if (recipe) {
        resolve(recipe.steps);
        return;
      }
      
      const workspaces = result.workspaces || {};
      for (const space of Object.values(workspaces)) {
        if (space.steps && space.id === workflowId) {
          resolve(space.steps);
          return;
        }
      }
      resolve([]);
    });
  });
}

function executeWorkflow(loadedSteps) {
  if (loadedSteps && loadedSteps.length > 0) {
    steps = loadedSteps;
    renderStepsList();
    updateBubblePositions();
    runPlayback();
  }
}

function handleKeyboardShortcut(command) {
  if (command === 'run_automation') {
    runPlayback();
  } else if (command === 'toggle_recording') {
    toggleRecordingMode();
  } else if (command.startsWith('step_')) {
    const stepNum = parseInt(command.replace('step_', ''));
    executeStepByNumber(stepNum);
  }
  
  logAudit('keyboard_shortcut', { command });
}

function executeStepByNumber(stepNum) {
  if (steps[stepNum - 1]) {
    const step = steps[stepNum - 1];
    const element = locateElementWithHealing(step);
    
    if (element) {
      if (step.action === 'click') {
        simulateClick(element);
      } else if (step.action === 'type') {
        simulateType(element, interpolateVariables(step.value));
      }
    }
  }
}

// Webhook Integration
async function triggerWebhook(url, data) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'trigger_webhook',
      url: url,
      data: data
    });
    
    logAudit('webhook_triggered', { url, success: response.success });
    return response;
  } catch (error) {
    console.error('Webhook failed:', error);
    logAudit('webhook_failed', { url, error: error.message });
    throw error;
  }
}

function addWebhookStep(stepIndex, webhookUrl, dataTemplate) {
  if (steps[stepIndex]) {
    steps[stepIndex].webhook = {
      url: webhookUrl,
      dataTemplate: dataTemplate
    };
    renderStepsList();
  }
}

// Scroll Automation
function addScrollStep(direction, amount) {
  const step = {
    id: nextStepId++,
    action: 'scroll',
    selector: 'body',
    value: '',
    delay: 500,
    meta: { tagName: 'BODY', text: '', name: '', placeholder: '' },
    scroll: {
      direction: direction, // 'down', 'up', 'to_element'
      amount: amount || 500
    }
  };
  
  steps.push(step);
  renderStepsList();
  logAudit('add_scroll_step', { direction, amount });
}

async function executeScrollStep(step) {
  if (step.scroll.direction === 'down') {
    window.scrollBy({ top: step.scroll.amount, behavior: 'smooth' });
  } else if (step.scroll.direction === 'up') {
    window.scrollBy({ top: -step.scroll.amount, behavior: 'smooth' });
  } else if (step.scroll.direction === 'to_element') {
    const element = locateElementWithHealing(step);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  
  await new Promise(resolve => setTimeout(resolve, step.delay));
}

// Screenshot Capture
async function captureScreenshot(stepIndex) {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    // Use html2canvas or similar library in production
    // For now, use Chrome's capture API via background
    const dataUrl = canvas.toDataURL('image/png');
    
    if (steps[stepIndex]) {
      steps[stepIndex].screenshot = dataUrl;
    }
    
    logAudit('screenshot_captured', { stepIndex });
    return dataUrl;
  } catch (error) {
    console.error('Screenshot failed:', error);
    return null;
  }
}

// Hover Bubbles
function createHoverBubble(element, action) {
  const hoverId = `hover_${Date.now()}`;
  
  const hoverBubble = {
    id: hoverId,
    element: element,
    selector: getUniqueSelector(element),
    action: action,
    triggered: false
  };
  
  hoverBubbles.push(hoverBubble);
  
  element.addEventListener('mouseenter', () => {
    if (!hoverBubble.triggered) {
      executeHoverAction(hoverBubble);
      hoverBubble.triggered = true;
    }
  });
  
  logAudit('hover_bubble_created', { selector: hoverBubble.selector });
}

function executeHoverAction(hoverBubble) {
  const element = document.querySelector(hoverBubble.selector);
  if (element && hoverBubble.action === 'click') {
    simulateClick(element);
  }
}

// Gesture Recognition
function enableGestureMode() {
  isGestureMode = true;
  
  if (!gestureCanvas) {
    gestureCanvas = document.createElement('canvas');
    gestureCanvas.className = 'bf-reset bf-gesture-canvas';
    gestureCanvas.style.cssText = `
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      z-index: 99999999 !important;
      pointer-events: auto !important;
      cursor: crosshair !important;
    `;
    gestureCanvas.width = window.innerWidth;
    gestureCanvas.height = window.innerHeight;
    document.body.appendChild(gestureCanvas);
    
    gestureCtx = gestureCanvas.getContext('2d');
    gestureCtx.strokeStyle = '#6366f1';
    gestureCtx.lineWidth = 3;
    gestureCtx.lineCap = 'round';
  }
  
  let isDrawing = false;
  
  gestureCanvas.addEventListener('mousedown', (e) => {
    isDrawing = true;
    gesturePoints = [{ x: e.clientX, y: e.clientY }];
    gestureCtx.beginPath();
    gestureCtx.moveTo(e.clientX, e.clientY);
  });
  
  gestureCanvas.addEventListener('mousemove', (e) => {
    if (isDrawing) {
      gesturePoints.push({ x: e.clientX, y: e.clientY });
      gestureCtx.lineTo(e.clientX, e.clientY);
      gestureCtx.stroke();
    }
  });
  
  gestureCanvas.addEventListener('mouseup', () => {
    isDrawing = false;
    recognizeGesture(gesturePoints);
    gestureCtx.clearRect(0, 0, gestureCanvas.width, gestureCanvas.height);
    gesturePoints = [];
  });
  
  logAudit('gesture_mode_enabled', {});
}

function recognizeGesture(points) {
  if (points.length < 10) return;
  
  // Simple gesture recognition
  const startX = points[0].x;
  const startY = points[0].y;
  const endX = points[points.length - 1].x;
  const endY = points[points.length - 1].y;
  
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  
  let gesture = 'unknown';
  
  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    gesture = deltaX > 0 ? 'swipe_right' : 'swipe_left';
  } else {
    gesture = deltaY > 0 ? 'swipe_down' : 'swipe_up';
  }
  
  // Check for circle
  const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
  if (distance < 50) {
    gesture = 'circle';
  }
  
  executeGestureAction(gesture);
  logAudit('gesture_recognized', { gesture });
}

function executeGestureAction(gesture) {
  if (gesture === 'swipe_right') {
    runPlayback();
  } else if (gesture === 'swipe_left') {
    clearAutomation();
  } else if (gesture === 'circle') {
    toggleBubbleMode();
  }
}

// Whisper Dictation
async function startWhisperDictation() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert('Microphone access not supported');
    return;
  }
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    
    mediaRecorder.addEventListener('dataavailable', (event) => {
      audioChunks.push(event.data);
    });
    
    mediaRecorder.addEventListener('stop', async () => {
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      await transcribeWithWhisper(audioBlob);
      stream.getTracks().forEach(track => track.stop());
    });
    
    mediaRecorder.start();
    whisperRecording = true;
    
    logAudit('whisper_recording_started', {});
  } catch (error) {
    console.error('Whisper recording failed:', error);
    alert('Failed to access microphone');
  }
}

function stopWhisperDictation() {
  if (mediaRecorder && whisperRecording) {
    mediaRecorder.stop();
    whisperRecording = false;
  }
}

async function transcribeWithWhisper(audioBlob) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'whisper_transcribe',
      audioData: audioBlob,
      apiKey: profileMemory.apiKey
    });
    
    if (response.text) {
      // Insert transcribed text into active input
      const activeElement = document.activeElement;
      if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
        simulateType(activeElement, response.text);
      }
      
      logAudit('whisper_transcribed', { text: response.text });
    }
  } catch (error) {
    console.error('Whisper transcription failed:', error);
  }
}

// Workspace & Folder Management
function switchWorkspace(workspaceName) {
  chrome.storage.local.get(['workspaces'], (result) => {
    const workspaces = result.workspaces || {};
    
    // Save current workspace
    workspaces[currentWorkspace] = { steps, folders: [] };
    
    // Load new workspace
    currentWorkspace = workspaceName;
    const workspace = workspaces[workspaceName] || { steps: [], folders: [] };
    steps = workspace.steps;
    
    chrome.storage.local.set({ workspaces, currentWorkspace });
    renderStepsList();
    updateBubblePositions();
    
    logAudit('workspace_switched', { workspace: workspaceName });
  });
}

function createFolder(folderName) {
  chrome.storage.local.get(['folders'], (result) => {
    const folders = result.folders || [];
    folders.push({
      id: `folder_${Date.now()}`,
      name: folderName,
      workflows: []
    });
    chrome.storage.local.set({ folders });
    
    logAudit('folder_created', { folderName });
  });
}

function moveWorkflowToFolder(workflowId, folderId) {
  chrome.storage.local.get(['folders'], (result) => {
    const folders = result.folders || [];
    const folder = folders.find(f => f.id === folderId);
    
    if (folder) {
      folder.workflows.push(workflowId);
      chrome.storage.local.set({ folders });
      
      logAudit('workflow_moved', { workflowId, folderId });
    }
  });
}

// Audit Trail Logging
function logAudit(action, details) {
  const entry = {
    timestamp: new Date().toISOString(),
    action: action,
    details: details,
    user: 'current_user',
    workspace: currentWorkspace
  };
  
  auditLog.push(entry);
  
  // Keep only last 1000 entries
  if (auditLog.length > 1000) {
    auditLog.shift();
  }
  
  // Save to storage periodically
  if (auditLog.length % 10 === 0) {
    chrome.storage.local.set({ auditLog });
  }
}

function exportAuditLog() {
  const blob = new Blob([JSON.stringify(auditLog, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-log-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Browser Agent Mode (Autonomous)
async function enableAgentMode(goal) {
  agentMode = true;
  
  const systemPrompt = `You are an autonomous browser agent. Your goal is: "${goal}"
  
  You can see the current page structure and must decide the next action to take.
  Return a JSON object with: { "action": "click|type|scroll|wait", "selector": "css selector", "value": "text if typing" }
  
  If the goal is complete, return: { "action": "complete", "message": "Goal achieved" }`;
  
  let iterations = 0;
  const maxIterations = 20;
  
  while (agentMode && iterations < maxIterations) {
    const pageContext = extractPageContext();
    
    const userPrompt = `Current page elements:\n${JSON.stringify(pageContext, null, 2)}\n\nWhat should I do next to achieve the goal?`;
    
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'call_groq',
        apiKey: profileMemory.apiKey,
        model: profileMemory.model,
        systemPrompt,
        userPrompt
      });
      
      const aiDecision = JSON.parse(response.data.choices[0].message.content);
      
      if (aiDecision.action === 'complete') {
        alert(`Agent Mode Complete: ${aiDecision.message}`);
        agentMode = false;
        break;
      }
      
      // Execute AI decision
      await executeAgentAction(aiDecision);
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      iterations++;
      logAudit('agent_action', aiDecision);
      
    } catch (error) {
      console.error('Agent mode error:', error);
      agentMode = false;
      break;
    }
  }
  
  if (iterations >= maxIterations) {
    alert('Agent mode reached maximum iterations');
    agentMode = false;
  }
}

async function executeAgentAction(action) {
  const element = document.querySelector(action.selector);
  
  if (!element) {
    console.warn('Agent: Element not found', action.selector);
    return;
  }
  
  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  await new Promise(resolve => setTimeout(resolve, 500));
  
  if (action.action === 'click') {
    simulateClick(element);
  } else if (action.action === 'type') {
    simulateType(element, action.value);
  } else if (action.action === 'scroll') {
    window.scrollBy({ top: 500, behavior: 'smooth' });
  } else if (action.action === 'wait') {
    await new Promise(resolve => setTimeout(resolve, parseInt(action.value) || 1000));
  }
}

// OCR Processing
async function processImageWithOCR(imageElement) {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = imageElement.width;
    canvas.height = imageElement.height;
    ctx.drawImage(imageElement, 0, 0);
    
    const imageData = canvas.toDataURL('image/png');
    
    const response = await chrome.runtime.sendMessage({
      action: 'ocr_process',
      imageData: imageData,
      apiKey: profileMemory.apiKey
    });
    
    logAudit('ocr_processed', { text: response.text });
    return response.text;
  } catch (error) {
    console.error('OCR processing failed:', error);
    return null;
  }
}

// Visual OCR Select Mode
function toggleOcrMode() {
  if (isRecording) stopRecordingMode();
  if (isBubbleModeActive) deactivateBubbleMode();

  const ocrBtn = panelEl.querySelector('#bf-ocr-btn');
  if (isOcrModeActive) {
    deactivateOcrMode();
  } else {
    isOcrModeActive = true;
    if (ocrBtn) ocrBtn.classList.add('bf-btn-active');
    document.body.style.cursor = 'crosshair';
    
    // Enable visual targeting listeners
    document.addEventListener('mousemove', handleOcrMouseMove);
    document.addEventListener('click', handleOcrClick, true);
    showToast('OCR Mode Active', 'Click on any image on the page to extract its text.', 'info');
  }
}

function deactivateOcrMode() {
  isOcrModeActive = false;
  const ocrBtn = panelEl.querySelector('#bf-ocr-btn');
  if (ocrBtn) {
    ocrBtn.classList.remove('bf-btn-active');
  }
  document.body.style.cursor = '';
  highlightEl.style.display = 'none';
  currentHighlightedElement = null;

  document.removeEventListener('mousemove', handleOcrMouseMove);
  document.removeEventListener('click', handleOcrClick, true);
}

function handleOcrMouseMove(e) {
  if (e.target.closest('#bf-panel') || e.target.closest('.bf-trigger-btn') || e.target.closest('.bf-bubble') || e.target.closest('#bf-tooltip') || e.target.closest('.bf-modal-overlay')) {
    highlightEl.style.display = 'none';
    currentHighlightedElement = null;
    return;
  }

  // Only highlight image elements
  if (e.target.tagName !== 'IMG') {
    highlightEl.style.display = 'none';
    currentHighlightedElement = null;
    return;
  }

  currentHighlightedElement = e.target;
  const rect = currentHighlightedElement.getBoundingClientRect();
  
  highlightEl.style.width = `${rect.width + 8}px`;
  highlightEl.style.height = `${rect.height + 8}px`;
  highlightEl.style.top = `${rect.top + window.scrollY - 4}px`;
  highlightEl.style.left = `${rect.left + window.scrollX - 4}px`;
  highlightEl.style.display = 'block';
}

async function handleOcrClick(e) {
  if (isOcrModeActive) {
    e.preventDefault();
    e.stopPropagation();

    if (currentHighlightedElement && currentHighlightedElement.tagName === 'IMG') {
      const img = currentHighlightedElement;
      deactivateOcrMode();
      
      showToast('Processing OCR', 'Extracting image text with Groq Vision...', 'info');
      
      try {
        const src = img.src;
        let resultText = '';
        
        if (src) {
          resultText = await new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({
              action: 'ocr_process',
              imageData: src,
              apiKey: profileMemory.apiKey
            }, (response) => {
              if (response && response.text) {
                resolve(response.text);
              } else if (response && response.error) {
                reject(new Error(response.error));
              } else {
                reject(new Error('OCR transcription failed'));
              }
            });
          });
        } else {
          resultText = await processImageWithOCR(img);
        }

        if (resultText) {
          showOcrResultModal(resultText);
        } else {
          showToast('OCR Failed', 'No text could be extracted from image.', 'warning');
        }
      } catch (err) {
        console.error('OCR Error:', err);
        showToast('OCR Error', err.message || 'Failed to process image.', 'error');
      }
    } else {
      deactivateOcrMode();
    }
  }
}

function showOcrResultModal(text) {
  document.getElementById('bf-ocr-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'bf-ocr-modal';
  modal.className = 'bf-reset bf-modal-overlay';
  modal.innerHTML = `
    <div class="bf-modal-content">
      <div class="bf-modal-header">
        <span class="bf-modal-title">🖼️ OCR Text Extraction</span>
        <button class="bf-modal-close" id="bf-ocr-modal-close">&times;</button>
      </div>
      <div class="bf-modal-body">
        <textarea readonly class="bf-modal-textarea" id="bf-ocr-text-result">${text}</textarea>
      </div>
      <div class="bf-modal-footer">
        <button class="bf-btn bf-btn-secondary" id="bf-ocr-modal-copy">📋 Copy Text</button>
        <button class="bf-btn bf-btn-primary" id="bf-ocr-modal-done">Done</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector('#bf-ocr-modal-close').addEventListener('click', () => modal.remove());
  modal.querySelector('#bf-ocr-modal-done').addEventListener('click', () => modal.remove());
  modal.querySelector('#bf-ocr-modal-copy').addEventListener('click', () => {
    navigator.clipboard.writeText(text);
    const copyBtn = modal.querySelector('#bf-ocr-modal-copy');
    copyBtn.textContent = '✅ Copied!';
    setTimeout(() => copyBtn.textContent = '📋 Copy Text', 2000);
  });
}

// Toast notification component
function showToast(title, message, type = 'info') {
  let container = document.getElementById('bf-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'bf-toast-container';
    container.className = 'bf-reset';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `bf-toast bf-toast-${type}`;
  
  let icon = 'ℹ️';
  if (type === 'success') icon = '✅';
  if (type === 'error') icon = '❌';
  if (type === 'warning') icon = '⚠️';

  toast.innerHTML = `
    <div class="bf-toast-icon">${icon}</div>
    <div class="bf-toast-content">
      <div class="bf-toast-title">${title}</div>
      <div class="bf-toast-msg">${message}</div>
    </div>
  `;

  container.appendChild(toast);
  setTimeout(() => toast.classList.add('bf-toast-show'), 10);

  setTimeout(() => {
    toast.classList.remove('bf-toast-show');
    toast.classList.add('bf-toast-hide');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// Analytics Tracking
function trackAnalytics(eventType, data) {
  chrome.runtime.sendMessage({
    action: 'log_analytics',
    data: {
      type: eventType,
      ...data,
      timestamp: new Date().toISOString()
    }
  });
}

// Initialize drag-drop on panel creation
function enhancePanelWithNewFeatures() {
  enableStepDragDrop();
  
  // Add new buttons to panel
  const controlsDiv = panelEl.querySelector('.bf-controls');
  
  const newButtons = `
    <button class="bf-btn bf-btn-secondary" id="bf-schedule-btn" style="font-size: 11px;">⏰ Schedule</button>
    <button class="bf-btn bf-btn-secondary" id="bf-marketplace-btn" style="font-size: 11px;">🛒 Marketplace</button>
    <button class="bf-btn bf-btn-secondary" id="bf-analytics-btn" style="font-size: 11px;">📊 Analytics</button>
    <button class="bf-btn bf-btn-secondary" id="bf-agent-btn" style="font-size: 11px;">🤖 Agent Mode</button>
    <button class="bf-btn bf-btn-secondary" id="bf-gesture-btn" style="font-size: 11px;">✋ Gestures</button>
    <button class="bf-btn bf-btn-secondary" id="bf-whisper-btn" style="font-size: 11px;">🎤 Whisper</button>
    <button class="bf-btn bf-btn-secondary" id="bf-ocr-btn" style="font-size: 11px;">🖼️ OCR Page</button>
  `;
  
  controlsDiv.insertAdjacentHTML('beforeend', newButtons);
  
  // Bind new button events
  panelEl.querySelector('#bf-schedule-btn')?.addEventListener('click', openScheduleDialog);
  panelEl.querySelector('#bf-marketplace-btn')?.addEventListener('click', openMarketplace);
  panelEl.querySelector('#bf-analytics-btn')?.addEventListener('click', openAnalytics);
  panelEl.querySelector('#bf-agent-btn')?.addEventListener('click', () => {
    const goal = prompt('Enter your goal for the autonomous agent:');
    if (goal) enableAgentMode(goal);
  });
  panelEl.querySelector('#bf-gesture-btn')?.addEventListener('click', enableGestureMode);
  panelEl.querySelector('#bf-whisper-btn')?.addEventListener('click', () => {
    if (whisperRecording) {
      stopWhisperDictation();
    } else {
      startWhisperDictation();
    }
  });
  panelEl.querySelector('#bf-ocr-btn')?.addEventListener('click', toggleOcrMode);
}

function openScheduleDialog() {
  // Remove existing modal if any
  document.getElementById('bf-schedule-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'bf-schedule-modal';
  modal.className = 'bf-reset bf-modal-overlay';
  modal.innerHTML = `
    <div class="bf-modal-content">
      <div class="bf-modal-header">
        <span class="bf-modal-title">⏰ Schedule Current Workflow</span>
        <button class="bf-modal-close" id="bf-sched-modal-close">&times;</button>
      </div>
      <div class="bf-modal-body" style="display: flex; flex-direction: column; gap: 12px;">
        <div class="bf-input-group">
          <label>Workflow Name</label>
          <input type="text" id="bf-sched-name" value="Automation - ${document.title || 'Untitled'}">
        </div>
        <div class="bf-input-group">
          <label>Schedule Type</label>
          <select id="bf-sched-type">
            <option value="interval">Interval (Minutes)</option>
            <option value="daily">Daily at Time</option>
            <option value="time">One-time Specific Date/Time</option>
          </select>
        </div>
        
        <div class="bf-input-group" id="bf-sched-interval-group">
          <label>Interval (Minutes)</label>
          <input type="number" id="bf-sched-interval" value="15" min="1">
        </div>
        
        <div class="bf-input-group" id="bf-sched-daily-group" style="display: none;">
          <label>Time (HH:MM)</label>
          <input type="time" id="bf-sched-time" value="09:00">
        </div>
        
        <div class="bf-input-group" id="bf-sched-datetime-group" style="display: none;">
          <label>Date and Time</label>
          <input type="datetime-local" id="bf-sched-datetime">
        </div>

        <div class="bf-input-group">
          <label>Target URL</label>
          <input type="text" id="bf-sched-url" value="${window.location.href}">
        </div>
      </div>
      <div class="bf-modal-footer">
        <button class="bf-btn bf-btn-secondary" id="bf-sched-modal-cancel">Cancel</button>
        <button class="bf-btn bf-btn-primary" id="bf-sched-modal-save">Schedule Workflow</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Set default datetime to local plus 1 hour
  const defaultDateTime = new Date();
  defaultDateTime.setHours(defaultDateTime.getHours() + 1);
  defaultDateTime.setMinutes(0);
  const offset = defaultDateTime.getTimezoneOffset();
  const adjustedDate = new Date(defaultDateTime.getTime() - (offset*60*1000));
  modal.querySelector('#bf-sched-datetime').value = adjustedDate.toISOString().slice(0, 16);

  // Toggle display logic based on type change
  const typeSelect = modal.querySelector('#bf-sched-type');
  const intervalGroup = modal.querySelector('#bf-sched-interval-group');
  const dailyGroup = modal.querySelector('#bf-sched-daily-group');
  const datetimeGroup = modal.querySelector('#bf-sched-datetime-group');

  typeSelect.addEventListener('change', () => {
    intervalGroup.style.display = 'none';
    dailyGroup.style.display = 'none';
    datetimeGroup.style.display = 'none';

    if (typeSelect.value === 'interval') {
      intervalGroup.style.display = 'flex';
    } else if (typeSelect.value === 'daily') {
      dailyGroup.style.display = 'flex';
    } else if (typeSelect.value === 'time') {
      datetimeGroup.style.display = 'flex';
    }
  });

  modal.querySelector('#bf-sched-modal-close').addEventListener('click', () => modal.remove());
  modal.querySelector('#bf-sched-modal-cancel').addEventListener('click', () => modal.remove());
  
  modal.querySelector('#bf-sched-modal-save').addEventListener('click', () => {
    const name = modal.querySelector('#bf-sched-name').value.trim();
    const type = typeSelect.value;
    const intervalMinutes = parseInt(modal.querySelector('#bf-sched-interval').value);
    const time = modal.querySelector('#bf-sched-time').value;
    const datetimeString = modal.querySelector('#bf-sched-datetime').value;
    const url = modal.querySelector('#bf-sched-url').value.trim();

    if (!name) {
      alert('Please enter a workflow name.');
      return;
    }

    const schedule = {
      id: `schedule_${Date.now()}`,
      name: name,
      type: type,
      url: url,
      workflow: steps,
      enabled: true
    };

    if (type === 'interval') {
      if (isNaN(intervalMinutes) || intervalMinutes < 1) {
        alert('Please enter a valid interval in minutes.');
        return;
      }
      schedule.intervalMinutes = intervalMinutes;
    } else if (type === 'daily') {
      if (!time) {
        alert('Please enter a valid daily run time.');
        return;
      }
      schedule.time = time;
    } else if (type === 'time') {
      if (!datetimeString) {
        alert('Please enter a valid date and time.');
        return;
      }
      schedule.datetime = datetimeString.replace('T', ' ');
    }

    chrome.runtime.sendMessage({
      action: 'schedule_workflow',
      schedule
    }, (response) => {
      if (response && response.success) {
        showToast('Workflow Scheduled', `"${name}" will run on schedule.`, 'success');
        modal.remove();
      } else {
        showToast('Scheduling Failed', response?.error || 'Unknown error occurred.', 'error');
      }
    });
  });
}

function openMarketplace() {
  chrome.tabs.create({ url: chrome.runtime.getURL('marketplace.html') });
}

function openAnalytics() {
  chrome.runtime.sendMessage({ action: 'get_analytics' }, (response) => {
    if (response.analytics) {
      const stats = response.analytics;
      alert(`Analytics Dashboard\n\nTotal Runs: ${stats.totalRuns}\nSuccessful: ${stats.successfulRuns}\nFailed: ${stats.failedRuns}\nTime Saved: ${Math.round(stats.timeSaved / 60)} minutes`);
    }
  });
}

// Load audit log on init
chrome.storage.local.get(['auditLog'], (result) => {
  if (result.auditLog) {
    auditLog = result.auditLog;
  }
});

// Track analytics on playback
const originalRunPlayback = runPlayback;
runPlayback = async function() {
  const startTime = Date.now();
  trackAnalytics('run_start', { stepCount: steps.length });
  
  try {
    await originalRunPlayback();
    const timeSaved = (Date.now() - startTime) / 1000;
    trackAnalytics('run_success', { timeSaved, stepCount: steps.length });
  } catch (error) {
    trackAnalytics('run_failure', { error: error.message });
  }
};
      });
    });
  });
  
  return elements.slice(0, 50);
}

// Listen for direct launch messages from Popup action
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggle_dashboard') {
    toggleDashboard();
    sendResponse({ success: true });
  }
});

// Proactively run initialization
init();
