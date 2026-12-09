import { PROFILE, SKILLS, PROJECTS, ROADMAP } from './data.js?v=2.8';
import { buildProjectCoverDataUri } from './gfxArt.js?v=2.8';
import { AnimeAudioEngine } from './animeAudio.js?v=2.8';
import { CyberScene3D } from './scene3d.js?v=2.8';
import { EMAILJS_CONFIG } from './emailConfig.js?v=2.8';

const BASE_PATH = (window.__BASE_PATH__ || '/').replace(/\/+$/, '') || '';

function stripBasePath(pathname) {
  let clean = pathname;
  if (BASE_PATH && clean.startsWith(BASE_PATH)) {
    clean = clean.slice(BASE_PATH.length) || '/';
  }
  return clean.replace(/\/+$/, '') || '/';
}

function withBasePath(route) {
  if (!BASE_PATH) return route;
  return route === '/' ? `${BASE_PATH}/` : `${BASE_PATH}${route}`;
}

const VALID_SECTIONS = {
  '/': 'hero',
  '/about': 'about',
  '/skills': 'skills',
  '/projects': 'projects',
  '/roadmap': 'roadmap',
  '/contact': 'contact',
};

const audioEngine = new AnimeAudioEngine();
const canvas = document.getElementById('bg3d');
const scene3d = new CyberScene3D(canvas, () => audioEngine.getMetrics());

let activeProjectIndex = 0;
let activeViewMode = 'carousel';

// ------------------------------------------------------------
// 1. Boot Sequence & Init (Non-blocking — never gets stuck)
// ------------------------------------------------------------
function bootApp() {
  const progressEl = document.getElementById('bootProgress');
  const bootScreen = document.getElementById('bootScreen');

  if (progressEl) progressEl.style.width = '65%';

  renderSkills();
  renderProjects();
  renderRoadmap('all');
  initMusicDeck();
  initNavigation();
  initModals();
  initHologramVideo();
  initContactTerminal();
  initCursor();
  initScrollTracking();
  handleInitialRoute();
  startVisualizerLoop();

  if (progressEl) progressEl.style.width = '100%';

  setTimeout(() => {
    bootScreen?.classList.add('is-done');
    initAnimations();
  }, 280);

  // Initialize 3D WebGL scene asynchronously so slow CDNs never freeze the UI
  scene3d.init().catch((err) => {
    console.warn('3D scene init warning:', err);
  });
}

// ------------------------------------------------------------
// 2. GSAP Choreography (with CSS/IntersectionObserver fallback)
// ------------------------------------------------------------
async function initAnimations() {
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('GSAP CDN timeout')), 2500)
    );
    const gsapMod = await Promise.race([
      import('https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm'),
      timeoutPromise,
    ]);
    const gsap = gsapMod.default || gsapMod.gsap;
    if (gsap) {
      gsap.from('.gfx-selection-box', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
      });
      gsap.from('.hero-cta-row .btn-cyber', {
        y: 14,
        opacity: 0,
        stagger: 0.06,
        duration: 0.55,
        delay: 0.1,
        ease: 'power2.out',
        clearProps: 'opacity,transform',
      });
    }
  } catch {
    // Graceful fallback when GSAP CDN is unavailable
  }
}

// ------------------------------------------------------------
// 3. Render Skills Arsenal
// ------------------------------------------------------------
function renderSkills() {
  const grid = document.getElementById('skillsGrid');
  if (!grid) return;
  grid.innerHTML = SKILLS.map((group) => `
    <article class="skill-card tilt-card">
      <div class="skill-card-head">
        <span class="skill-code">${group.code}</span>
        <span class="skill-kanji" aria-hidden="true">${group.kanji}</span>
      </div>
      <h3>${group.title}</h3>
      <div class="skill-tags">
        ${group.items.map((item) => `<span class="skill-tag">${item}</span>`).join('')}
      </div>
    </article>
  `).join('');

  attachTiltHandlers();
}

function attachTiltHandlers() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-4px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

