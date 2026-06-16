// Background service worker for proxying API requests and managing state

// Global state for multi-tab coordination
let multiTabState = {
  activeWorkflow: null,
  tabSequence: [],
  currentTabIndex: 0,
  sharedVariables: {}
};

// Analytics tracking
let analytics = {
  totalRuns: 0,
  successfulRuns: 0,
  failedRuns: 0,
  timeSaved: 0,
  lastRun: null
};

chrome.runtime.onInstalled.addListener(() => {
  console.log('BubbleFlow AI background service worker initialized');
  
  // Initialize storage
  chrome.storage.local.get(['analytics', 'schedules', 'monitors'], (result) => {
    if (result.analytics) analytics = result.analytics;
    if (result.schedules) setupScheduledWorkflows(result.schedules);
    if (result.monitors) setupPageMonitors(result.monitors);
  });
});

// Listener for messages from popup or content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'call_groq') {
    const { apiKey, model, systemPrompt, userPrompt } = message;

    if (!apiKey) {
      sendResponse({ error: 'API key is missing. Please set it in the settings.' });
      return true;
    }

    callGroqAI(apiKey, model, systemPrompt, userPrompt)
      .then((data) => sendResponse({ data }))
      .catch((error) => sendResponse({ error: error.message }));

    return true;
  }
  
  // Multi-tab coordination
  if (message.action === 'multi_tab_init') {
    multiTabState.activeWorkflow = message.workflow;
    multiTabState.tabSequence = message.tabs;
    multiTabState.currentTabIndex = 0;
    sendResponse({ success: true });
    return true;
  }
  
  if (message.action === 'multi_tab_next') {
    multiTabState.currentTabIndex++;
    if (multiTabState.currentTabIndex < multiTabState.tabSequence.length) {
      const nextTab = multiTabState.tabSequence[multiTabState.currentTabIndex];
      chrome.tabs.update(nextTab.tabId, { active: true }, () => {
        sendResponse({ success: true, tabId: nextTab.tabId });
      });
    } else {
      sendResponse({ success: true, completed: true });
    }
    return true;
  }
  
  if (message.action === 'multi_tab_share_var') {
    multiTabState.sharedVariables[message.key] = message.value;
    sendResponse({ success: true });
    return true;
  }
  
  if (message.action === 'multi_tab_get_var') {
    sendResponse({ value: multiTabState.sharedVariables[message.key] });
    return true;
  }
  
  // Webhook integration
  if (message.action === 'trigger_webhook') {
    triggerWebhook(message.url, message.data)
      .then((response) => sendResponse({ success: true, response }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  // Analytics
  if (message.action === 'log_analytics') {
    logAnalytics(message.data);
    sendResponse({ success: true });
    return true;
  }
  
  if (message.action === 'get_analytics') {
    sendResponse({ analytics });
    return true;
  }
  
  // Scheduling
  if (message.action === 'schedule_workflow') {
    scheduleWorkflow(message.schedule)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  if (message.action === 'cancel_schedule') {
    chrome.alarms.clear(message.alarmName, (wasCleared) => {
      sendResponse({ success: wasCleared });
    });
    return true;
  }
  
  // Page monitoring
  if (message.action === 'add_monitor') {
    addPageMonitor(message.monitor)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  // Marketplace
  if (message.action === 'fetch_marketplace') {
    fetchMarketplaceRecipes()
      .then((recipes) => sendResponse({ recipes }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  if (message.action === 'publish_recipe') {
    publishRecipe(message.recipe)
      .then((result) => sendResponse({ success: true, result }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  // OCR Processing
  if (message.action === 'ocr_process') {
    processOCR(message.imageData, message.apiKey)
      .then((text) => sendResponse({ text }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
  
  // Whisper transcription
  if (message.action === 'whisper_transcribe') {
    transcribeWithWhisper(message.audioData, message.apiKey)
      .then((text) => sendResponse({ text }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
});

// Keyboard shortcuts
chrome.commands.onCommand.addListener((command) => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'keyboard_shortcut',
        command
      });
    }
  });
});

// Alarm listener for scheduled workflows
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith('workflow_')) {
    executeScheduledWorkflow(alarm.name);
  } else if (alarm.name.startsWith('monitor_')) {
    checkPageMonitor(alarm.name);
  }
});

/**
 * Proxy fetch request to Groq API
 */
async function callGroqAI(apiKey, model, systemPrompt, userPrompt) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  
  const payload = {
    model: model || 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.1, // Low temp for structured/precise output
    response_format: { type: 'json_object' }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const errMsg = errData.error?.message || `HTTP ${response.status} Error`;
    throw new Error(`Groq AI request failed: ${errMsg}`);
  }

  return await response.json();
}

/**
 * Proxy fetch request to Groq API
 */
async function callGroqAI(apiKey, model, systemPrompt, userPrompt) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  
  const payload = {
    model: model || 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const errMsg = errData.error?.message || `HTTP ${response.status} Error`;
    throw new Error(`Groq AI request failed: ${errMsg}`);
  }

  return await response.json();
}

/**
 * Trigger webhook with data
 */
async function triggerWebhook(url, data) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });
  
  if (!response.ok) {
    throw new Error(`Webhook failed: ${response.status}`);
  }
  
  return await response.json().catch(() => ({ success: true }));
}

/**
 * Log analytics data
 */
function logAnalytics(data) {
  if (data.type === 'run_start') {
    analytics.totalRuns++;
  } else if (data.type === 'run_success') {
    analytics.successfulRuns++;
    analytics.timeSaved += data.timeSaved || 0;
  } else if (data.type === 'run_failure') {
    analytics.failedRuns++;
  }
  
  analytics.lastRun = new Date().toISOString();
  
  chrome.storage.local.set({ analytics });
}

/**
 * Schedule workflow execution
 */
async function scheduleWorkflow(schedule) {
  const alarmName = `workflow_${schedule.id}`;
  
  if (schedule.type === 'interval') {
    // Periodic execution (e.g., every 5 minutes)
    chrome.alarms.create(alarmName, {
      periodInMinutes: schedule.intervalMinutes
    });
  } else if (schedule.type === 'time') {
    // Specific time execution
    const now = new Date();
    const scheduledTime = new Date(schedule.datetime);
    const delayInMinutes = Math.max(1, (scheduledTime - now) / 60000);
    
    chrome.alarms.create(alarmName, {
      delayInMinutes: delayInMinutes
    });
  } else if (schedule.type === 'daily') {
    // Daily at specific time
    const now = new Date();
    const [hours, minutes] = schedule.time.split(':');
    const scheduledTime = new Date();
    scheduledTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    
    if (scheduledTime <= now) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }
    
    const delayInMinutes = (scheduledTime - now) / 60000;
    
    chrome.alarms.create(alarmName, {
      delayInMinutes: delayInMinutes,
      periodInMinutes: 24 * 60 // Repeat daily
    });
  }
  
  // Save schedule to storage
  chrome.storage.local.get(['schedules'], (result) => {
    const schedules = result.schedules || [];
    schedules.push(schedule);
    chrome.storage.local.set({ schedules });
  });
}

