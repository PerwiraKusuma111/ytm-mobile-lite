(() => {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    layout: 'frame',       // 'frame' | 'fluid'
    liteMode: true,
    audioOnly: false,
    ambientColor: true,
    autoContinue: true
  };

  let settings = { ...DEFAULT_SETTINGS };
  let lastArtSrc = '';
  let ambientCanvas = null;
  let ambientCtx = null;
  let uiInjected = false;
  let playerObserversAttached = false;
  let popupObserver = null;

  const html = document.documentElement;
  const storageArea = (typeof chrome !== 'undefined' && chrome.storage)
    ? (chrome.storage.sync || chrome.storage.local)
    : null;

  /* ------------------------------------------------------------------------
     1. Settings & Attribute Sync (Runs immediately at document_start)
     ------------------------------------------------------------------------ */
  function applySettingsToDom() {
    html.setAttribute('data-ytm-mobile', settings.enabled ? 'on' : 'off');
    html.setAttribute('data-ytm-layout', settings.layout === 'fluid' ? 'fluid' : 'frame');
    html.setAttribute('data-ytm-lite', settings.liteMode ? 'on' : 'off');
    html.setAttribute('data-ytm-audio-only', settings.audioOnly ? 'on' : 'off');

    if (!settings.ambientColor) {
      html.style.removeProperty('--ytml-ambient');
    } else if (lastArtSrc) {
      extractAmbientColor(lastArtSrc);
    }

    const audioPill = document.querySelector('#ytml-np-header .ytml-audio-pill');
    if (audioPill) {
      audioPill.textContent = settings.audioOnly ? 'Audio Only: ON' : 'Audio Only';
    }

    if (settings.enabled && settings.autoContinue) {
      attachAutoContinueObserver();
    } else if (popupObserver) {
      popupObserver.disconnect();
      popupObserver = null;
    }
  }

  function loadSettings() {
    // Apply defaults right away so there is zero flash of desktop layout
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
      for (const key of Object.keys(DEFAULT_SETTINGS)) {
        if (changes[key]) {
          settings[key] = changes[key].newValue;
          changed = true;
        }
      }
      if (changed) applySettingsToDom();
    });
  }

  loadSettings();

  /* ------------------------------------------------------------------------
     2. SPA Navigation Helpers (Never Reloads Page / Keeps Audio Playing)
     ------------------------------------------------------------------------ */
  function navigateToRoute(path) {
    // Close Now Playing if open so the user sees the destination immediately
    if (html.getAttribute('data-ytm-player-open') === 'true') {
      togglePlayerPage(false);
    }

    // 1) Try native guide or pivot anchor so YouTube Music SPA handles routing
    const selectors = [
      `ytmusic-guide-entry-renderer a[href="${path}"]`,
      `ytmusic-pivot-bar-item-renderer a[href="${path}"]`,
      `ytmusic-nav-bar a[href="${path}"]`,
      `a[href="${path}"]`
    ];

    for (const sel of selectors) {
      const link = document.querySelector(sel);
      if (link) {
        link.click();
        updateActiveNavTab(path);
        return;
      }
    }

    // 2) Fallback: match guide items by title/endpoint
    const guideItems = document.querySelectorAll('ytmusic-guide-entry-renderer');
    const routeIndex = path === '/' ? 0 : path === '/explore' ? 1 : path === '/library' ? 2 : -1;
    if (routeIndex >= 0 && guideItems[routeIndex]) {
      const clickable = guideItems[routeIndex].querySelector('tp-yt-paper-item, a') || guideItems[routeIndex];
      clickable.click();
      updateActiveNavTab(path);
      return;
    }

    // 3) Home logo fallback
    if (path === '/') {
      const logo = document.querySelector('ytmusic-nav-bar .left-content a, ytmusic-nav-bar img.logo');
      if (logo) {
        logo.click();
        updateActiveNavTab('/');
        return;
      }
    }

    // Last resort
    window.location.pathname = path;
  }

  function openSearchBox() {
    if (html.getAttribute('data-ytm-player-open') === 'true') {
      togglePlayerPage(false);
    }
    const searchBox = document.querySelector('ytmusic-search-box');
    if (!searchBox) return;

    const searchBtn = searchBox.querySelector('.search-icon, tp-yt-paper-icon-button, button');
    if (searchBtn && !searchBox.hasAttribute('opened')) {
      searchBtn.click();
    }
    const input = searchBox.querySelector('input');
    if (input) {
      setTimeout(() => input.focus(), 60);
    }
    updateActiveNavTab('search');
  }

  function updateActiveNavTab(explicitRoute) {
    const nav = document.getElementById('ytml-bottom-nav');
    if (!nav) return;

    const path = explicitRoute || window.location.pathname || '/';
    let activeKey = '/';
    if (path === 'search' || path.startsWith('/search')) {
      activeKey = 'search';
    } else if (path.startsWith('/explore') || path.startsWith('/charts') || path.startsWith('/moods')) {
      activeKey = '/explore';
    } else if (path.startsWith('/library') || path.startsWith('/playlist') || path.startsWith('/history')) {
      activeKey = '/library';
    } else {
      activeKey = '/';
    }

    nav.querySelectorAll('.ytml-nav-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.route === activeKey);
    });
  }

  /* ------------------------------------------------------------------------
     3. Now Playing & Bottom Sheet Controls
     ------------------------------------------------------------------------ */
  function isPlayerPageOpen() {
    const app = document.querySelector('ytmusic-app');
    const page = document.querySelector('ytmusic-player-page');
    return Boolean(
      (app && app.hasAttribute('player-page-open')) ||
      (page && page.hasAttribute('player-page-open'))
    );
  }

  function syncPlayerOpenState() {
    const open = isPlayerPageOpen();
    html.setAttribute('data-ytm-player-open', open ? 'true' : 'false');
    if (!open) {
      html.setAttribute('data-ytm-sheet-open', 'false');
    }
  }

  function togglePlayerPage(wantOpen) {
    const currentlyOpen = isPlayerPageOpen();
    if (typeof wantOpen === 'boolean' && currentlyOpen === wantOpen) return;

    const toggleBtn = document.querySelector(
      'ytmusic-player-bar .toggle-player-page-button, ytmusic-player-bar tp-yt-paper-icon-button.toggle-player-page-button'
    );
    if (toggleBtn) {
      toggleBtn.click();
    }
    if (!wantOpen) {
      html.setAttribute('data-ytm-sheet-open', 'false');
    }
  }

  function openSideSheetTab(tabIndex) {
    const tabs = document.querySelectorAll('ytmusic-player-page #side-panel tp-yt-paper-tab');
    if (tabs[tabIndex]) {
      tabs[tabIndex].click();
    }
    html.setAttribute('data-ytm-sheet-open', 'true');

    const tabButtons = document.querySelectorAll('#ytml-np-tabs .ytml-tab-btn');
    tabButtons.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === tabIndex);
    });
  }

  function closeSideSheet() {
    html.setAttribute('data-ytm-sheet-open', 'false');
    document.querySelectorAll('#ytml-np-tabs .ytml-tab-btn').forEach((btn) => {
      btn.classList.remove('is-active');
    });
  }

  /* ------------------------------------------------------------------------
     4. Lightweight Ambient Color & High-Res Audio Cover (Runs ONLY on track change)
     ------------------------------------------------------------------------ */
  function upscaleThumbnailUrl(url) {
    if (!url) return '';
    // Upgrade small lh3.googleusercontent.com thumbnails to crisp 544px square
    if (url.includes('googleusercontent.com') && /=w\d+-h\d+/.test(url)) {
      return url.replace(/=w\d+-h\d+[^&]*/, '=w544-h544-l90-rj');
    }
    return url;
  }

  function hashToDarkColor(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 34%, 17%)`;
  }

  function extractAmbientColor(src) {
    if (!settings.ambientColor || !src) return;

    // Request tiny 32x32 image so decoding takes <1ms and negligible memory
    const tinyUrl = src.includes('googleusercontent.com')
      ? src.replace(/=w\d+-h\d+[^&]*/, '=w32-h32-l80-rj')
      : src;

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
        if (!ambientCtx) return;
        ambientCtx.drawImage(img, 0, 0, 8, 8);
        const data = ambientCtx.getImageData(0, 0, 8, 8).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          // Skip near-black / near-white pixels for richer tint
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const max = Math.max(pr, pg, pb);
          const min = Math.min(pr, pg, pb);
          if (max < 25 || min > 235) continue;
          r += pr;
          g += pg;
          b += pb;
          count++;
        }
        if (count === 0) {
          html.style.setProperty('--ytml-ambient', '#1c1824');
          return;
        }
        // Darken cleanly so white controls always maintain high contrast
        const scale = 0.36;
        const dr = Math.max(14, Math.min(82, Math.round((r / count) * scale)));
        const dg = Math.max(14, Math.min(82, Math.round((g / count) * scale)));
        const db = Math.max(18, Math.min(92, Math.round((b / count) * scale)));
        html.style.setProperty('--ytml-ambient', `rgb(${dr}, ${dg}, ${db})`);
      } catch {
        html.style.setProperty('--ytml-ambient', hashToDarkColor(src));
      }
    };
    img.onerror = () => {
      html.style.setProperty('--ytml-ambient', hashToDarkColor(src));
    };
    img.src = tinyUrl;
  }

  function syncTrackArtwork() {
    const thumb = document.querySelector('ytmusic-player-bar .thumbnail-image-wrapper img');
    if (!thumb) return;
    const src = thumb.getAttribute('src') || '';
    if (!src || src === lastArtSrc || src.startsWith('data:')) return;

    lastArtSrc = src;

    // Update Audio-Only static cover image inside #player
    const playerEl = document.querySelector('ytmusic-player#player');
    if (playerEl) {
      let cover = document.getElementById('ytml-audio-cover');
      if (!cover) {
        cover = document.createElement('img');
        cover.id = 'ytml-audio-cover';
        cover.alt = 'Album Cover';
        playerEl.appendChild(cover);
      }
      cover.src = upscaleThumbnailUrl(src);
    }

    if (settings.ambientColor) {
      extractAmbientColor(src);
    }
  }

  /* ------------------------------------------------------------------------
     5. Auto-Continue ("Still watching?" Anti-Pause) — Scoped & Lightweight
     ------------------------------------------------------------------------ */
  function checkAndDismissStillWatching() {
    const prompt = document.querySelector('ytmusic-you-there-renderer');
    if (prompt) {
      const btn = prompt.querySelector('tp-yt-paper-button, yt-button-renderer button, button');
      if (btn) btn.click();
      return;
    }
    const confirmDialog = document.querySelector('yt-confirm-dialog-renderer');
    if (confirmDialog && confirmDialog.offsetParent !== null) {
      const text = (confirmDialog.textContent || '').toLowerCase();
      if (
        text.includes('still watching') ||
        text.includes('still listening') ||
        text.includes('video paused') ||
        text.includes('masih menonton') ||
        text.includes('masih mendengarkan') ||
        text.includes('dijeda')
      ) {
        const confirmBtn = confirmDialog.querySelector('#confirm-button button, #confirm-button');
        if (confirmBtn) confirmBtn.click();
      }
    }
  }

  function attachAutoContinueObserver() {
    if (popupObserver) return;
    const container = document.querySelector('ytmusic-popup-container');
    if (!container) return;

    popupObserver = new MutationObserver(() => {
      if (settings.enabled && settings.autoContinue) {
        checkAndDismissStillWatching();
      }
    });
    popupObserver.observe(container, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------------------------
     6. Inject Mobile Shell Chrome (Bottom Nav, NP Header, NP Tabs, Close Bar)
     ------------------------------------------------------------------------ */
  function createSvg(pathD) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', pathD);
    svg.appendChild(path);
    return svg;
  }

  function injectMobileUI() {
    if (uiInjected || !document.body) return;
    uiInjected = true;

    // A) Mobile Bottom Navigation Bar
    const bottomNav = document.createElement('nav');
    bottomNav.id = 'ytml-bottom-nav';
    bottomNav.setAttribute('aria-label', 'Mobile Navigation');

    const navItems = [
      {
        route: '/',
        label: 'Home',
        icon: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
        onClick: () => navigateToRoute('/')
      },
      {
        route: '/explore',
        label: 'Explore',
        icon: 'M12 10.9c-.61 0-1.1.49-1.1 1.1s.49 1.1 1.1 1.1c.61 0 1.1-.49 1.1-1.1s-.49-1.1-1.1-1.1zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm2.19 12.19L6 18l3.81-8.19L18 6l-3.81 8.19z',
        onClick: () => navigateToRoute('/explore')
      },
      {
        route: '/library',
        label: 'Library',
        icon: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8 12.5v-9l6 4.5-6 4.5z',
        onClick: () => navigateToRoute('/library')
      },
      {
        route: 'search',
        label: 'Search',
        icon: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
        onClick: () => openSearchBox()
      }
    ];

    for (const item of navItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ytml-nav-btn';
      btn.dataset.route = item.route;
      btn.appendChild(createSvg(item.icon));
      const span = document.createElement('span');
      span.textContent = item.label;
      btn.appendChild(span);
      btn.addEventListener('click', item.onClick);
      bottomNav.appendChild(btn);
    }

    // B) Now Playing Top Header (Minimize + Audio Only quick switch)
    const npHeader = document.createElement('div');
    npHeader.id = 'ytml-np-header';

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'ytml-icon-btn';
    minBtn.title = 'Minimize player';
    minBtn.setAttribute('aria-label', 'Minimize player');
    minBtn.appendChild(createSvg('M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z'));
    minBtn.addEventListener('click', () => togglePlayerPage(false));

    const npLabel = document.createElement('span');
    npLabel.className = 'ytml-np-label';
    npLabel.textContent = 'Now Playing';

    const audioPill = document.createElement('button');
    audioPill.type = 'button';
    audioPill.className = 'ytml-audio-pill';
    audioPill.textContent = settings.audioOnly ? 'Audio Only: ON' : 'Audio Only';
    audioPill.title = 'Sembunyikan video untuk hemat CPU/GPU';
    audioPill.addEventListener('click', () => {
      settings.audioOnly = !settings.audioOnly;
      applySettingsToDom();
      if (storageArea) {
        storageArea.set({ audioOnly: settings.audioOnly });
      }
    });

    npHeader.append(minBtn, npLabel, audioPill);

    // C) Now Playing Bottom Tabs (UP NEXT / LYRICS / RELATED)
    const npTabs = document.createElement('div');
    npTabs.id = 'ytml-np-tabs';

    ['Up Next', 'Lyrics', 'Related'].forEach((label, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ytml-tab-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => openSideSheetTab(idx));
      npTabs.appendChild(btn);
    });

    // D) Sheet Drag Handle / Close Button
    const sheetClose = document.createElement('button');
    sheetClose.id = 'ytml-sheet-close';
    sheetClose.type = 'button';
    sheetClose.title = 'Tutup panel';
    sheetClose.setAttribute('aria-label', 'Tutup panel');
    sheetClose.addEventListener('click', closeSideSheet);

    document.body.append(bottomNav, npHeader, npTabs, sheetClose);
    updateActiveNavTab();
  }

  /* ------------------------------------------------------------------------
     7. Attach Lightweight Scoped Observers Once YTM Web Components Mount
     ------------------------------------------------------------------------ */
  let artObserverAttached = false;

  function attachArtObserver(playerBar) {
    if (artObserverAttached || !playerBar) return;
    const thumbImg = playerBar.querySelector('.thumbnail-image-wrapper img');
    if (!thumbImg) return;
    artObserverAttached = true;
    syncTrackArtwork();
    const artObserver = new MutationObserver(syncTrackArtwork);
    artObserver.observe(thumbImg, { attributes: true, attributeFilter: ['src'] });
  }

  function attachPlayerObservers() {
    const app = document.querySelector('ytmusic-app');
    const playerBar = document.querySelector('ytmusic-player-bar');
    const playerPage = document.querySelector('ytmusic-player-page');
    if (!app || !playerBar) return;

    attachArtObserver(playerBar);
    if (playerObserversAttached) return;
    playerObserversAttached = true;

    // 1) Sync Now Playing open/closed state cleanly
    syncPlayerOpenState();
    const stateObserver = new MutationObserver(syncPlayerOpenState);
    stateObserver.observe(app, { attributes: true, attributeFilter: ['player-page-open'] });
    if (playerPage) {
      stateObserver.observe(playerPage, { attributes: true, attributeFilter: ['player-page-open'] });
    }

    // 2) Tap mini-player info area to expand Now Playing (like mobile app)
    playerBar.addEventListener('click', (e) => {
      if (!settings.enabled || isPlayerPageOpen()) return;
      // Ignore taps on play/pause/next buttons so playback controls work directly
      if (e.target.closest('.left-controls, button, tp-yt-paper-icon-button, yt-icon-button')) {
        return;
      }
      togglePlayerPage(true);
    });

    // 3) Auto-continue observer if enabled
    if (settings.autoContinue) {
      attachAutoContinueObserver();
    }
  }

  function bootstrap() {
    injectMobileUI();
    attachPlayerObservers();

    if (!playerObserversAttached || !artObserverAttached) {
      // Bounded one-shot observer that disconnects as soon as YTM finishes hydrating
      const target = document.querySelector('ytmusic-app') || document.body;
      const bootObserver = new MutationObserver(() => {
        attachPlayerObservers();
        if (playerObserversAttached && artObserverAttached) {
          bootObserver.disconnect();
        }
      });
      bootObserver.observe(target, { childList: true, subtree: true });
      setTimeout(() => {
        attachPlayerObservers();
        bootObserver.disconnect();
      }, 10000);
    }
  }

  // SPA route & keyboard events
  window.addEventListener('yt-navigate-finish', () => {
    attachPlayerObservers();
    updateActiveNavTab();
    syncTrackArtwork();
  });
  window.addEventListener('popstate', () => updateActiveNavTab());
  window.addEventListener('keydown', (e) => {
    if (!settings.enabled || e.key !== 'Escape') return;
    if (html.getAttribute('data-ytm-sheet-open') === 'true') {
      closeSideSheet();
    } else if (isPlayerPageOpen()) {
      togglePlayerPage(false);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