// ------------------------------------------------------------
// 4. Projects 3D Carousel + Grid View (Zero 404s, Zero Mobile Clipping)
// ------------------------------------------------------------
function renderProjects() {
  const track = document.getElementById('carouselTrack');
  const dots = document.getElementById('carouselDots');
  const grid = document.getElementById('projectsGrid');
  if (!track || !dots || !grid) return;

  const covers = PROJECTS.map((p, idx) => buildProjectCoverDataUri(p, idx));

  track.innerHTML = PROJECTS.map((p, idx) => `
    <article class="project-3d-card" data-index="${idx}" tabindex="0" role="button" aria-label="Open ${p.title}">
      <img class="project-cover" src="${covers[idx]}" alt="${p.title} Anime GFX Cover" />
      <div class="project-card-body">
        <div class="project-card-meta">
          <span class="badge-pill">${p.badge}</span>
          <span class="mono-tag">${p.code}</span>
        </div>
        <h3>${p.title}</h3>
        <p>${p.shortDesc}</p>
        <div class="project-card-foot">
          <span>${p.stack.slice(0, 2).join(' • ')}</span>
          <span>INSPECT →</span>
        </div>
      </div>
    </article>
  `).join('');

  dots.innerHTML = PROJECTS.map((p, idx) => `
    <button type="button" class="carousel-dot ${idx === 0 ? 'active' : ''}" data-index="${idx}" aria-label="View ${p.title}"></button>
  `).join('');

  grid.innerHTML = PROJECTS.map((p, idx) => `
    <article class="project-grid-card" data-index="${idx}" tabindex="0" role="button">
      <img class="project-cover" src="${covers[idx]}" alt="${p.title} Anime GFX Cover" />
      <div class="project-card-body">
        <div class="project-card-meta">
          <span class="badge-pill">${p.badge}</span>
          <span class="mono-tag">${p.code}</span>
        </div>
        <h3>${p.title}</h3>
        <p>${p.shortDesc}</p>
        <div class="project-card-foot">
          <span>${p.stack.slice(0, 3).join(' • ')}</span>
          <span>OPEN →</span>
        </div>
      </div>
    </article>
  `).join('');

  updateCarouselLayout();

  track.querySelectorAll('.project-3d-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.index);
      if (idx === activeProjectIndex) {
        openProjectModal(PROJECTS[idx], covers[idx]);
      } else {
        activeProjectIndex = idx;
        audioEngine.playSfx('click');
        updateCarouselLayout();
      }
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProjectModal(PROJECTS[Number(card.dataset.index)], covers[Number(card.dataset.index)]);
      }
    });
  });

  grid.querySelectorAll('.project-grid-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.index);
      openProjectModal(PROJECTS[idx], covers[idx]);
    });
  });

  dots.querySelectorAll('.carousel-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      activeProjectIndex = Number(dot.dataset.index);
      audioEngine.playSfx('click');
      updateCarouselLayout();
    });
  });

  document.getElementById('prevCardBtn')?.addEventListener('click', () => stepCarousel(-1));
  document.getElementById('nextCardBtn')?.addEventListener('click', () => stepCarousel(1));

  // Touch swipe on 3D stage
  const stage = document.getElementById('carouselStage');
  let touchStartX = 0;
  stage?.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });
  stage?.addEventListener('touchend', (e) => {
    const diff = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(diff) > 40) stepCarousel(diff < 0 ? 1 : -1);
  }, { passive: true });

  // View toggle (3D Carousel <-> Grid View)
  const modeCarouselBtn = document.getElementById('modeCarouselBtn');
  const modeGridBtn = document.getElementById('modeGridBtn');
  const carouselWrapper = document.getElementById('carouselWrapper');

  modeCarouselBtn?.addEventListener('click', () => {
    activeViewMode = 'carousel';
    audioEngine.playSfx('click');
    modeCarouselBtn.classList.add('active');
    modeGridBtn?.classList.remove('active');
    carouselWrapper?.classList.remove('hidden');
    grid.classList.add('hidden');
    updateCarouselLayout();
  });

  modeGridBtn?.addEventListener('click', () => {
    activeViewMode = 'grid';
    audioEngine.playSfx('click');
    modeGridBtn.classList.add('active');
    modeCarouselBtn?.classList.remove('active');
    grid.classList.remove('hidden');
    carouselWrapper?.classList.add('hidden');
  });

  window.addEventListener('resize', () => {
    if (activeViewMode === 'carousel') updateCarouselLayout();
  }, { passive: true });
}