/**
 * Setup scheduled workflows on startup
 */
function setupScheduledWorkflows(schedules) {
  schedules.forEach(schedule => {
    if (schedule.enabled) {
      scheduleWorkflow(schedule);
    }
  });
}

/**
 * Execute scheduled workflow
 */
async function executeScheduledWorkflow(alarmName) {
  const workflowId = alarmName.replace('workflow_', '');
  
  chrome.storage.local.get(['schedules'], async (result) => {
    const schedules = result.schedules || [];
    const schedule = schedules.find(s => s.id === workflowId);
    
    if (!schedule || !schedule.enabled) return;
    
    // Find or create tab for execution
    const tabs = await chrome.tabs.query({ url: schedule.url });
    let targetTab;
    
    if (tabs.length > 0) {
      targetTab = tabs[0];
      await chrome.tabs.update(targetTab.id, { active: true });
    } else {
      targetTab = await chrome.tabs.create({ url: schedule.url });
      await new Promise(resolve => setTimeout(resolve, 3000)); // Wait for page load
    }
    
    // Send execution command to content script
    chrome.tabs.sendMessage(targetTab.id, {
      action: 'execute_scheduled_workflow',
      workflow: schedule.workflow
    });
    
    // Send notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title: 'BubbleFlow AI',
      message: `Executing scheduled workflow: ${schedule.name}`
    });
  });
}

/**
 * Add page monitor
 */
async function addPageMonitor(monitor) {
  const alarmName = `monitor_${monitor.id}`;
  
  chrome.alarms.create(alarmName, {
    periodInMinutes: monitor.checkIntervalMinutes || 5
  });
  
  chrome.storage.local.get(['monitors'], (result) => {
    const monitors = result.monitors || [];
    monitors.push(monitor);
    chrome.storage.local.set({ monitors });
  });
}

/**
 * Setup page monitors on startup
 */
function setupPageMonitors(monitors) {
  monitors.forEach(monitor => {
    if (monitor.enabled) {
      const alarmName = `monitor_${monitor.id}`;
      chrome.alarms.create(alarmName, {
        periodInMinutes: monitor.checkIntervalMinutes || 5
      });
    }
  });
}

/**
 * Check page monitor
 */
