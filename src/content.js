(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    layout: 'full',        // 'full' (100% edge-to-edge) | 'frame' (PC-only 430px centered)
    liteMode: true,
    audioOnly: true,
    ambientColor: true,
    autoContinue: true
  };

  let settings = { ...DEFAULT_SETTINGS };
  let appRoot = null;
  let activeView = 'home'; // 'home' | 'explore' | 'library' | 'search' | 'detail'
  let npOpen = false;
  let sheetOpen = false;
  let activeSheetTab = 0;  // 0: Up Next, 1: Lyrics, 2: Related
  let isSeeking = false;
  let lastTrackKey = '';
  let lastArtSrc = '';
  let ambientCanvas = null;
  let ambientCtx = null;
  let renderTimer = null;
  let sheetObserver = null;
  let popupObserver = null;
  let mediaBoundVideo = null;
  let playerBarBound = false;
  let contentObserverBound = false;
  let currentTrackTitle = '';
  let currentSearchQuery = '';

  const html = document.documentElement;
  const storageArea = (typeof chrome !== 'undefined' && chrome.storage)
    ? (chrome.storage.sync || chrome.storage.local)
    : null;

  /* ------------------------------------------------------------------------
     0. SVG Icons (Inline, zero network/font overhead)
     ------------------------------------------------------------------------ */
  const ICONS = {
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    explore: 'M12 10.9c-.61 0-1.1.49-1.1 1.1s.49 1.1 1.1 1.1c.61 0 1.1-.49 1.1-1.1s-.49-1.1-1.1-1.1zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm2.19 12.19L6 18l3.81-8.19L18 6l-3.81 8.19z',
    library: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8 12.5v-9l6 4.5-6 4.5z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    play: 'M8 5v14l11-7z',
    pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
    next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
    prev: 'M6 6h2v12H6zm3.5 6l8.5 6V6z',
    shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
    chevronDown: 'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    settings: 'M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.02 7.02 0 0 0-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z',
    like: 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z',
    dislike: 'M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z',
    newRelease: 'M23 12l-2.44-2.78.34-3.68-3.61-.82-1.89-3.18L12 3 8.6 1.54 6.71 4.72l-3.61.81.34 3.68L1 12l2.44 2.78-.34 3.69 3.61.82 1.89 3.18L12 21l3.4 1.46 1.89-3.18 3.61-.82-.34-3.68L23 12zm-10 5h-2v-2h2v2zm0-4h-2V7h2v6z',
    chart: 'M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z',
    mood: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z',
    refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z'
  };

  function svgIcon(name, cls = '') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (cls) svg.setAttribute('class', cls);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name] || ICONS.play);
    svg.appendChild(path);
    return svg;
  }

  function ytmLogoSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ytml-logo-icon');
    svg.innerHTML =
      '<circle cx="12" cy="12" r="11" fill="#ff0033"/>' +
      '<circle cx="12" cy="12" r="6.8" fill="none" stroke="#ffffff" stroke-width="1.35"/>' +
      '<polygon points="10.2,8.8 10.2,15.2 15.6,12" fill="#ffffff"/>';
    return svg;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'onClick') node.addEventListener('click', v);
      else if (k.startsWith('data-')) node.setAttribute(k, v);
      else node[k] = v;
    }
    for (const c of children) {
      if (c == null) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  /* ------------------------------------------------------------------------
     1. Viewport & Auto-Scale Calibration (Fixes Kiwi Browser Desktop Mode!)
     ------------------------------------------------------------------------ */
  function ensureMobileViewport() {
    if (!document.head) return;
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) {
      vp = document.createElement('meta');
      vp.name = 'viewport';
      document.head.appendChild(vp);
    }
    const desired = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    if (vp.getAttribute('content') !== desired) {
      vp.setAttribute('content', desired);
    }
  }

  function calibrateScale() {
    if (!appRoot) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 390;
    const sw = Math.min(window.screen.width || vw, window.screen.height || vw);
    const isTouch = (navigator.maxTouchPoints || 0) > 0 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    // When a mobile browser (e.g. Kiwi Browser) uses "Desktop site", it forces
    // a ~980px layout viewport zoomed out onto a ~390px phone screen.
    // Scaling --ytml-base proportionally makes the UI fill 100% edge-to-edge
    // at exact 1:1 native Android YouTube Music proportions!
    if (isTouch && vw > 520) {
      const targetW = Math.max(360, Math.min(sw || 390, 412));
      const scale = Math.max(1, Math.min(3.3, vw / targetW));
      appRoot.style.setProperty('--ytml-base', `${(16 * scale).toFixed(2)}px`);
    } else {
      appRoot.style.setProperty('--ytml-base', '16px');
    }
  }

  /* ------------------------------------------------------------------------
     2. Settings Sync
     ------------------------------------------------------------------------ */
  function applySettingsToDom() {
    html.setAttribute('data-ytm-mobile', settings.enabled ? 'on' : 'off');
    html.setAttribute('data-ytm-layout', settings.layout === 'frame' ? 'frame' : 'full');
    html.setAttribute('data-ytm-lite', settings.liteMode ? 'on' : 'off');
    html.setAttribute('data-ytm-audio-only', settings.audioOnly ? 'on' : 'off');

    if (settings.enabled) {
      ensureMobileViewport();
      calibrateScale();
    }

    if (!settings.ambientColor && appRoot) {
      appRoot.style.removeProperty('--ytml-ambient');
    } else if (settings.ambientColor && lastArtSrc) {
      extractAmbientColor(lastArtSrc);
    }

    updateSettingsModalUI();

    if (settings.enabled && settings.autoContinue) {
      attachAutoContinueObserver();
    } else if (popupObserver) {
      popupObserver.disconnect();
      popupObserver = null;
    }
  }

  function saveSettings(patch) {
    settings = { ...settings, ...patch };
    applySettingsToDom();
    if (storageArea) {
      storageArea.set(patch);
    }
  }

  function loadSettings() {
    applySettingsToDom();
    if (!storageArea) return;
    storageArea.get(DEFAULT_SETTINGS, (stored) => {
      if (chrome.runtime && chrome.runtime.lastError) return;
      settings = { ...DEFAULT_SETTINGS, ...stored };
      applySettingsToDom();
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      let changed = false;
      for (const k of Object.keys(DEFAULT_SETTINGS)) {
        if (changes[k]) {
          settings[k] = changes[k].newValue;
          changed = true;
        }
      }
      if (changed) applySettingsToDom();
    });
  }

  loadSettings();

  /* ------------------------------------------------------------------------
     3. Image & Color Helpers
     ------------------------------------------------------------------------ */
  function cleanThumbUrl(url, size = 240) {
    if (!url || url.startsWith('data:')) return '';
    if (url.includes('googleusercontent.com') && /=w\d+-h\d+/.test(url)) {
      return url.replace(/=w\d+-h\d+[^&]*/, `=w${size}-h${size}-l90-rj`);
    }
    return url;
  }

  function hashToDarkColor(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return `hsl(${Math.abs(hash) % 360}, 36%, 18%)`;
  }

  function extractAmbientColor(src) {
    if (!settings.ambientColor || !src || !appRoot) return;
    const tiny = cleanThumbUrl(src, 32) || src;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        if (!ambientCanvas) {
          ambientCanvas = document.createElement('canvas');
          ambientCanvas.width = 8;
          ambientCanvas.height = 8;
          ambientCtx = ambientCanvas.getContext('2d', { willReadFrequently: true });
        }
        ambientCtx.drawImage(img, 0, 0, 8, 8);
        const data = ambientCtx.getImageData(0, 0, 8, 8).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < data.length; i += 4) {
          const mx = Math.max(data[i], data[i + 1], data[i + 2]);
          const mn = Math.min(data[i], data[i + 1], data[i + 2]);
          if (mx < 24 || mn > 235) continue;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
        if (!n) {
          appRoot.style.setProperty('--ytml-ambient', '#221a28');
          return;
        }
        const s = 0.42;
        const dr = Math.max(18, Math.min(96, Math.round((r / n) * s)));
        const dg = Math.max(18, Math.min(96, Math.round((g / n) * s)));
        const db = Math.max(22, Math.min(106, Math.round((b / n) * s)));
        appRoot.style.setProperty('--ytml-ambient', `rgb(${dr}, ${dg}, ${db})`);
      } catch {
        appRoot.style.setProperty('--ytml-ambient', hashToDarkColor(src));
      }
    };
    img.onerror = () => {
      appRoot.style.setProperty('--ytml-ambient', hashToDarkColor(src));
    };
    img.src = tiny;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const ss = s < 10 ? '0' + s : '' + s;
    if (h > 0) return `${h}:${m < 10 ? '0' + m : m}:${ss}`;
    return `${m}:${ss}`;
  }

  /* ------------------------------------------------------------------------
     4. Native YTM Bridge (SPA Navigation, Search, Playback Controls)
     ------------------------------------------------------------------------ */
  function detectViewFromPath() {
    const p = window.location.pathname || '/';
    if (p === '/' || p === '') return 'home';
    if (p === '/explore') return 'explore';
    if (p.startsWith('/library')) return 'library';
    if (p.startsWith('/search')) return 'search';
    return 'detail';
  }

  function clickNativeRoute(path) {
    const selectors = [
      `ytmusic-guide-entry-renderer a[href="${path}"]`,
      `ytmusic-pivot-bar-item-renderer a[href="${path}"]`,
      `ytmusic-nav-bar a[href="${path}"]`,
      `a[href="${path}"]`
    ];
    for (const sel of selectors) {
      const a = document.querySelector(sel);
      if (a) {
        a.click();
        return true;
      }
    }
    const guideItems = document.querySelectorAll('ytmusic-guide-entry-renderer');
    const idx = path === '/' ? 0 : path === '/explore' ? 1 : path === '/library' ? 2 : -1;
    if (idx >= 0 && guideItems[idx]) {
      const target = guideItems[idx].querySelector('tp-yt-paper-item, a') || guideItems[idx];
      target.click();
      return true;
    }
    if (path === '/') {
      const logo = document.querySelector('ytmusic-nav-bar .left-content a');
      if (logo) { logo.click(); return true; }
    }
    window.location.pathname = path;
    return false;
  }

  function submitNativeSearch(query) {
    const q = (query || '').trim();
    if (!q) return;
    currentSearchQuery = q;

    const searchBox = document.querySelector('ytmusic-search-box');
    if (searchBox) {
      const openBtn = searchBox.querySelector('.search-icon, tp-yt-paper-icon-button, button');
      if (openBtn && !searchBox.hasAttribute('opened')) openBtn.click();

      const input = searchBox.querySelector('input');
      if (input) {
        input.focus();
        input.value = q;
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        input.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true
        }));
        input.dispatchEvent(new KeyboardEvent('keyup', {
          key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true
        }));
        scheduleRender(260);
        scheduleRender(800);
        return;
      }
    }
    window.location.href = `https://music.youtube.com/search?q=${encodeURIComponent(q)}`;
  }

  function clickNativePlayerBtn(selector) {
    const btn = document.querySelector(`ytmusic-player-bar ${selector}`);
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }

  function ensureNativePlayerPageOpen(wantOpen) {
    const app = document.querySelector('ytmusic-app');
    const page = document.querySelector('ytmusic-player-page');
    const isOpen = Boolean(
      (app && app.hasAttribute('player-page-open')) ||
      (page && page.hasAttribute('player-page-open'))
    );
    if (isOpen !== wantOpen) {
      clickNativePlayerBtn('.toggle-player-page-button');
    }
  }

  function getActiveVideo() {
    return document.querySelector('video.html5-main-video') || document.querySelector('video');
  }

  function getVisiblePageRoot() {
    const path = window.location.pathname || '/';
    if (path.startsWith('/search')) {
      return document.querySelector('ytmusic-search-page') ||
        document.querySelector('ytmusic-browse-response');
    }
    const pages = Array.from(document.querySelectorAll('ytmusic-browse-response'));
    if (pages.length === 0) return document.querySelector('ytmusic-search-page');
    // Pick the active / non-hidden browse response
    for (let i = pages.length - 1; i >= 0; i--) {
      const p = pages[i];
      if (!p.hasAttribute('hidden') && p.style.display !== 'none') {
        return p;
      }
    }
    return pages[pages.length - 1];
  }

  /* ------------------------------------------------------------------------
     5. Live DOM Scrapers (Read Real User Data from Underlying YTM)
     ------------------------------------------------------------------------ */
  function readText(root, selectors) {
    for (const sel of selectors) {
      const node = root.querySelector(sel);
      if (node) {
        const txt = (node.textContent || '').trim().replace(/\s+/g, ' ');
        if (txt) return txt;
      }
    }
    return '';
  }

  function readThumb(root, size = 200) {
    const imgs = root.querySelectorAll('img');
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      const clean = cleanThumbUrl(src, size);
      if (clean) return clean;
    }
    return '';
  }

  function extractSongItem(rowEl) {
    const title = readText(rowEl, [
      '.title-column yt-formatted-string',
      '.title a',
      '.title',
      'yt-formatted-string.title'
    ]);
    if (!title) return null;

    const subNodes = rowEl.querySelectorAll('.secondary-flex-columns yt-formatted-string, .flex-columns yt-formatted-string');
    const subs = [];
    subNodes.forEach((n, i) => {
      const t = (n.textContent || '').trim().replace(/\s+/g, ' ');
      if (t && t !== title && !subs.includes(t) && (i > 0 || !n.closest('.title-column'))) {
        subs.push(t);
      }
    });

    const thumb = readThumb(rowEl, 160);
    const link = rowEl.querySelector('a.yt-simple-endpoint[href]');
    const href = link ? (link.getAttribute('href') || '') : '';
    const playBtn = rowEl.querySelector('ytmusic-play-button-renderer, .play-button, #play-button');

    const isCollection = href.startsWith('playlist?') ||
      href.startsWith('browse/') ||
      href.startsWith('channel/') ||
      href.includes('/playlist?') ||
      href.includes('/browse/') ||
      href.includes('/channel/');

    return {
      title,
      subtitle: subs.slice(0, 3).join(' • '),
      thumb,
      isCollection,
      activate: () => {
        if (isCollection && link) {
          link.click();
          scheduleRender(250);
          scheduleRender(700);
        } else if (playBtn) {
          playBtn.click();
        } else if (link) {
          link.click();
        } else {
          rowEl.click();
        }
      }
    };
  }

  function extractCardItem(cardEl) {
    const title = readText(cardEl, ['.title a', '.title', 'yt-formatted-string.title']);
    if (!title) return null;
    const subtitle = readText(cardEl, ['.subtitle', 'yt-formatted-string.subtitle']);
    const thumb = readThumb(cardEl, 260);
    const link = cardEl.querySelector('a.yt-simple-endpoint[href]');
    const href = link ? (link.getAttribute('href') || '') : '';
    const playBtn = cardEl.querySelector('ytmusic-play-button-renderer, .play-button');
    const isRound = href.startsWith('channel/') ||
      Boolean(cardEl.querySelector('ytmusic-thumbnail-renderer[thumbnail-crop-style*="CIRCLE"]'));
    const isSong = href.startsWith('watch?');

    return {
      title,
      subtitle,
      thumb,
      isRound,
      isSong,
      activate: () => {
        if (isSong && playBtn) {
          playBtn.click();
        } else if (link) {
          link.click();
          scheduleRender(250);
          scheduleRender(700);
        } else if (playBtn) {
          playBtn.click();
        }
      }
    };
  }

  function extractChips(pageRoot) {
    if (!pageRoot) return [];
    const chipEls = pageRoot.querySelectorAll('ytmusic-chip-cloud-chip-renderer');
    const chips = [];
    const seen = new Set();
    chipEls.forEach((c) => {
      const label = (c.textContent || '').trim().replace(/\s+/g, ' ');
      if (!label || seen.has(label)) return;
      seen.add(label);
      const anchor = c.querySelector('a, button') || c;
      const isSelected = c.hasAttribute('is-selected') ||
        (anchor.getAttribute && anchor.getAttribute('aria-selected') === 'true');
      chips.push({
        label,
        active: isSelected,
        activate: () => {
          anchor.click();
          scheduleRender(260);
          scheduleRender(750);
        }
      });
    });
    return chips;
  }

  function extractExploreShortcuts(pageRoot) {
    if (!pageRoot) return { tiles: [], moods: [] };
    const navBtns = pageRoot.querySelectorAll('ytmusic-navigation-button-renderer');
    const tiles = [];
    const moods = [];
    navBtns.forEach((nb) => {
      const btn = nb.querySelector('button, a') || nb;
      const label = (nb.textContent || '').trim().replace(/\s+/g, ' ');
      if (!label) return;
      const hasIcon = Boolean(nb.querySelector('yt-icon, tp-yt-iron-icon'));
      const styleAttr = (btn.getAttribute && btn.getAttribute('style')) || '';
      const borderMatch = styleAttr.match(/border-left-color\s*:\s*([^;]+)/i);

      if (hasIcon && !borderMatch && tiles.length < 3) {
        tiles.push({
          label,
          activate: () => {
            btn.click();
            scheduleRender(280);
            scheduleRender(800);
          }
        });
      } else {
        const computedBorder = borderMatch ? borderMatch[1] : '';
        moods.push({
          label,
          color: computedBorder || `hsl(${(moods.length * 47) % 360}, 72%, 62%)`,
          activate: () => {
            btn.click();
            scheduleRender(280);
            scheduleRender(800);
          }
        });
      }
    });
    return { tiles, moods };
  }

  function extractDetailHeader(pageRoot) {
    if (!pageRoot) return null;
    const header = pageRoot.querySelector(
      'ytmusic-responsive-header-renderer, ytmusic-detail-header-renderer, ytmusic-immersive-header-renderer, ytmusic-visual-header-renderer'
    );
    if (!header) return null;
    const title = readText(header, ['.title', 'h1', 'h2', 'yt-formatted-string.title']);
    if (!title) return null;
    const subtitle = readText(header, ['.subtitle', '.strapline-text', '.second-subtitle', '.description']);
    const thumb = readThumb(header, 420);

    const playBtn = header.querySelector(
      'ytmusic-play-button-renderer, #play-button, button[aria-label*="Putar"], button[aria-label*="Play"]'
    );
    const shuffleBtn = header.querySelector(
      'button[aria-label*="Acak"], button[aria-label*="Shuffle"], a[aria-label*="Shuffle"], a[aria-label*="Acak"]'
    );

    return { title, subtitle, thumb, playBtn, shuffleBtn };
  }

  function extractShelves(pageRoot) {
    if (!pageRoot) return [];
    const rawShelves = pageRoot.querySelectorAll(
      'ytmusic-carousel-shelf-renderer, ytmusic-shelf-renderer, ytmusic-music-shelf-renderer, ytmusic-grid-renderer'
    );
    const shelves = [];
    const usedNodes = new Set();

    rawShelves.forEach((sh) => {
      // Avoid double-parsing nested shelves
      if (sh.closest('ytmusic-carousel-shelf-renderer') && sh.tagName !== 'YTMUSIC-CAROUSEL-SHELF-RENDERER') return;
      if (usedNodes.has(sh)) return;
      usedNodes.add(sh);

      // Skip navigation-only grid on Explore (handled separately as tiles/moods)
      if (sh.tagName === 'YTMUSIC-GRID-RENDERER' && sh.querySelector('ytmusic-navigation-button-renderer')) {
        return;
      }

      const title = readText(sh, [
        'ytmusic-carousel-shelf-basic-header-renderer .title',
        '.header .title',
        '#header .title',
        'h2.title',
        '.title'
      ]);
      const strapline = readText(sh, [
        'ytmusic-carousel-shelf-basic-header-renderer .strapline',
        '.strapline'
      ]);
      const moreBtn = sh.querySelector(
        '.more-content-button a, .more-content-button button, ytmusic-carousel-shelf-basic-header-renderer yt-button-renderer a, ytmusic-carousel-shelf-basic-header-renderer yt-button-renderer button'
      );
      const moreLabel = moreBtn ? (moreBtn.textContent || '').trim() : '';

      const songEls = sh.querySelectorAll('ytmusic-responsive-list-item-renderer');
      const cardEls = sh.querySelectorAll('ytmusic-two-row-item-renderer');

      if (songEls.length > 0 && cardEls.length === 0) {
        const items = [];
        songEls.forEach((r) => {
          const item = extractSongItem(r);
          if (item) items.push(item);
        });
        if (items.length > 0) {
          const isCarouselSongs = sh.tagName === 'YTMUSIC-CAROUSEL-SHELF-RENDERER';
          shelves.push({
            kind: isCarouselSongs ? 'quick-songs' : 'list-songs',
            title,
            strapline,
            moreBtn,
            moreLabel,
            items
          });
        }
      } else if (cardEls.length > 0) {
        const items = [];
        cardEls.forEach((c) => {
          const item = extractCardItem(c);
          if (item) items.push(item);
        });
        if (items.length > 0) {
          shelves.push({
            kind: 'cards',
            title,
            strapline,
            moreBtn,
            moreLabel,
            items
          });
        }
      }
    });

    return shelves;
  }

  /* ------------------------------------------------------------------------
     6. Build & Render the Lightweight Mobile App Shell (#ytml-app)
     ------------------------------------------------------------------------ */
  function buildAppShell() {
    if (appRoot || !document.body) return;

    appRoot = el('div', { id: 'ytml-app', 'data-view': 'home' });

    // Top Header
    const header = el('header', { class: 'ytml-header', id: 'ytml-header' });

    // Scrollable Main Feed
    const main = el('main', { class: 'ytml-main', id: 'ytml-main' });

    // Persistent Mini Player
    const miniArt = el('img', { class: 'ytml-mini-art', id: 'ytml-mini-art', alt: '' });
    const miniTitle = el('div', { class: 'ytml-mini-title', id: 'ytml-mini-title', text: 'Belum ada lagu' });
    const miniArtist = el('div', { class: 'ytml-mini-artist', id: 'ytml-mini-artist', text: '' });
    const miniPlayBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-mini-play',
      'aria-label': 'Putar atau jeda',
      onClick: (e) => { e.stopPropagation(); togglePlayPause(); }
    }, [svgIcon('play')]);
    const miniNextBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-mini-next',
      'aria-label': 'Lagu berikutnya',
      onClick: (e) => { e.stopPropagation(); clickNativePlayerBtn('.next-button'); }
    }, [svgIcon('next')]);
    const miniProgressFill = el('div', { class: 'ytml-mini-progress-fill', id: 'ytml-mini-progress-fill' });

    const mini = el('div', {
      class: 'ytml-mini hidden',
      id: 'ytml-mini',
      onClick: () => openNowPlaying()
    }, [
      miniArt,
      el('div', { class: 'ytml-mini-info' }, [miniTitle, miniArtist]),
      el('div', { class: 'ytml-mini-controls' }, [miniPlayBtn, miniNextBtn]),
      el('div', { class: 'ytml-mini-progress' }, [miniProgressFill])
    ]);

    // Bottom Navigation Bar (Beranda, Eksplorasi, Koleksi, Cari)
    const navDefs = [
      { id: 'home', label: 'Beranda', icon: 'home', action: () => switchTab('home') },
      { id: 'explore', label: 'Eksplorasi', icon: 'explore', action: () => switchTab('explore') },
      { id: 'library', label: 'Koleksi', icon: 'library', action: () => switchTab('library') },
      { id: 'search', label: 'Cari', icon: 'search', action: () => switchTab('search') }
    ];
    const bnav = el('nav', { class: 'ytml-bnav', id: 'ytml-bnav' },
      navDefs.map((n) => el('button', {
        type: 'button',
        class: `ytml-bnav-btn${n.id === 'home' ? ' active' : ''}`,
        'data-tab': n.id,
        onClick: n.action
      }, [svgIcon(n.icon), el('span', { text: n.label })]))
    );

    // Full-Screen Now Playing Overlay
    const np = buildNowPlayingOverlay();

    // Quick Settings Modal
    const modal = buildSettingsModal();

    appRoot.append(header, main, mini, bnav, np, modal);
    document.body.appendChild(appRoot);

    calibrateScale();
    renderHeader();
    renderMainContent();
  }

  function buildNowPlayingOverlay() {
    const minBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      'aria-label': 'Tutup pemutar',
      onClick: () => closeNowPlaying()
    }, [svgIcon('chevronDown')]);

    const modePill = el('button', {
      type: 'button',
      class: 'ytml-np-mode-pill',
      id: 'ytml-np-mode-pill',
      text: 'Audio Mode',
      onClick: () => saveSettings({ audioOnly: !settings.audioOnly })
    });

    const settingsBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      'aria-label': 'Pengaturan cepat',
      onClick: () => openSettingsModal()
    }, [svgIcon('settings')]);

    const art = el('img', { class: 'ytml-np-art', id: 'ytml-np-art', alt: 'Album Cover' });
    const title = el('div', { class: 'ytml-np-title', id: 'ytml-np-title', text: 'Belum ada lagu' });
    const artist = el('div', { class: 'ytml-np-artist', id: 'ytml-np-artist', text: '' });

    const dislikeBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-np-dislike',
      'aria-label': 'Tidak suka',
      onClick: () => {
        clickNativePlayerBtn('ytmusic-like-button-renderer .dislike button, ytmusic-like-button-renderer #button-shape-dislike button');
        setTimeout(syncPlayerState, 120);
      }
    }, [svgIcon('dislike')]);

    const likeBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-np-like',
      'aria-label': 'Suka',
      onClick: () => {
        clickNativePlayerBtn('ytmusic-like-button-renderer .like button, ytmusic-like-button-renderer #button-shape-like button');
        setTimeout(syncPlayerState, 120);
      }
    }, [svgIcon('like')]);

    const seek = el('input', {
      type: 'range',
      class: 'ytml-seek',
      id: 'ytml-seek',
      min: '0',
      max: '100',
      value: '0',
      step: '0.5'
    });
    seek.addEventListener('pointerdown', () => { isSeeking = true; });
    seek.addEventListener('touchstart', () => { isSeeking = true; }, { passive: true });
    seek.addEventListener('input', () => {
      const curEl = document.getElementById('ytml-time-cur');
      if (curEl) curEl.textContent = formatTime(Number(seek.value));
    });
    const commitSeek = () => {
      const v = getActiveVideo();
      if (v && Number.isFinite(v.duration)) {
        v.currentTime = Number(seek.value);
      }
      isSeeking = false;
    };
    seek.addEventListener('change', commitSeek);
    seek.addEventListener('pointerup', commitSeek);
    seek.addEventListener('touchend', commitSeek);

    const timeCur = el('span', { id: 'ytml-time-cur', text: '0:00' });
    const timeDur = el('span', { id: 'ytml-time-dur', text: '0:00' });

    const shuffleBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-np-shuffle',
      'aria-label': 'Acak',
      onClick: () => { clickNativePlayerBtn('.shuffle'); setTimeout(syncPlayerState, 120); }
    }, [svgIcon('shuffle')]);

    const prevBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      'aria-label': 'Sebelumnya',
      onClick: () => clickNativePlayerBtn('.previous-button')
    }, [svgIcon('prev')]);

    const playCircle = el('button', {
      type: 'button',
      class: 'ytml-play-circle',
      id: 'ytml-np-play',
      'aria-label': 'Putar atau jeda',
      onClick: () => togglePlayPause()
    }, [svgIcon('play')]);

    const nextBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      'aria-label': 'Berikutnya',
      onClick: () => clickNativePlayerBtn('.next-button')
    }, [svgIcon('next')]);

    const repeatBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      id: 'ytml-np-repeat',
      'aria-label': 'Ulangi',
      onClick: () => { clickNativePlayerBtn('.repeat'); setTimeout(syncPlayerState, 120); }
    }, [svgIcon('repeat')]);

    const tabNames = ['Berikutnya', 'Lirik', 'Terkait'];
    const npTabs = el('div', { class: 'ytml-np-tabs' },
      tabNames.map((t, idx) => el('button', {
        type: 'button',
        class: 'ytml-np-tab',
        text: t,
        onClick: () => openSheet(idx)
      }))
    );

    // Bottom Sheet (Queue / Lyrics / Related)
    const sheetHandle = el('div', {
      class: 'ytml-sheet-handle',
      title: 'Tutup',
      onClick: () => closeSheet()
    });
    const sheetTabs = el('div', { class: 'ytml-sheet-tabs', id: 'ytml-sheet-tabs' },
      tabNames.map((t, idx) => el('button', {
        type: 'button',
        class: 'ytml-sheet-tab',
        text: t,
        'data-idx': String(idx),
        onClick: () => openSheet(idx)
      }))
    );
    const sheetBody = el('div', { class: 'ytml-sheet-body', id: 'ytml-sheet-body' });
    const sheet = el('div', { class: 'ytml-sheet', id: 'ytml-sheet' }, [
      el('div', { class: 'ytml-sheet-head' }, [sheetHandle, sheetTabs]),
      sheetBody
    ]);

    return el('section', { class: 'ytml-np', id: 'ytml-np', 'aria-label': 'Sedang diputar' }, [
      el('div', { class: 'ytml-np-top' }, [minBtn, modePill, settingsBtn]),
      el('div', { class: 'ytml-np-art-stage' }, [art]),
      el('div', { class: 'ytml-np-meta-row' }, [
        el('div', { class: 'ytml-np-titles' }, [title, artist]),
        el('div', { class: 'ytml-np-react' }, [dislikeBtn, likeBtn])
      ]),
      el('div', { class: 'ytml-seek-wrap' }, [
        seek,
        el('div', { class: 'ytml-seek-times' }, [timeCur, timeDur])
      ]),
      el('div', { class: 'ytml-transport' }, [shuffleBtn, prevBtn, playCircle, nextBtn, repeatBtn]),
      npTabs,
      sheet
    ]);
  }

  function buildSettingsModal() {
    const backdrop = el('div', {
      class: 'ytml-modal-backdrop',
      id: 'ytml-modal-backdrop',
      onClick: (e) => { if (e.target === backdrop) closeSettingsModal(); }
    });

    const closeBtn = el('button', {
      type: 'button',
      class: 'ytml-icon-btn',
      'aria-label': 'Tutup',
      onClick: () => closeSettingsModal()
    }, [svgIcon('close')]);

    const makeRow = (id, label, desc, onToggle) => el('div', { class: 'ytml-setting-row' }, [
      el('div', {}, [
        el('div', { class: 'ytml-setting-label', text: label }),
        el('div', { class: 'ytml-setting-desc', text: desc })
      ]),
      el('button', { type: 'button', class: 'ytml-toggle-pill', id: `ytml-set-${id}`, text: 'ON', onClick: onToggle })
    ]);

    const modal = el('div', { class: 'ytml-modal' }, [
      el('div', { class: 'ytml-modal-title' }, [
        el('span', { text: 'YTM Mobile Lite' }),
        closeBtn
      ]),
      makeRow('liteMode', 'Mode Ringan (No-Lag)', 'Matikan animasi & efek berat desktop', () => saveSettings({ liteMode: !settings.liteMode })),
      makeRow('ambientColor', 'Warna Ambient Cover', 'Latar Now Playing mengikuti album', () => saveSettings({ ambientColor: !settings.ambientColor })),
      makeRow('autoContinue', 'Auto-Continue', 'Lewati jeda "Masih mendengarkan?"', () => saveSettings({ autoContinue: !settings.autoContinue })),
      el('div', { style: 'margin-top: 1em; display: flex; gap: 0.6em;' }, [
        el('button', {
          type: 'button',
          class: 'ytml-btn-dark',
          style: 'flex: 1;',
          text: 'Muat Ulang Tampilan',
          onClick: () => { closeSettingsModal(); renderMainContent(); }
        }),
        el('button', {
          type: 'button',
          class: 'ytml-btn-white',
          style: 'flex: 1;',
          text: 'Ke Desktop Asli',
          onClick: () => { closeSettingsModal(); saveSettings({ enabled: false }); }
        })
      ])
    ]);

    backdrop.appendChild(modal);
    return backdrop;
  }

  function updateSettingsModalUI() {
    const keys = ['liteMode', 'ambientColor', 'autoContinue'];
    for (const k of keys) {
      const btn = document.getElementById(`ytml-set-${k}`);
      if (!btn) continue;
      const on = Boolean(settings[k]);
      btn.classList.toggle('on', on);
      btn.textContent = on ? 'ON' : 'OFF';
    }
    const modePill = document.getElementById('ytml-np-mode-pill');
    if (modePill) {
      modePill.textContent = settings.audioOnly ? 'Audio Mode • Ringan' : 'Lagu';
    }
  }

  function openSettingsModal() {
    updateSettingsModalUI();
    const b = document.getElementById('ytml-modal-backdrop');
    if (b) b.classList.add('open');
  }

  function closeSettingsModal() {
    const b = document.getElementById('ytml-modal-backdrop');
    if (b) b.classList.remove('open');
  }

  /* ------------------------------------------------------------------------
     7. Header & View Switching
     ------------------------------------------------------------------------ */
  function buildAccountControl() {
    const signInLink = document.querySelector(
      'ytmusic-nav-bar a.sign-in-link, ytmusic-nav-bar a[href*="accounts.google.com"]'
    );
    if (signInLink) {
      return el('button', {
        type: 'button',
        class: 'ytml-login-pill',
        text: 'Login',
        onClick: () => signInLink.click()
      });
    }
    const avatarImg = document.querySelector('ytmusic-nav-bar .right-content yt-img-shadow img, ytmusic-nav-bar ytmusic-settings-button img');
    const avatarSrc = avatarImg ? avatarImg.getAttribute('src') : '';
    const btn = el('button', {
      type: 'button',
      class: 'ytml-avatar-btn',
      title: 'Pengaturan YTM Mobile Lite',
      onClick: () => openSettingsModal()
    });
    if (avatarSrc && !avatarSrc.startsWith('data:')) {
      btn.appendChild(el('img', { src: avatarSrc, alt: 'Akun' }));
    } else {
      btn.textContent = 'M';
    }
    return btn;
  }

  function renderHeader() {
    const header = document.getElementById('ytml-header');
    if (!header) return;
    header.innerHTML = '';
    header.classList.toggle('solid', activeView !== 'home');

    if (activeView === 'search') {
      const backBtn = el('button', {
        type: 'button',
        class: 'ytml-icon-btn',
        'aria-label': 'Kembali',
        onClick: () => switchTab('home')
      }, [svgIcon('back')]);

      const input = el('input', {
        type: 'search',
        class: 'ytml-search-input',
        id: 'ytml-search-input',
        placeholder: 'Cari lagu, artis, album...',
        value: currentSearchQuery
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNativeSearch(input.value);
        }
      });

      const goBtn = el('button', {
        type: 'button',
        class: 'ytml-icon-btn',
        'aria-label': 'Cari',
        onClick: () => submitNativeSearch(input.value)
      }, [svgIcon('search')]);

      header.append(backBtn, el('div', { class: 'ytml-search-wrap' }, [input, goBtn]));
      setTimeout(() => input.focus(), 40);
      return;
    }

    if (activeView === 'detail') {
      const backBtn = el('button', {
        type: 'button',
        class: 'ytml-icon-btn',
        'aria-label': 'Kembali',
        onClick: () => {
          window.history.back();
          scheduleRender(220);
        }
      }, [svgIcon('back')]);

      const pageRoot = getVisiblePageRoot();
      const detail = extractDetailHeader(pageRoot);
      const titleSpan = el('span', {
        class: 'ytml-brand-text',
        text: detail ? detail.title : 'Detail'
      });

      header.append(
        el('div', { class: 'ytml-brand' }, [backBtn, titleSpan]),
        el('div', { class: 'ytml-header-actions' }, [
          el('button', { type: 'button', class: 'ytml-icon-btn', onClick: () => switchTab('search') }, [svgIcon('search')]),
          el('button', { type: 'button', class: 'ytml-icon-btn', onClick: () => openSettingsModal() }, [svgIcon('settings')])
        ])
      );
      return;
    }

    // Home / Explore / Library header
    const leftBrand = activeView === 'library'
      ? el('div', { class: 'ytml-brand' }, [el('span', { class: 'ytml-brand-text', text: 'Koleksi' })])
      : el('div', { class: 'ytml-brand' }, [ytmLogoSvg(), el('span', { class: 'ytml-brand-text', text: 'Music' })]);

    const actions = el('div', { class: 'ytml-header-actions' }, [
      el('button', {
        type: 'button',
        class: 'ytml-icon-btn',
        'aria-label': 'Cari',
        onClick: () => switchTab('search')
      }, [svgIcon('search')]),
      el('button', {
        type: 'button',
        class: 'ytml-icon-btn',
        'aria-label': 'Pengaturan',
        onClick: () => openSettingsModal()
      }, [svgIcon('settings')]),
      buildAccountControl()
    ]);

    header.append(leftBrand, actions);
  }

  function updateBottomNavActive() {
    if (!appRoot) return;
    appRoot.setAttribute('data-view', activeView);
    const navTab = activeView === 'detail' ? '' : activeView;
    appRoot.querySelectorAll('.ytml-bnav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === navTab);
    });
  }

  function switchTab(tab) {
    closeNowPlaying();
    activeView = tab;
    updateBottomNavActive();
    renderHeader();

    if (tab === 'home') {
      clickNativeRoute('/');
    } else if (tab === 'explore') {
      clickNativeRoute('/explore');
    } else if (tab === 'library') {
      clickNativeRoute('/library');
    } else if (tab === 'search') {
      renderMainContent();
      return;
    }

    const main = document.getElementById('ytml-main');
    if (main) main.scrollTop = 0;
    scheduleRender(220);
    scheduleRender(700);
  }

  /* ------------------------------------------------------------------------
     8. Render Main Content Views (Home / Explore / Library / Search / Detail)
     ------------------------------------------------------------------------ */
  function createSongRowEl(item) {
    const isPlaying = Boolean(currentTrackTitle && item.title === currentTrackTitle);
    const thumbEl = el('div', { class: 'ytml-song-thumb-wrap' },
      item.thumb ? [el('img', { class: 'ytml-song-thumb', src: item.thumb, loading: 'lazy', alt: '' })] : []
    );
    return el('div', {
      class: `ytml-song-row${isPlaying ? ' is-playing' : ''}`,
      onClick: item.activate
    }, [
      thumbEl,
      el('div', { class: 'ytml-song-meta' }, [
        el('div', { class: 'ytml-song-title', text: item.title }),
        item.subtitle ? el('div', { class: 'ytml-song-sub', text: item.subtitle }) : null
      ])
    ]);
  }

  function createCardEl(item) {
    const imgWrap = el('div', { class: `ytml-card-img-wrap${item.isRound ? ' round' : ''}` },
      item.thumb ? [el('img', { class: 'ytml-card-img', src: item.thumb, loading: 'lazy', alt: '' })] : []
    );
    return el('div', { class: 'ytml-card', onClick: item.activate }, [
      imgWrap,
      el('div', { class: 'ytml-card-title', text: item.title }),
      item.subtitle ? el('div', { class: 'ytml-card-sub', text: item.subtitle }) : null
    ]);
  }

  function renderShelfSection(shelf) {
    const sec = el('section', { class: 'ytml-section' });

    if (shelf.title || shelf.moreBtn) {
      const headLeft = el('div', { style: 'min-width: 0; flex: 1;' }, [
        shelf.strapline ? el('div', { class: 'ytml-section-sub', text: shelf.strapline }) : null,
        shelf.title ? el('div', { class: 'ytml-section-title', text: shelf.title }) : null
      ]);
      const head = el('div', { class: 'ytml-section-head' }, [headLeft]);
      if (shelf.moreBtn && shelf.moreLabel) {
        head.appendChild(el('button', {
          type: 'button',
          class: 'ytml-pill-btn',
          text: shelf.moreLabel,
          onClick: () => {
            shelf.moreBtn.click();
            scheduleRender(280);
            scheduleRender(750);
          }
        }));
      }
      sec.appendChild(head);
    }

    if (shelf.kind === 'quick-songs') {
      const rowsCls = shelf.items.length <= 2 ? ' rows-2' : shelf.items.length === 3 ? ' rows-3' : '';
      const grid = el('div', { class: `ytml-quick-grid${rowsCls}` },
        shelf.items.map(createSongRowEl)
      );
      sec.appendChild(grid);
    } else if (shelf.kind === 'list-songs') {
      sec.appendChild(el('div', { class: 'ytml-list-stack' }, shelf.items.map(createSongRowEl)));
    } else {
      sec.appendChild(el('div', { class: 'ytml-card-row' }, shelf.items.map(createCardEl)));
    }

    return sec;
  }

  let lastContentSig = '';

  function computeContentSignature(view, chips, detail, exploreData, shelves) {
    const cSig = chips.map((c) => `${c.label}:${c.active ? 1 : 0}`).join(',');
    const dSig = detail ? `${detail.title}:${detail.thumb ? 1 : 0}` : '';
    const eSig = exploreData ? `${exploreData.tiles.length}:${exploreData.moods.length}` : '';
    const sSig = shelves.map((s) => {
      const thumbCount = s.items.reduce((acc, it) => acc + (it.thumb ? 1 : 0), 0);
      return `${s.kind}:${s.title}:${s.items.length}:${thumbCount}:${s.items[0] ? s.items[0].title : ''}`;
    }).join('|');
    return `${view}#${window.location.pathname}${window.location.search}#${cSig}#${dSig}#${eSig}#${sSig}`;
  }

  function renderMainContent(force = false) {
    if (!appRoot || !settings.enabled) return;
    const main = document.getElementById('ytml-main');
    if (!main) return;

    const detected = detectViewFromPath();
    if (activeView !== 'search' || detected === 'search') {
      activeView = detected;
    }
    updateBottomNavActive();

    const pageRoot = getVisiblePageRoot();

    // 1) Search Empty Prompt before user searches
    if (activeView === 'search' && !(window.location.pathname || '').startsWith('/search')) {
      const emptySig = 'search-empty';
      if (!force && lastContentSig === emptySig) return;
      lastContentSig = emptySig;
      renderHeader();
      main.innerHTML = '';
      main.appendChild(el('div', { class: 'ytml-empty' }, [
        el('div', { class: 'ytml-empty-title', text: 'Cari di YouTube Music' }),
        el('div', { class: 'ytml-empty-sub', text: 'Ketik judul lagu, nama artis, atau album di atas lalu tekan Enter.' })
      ]));
      return;
    }

    const chips = activeView !== 'detail' ? extractChips(pageRoot) : [];
    const detail = activeView === 'detail' ? extractDetailHeader(pageRoot) : null;
    const exploreData = activeView === 'explore' ? extractExploreShortcuts(pageRoot) : null;
    const shelves = extractShelves(pageRoot);

    const sig = computeContentSignature(activeView, chips, detail, exploreData, shelves);
    if (!force && sig === lastContentSig) {
      return;
    }
    lastContentSig = sig;
    renderHeader();

    const scrollY = main.scrollTop;
    const frag = document.createDocumentFragment();

    // 2) Mood / Filter Chips (Home, Library, Search)
    if (chips.length > 0) {
      frag.appendChild(el('div', { class: 'ytml-chips' },
        chips.map((c) => el('button', {
          type: 'button',
          class: `ytml-chip${c.active ? ' active' : ''}`,
          text: c.label,
          onClick: c.activate
        }))
      ));
    }

    // 3) Detail Page Hero (Album / Playlist / Artist)
    if (detail) {
      const actions = [];
      if (detail.playBtn) {
        actions.push(el('button', {
          type: 'button',
          class: 'ytml-btn-white',
          onClick: () => detail.playBtn.click()
        }, [svgIcon('play'), el('span', { text: 'Putar' })]));
      }
      if (detail.shuffleBtn) {
        actions.push(el('button', {
          type: 'button',
          class: 'ytml-btn-dark',
          onClick: () => detail.shuffleBtn.click()
        }, [svgIcon('shuffle'), el('span', { text: 'Acak' })]));
      }
      frag.appendChild(el('div', { class: 'ytml-detail-hero' }, [
        detail.thumb ? el('img', { class: 'ytml-detail-cover', src: detail.thumb, alt: '' }) : null,
        el('div', { class: 'ytml-detail-title', text: detail.title }),
        detail.subtitle ? el('div', { class: 'ytml-detail-sub', text: detail.subtitle }) : null,
        actions.length > 0 ? el('div', { class: 'ytml-detail-actions' }, actions) : null
      ]));
    }

    // 4) Explore Top 3 Tiles (Rilis baru / Tangga lagu / Jenis musik & suasana)
    if (exploreData && exploreData.tiles.length > 0) {
      const tileIcons = ['newRelease', 'chart', 'mood'];
      frag.appendChild(el('div', { class: 'ytml-explore-tiles' },
        exploreData.tiles.map((t, i) => el('button', {
          type: 'button',
          class: 'ytml-explore-tile',
          onClick: t.activate
        }, [svgIcon(tileIcons[i] || 'mood'), el('span', { text: t.label })]))
      ));
    }

    // 5) Main Shelves (Songs, Cards, Lists)
    shelves.forEach((sh) => frag.appendChild(renderShelfSection(sh)));

    // 6) Explore Mood & Genre 2-Column Colored Bars
    if (exploreData && exploreData.moods.length > 0) {
      frag.appendChild(el('section', { class: 'ytml-section' }, [
        el('div', { class: 'ytml-section-head' }, [
          el('div', { class: 'ytml-section-title', text: 'Jenis musik & suasana' })
        ]),
        el('div', { class: 'ytml-mood-grid' },
          exploreData.moods.slice(0, 14).map((m) => {
            const b = el('button', { type: 'button', class: 'ytml-mood-btn', text: m.label, onClick: m.activate });
            b.style.setProperty('--mood-color', m.color);
            return b;
          })
        )
      ]));
    }

    // 7) Fallback Empty / Loading State (e.g. Library when logged out or page hydrating)
    if (shelves.length === 0 && (!exploreData || exploreData.tiles.length === 0)) {
      const signIn = document.querySelector('ytmusic-nav-bar a.sign-in-link, ytmusic-nav-bar a[href*="accounts.google.com"]');
      if (activeView === 'library' && signIn) {
        frag.appendChild(el('div', { class: 'ytml-empty' }, [
          el('div', { class: 'ytml-empty-title', text: 'Masuk untuk melihat Koleksi' }),
          el('div', { class: 'ytml-empty-sub', text: 'Login dengan akun Google kamu untuk mengakses playlist, lagu yang disukai, dan riwayat.' }),
          el('button', { type: 'button', class: 'ytml-btn-white', text: 'Login Google', onClick: () => signIn.click() })
        ]));
      } else {
        frag.appendChild(el('div', { class: 'ytml-empty' }, [
          el('div', { class: 'ytml-empty-title', text: 'Memuat musik...' }),
          el('div', { class: 'ytml-empty-sub', text: 'Menyinkronkan konten dari YouTube Music.' }),
          el('button', {
            type: 'button',
            class: 'ytml-pill-btn',
            text: 'Muat ulang',
            onClick: () => renderMainContent(true)
          })
        ]));
      }
    }

    main.innerHTML = '';
    main.appendChild(frag);
    main.scrollTop = scrollY;
  }

  function scheduleRender(delay = 220) {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      renderTimer = null;
      renderMainContent();
    }, delay);
  }

  /* ------------------------------------------------------------------------
     9. Playback State, Now Playing & Bottom Sheet (Queue / Lyrics / Related)
     ------------------------------------------------------------------------ */
  function togglePlayPause() {
    if (!clickNativePlayerBtn('#play-pause-button')) {
      const v = getActiveVideo();
      if (v) {
        if (v.paused) v.play();
        else v.pause();
      }
    }
    setTimeout(syncPlayerState, 80);
  }

  function setButtonIcon(btn, iconName) {
    if (!btn) return;
    btn.innerHTML = '';
    btn.appendChild(svgIcon(iconName));
  }

  function syncPlaybackProgress() {
    const v = getActiveVideo();
    if (!v) return;
    const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
    const cur = Number.isFinite(v.currentTime) ? v.currentTime : 0;

    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    const fill = document.getElementById('ytml-mini-progress-fill');
    if (fill) fill.style.width = `${pct.toFixed(2)}%`;

    if (!isSeeking) {
      const seek = document.getElementById('ytml-seek');
      if (seek) {
        seek.max = String(dur || 100);
        seek.value = String(cur);
        seek.style.background = `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.24) ${pct}%)`;
      }
      const curEl = document.getElementById('ytml-time-cur');
      if (curEl) curEl.textContent = formatTime(cur);
    }
    const durEl = document.getElementById('ytml-time-dur');
    if (durEl) durEl.textContent = formatTime(dur);
  }

  function bindVideoEvents() {
    const v = getActiveVideo();
    if (!v || v === mediaBoundVideo) return;
    mediaBoundVideo = v;
    v.addEventListener('timeupdate', syncPlaybackProgress);
    v.addEventListener('loadedmetadata', syncPlaybackProgress);
    v.addEventListener('durationchange', syncPlaybackProgress);
    v.addEventListener('play', syncPlayerState);
    v.addEventListener('pause', syncPlayerState);
  }

  function syncPlayerState() {
    bindVideoEvents();
    const bar = document.querySelector('ytmusic-player-bar');
    const mini = document.getElementById('ytml-mini');
    if (!bar || !mini) return;

    const title = readText(bar, ['.title', 'yt-formatted-string.title']);
    const artist = readText(bar, ['.byline', '.subtitle']);
    const thumbRaw = readThumb(bar, 160);
    const inactive = bar.getAttribute('player-ui-state') === 'INACTIVE' || !title;

    mini.classList.toggle('hidden', inactive);
    if (inactive) return;

    currentTrackTitle = title;
    const trackKey = `${title}::${artist}`;

    const miniTitle = document.getElementById('ytml-mini-title');
    const miniArtist = document.getElementById('ytml-mini-artist');
    const npTitle = document.getElementById('ytml-np-title');
    const npArtist = document.getElementById('ytml-np-artist');
    if (miniTitle) miniTitle.textContent = title;
    if (miniArtist) miniArtist.textContent = artist;
    if (npTitle) npTitle.textContent = title;
    if (npArtist) npArtist.textContent = artist;

    if (thumbRaw && (thumbRaw !== lastArtSrc || trackKey !== lastTrackKey)) {
      lastArtSrc = thumbRaw;
      const miniArt = document.getElementById('ytml-mini-art');
      const npArt = document.getElementById('ytml-np-art');
      if (miniArt) miniArt.src = thumbRaw;
      if (npArt) npArt.src = cleanThumbUrl(thumbRaw, 544) || thumbRaw;
      if (settings.ambientColor) extractAmbientColor(thumbRaw);
    }

    if (trackKey !== lastTrackKey) {
      lastTrackKey = trackKey;
      if (sheetOpen) renderSheetContent();
    }

    // Play / Pause icon sync
    const v = getActiveVideo();
    const isPlaying = v ? !v.paused && !v.ended : bar.hasAttribute('playing');
    setButtonIcon(document.getElementById('ytml-mini-play'), isPlaying ? 'pause' : 'play');
    setButtonIcon(document.getElementById('ytml-np-play'), isPlaying ? 'pause' : 'play');

    // Like / Dislike / Shuffle / Repeat active state sync
    const likeRenderer = bar.querySelector('ytmusic-like-button-renderer');
    const likeStatus = likeRenderer ? (likeRenderer.getAttribute('like-status') || '') : '';
    const likeBtn = document.getElementById('ytml-np-like');
    const dislikeBtn = document.getElementById('ytml-np-dislike');
    if (likeBtn) likeBtn.classList.toggle('active', likeStatus === 'LIKE');
    if (dislikeBtn) dislikeBtn.classList.toggle('active', likeStatus === 'DISLIKE');

    const repeatState = bar.getAttribute('repeat-mode') || '';
    const repeatBtn = document.getElementById('ytml-np-repeat');
    if (repeatBtn) repeatBtn.classList.toggle('active', repeatState === 'ALL' || repeatState === 'ONE');

    const shuffleNative = bar.querySelector('.shuffle');
    const shuffleBtn = document.getElementById('ytml-np-shuffle');
    if (shuffleBtn && shuffleNative) {
      const pressed = shuffleNative.getAttribute('aria-pressed') === 'true' || shuffleNative.hasAttribute('active');
      shuffleBtn.classList.toggle('active', pressed);
    }

    syncPlaybackProgress();
  }

  function openNowPlaying() {
    npOpen = true;
    const np = document.getElementById('ytml-np');
    if (np) np.classList.add('open');
    syncPlayerState();
  }

  function closeNowPlaying() {
    closeSheet();
    npOpen = false;
    const np = document.getElementById('ytml-np');
    if (np) np.classList.remove('open');
  }

  function openSheet(tabIdx) {
    activeSheetTab = tabIdx;
    sheetOpen = true;
    const sheet = document.getElementById('ytml-sheet');
    if (sheet) sheet.classList.add('open');

    document.querySelectorAll('#ytml-sheet-tabs .ytml-sheet-tab').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.idx) === tabIdx);
    });

    // Open native player page underneath so YTM fetches Up Next / Lyrics / Related
    ensureNativePlayerPageOpen(true);

    const nativeTabs = document.querySelectorAll('ytmusic-player-page #side-panel tp-yt-paper-tab');
    if (nativeTabs[tabIdx]) {
      nativeTabs[tabIdx].click();
    }

    renderSheetContent();
    setTimeout(renderSheetContent, 350);
    setTimeout(renderSheetContent, 900);

    // Scoped temporary observer only while bottom sheet is open
    const sidePanel = document.querySelector('ytmusic-player-page #side-panel');
    if (sidePanel && !sheetObserver) {
      sheetObserver = new MutationObserver(() => {
        if (sheetOpen) renderSheetContent();
      });
      sheetObserver.observe(sidePanel, { childList: true, subtree: true });
    }
  }

  function closeSheet() {
    sheetOpen = false;
    const sheet = document.getElementById('ytml-sheet');
    if (sheet) sheet.classList.remove('open');
    if (sheetObserver) {
      sheetObserver.disconnect();
      sheetObserver = null;
    }
  }

  function renderSheetContent() {
    const body = document.getElementById('ytml-sheet-body');
    if (!body) return;
    const frag = document.createDocumentFragment();

    if (activeSheetTab === 0) {
      // BERIKUTNYA (Queue)
      const qItems = document.querySelectorAll('ytmusic-player-queue-item');
      if (qItems.length === 0) {
        frag.appendChild(el('div', { class: 'ytml-empty', text: 'Memuat antrean lagu...' }));
      } else {
        qItems.forEach((qi) => {
          const title = readText(qi, ['.song-title', '.title']);
          if (!title) return;
          const artist = readText(qi, ['.byline']);
          const dur = readText(qi, ['.duration']);
          const thumb = readThumb(qi, 120);
          const selected = qi.hasAttribute('selected');
          const row = el('div', {
            class: `ytml-song-row${selected ? ' is-playing' : ''}`,
            onClick: () => {
              const play = qi.querySelector('ytmusic-play-button-renderer, .play-button') || qi;
              play.click();
              setTimeout(syncPlayerState, 200);
            }
          }, [
            el('div', { class: 'ytml-song-thumb-wrap' },
              thumb ? [el('img', { class: 'ytml-song-thumb', src: thumb, loading: 'lazy', alt: '' })] : []
            ),
            el('div', { class: 'ytml-song-meta' }, [
              el('div', { class: 'ytml-song-title', text: title }),
              el('div', { class: 'ytml-song-sub', text: [artist, dur].filter(Boolean).join(' • ') })
            ])
          ]);
          frag.appendChild(row);
        });
      }
    } else if (activeSheetTab === 1) {
      // LIRIK
      const side = document.querySelector('ytmusic-player-page #side-panel');
      const lyricsNode = side && side.querySelector(
        'ytmusic-description-shelf-renderer .description, ytmusic-description-shelf-renderer yt-formatted-string.non-expandable'
      );
      const lyricsText = lyricsNode ? (lyricsNode.textContent || '').trim() : '';
      if (lyricsText) {
        frag.appendChild(el('div', { class: 'ytml-lyrics-text', text: lyricsText }));
      } else {
        const msg = side && side.querySelector('ytmusic-message-renderer');
        frag.appendChild(el('div', {
          class: 'ytml-empty',
          text: msg ? (msg.textContent || '').trim() : 'Memuat lirik atau lirik tidak tersedia untuk lagu ini.'
        }));
      }
    } else {
      // TERKAIT (Related)
      const side = document.querySelector('ytmusic-player-page #side-panel');
      const relatedTab = side && (
        side.querySelector('ytmusic-tab-renderer[page-type*="RELATED"]') ||
        side.querySelectorAll('ytmusic-tab-renderer')[2]
      );
      const shelves = relatedTab ? extractShelves(relatedTab) : [];
      if (shelves.length === 0) {
        frag.appendChild(el('div', { class: 'ytml-empty', text: 'Memuat lagu terkait...' }));
      } else {
        shelves.forEach((sh) => frag.appendChild(renderShelfSection(sh)));
      }
    }

    body.innerHTML = '';
    body.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     10. Auto-Continue ("Still watching?" Anti-Pause)
     ------------------------------------------------------------------------ */
  function attachAutoContinueObserver() {
    if (popupObserver) return;
    const container = document.querySelector('ytmusic-popup-container');
    if (!container) return;
    popupObserver = new MutationObserver(() => {
      if (!settings.enabled || !settings.autoContinue) return;
      const prompt = document.querySelector('ytmusic-you-there-renderer');
      if (prompt) {
        const btn = prompt.querySelector('tp-yt-paper-button, button');
        if (btn) btn.click();
        return;
      }
      const dlg = document.querySelector('yt-confirm-dialog-renderer');
      if (dlg && dlg.offsetParent !== null) {
        const txt = (dlg.textContent || '').toLowerCase();
        if (
          txt.includes('still watching') || txt.includes('still listening') ||
          txt.includes('video paused') || txt.includes('masih menonton') ||
          txt.includes('masih mendengarkan') || txt.includes('dijeda')
        ) {
          const ok = dlg.querySelector('#confirm-button button, #confirm-button');
          if (ok) ok.click();
        }
      }
    });
    popupObserver.observe(container, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------------------------
     11. Scoped Lightweight Observers & Bootstrap
     ------------------------------------------------------------------------ */
  let barSyncTimer = null;

  function schedulePlayerSync() {
    if (barSyncTimer) return;
    barSyncTimer = setTimeout(() => {
      barSyncTimer = null;
      syncPlayerState();
    }, 140);
  }

  function attachNativeObservers() {
    const bar = document.querySelector('ytmusic-player-bar');
    if (bar && !playerBarBound) {
      playerBarBound = true;
      syncPlayerState();
      const barObs = new MutationObserver(schedulePlayerSync);
      barObs.observe(bar, {
        attributes: true,
        attributeFilter: ['player-ui-state', 'playing', 'repeat-mode'],
        childList: true,
        subtree: true
      });
    }

    const contentHost = document.querySelector('ytmusic-app-layout #content') ||
      document.querySelector('ytmusic-app');
    if (contentHost && !contentObserverBound) {
      contentObserverBound = true;
      let mutCount = 0;
      const contentObs = new MutationObserver(() => {
        // Debounced re-render only when underlying YTM page adds new shelves/items
        mutCount++;
        scheduleRender(mutCount < 6 ? 260 : 520);
      });
      contentObs.observe(contentHost, { childList: true, subtree: true });
    }

    if (settings.autoContinue) {
      attachAutoContinueObserver();
    }
  }

  function bootstrap() {
    ensureMobileViewport();
    buildAppShell();
    attachNativeObservers();

    // Retry attaching once YTM web components finish initial hydration
    if (!playerBarBound || !contentObserverBound) {
      let tries = 0;
      const retry = () => {
        attachNativeObservers();
        renderMainContent();
        syncPlayerState();
        tries++;
        if ((!playerBarBound || !contentObserverBound) && tries < 10) {
          setTimeout(retry, 500);
        }
      };
      setTimeout(retry, 450);
    }
  }

  window.addEventListener('resize', calibrateScale);
  window.addEventListener('orientationchange', () => setTimeout(calibrateScale, 120));
  window.addEventListener('yt-navigate-finish', () => {
    attachNativeObservers();
    scheduleRender(220);
    scheduleRender(750);
  });
  window.addEventListener('popstate', () => scheduleRender(220));
  window.addEventListener('keydown', (e) => {
    if (!settings.enabled || e.key !== 'Escape') return;
    if (sheetOpen) closeSheet();
    else if (npOpen) closeNowPlaying();
    else closeSettingsModal();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