function stepCarousel(delta) {
  const total = PROJECTS.length;
  activeProjectIndex = (activeProjectIndex + delta + total) % total;
  audioEngine.playSfx('click');
  scene3d.triggerBurst(0.6);
  updateCarouselLayout();
}

function updateCarouselLayout() {
  const cards = document.querySelectorAll('.project-3d-card');
  const dots = document.querySelectorAll('.carousel-dot');
  const total = cards.length;
  if (!total) return;

  const isMobile = window.innerWidth < 680;
  const spreadX = isMobile ? 165 : 275;

  cards.forEach((card, i) => {
    let offset = i - activeProjectIndex;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;

    const abs = Math.abs(offset);
    const isVisible = isMobile ? abs <= 1 : abs <= 2;

    if (!isVisible) {
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      card.style.transform = `translate(-50%, -50%) translateX(${offset * spreadX}px) scale(0.6)`;
      card.classList.remove('is-center');
      return;
    }

    const tx = offset * spreadX;
    const tz = -abs * (isMobile ? 140 : 120);
    const ry = offset * (isMobile ? -18 : -22);
    const scale = offset === 0 ? 1 : Math.max(0.76, 1 - abs * 0.14);

    card.style.opacity = offset === 0 ? '1' : String(Math.max(0.45, 0.85 - abs * 0.2));
    card.style.pointerEvents = 'auto';
    card.style.zIndex = String(20 - abs);
    card.style.transform = `translate(-50%, -50%) translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`;
    card.classList.toggle('is-center', offset === 0);
  });

  dots.forEach((dot, idx) => {
    dot.classList.toggle('active', idx === activeProjectIndex);
  });
}

// ------------------------------------------------------------
// 5. Roadmap Timeline + Filters
// ------------------------------------------------------------
function renderRoadmap(filter = 'all') {
  const container = document.getElementById('roadmapCards');
  if (!container) return;

  const filtered = filter === 'all'
    ? ROADMAP
    : ROADMAP.filter((item) => item.category === filter);

  container.innerHTML = filtered.map((item) => `
    <article class="roadmap-card">
      <div class="roadmap-top">
        <span class="roadmap-step">MILESTONE // ${item.step}</span>
        <span class="roadmap-status">${item.status}</span>
      </div>
      <h3>${item.title}</h3>
      <p>${item.description}</p>
      <div class="roadmap-tags">
        ${item.tags.map((t) => `<span>${t}</span>`).join('')}
      </div>
    </article>
  `).join('');
}

document.getElementById('roadmapFilters')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-chip');
  if (!btn) return;
  audioEngine.playSfx('click');
  document.querySelectorAll('#roadmapFilters .filter-chip').forEach((c) => c.classList.remove('active'));
  btn.classList.add('active');
  renderRoadmap(btn.dataset.filter || 'all');
});

