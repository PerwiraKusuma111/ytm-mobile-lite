(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    layout: 'full',
    liteMode: true,
    audioOnly: true,
    ambientColor: true,
    autoContinue: true
  };

  const storageArea = chrome.storage.sync || chrome.storage.local;
  const toggleIds = ['enabled', 'liteMode', 'audioOnly', 'ambientColor', 'autoContinue'];
  const controlsPanel = document.getElementById('controls-panel');
  const fullBtn = document.getElementById('layout-full');
  const frameBtn = document.getElementById('layout-frame');

  function renderUI(state) {
    for (const id of toggleIds) {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(state[id]);
    }
    const isFrame = state.layout === 'frame';
    fullBtn.classList.toggle('active', !isFrame);
    frameBtn.classList.toggle('active', isFrame);
    controlsPanel.classList.toggle('disabled-block', !state.enabled);
  }

  function updateSetting(patch) {
    storageArea.set(patch);
  }

  storageArea.get(DEFAULT_SETTINGS, (stored) => {
    const state = { ...DEFAULT_SETTINGS, ...stored };
    renderUI(state);
  });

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

  fullBtn.addEventListener('click', () => {
    fullBtn.classList.add('active');
    frameBtn.classList.remove('active');
    updateSetting({ layout: 'full' });
  });

  frameBtn.addEventListener('click', () => {
    frameBtn.classList.add('active');
    fullBtn.classList.remove('active');
    updateSetting({ layout: 'frame' });
  });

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

  document.getElementById('open-tab').addEventListener('click', () => {
    if (chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: 'https://music.youtube.com' });
    }
    window.close();
  });
})();
