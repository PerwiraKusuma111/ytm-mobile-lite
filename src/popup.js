(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    layout: 'frame',
    liteMode: true,
    audioOnly: false,
    ambientColor: true,
    autoContinue: true
  };

  const storageArea = chrome.storage.sync || chrome.storage.local;
  const toggleIds = ['enabled', 'liteMode', 'audioOnly', 'ambientColor', 'autoContinue'];
  const controlsPanel = document.getElementById('controls-panel');
  const frameBtn = document.getElementById('layout-frame');
  const fluidBtn = document.getElementById('layout-fluid');

  function renderUI(state) {
    for (const id of toggleIds) {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(state[id]);
    }
    const isFrame = state.layout !== 'fluid';
    frameBtn.classList.toggle('active', isFrame);
    fluidBtn.classList.toggle('active', !isFrame);
    controlsPanel.classList.toggle('disabled-block', !state.enabled);
  }

  function updateSetting(patch) {
    storageArea.set(patch);
  }

  // Load initial settings
  storageArea.get(DEFAULT_SETTINGS, (stored) => {
    const state = { ...DEFAULT_SETTINGS, ...stored };
    renderUI(state);
  });

  // Toggle switches
  for (const id of toggleIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.addEventListener('change', () => {
      updateSetting({ [id]: el.checked });
      if (id === 'enabled') {
        controlsPanel.classList.toggle('disabled-block', !el.checked);
      }
    });
  }

  // Layout mode segmented buttons
  frameBtn.addEventListener('click', () => {
    frameBtn.classList.add('active');
    fluidBtn.classList.remove('active');
    updateSetting({ layout: 'frame' });
  });

  fluidBtn.addEventListener('click', () => {
    fluidBtn.classList.add('active');
    frameBtn.classList.remove('active');
    updateSetting({ layout: 'fluid' });
  });

  // Launch YouTube Music as a standalone mobile-proportioned mini window
  document.getElementById('open-mini-window').addEventListener('click', () => {
    if (chrome.windows && chrome.windows.create) {
      chrome.windows.create({
        url: 'https://music.youtube.com',
        type: 'popup',
        width: 430,
        height: 800
      });
    } else if (chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: 'https://music.youtube.com' });
    }
    window.close();
  });

  // Open YouTube Music in a standard browser tab
  document.getElementById('open-tab').addEventListener('click', () => {
    if (chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: 'https://music.youtube.com' });
    }
    window.close();
  });
})();