// ------------------------------------------------------------
// 6. Anime Audio OST Deck & Visualizer
// ------------------------------------------------------------
function initMusicDeck() {
  const deckPlayBtn = document.getElementById('deckPlayBtn');
  const deckNextBtn = document.getElementById('deckNextBtn');
  const quickMusicBtn = document.getElementById('quickMusicBtn');
  const heroPlayMusicBtn = document.getElementById('heroPlayMusicBtn');
  const volumeSlider = document.getElementById('volumeSlider');
  const sfxToggleBtn = document.getElementById('sfxToggleBtn');
  const deckCollapseBtn = document.getElementById('deckCollapseBtn');
  const musicDeck = document.getElementById('musicDeck');
  const customAudioInput = document.getElementById('customAudioInput');
  const trackPills = document.getElementById('trackPills');

  const togglePlay = () => {
    const playing = audioEngine.togglePlay();
    if (playing) {
      scene3d.triggerBurst(1.0);
      if (window.innerWidth >= 768 && musicDeck?.classList.contains('is-collapsed')) {
        musicDeck.classList.remove('is-collapsed');
        if (deckCollapseBtn) deckCollapseBtn.textContent = '▾';
      }
    }
  };

  deckPlayBtn?.addEventListener('click', togglePlay);
  quickMusicBtn?.addEventListener('click', togglePlay);
  heroPlayMusicBtn?.addEventListener('click', togglePlay);

  deckNextBtn?.addEventListener('click', () => {
    audioEngine.playSfx('click');
    audioEngine.nextTrack();
    scene3d.triggerBurst(0.8);
  });

  trackPills?.addEventListener('click', (e) => {
    const pill = e.target.closest('.track-pill');
    if (!pill) return;
    audioEngine.selectTrack(Number(pill.dataset.track));
    scene3d.triggerBurst(0.9);
  });

  volumeSlider?.addEventListener('input', (e) => {
    audioEngine.setVolume(e.target.value);
  });

  sfxToggleBtn?.addEventListener('click', () => {
    const on = audioEngine.toggleSfx();
    sfxToggleBtn.textContent = on ? 'SFX: ON' : 'SFX: OFF';
  });

  deckCollapseBtn?.addEventListener('click', () => {
    const collapsed = musicDeck?.classList.toggle('is-collapsed');
    deckCollapseBtn.textContent = collapsed ? '▴' : '▾';
  });

  customAudioInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      audioEngine.loadCustomFile(file);
      scene3d.triggerBurst(1.2);
    }
  });

  audioEngine.onStateChange = (state) => {
    document.getElementById('trackCode').textContent = state.track.code;
    document.getElementById('trackTitle').textContent = state.track.title;
    document.getElementById('trackSub').textContent = state.track.subtitle;

    if (deckPlayBtn) deckPlayBtn.textContent = state.isPlaying ? '⏸ PAUSE' : '▶ PLAY';
    document.getElementById('headerMusicLabel').textContent = state.isPlaying
      ? `OST: ${state.track.code}`
      : 'OST: OFF';

    document.getElementById('headerMusicDot')?.classList.toggle('is-live', state.isPlaying);
    document.getElementById('deckDot')?.classList.toggle('is-live', state.isPlaying);

    const heroMusicIcon = document.getElementById('heroMusicIcon');
    const heroMusicText = document.getElementById('heroMusicText');
    if (heroMusicIcon) heroMusicIcon.textContent = state.isPlaying ? '⏸' : '▶';
    if (heroMusicText) heroMusicText.textContent = state.isPlaying ? `PLAYING: ${state.track.title}` : 'LAUNCH ANIME OST';

    document.querySelectorAll('.track-pill').forEach((pill) => {
      pill.classList.toggle('active', !state.usingCustom && Number(pill.dataset.track) === state.trackIndex);
    });
  };

  // Start collapsed on mobile screens (including resize into mobile)
  const syncDeckCollapse = () => {
    if (window.innerWidth < 768) {
      musicDeck?.classList.add('is-collapsed');
      if (deckCollapseBtn) deckCollapseBtn.textContent = '▴';
    }
  };
  syncDeckCollapse();
  window.addEventListener('resize', syncDeckCollapse, { passive: true });
}

function startVisualizerLoop() {
  const bars = Array.from(document.querySelectorAll('#eqBars span'));
  const tick = () => {
    requestAnimationFrame(tick);
    if (!bars.length) return;
    const { bins } = audioEngine.getMetrics();
    bars.forEach((bar, i) => {
      const val = audioEngine.isPlaying ? (bins[i] || 0.08) : 0.08;
      bar.style.height = `${Math.max(4, Math.round(val * 22))}px`;
    });
  };
  tick();
}

// ------------------------------------------------------------
// 7. Navigation, SPA Routes & Overdrive
// ------------------------------------------------------------
function initNavigation() {
  const drawer = document.getElementById('mobileDrawer');
  const menuBtn = document.getElementById('mobileMenuBtn');
  const closeBtn = document.getElementById('drawerCloseBtn');

  const closeDrawer = () => {
    drawer?.classList.remove('is-open');
    drawer?.setAttribute('aria-hidden', 'true');
    menuBtn?.setAttribute('aria-expanded', 'false');
  };

  menuBtn?.addEventListener('click', () => {
    audioEngine.playSfx('click');
    drawer?.classList.add('is-open');
    drawer?.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
  });

  closeBtn?.addEventListener('click', closeDrawer);

  document.querySelectorAll('[data-section]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const sectionId = link.getAttribute('data-section');
      const route = link.getAttribute('data-route');
      const target = document.getElementById(sectionId);
      if (target) {
        e.preventDefault();
        audioEngine.playSfx('warp');
        scene3d.triggerBurst(0.8);
        closeDrawer();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (route && stripBasePath(window.location.pathname) !== route) {
          history.pushState({ route }, '', withBasePath(route));
        }
      }
    });
  });

  document.getElementById('overdriveBtn')?.addEventListener('click', () => {
    audioEngine.playSfx('warp');
    scene3d.triggerBurst(1.6);
  });

  window.addEventListener('popstate', () => {
    handleInitialRoute(false);
  });
}