async function checkPageMonitor(alarmName) {
  const monitorId = alarmName.replace('monitor_', '');
  
  chrome.storage.local.get(['monitors'], async (result) => {
    const monitors = result.monitors || [];
    const monitor = monitors.find(m => m.id === monitorId);
    
    if (!monitor || !monitor.enabled) return;
    
    try {
      const response = await fetch(monitor.url);
      const html = await response.text();
      
      let conditionMet = false;
      
      if (monitor.condition.type === 'text_contains') {
        conditionMet = html.includes(monitor.condition.value);
      } else if (monitor.condition.type === 'text_not_contains') {
        conditionMet = !html.includes(monitor.condition.value);
      } else if (monitor.condition.type === 'price_below') {
        const priceMatch = html.match(/\$?(\d+\.?\d*)/);
        if (priceMatch) {
          const price = parseFloat(priceMatch[1]);
          conditionMet = price < parseFloat(monitor.condition.value);
        }
      }
      
      if (conditionMet) {
        // Send notification
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icon.png',
          title: 'BubbleFlow AI Monitor Alert',
          message: monitor.alertMessage || `Condition met for: ${monitor.name}`
        });
        
        // Trigger webhook if configured
        if (monitor.webhookUrl) {
          await triggerWebhook(monitor.webhookUrl, {
            monitor: monitor.name,
            url: monitor.url,
            condition: monitor.condition,
            timestamp: new Date().toISOString()
          });
        }
        
        // Execute workflow if configured
        if (monitor.workflowId) {
          const tabs = await chrome.tabs.query({ url: monitor.url });
          if (tabs.length > 0) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'execute_monitor_workflow',
              workflowId: monitor.workflowId
            });
          }
        }
      }
    } catch (error) {
      console.error('Monitor check failed:', error);
    }
  });
}

/**
 * Fetch marketplace recipes
 */
async function fetchMarketplaceRecipes() {
  // This would connect to a real marketplace API
  // For now, return mock data
  return [
    {
      id: 'recipe_1',
      name: 'LinkedIn Easy Apply',
      description: 'Automatically apply to jobs on LinkedIn',
      author: 'BubbleFlow Community',
      downloads: 1250,
      rating: 4.8,
      steps: []
    },
    {
      id: 'recipe_2',
      name: 'Amazon Price Tracker',
      description: 'Monitor and compare prices across products',
      author: 'BubbleFlow Community',
      downloads: 890,
      rating: 4.6,
      steps: []
    }
  ];
}

/**
 * Publish recipe to marketplace
 */
async function publishRecipe(recipe) {
  // This would upload to a real marketplace API
  // For now, save locally
  chrome.storage.local.get(['publishedRecipes'], (result) => {
    const published = result.publishedRecipes || [];
    published.push({
      ...recipe,
      publishedAt: new Date().toISOString(),
      downloads: 0,
      rating: 0
    });
    chrome.storage.local.set({ publishedRecipes: published });
  });
  
  return { success: true, recipeId: `recipe_${Date.now()}` };
}

/**
 * Process OCR using Groq Vision (or external OCR API)
 */
async function processOCR(imageData, apiKey) {
  if (!apiKey) {
    throw new Error('API key is missing. Please set it in the settings.');
  }

  let finalImageData = imageData;

  // Resolve CORS by fetching inside service worker if it is an external URL
  if (imageData.startsWith('http://') || imageData.startsWith('https://')) {
    try {
      const imgRes = await fetch(imageData);
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
      const blob = await imgRes.blob();
      const buffer = await blob.arrayBuffer();
      let binary = '';
      const bytes = new Uint8Array(buffer);
      const len = bytes.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      const mimeType = blob.type || 'image/png';
      finalImageData = `data:${mimeType};base64,${base64}`;
    } catch (e) {
      console.error('Failed to resolve image URL to base64 in service worker:', e);
      throw new Error(`Failed to fetch image: ${e.message}`);
    }
  }

  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const payload = {
    model: 'llama-3.2-11b-vision-preview',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extract and transcribe all readable text from this image. Output ONLY the extracted text. Keep layout formatting if possible. Do not include markdown code block syntax, metadata, or extra explanation.'
          },
          {
            type: 'image_url',
            image_url: {
              url: finalImageData
            }
          }
        ]
      }
    ],
    temperature: 0.1
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const errMsg = errData.error?.message || `HTTP ${response.status} Error`;
    throw new Error(`Groq Vision OCR failed: ${errMsg}`);
  }

  const result = await response.json();
  if (result.choices && result.choices[0] && result.choices[0].message) {
    return result.choices[0].message.content.trim();
  }
  throw new Error('Invalid response from Groq Vision API');
}

/**
 * Transcribe audio using Groq Whisper
 */
async function transcribeWithWhisper(audioData, apiKey) {
  const url = 'https://api.groq.com/openai/v1/audio/transcriptions';
  
  const formData = new FormData();
  formData.append('file', audioData);
  formData.append('model', 'whisper-large-v3');
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`
    },
    body: formData
  });
  
  if (!response.ok) {
    throw new Error(`Whisper transcription failed: ${response.status}`);
  }
  
  const result = await response.json();
  return result.text;
}
