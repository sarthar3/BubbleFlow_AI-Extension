document.addEventListener('DOMContentLoaded', async () => {
  const launchBtn = document.getElementById('launch-btn');
  const marketplaceBtn = document.getElementById('marketplace-btn');
  const analyticsBtn = document.getElementById('analytics-btn');
  const apiKeyInput = document.getElementById('api-key');
  const modelSelect = document.getElementById('model-select');
  const saveBtn = document.getElementById('save-btn');
  const profileNameInput = document.getElementById('profile-name');
  const profileEmailInput = document.getElementById('profile-email');
  const profilePhoneInput = document.getElementById('profile-phone');
  const profileBioInput = document.getElementById('profile-bio');
  const workspaceSelect = document.getElementById('workspace-select');
  const newWorkspaceBtn = document.getElementById('new-workspace-btn');
  const scheduleBtn = document.getElementById('schedule-btn');
  const monitorBtn = document.getElementById('monitor-btn');
  const auditBtn = document.getElementById('audit-btn');

  // Load saved configurations
  chrome.storage.local.get([
    'groqApiKey',
    'groqModel',
    'profileName',
    'profileEmail',
    'profilePhone',
    'profileBio',
    'currentWorkspace',
    'workspaces'
  ], (result) => {
    if (result.groqApiKey) apiKeyInput.value = result.groqApiKey;
    if (result.groqModel) modelSelect.value = result.groqModel;
    if (result.profileName) profileNameInput.value = result.profileName;
    if (result.profileEmail) profileEmailInput.value = result.profileEmail;
    if (result.profilePhone) profilePhoneInput.value = result.profilePhone;
    if (result.profileBio) profileBioInput.value = result.profileBio;
    if (result.currentWorkspace) workspaceSelect.value = result.currentWorkspace;
    
    // Load workspaces
    if (result.workspaces) {
      Object.keys(result.workspaces).forEach(name => {
        if (!Array.from(workspaceSelect.options).find(opt => opt.value === name)) {
          const option = document.createElement('option');
          option.value = name;
          option.textContent = name.charAt(0).toUpperCase() + name.slice(1);
          workspaceSelect.appendChild(option);
        }
      });
    }
  });

  // Save configurations
  saveBtn.addEventListener('click', () => {
    const groqApiKey = apiKeyInput.value.trim();
    const groqModel = modelSelect.value;
    const profileName = profileNameInput.value.trim();
    const profileEmail = profileEmailInput.value.trim();
    const profilePhone = profilePhoneInput.value.trim();
    const profileBio = profileBioInput.value.trim();

    chrome.storage.local.set({ 
      groqApiKey, 
      groqModel,
      profileName,
      profileEmail,
      profilePhone,
      profileBio
    }, () => {
      saveBtn.textContent = 'Configuration Saved!';
      saveBtn.style.borderColor = '#14b8a6';
      saveBtn.style.color = '#14b8a6';
      
      setTimeout(() => {
        saveBtn.textContent = 'Save Configuration';
        saveBtn.style.borderColor = '';
        saveBtn.style.color = '';
      }, 2000);
    });
  });

  // Launch dashboard in current tab
  launchBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    // Send a message to the content script in the active tab to toggle the dashboard
    chrome.tabs.sendMessage(tab.id, { action: 'toggle_dashboard' }, (response) => {
      // If content script is not yet active, inject it or let user know
      if (chrome.runtime.lastError) {
        // Run script directly using scripting API
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        }, () => {
          chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ['content.css']
          }, () => {
            // Retry sending message after script injection
            setTimeout(() => {
              chrome.tabs.sendMessage(tab.id, { action: 'toggle_dashboard' });
            }, 100);
          });
        });
      }
    });
    
    // Close the popup after launching so the user can interact with the page
    window.close();
  });
  
  // Marketplace button
  marketplaceBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('marketplace.html') });
  });
  
  // Analytics button
  analyticsBtn.addEventListener('click', async () => {
    const response = await chrome.runtime.sendMessage({ action: 'get_analytics' });
    if (response.analytics) {
      const stats = response.analytics;
      const message = `Analytics Dashboard\n\n` +
        `Total Runs: ${stats.totalRuns}\n` +
        `Successful: ${stats.successfulRuns}\n` +
        `Failed: ${stats.failedRuns}\n` +
        `Time Saved: ${Math.round(stats.timeSaved / 60)} minutes\n` +
        `Last Run: ${stats.lastRun ? new Date(stats.lastRun).toLocaleString() : 'Never'}`;
      alert(message);
    }
  });
  
  // Workspace management
  workspaceSelect.addEventListener('change', () => {
    const workspace = workspaceSelect.value;
    chrome.storage.local.set({ currentWorkspace: workspace });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'switch_workspace',
          workspace
        });
      }
    });
  });
  
  newWorkspaceBtn.addEventListener('click', () => {
    const name = prompt('Enter new workspace name:');
    if (name && name.trim()) {
      const option = document.createElement('option');
      option.value = name.toLowerCase();
      option.textContent = name;
      workspaceSelect.appendChild(option);
      workspaceSelect.value = name.toLowerCase();
      
      chrome.storage.local.get(['workspaces'], (result) => {
        const workspaces = result.workspaces || {};
        workspaces[name.toLowerCase()] = { steps: [], folders: [] };
        chrome.storage.local.set({
          workspaces,
          currentWorkspace: name.toLowerCase()
        });
      });
    }
  });
  
  // Schedule workflow
  scheduleBtn.addEventListener('click', () => {
    const name = prompt('Workflow name:');
    if (!name) return;
    
    const type = prompt('Schedule type (daily/interval/time):');
    if (!type) return;
    
    let schedule = { id: `schedule_${Date.now()}`, name, type, enabled: true };
    
    if (type === 'daily') {
      const time = prompt('Time (HH:MM):');
      if (time) schedule.time = time;
    } else if (type === 'interval') {
      const minutes = prompt('Interval in minutes:');
      if (minutes) schedule.intervalMinutes = parseInt(minutes);
    } else if (type === 'time') {
      const datetime = prompt('Date and time (YYYY-MM-DD HH:MM):');
      if (datetime) schedule.datetime = datetime;
    }
    
    const url = prompt('Target URL:');
    if (url) schedule.url = url;
    
    chrome.runtime.sendMessage({ action: 'schedule_workflow', schedule }, (response) => {
      if (response.success) {
        alert('Workflow scheduled successfully!');
      }
    });
  });
  
  // Add page monitor
  monitorBtn.addEventListener('click', () => {
    const name = prompt('Monitor name:');
    if (!name) return;
    
    const url = prompt('URL to monitor:');
    if (!url) return;
    
    const conditionType = prompt('Condition type (text_contains/text_not_contains/price_below):');
    if (!conditionType) return;
    
    const conditionValue = prompt('Condition value:');
    if (!conditionValue) return;
    
    const monitor = {
      id: `monitor_${Date.now()}`,
      name,
      url,
      condition: { type: conditionType, value: conditionValue },
      checkIntervalMinutes: 5,
      enabled: true,
      alertMessage: `Monitor alert: ${name}`
    };
    
    chrome.runtime.sendMessage({ action: 'add_monitor', monitor }, (response) => {
      if (response.success) {
        alert('Page monitor added successfully!');
      }
    });
  });
  
  // Export audit log
  auditBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'export_audit_log' });
      }
    });
  });
});