function handleInitialRoute(instant = true) {
  const path = stripBasePath(window.location.pathname);
  const tv404 = document.getElementById('tv404Overlay');

  if (VALID_SECTIONS[path]) {
    tv404?.classList.add('hidden');
    if (path !== '/') {
      const el = document.getElementById(VALID_SECTIONS[path]);
      el?.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'start' });
    }
  } else {
    tv404?.classList.remove('hidden');
  }
}

function initScrollTracking() {
  const navLinks = document.querySelectorAll('.desktop-nav .nav-link');
  const sections = document.querySelectorAll('main .section');

  window.addEventListener('scroll', () => {
    const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scene3d.setScrollProgress(window.scrollY / docHeight);
  }, { passive: true });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.dataset.section === id);
        });
      }
    });
  }, { threshold: 0.35 });

  sections.forEach((sec) => observer.observe(sec));
}

// ------------------------------------------------------------
// 8. Modals (Project Case Study, Resume/CV, 404 Retro TV)
// ------------------------------------------------------------
function openProjectModal(project, coverSrc) {
  audioEngine.playSfx('click');
  const modal = document.getElementById('projectModal');
  if (!modal) return;

  document.getElementById('modalCover').src = coverSrc;
  document.getElementById('modalCover').alt = `${project.title} GFX Preview`;
  document.getElementById('modalBadge').textContent = project.badge;
  document.getElementById('modalCode').textContent = project.code;
  document.getElementById('modalTitle').textContent = project.title;
  document.getElementById('modalDesc').textContent = project.fullDesc;
  document.getElementById('modalHighlights').innerHTML = project.highlights.map((h) => `<li>${h}</li>`).join('');
  document.getElementById('modalStack').innerHTML = project.stack.map((s) => `<span class="skill-tag">${s}</span>`).join('');
  document.getElementById('modalRepoLink').href = project.repoUrl;

  modal.classList.remove('hidden');
}

function initModals() {
  const projectModal = document.getElementById('projectModal');
  const resumeModal = document.getElementById('resumeModal');
  const tv404Overlay = document.getElementById('tv404Overlay');

  const closeProject = () => projectModal?.classList.add('hidden');
  document.getElementById('closeProjectModal')?.addEventListener('click', closeProject);
  document.getElementById('modalCloseBtn2')?.addEventListener('click', closeProject);
  projectModal?.addEventListener('click', (e) => {
    if (e.target === projectModal) closeProject();
  });

  const openResume = () => {
    audioEngine.playSfx('click');
    document.getElementById('mobileDrawer')?.classList.remove('is-open');
    resumeModal?.classList.remove('hidden');
  };
  const closeResume = () => resumeModal?.classList.add('hidden');

  document.getElementById('openResumeBtn')?.addEventListener('click', openResume);
  document.getElementById('aboutResumeBtn')?.addEventListener('click', openResume);
  document.getElementById('drawerResumeBtn')?.addEventListener('click', openResume);
  document.getElementById('closeResumeModal')?.addEventListener('click', closeResume);
  document.getElementById('closeResumeBtn2')?.addEventListener('click', closeResume);
  document.getElementById('printResumeBtn')?.addEventListener('click', () => window.print());
  resumeModal?.addEventListener('click', (e) => {
    if (e.target === resumeModal) closeResume();
  });

  document.getElementById('trigger404Btn')?.addEventListener('click', () => {
    audioEngine.playSfx('warp');
    tv404Overlay?.classList.remove('hidden');
  });

  document.getElementById('exit404Btn')?.addEventListener('click', () => {
    audioEngine.playSfx('click');
    tv404Overlay?.classList.add('hidden');
    history.pushState({ route: '/' }, '', withBasePath('/'));
    document.getElementById('hero')?.scrollIntoView({ behavior: 'smooth' });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProject();
      closeResume();
      tv404Overlay?.classList.add('hidden');
    }
  });
}

