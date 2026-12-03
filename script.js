(() => {
  const CANVAS_SIZE = 3072;

  const viewport = document.getElementById('viewport');
  const canvas = document.getElementById('drag-canvas');
  const preloader = document.getElementById('preloader');
  const coordsLabel = document.getElementById('coords-label');
  const navLinks = document.getElementById('nav-links');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');

  // Camera coordinates representing world center targets
  const FOCUS_TARGETS = {
    center: { x: 1536, y: 1470, label: 'CENTER · DRAG OR SCROLL TO EXPLORE' },
    about: { x: 1536, y: 540, label: 'TOP QUADRANT · ABOUT ME' },
    work: { x: 560, y: 1500, label: 'LEFT QUADRANT · SYSTEMS & AI WORK' },
    pins: { x: 2380, y: 1440, label: 'RIGHT QUADRANT · PINTEREST (@eleshvaishnavv)' },
    mood: { x: 1560, y: 2320, label: 'BOTTOM QUADRANT · MOOD & Y2K CORES' },
  };

  let camX = 0;
  let camY = 0;
  let targetX = 0;
  let targetY = 0;
  let draggingCanvas = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let camStartX = 0;
  let camStartY = 0;

  function clampCamera(x, y) {
    const minX = Math.min(0, window.innerWidth - CANVAS_SIZE);
    const minY = Math.min(0, window.innerHeight - CANVAS_SIZE);
    return {
      x: Math.max(minX, Math.min(0, x)),
      y: Math.max(minY, Math.min(0, y)),
    };
  }

  function focusWorldPoint(worldX, worldY, label) {
    const rawX = window.innerWidth / 2 - worldX;
    const rawY = window.innerHeight / 2 - worldY;
    const clamped = clampCamera(rawX, rawY);
    targetX = clamped.x;
    targetY = clamped.y;
    if (label && coordsLabel) coordsLabel.textContent = label;
  }

  function jumpToKey(key, immediate = false) {
    const spot = FOCUS_TARGETS[key] || FOCUS_TARGETS.center;
    focusWorldPoint(spot.x, spot.y, spot.label);
    if (immediate) {
      camX = targetX;
      camY = targetY;
      canvas.style.transform = `translate3d(${camX}px, ${camY}px, 0)`;
    }
    navLinks?.classList.remove('open');
    mobileMenuBtn?.setAttribute('aria-expanded', 'false');
  }

  // Initialize centered on hero
  jumpToKey('center', true);

  // Dismiss intro preloader curtain
  window.setTimeout(() => {
    preloader?.classList.add('dismissed');
  }, 950);

  // Smooth camera animation loop
  function tick() {
    camX += (targetX - camX) * 0.14;
    camY += (targetY - camY) * 0.14;
    canvas.style.transform = `translate3d(${camX.toFixed(2)}px, ${camY.toFixed(2)}px, 0)`;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // Canvas Pointer Dragging
  canvas.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .draggable-card, .mac-folder')) return;
    draggingCanvas = true;
    canvas.classList.add('grabbing');
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    camStartX = targetX;
    camStartY = targetY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingCanvas) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    const clamped = clampCamera(camStartX + dx, camStartY + dy);
    targetX = clamped.x;
    targetY = clamped.y;
    camX = clamped.x;
    camY = clamped.y;
  });

  const endCanvasDrag = () => {
    draggingCanvas = false;
    canvas.classList.remove('grabbing');
  };
  canvas.addEventListener('pointerup', endCanvasDrag);
  canvas.addEventListener('pointercancel', endCanvasDrag);

  // Mouse Wheel & Trackpad Smooth Panning
  viewport.addEventListener(
    'wheel',
    (e) => {
      if (!document.getElementById('overlay').classList.contains('hidden')) return;
      e.preventDefault();
      const clamped = clampCamera(targetX - e.deltaX * 1.1, targetY - e.deltaY * 1.1);
      targetX = clamped.x;
      targetY = clamped.y;
    },
    { passive: false },
  );

  // Keyboard Arrow Navigation + Escape to close modal
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeOverlay();
      return;
    }
    const step = 120;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const dx = e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
      const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
      const clamped = clampCamera(targetX + dx, targetY + dy);
      targetX = clamped.x;
      targetY = clamped.y;
    }
  });

  // Resize clamping
  window.addEventListener('resize', () => {
    const clamped = clampCamera(targetX, targetY);
    targetX = clamped.x;
    targetY = clamped.y;
  });

  // Quadrant jump triggers
  document.querySelectorAll('[data-focus]').forEach((el) => {
    el.addEventListener('click', () => {
      jumpToKey(el.getAttribute('data-focus'));
    });
  });

  mobileMenuBtn?.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
  });

  // ── INDIVIDUAL DRAGGABLE CARDS + CLICK DETECTION ──
  document.querySelectorAll('.draggable-card').forEach((card) => {
    let startX = 0;
    let startY = 0;
    let origLeft = parseFloat(card.style.left || '0');
    let origTop = parseFloat(card.style.top || '0');
    let moved = false;
    let active = false;

    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a.inline-blue, #ipod-screen-trigger')) return;
      e.stopPropagation();
      active = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = parseFloat(card.style.left || '0');
      origTop = parseFloat(card.style.top || '0');
      card.setPointerCapture(e.pointerId);
    });

    card.addEventListener('pointermove', (e) => {
      if (!active) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
      if (moved) {
        card.style.left = `${origLeft + dx}px`;
        card.style.top = `${origTop + dy}px`;
      }
    });

    card.addEventListener('pointerup', (e) => {
      if (!active) return;
      active = false;
      if (moved) {
        // Prevent anchor navigation right after dragging
        card.dataset.justDragged = 'true';
        window.setTimeout(() => delete card.dataset.justDragged, 100);
        return;
      }

      if (card.classList.contains('pin-card')) {
        e.preventDefault();
        openPinModal(card);
      } else if (card.id === 'vinyl-spotify-trigger') {
        openSpotifyModal();
      } else if (card.dataset.project) {
        openProjectModal(card.dataset.project);
      }
    });
  });

  // Intercept direct click on pin <a> tags so single click opens macOS Pin Preview
  // (while dragging cancels click, and modal has direct Open on Pinterest link)
  document.querySelectorAll('.pin-img-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const card = link.closest('.pin-card');
      if (card && !card.dataset.justDragged) {
        openPinModal(card);
      }
    });
  });

  // ── TIDY / SCATTER PINS TOGGLE ──
  const tidyBtn = document.getElementById('tidy-pins-btn');
  let originalPinCoords = null;
  let tidied = false;

  tidyBtn?.addEventListener('click', () => {
    const pinCards = [...document.querySelectorAll('.pin-card')];
    if (!originalPinCoords) {
      originalPinCoords = pinCards.map((c) => ({
        left: c.style.left,
        top: c.style.top,
        rot: c.style.getPropertyValue('--rot'),
      }));
    }

    tidied = !tidied;
    if (tidied) {
      pinCards.forEach((c, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        c.style.left = `${2030 + col * 245}px`;
        c.style.top = `${1210 + row * 320}px`;
        c.style.setProperty('--rot', '0deg');
      });
      tidyBtn.textContent = 'Scatter Pins';
    } else {
      pinCards.forEach((c, idx) => {
        const orig = originalPinCoords[idx];
        c.style.left = orig.left;
        c.style.top = orig.top;
        c.style.setProperty('--rot', orig.rot);
      });
      tidyBtn.textContent = 'Tidy Grid';
    }
  });

  // ── YELLOW DOSSIER FLIP ──
  const dossier = document.getElementById('dossier-folder');
  dossier?.addEventListener('click', () => {
    dossier.classList.toggle('flipped');
  });

  // ── INTERACTIVE IPOD SYNTH PLAYER ──
  const TRACKS = [
    { title: 'Elesh Vaishnav', artist: 'Spotify Mix · Click Screen', notes: [330, 392, 493.88, 659.25] },
    { title: 'Nokia Y2K Core', artist: 'eleshvaishnavv · 02/04', notes: [261.63, 329.63, 392, 523.25] },
    { title: 'Metal Shader Loop', artist: 'VIctory-macOS · 03/04', notes: [293.66, 349.23, 440, 587.33] },
    { title: '2000s Nostalgia', artist: 'CyberY2K · 04/04', notes: [246.94, 311.13, 392, 493.88] },
  ];
  let trackIdx = 0;
  let playing = false;
  let audioCtx = null;
  let ipodInterval = null;
  let ipodPct = 20;

  const ipodTitle = document.getElementById('ipod-track-title');
  const ipodArtist = document.getElementById('ipod-track-artist');
  const ipodBadge = document.getElementById('ipod-play-badge');
  const ipodFill = document.getElementById('ipod-bar-fill');

  function updateIpodUI() {
    const tr = TRACKS[trackIdx];
    if (ipodTitle) ipodTitle.textContent = tr.title;
    if (ipodArtist) ipodArtist.textContent = tr.artist;
    if (ipodBadge) ipodBadge.textContent = playing ? '▶' : '❚❚';
  }

  function playNoteStep() {
    if (!playing) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = TRACKS[trackIdx].notes;
      const freq = notes[Math.floor(Math.random() * notes.length)];
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.36);
    } catch {
      // Ignore AudioContext restriction if blocked
    }
    ipodPct = (ipodPct + 8) % 100;
    if (ipodFill) ipodFill.style.width = `${Math.max(12, ipodPct)}%`;
  }

  function togglePlay(forcePlay) {
    playing = forcePlay !== undefined ? forcePlay : !playing;
    updateIpodUI();
    if (ipodInterval) window.clearInterval(ipodInterval);
    if (playing) {
      playNoteStep();
      ipodInterval = window.setInterval(playNoteStep, 450);
    }
  }

  document.getElementById('ipod-play')?.addEventListener('click', () => togglePlay());
  document.getElementById('ipod-select')?.addEventListener('click', () => openSpotifyModal());
  document.getElementById('ipod-screen-trigger')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openSpotifyModal();
  });
  document.getElementById('ipod-next')?.addEventListener('click', () => {
    trackIdx = (trackIdx + 1) % TRACKS.length;
    ipodPct = 15;
    updateIpodUI();
    if (playing) playNoteStep();
  });
  document.getElementById('ipod-prev')?.addEventListener('click', () => {
    trackIdx = (trackIdx - 1 + TRACKS.length) % TRACKS.length;
    ipodPct = 15;
    updateIpodUI();
    if (playing) playNoteStep();
  });
  document.getElementById('ipod-menu')?.addEventListener('click', () => {
    trackIdx = 0;
    updateIpodUI();
  });
  updateIpodUI();

  // ── MACOS OVERLAY MODAL (PINS + WORK FOLDERS) ──
  const overlay = document.getElementById('overlay');
  const macWindow = document.getElementById('mac-window');
  const macTitlebar = document.getElementById('mac-titlebar');
  const macWinTitle = document.getElementById('mac-win-title');
  const modalTitle = document.getElementById('modal-title');
  const modalMeta = document.getElementById('modal-meta');
  const modalContent = document.getElementById('modal-content');
  const modalShare = document.getElementById('modal-share');

  let currentShareUrl = window.location.href;

  const PROJECTS = {
    vine: {
      winTitle: 'VIctory-macOS / VIne',
      title: 'Windows Games on Mac (VIctory-macOS)',
      meta: 'Mac Compatibility · Graphics · Open Source',
      body: 'An open-source project that helps Windows-only games run smoothly on Apple Silicon Macs. I contributed 17+ updates to translate game visuals cleanly onto Mac graphics hardware without clunky workarounds.',
      url: 'https://github.com/EleshVaishnav/VIne',
      cta: 'View VIne on GitHub ↗',
    },
    parmana: {
      winTitle: 'PARMANA AI',
      title: 'PARMANA — Offline AI Assistant',
      meta: 'Private AI · Runs Locally · No Cloud Needed',
      body: 'A personal AI chatbot that runs completely on your own computer instead of sending your chats to external servers. Built for fast replies, everyday help, and full privacy even without internet.',
      url: 'https://github.com/EleshVaishnav',
      cta: 'Explore on GitHub ↗',
    },
    yolo: {
      winTitle: 'Smart Camera App',
      title: 'Smart Camera Object Detector',
      meta: 'Mobile App · Live Camera Vision',
      body: 'A phone app connected to a fast visual recognition system. Just point your camera at everyday things and it spots and labels what it sees right on your screen in real time.',
      url: 'https://github.com/EleshVaishnav',
      cta: 'Explore on GitHub ↗',
    },
    verification: {
      winTitle: 'Verification Log',
      title: 'PR & Build Verification Log',
      meta: 'Verified Commits & Upstream Pull Requests · JSON Dataset',
      body: 'Full verified log of upstream pull requests and local build runs saved in data/victory-verification.json.',
      url: 'data/victory-verification.json',
      cta: 'Open Verification JSON ↗',
    },
  };

  function openPinModal(card) {
    const title = card.dataset.pinTitle || 'Pinterest Pin';
    const image = card.dataset.pinImage || '';
    const pinUrl = card.dataset.pinUrl || 'https://www.pinterest.com/eleshvaishnavv/';
    const date = card.dataset.pinDate || '';

    currentShareUrl = pinUrl;
    macWinTitle.textContent = 'Pinterest Pin · @eleshvaishnavv';
    modalTitle.textContent = title.length > 48 ? `${title.slice(0, 48)}…` : title;
    modalMeta.textContent = `Pinned on ${date || 'Pinterest'} · Official Handle: eleshvaishnavv`;
    modalContent.innerHTML = `
      <img src="${image}" alt="${title.replace(/"/g, '&quot;')}" />
      <p class="modal-p">${title}</p>
      <div class="modal-cta-row">
        <a href="${pinUrl}" target="_blank" rel="noopener noreferrer" class="pill-btn primary">Open on Pinterest ↗</a>
        <a href="https://www.pinterest.com/eleshvaishnavv/" target="_blank" rel="me noopener" class="pill-btn">View All Boards ↗</a>
      </div>
    `;
    overlay.classList.remove('hidden');
  }

  function openSpotifyModal() {
    const playlistUrl = 'https://open.spotify.com/playlist/4qhOnYVL1cGkWjCmqvFNhQ';
    currentShareUrl = playlistUrl;
    macWinTitle.textContent = "Spotify · Elesh's Playlist";
    modalTitle.textContent = 'Elesh Vaishnav — Playlist';
    modalMeta.textContent = 'Spotify Mix · Curated by eleshvaishnavv';
    modalContent.innerHTML = `
      <iframe
        style="border-radius: 12px"
        src="https://open.spotify.com/embed/playlist/4qhOnYVL1cGkWjCmqvFNhQ?utm_source=generator"
        width="100%"
        height="380"
        frameborder="0"
        allowfullscreen=""
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        title="Spotify Playlist: Elesh Vaishnav"
      ></iframe>
      <div class="modal-cta-row">
        <a href="${playlistUrl}" target="_blank" rel="noopener noreferrer" class="pill-btn primary">Open in Spotify ↗</a>
      </div>
    `;
    overlay.classList.remove('hidden');
  }

  function openProjectModal(key) {
    const p = PROJECTS[key];
    if (!p) return;
    currentShareUrl = p.url;
    macWinTitle.textContent = p.winTitle;
    modalTitle.textContent = p.title;
    modalMeta.textContent = p.meta;
    modalContent.innerHTML = `
      <p class="modal-p">${p.body}</p>
      <div class="modal-cta-row">
        <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="pill-btn primary">${p.cta}</a>
      </div>
    `;
    overlay.classList.remove('hidden');
  }

  function closeOverlay() {
    overlay.classList.add('hidden');
    macWindow.classList.remove('maximized');
    macWindow.style.transform = '';
  }

  document.querySelectorAll('.mac-folder').forEach((btn) => {
    btn.addEventListener('click', () => openProjectModal(btn.dataset.project));
  });

  document.getElementById('modal-close')?.addEventListener('click', closeOverlay);
  document.getElementById('modal-min')?.addEventListener('click', closeOverlay);
  document.getElementById('modal-max')?.addEventListener('click', () => {
    macWindow.classList.toggle('maximized');
    macWindow.style.transform = '';
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay();
  });

  modalShare?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentShareUrl);
      modalShare.textContent = 'Copied!';
      window.setTimeout(() => {
        modalShare.textContent = 'Share link';
      }, 1500);
    } catch {
      window.open(currentShareUrl, '_blank', 'noopener');
    }
  });

  // Draggable macOS Modal Window
  let winDrag = false;
  let winStartX = 0;
  let winStartY = 0;
  let winOffX = 0;
  let winOffY = 0;

  macTitlebar?.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    winDrag = true;
    winStartX = e.clientX - winOffX;
    winStartY = e.clientY - winOffY;
    macTitlebar.setPointerCapture(e.pointerId);
  });

  macTitlebar?.addEventListener('pointermove', (e) => {
    if (!winDrag) return;
    winOffX = e.clientX - winStartX;
    winOffY = e.clientY - winStartY;
    macWindow.style.transform = `translate3d(${winOffX}px, ${winOffY}px, 0)`;
  });

  macTitlebar?.addEventListener('pointerup', () => {
    winDrag = false;
  });
})();