// ------------------------------------------------------------
// 8b. Hologram Video Controls & Cinema Modal
// ------------------------------------------------------------
function initHologramVideo() {
  const bgVideo = document.getElementById('hologramVideoBg');
  const toggleBgBtn = document.getElementById('toggleHoloBgBtn');
  const holoBgLabel = document.getElementById('holoBgLabel');

  const reelVideo = document.getElementById('operatorReelVideo');
  const muteBtn = document.getElementById('reelMuteBtn');
  const expandBtn = document.getElementById('reelExpandBtn');

  const videoModal = document.getElementById('videoModal');
  const cinemaVideo = document.getElementById('cinemaVideo');
  const cinemaPlayBtn = document.getElementById('cinemaPlayBtn');
  const cinemaMuteBtn = document.getElementById('cinemaMuteBtn');
  const cinemaTime = document.getElementById('cinemaTime');

  // Ensure smooth autoplay where allowed
  bgVideo?.play().catch(() => {});
  reelVideo?.play().catch(() => {});

  const fmtTime = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    return `0:${String(s).padStart(2, '0')}`;
  };

  cinemaVideo?.addEventListener('timeupdate', () => {
    if (cinemaTime) {
      cinemaTime.textContent = `${fmtTime(cinemaVideo.currentTime)} / ${fmtTime(cinemaVideo.duration || 15)}`;
    }
  });

  cinemaPlayBtn?.addEventListener('click', () => {
    if (!cinemaVideo) return;
    if (cinemaVideo.paused) {
      cinemaVideo.play().catch(() => {});
      cinemaPlayBtn.textContent = '⏸ PAUSE';
    } else {
      cinemaVideo.pause();
      cinemaPlayBtn.textContent = '▶ PLAY';
    }
  });

  cinemaMuteBtn?.addEventListener('click', () => {
    if (!cinemaVideo) return;
    cinemaVideo.muted = !cinemaVideo.muted;
    cinemaMuteBtn.textContent = cinemaVideo.muted ? '🔇 MUTE' : '🔊 SOUND';
  });

  toggleBgBtn?.addEventListener('click', () => {
    const isOff = bgVideo?.classList.toggle('is-off');
    audioEngine.playSfx('click');
    if (holoBgLabel) holoBgLabel.textContent = isOff ? '✦ HOLO BG: OFF' : '✦ HOLO BG: ON';
    toggleBgBtn.setAttribute('aria-pressed', String(!isOff));
  });

  muteBtn?.addEventListener('click', () => {
    if (!reelVideo) return;
    reelVideo.muted = !reelVideo.muted;
    audioEngine.playSfx('click');
    if (!reelVideo.muted && audioEngine.isPlaying) {
      audioEngine.pause();
    }
    muteBtn.textContent = reelVideo.muted ? '🔇 MUTE' : '🔊 SOUND';
  });

  const openCinema = () => {
    audioEngine.playSfx('warp');
    videoModal?.classList.remove('hidden');
    if (cinemaVideo) {
      cinemaVideo.currentTime = reelVideo ? reelVideo.currentTime : 0;
      cinemaVideo.muted = false;
      cinemaVideo.play().then(() => {
        if (cinemaPlayBtn) cinemaPlayBtn.textContent = '⏸ PAUSE';
        if (cinemaMuteBtn) cinemaMuteBtn.textContent = '🔊 SOUND';
      }).catch(() => {
        cinemaVideo.muted = true;
        cinemaVideo.play().catch(() => {});
        if (cinemaMuteBtn) cinemaMuteBtn.textContent = '🔇 MUTE';
      });
    }
  };

  const closeCinema = () => {
    videoModal?.classList.add('hidden');
    if (cinemaVideo) cinemaVideo.pause();
  };

  expandBtn?.addEventListener('click', openCinema);
  document.getElementById('closeVideoModal')?.addEventListener('click', closeCinema);
  document.getElementById('closeVideoBtn2')?.addEventListener('click', closeCinema);
  videoModal?.addEventListener('click', (e) => {
    if (e.target === videoModal) closeCinema();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCinema();
  });
}

// ------------------------------------------------------------
// 9. Contact Uplink (EmailJS v4 + Full Variable Mapping)
// ------------------------------------------------------------
function isEmailJsConfigured(cfg) {
  return Boolean(
    cfg &&
    cfg.serviceId && !cfg.serviceId.startsWith('YOUR_') &&
    cfg.templateId && !cfg.templateId.startsWith('YOUR_') &&
    cfg.publicKey && !cfg.publicKey.startsWith('YOUR_')
  );
}

async function sendViaEmailJs(templateParams) {
  const { serviceId, templateId, publicKey } = EMAILJS_CONFIG;
  if (window.emailjs && typeof window.emailjs.send === 'function') {
    window.emailjs.init({ publicKey });
    return await window.emailjs.send(serviceId, templateId, templateParams, { publicKey });
  }
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@emailjs/browser@4/+esm');
    const emailjs = mod.default || mod;
    if (emailjs && typeof emailjs.send === 'function') {
      emailjs.init({ publicKey });
      return await emailjs.send(serviceId, templateId, templateParams, { publicKey });
    }
  } catch {
    // Fallback to EmailJS v1.0 REST endpoint if ESM CDN is unavailable
  }

  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: templateParams,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return { status: res.status };
}

function initContactTerminal() {
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.dataset.copy;
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        btn.textContent = 'COPIED ✓';
        audioEngine.playSfx('click');
        setTimeout(() => { btn.textContent = 'COPY'; }, 1800);
      } catch {
        btn.textContent = value;
      }
    });
  });

  const form = document.getElementById('uplinkForm');
  const feedback = document.getElementById('formFeedback');
  const submitBtn = document.getElementById('uplinkSubmitBtn');
  const statusBadge = document.getElementById('emailJsStatusBadge');

  const configured = isEmailJsConfigured(EMAILJS_CONFIG);
  if (statusBadge) {
    statusBadge.textContent = configured ? '● EMAILJS ONLINE' : '● KEYS NEEDED';
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!feedback) return;

    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const message = String(data.get('message') || '').trim();

    if (!name || !email || !message) {
      feedback.classList.add('is-error');
      feedback.textContent = 'PLEASE FILL NAME, EMAIL, AND MESSAGE.';
      return;
    }

    if (!isEmailJsConfigured(EMAILJS_CONFIG)) {
      feedback.classList.add('is-error');
      feedback.textContent = `EMAILJS KEYS NOT SET IN public/js/emailConfig.js — REACH DIRECTLY AT ${PROFILE.phone}`;
      return;
    }

    // Include all standard EmailJS template variable aliases so client fields never arrive blank
    const templateParams = {
      name,
      from_name: name,
      user_name: name,
      email,
      from_email: email,
      user_email: email,
      reply_to: email,
      phone: phone || 'Not provided',
      contact: phone ? `${email} / ${phone}` : email,
      message,
      title: `Portfolio Inquiry from ${name}`,
      time: new Date().toLocaleString(),
    };

    feedback.classList.remove('is-error');
    feedback.textContent = 'ENCRYPTING & TRANSMITTING VIA EMAILJS...';
    if (submitBtn) submitBtn.disabled = true;

    try {
      await sendViaEmailJs(templateParams);
      audioEngine.playSfx('warp');
      scene3d.triggerBurst(1.1);
      feedback.textContent = `SIGNAL DELIVERED FOR ${name.toUpperCase()} ✓ — CHECK YOUR INBOX`;
      form.reset();
    } catch (err) {
      feedback.classList.add('is-error');
      feedback.textContent = `TRANSMISSION FAILED: ${err?.text || err?.message || 'Check EmailJS IDs'}`;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// ------------------------------------------------------------
// 10. Custom Cyber Cursor
// ------------------------------------------------------------
function initCursor() {
  const cursor = document.getElementById('cyberCursor');
  if (!cursor || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  window.addEventListener('pointermove', (e) => {
    cursor.style.left = `${e.clientX}px`;
    cursor.style.top = `${e.clientY}px`;
  }, { passive: true });

  document.addEventListener('pointerover', (e) => {
    if (e.target.closest('a, button, input, textarea, [role="button"]')) {
      cursor.classList.add('is-hover');
      audioEngine.playSfx('hover');
    } else {
      cursor.classList.remove('is-hover');
    }
  });
}

bootApp();
