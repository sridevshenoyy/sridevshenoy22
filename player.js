(() => {
  const $ = selector => document.querySelector(selector);
  const viewer = $('#viewer');
  const player = $('#viewer-video');
  const reel = $('#reel-video');
  const reelLink = $('#reel-open');
  const toggle = $('#reel-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const films = [...document.querySelectorAll('.card')].map(card => ({
    card,
    title: card.querySelector('h3').textContent,
    genre: card.querySelector('.card-top').textContent,
    note: card.querySelector('p').textContent,
    poster: card.querySelector('img').getAttribute('src'),
    src: card.querySelector('a').getAttribute('href'),
    wide: !!card.closest('#swara') && !card.classList.contains('portrait'),
    tools: card.dataset.tools,
    video: card.querySelector('video')
  }));
  const featured = films.filter(film => film.card.closest('#work'));
  const wrap = (i, list) => (i + list.length) % list.length;
  let current = 0, slide = 0, preview = null;
  let visible = false, paused = motion.matches || !!navigator.connection?.saveData;

  // Only the visible reel or the hovered card can play a silent preview.
  function syncReel() {
    if (!visible || paused || document.hidden || viewer.open || preview) {
      reel.pause();
      return;
    }
    const film = featured[slide];
    if (reel.getAttribute('src') !== film.src) reel.src = film.src;
    reel.muted = true;
    reel.play().catch(error => {
      if (error.name === 'NotAllowedError') paused = true;
    });
  }
  function stopCard() {
    if (!preview) return;
    preview.video.pause();
    preview.video.classList.remove('on');
    preview.card.classList.remove('previewing');
    preview = null;
    syncReel();
  }
  function previewCard(film) {
    if (viewer.open || !finePointer.matches || motion.matches || navigator.connection?.saveData) return;
    stopCard();
    preview = film;
    syncReel();
    const {video, card, src} = film;
    if (!video.hasAttribute('src')) video.src = src;
    video.muted = true;
    video.play().then(() => {
      if (preview !== film) return;
      video.classList.add('on');
      card.classList.add('previewing');
    }).catch(() => { if (preview === film) stopCard(); });
  }
  const bars = featured.map((film, i) => {
    const bar = document.createElement('span');
    bar.className = 'reel-bar';
    bar.append(document.createElement('i'));
    bar.addEventListener('click', () => showSlide(i));
    $('#reel-bars').append(bar);
    return bar.firstChild;
  });
  function showSlide(i) {
    slide = wrap(i, featured);
    const film = featured[slide];
    reel.pause();
    reel.classList.remove('on');
    if (reel.getAttribute('src') === film.src) reel.currentTime = 0;
    $('#reel-image').src = film.poster;
    $('#ghost-left').src = featured[wrap(slide - 1, featured)].poster;
    $('#ghost-right').src = featured[wrap(slide + 1, featured)].poster;
    $('#reel-genre').textContent = film.title;
    $('#reel-meta').textContent = film.genre;
    reelLink.href = film.src;
    reelLink.setAttribute('aria-label', 'Watch ' + film.title);
    bars.forEach((bar, k) => bar.style.setProperty('--p', k < slide ? 1 : 0));
    syncReel();
  }
  reel.addEventListener('playing', () => {
    toggle.textContent = 'Pause preview';
    reel.classList.add('on');
  });
  reel.addEventListener('pause', () => { toggle.textContent = 'Play preview'; });
  reel.addEventListener('timeupdate', () => {
    if (reel.paused || reel.getAttribute('src') !== featured[slide].src) return;
    const limit = Math.min(20, reel.duration || 20);
    bars[slide].style.setProperty('--p', Math.min(1, reel.currentTime / limit));
    if (reel.currentTime >= limit) showSlide(slide + 1);
  });
  reel.addEventListener('ended', () => showSlide(slide + 1));
  toggle.addEventListener('click', () => {
    paused = !reel.paused;
    syncReel();
  });
  for (const direction of ['prev', 'next']) {
    for (const suffix of ['', '-zone']) {
      const button = $('#reel-' + direction + suffix);
      button.hidden = false;
      button.addEventListener('click', () => showSlide(slide + (direction === 'prev' ? -1 : 1)));
    }
  }
  $('.reel-nav').hidden = false;
  const device = $('#reel-device');
  let startTouch = null;
  device.addEventListener('touchstart', e => {
    startTouch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  device.addEventListener('touchend', e => {
    if (!startTouch || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - startTouch.clientX;
    const dy = e.changedTouches[0].clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault();
      showSlide(slide + (dx < 0 ? 1 : -1));
    }
  }, {passive:false});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .25;
      syncReel();
    }, {threshold:[0,.25]}).observe(device);
  } else visible = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCard();
    syncReel();
  });
  motion.addEventListener?.('change', () => {
    paused = motion.matches;
    if (paused) stopCard();
    syncReel();
  });
  showSlide(0);

  function watch(i) {
    current = wrap(i, films);
    const film = films[current];
    player.pause();
    viewer.classList.toggle('wide', film.wide);
    $('#viewer-error').hidden = true;
    $('#viewer-link').href = film.src;
    $('#viewer-genre').textContent = film.genre;
    $('#viewer-title').textContent = film.title;
    $('#viewer-note').textContent = film.note;
    $('#viewer-pipe').textContent = film.tools;
    player.setAttribute('aria-label', film.title);
    player.poster = film.poster;
    player.src = film.src;
    if (!viewer.open) viewer.showModal();
    viewer.scrollTop = 0;
    stopCard();
    syncReel();
    player.play().catch(() => { /* Native controls remain available. */ });
  }
  function bind(link, index) {
    link.addEventListener('click', e => {
      if (!viewer.showModal || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      watch(index());
    });
  }
  bind(reelLink, () => films.indexOf(featured[slide]));
  films.forEach((film, i) => {
    const {video, card} = film;
    const progress = card.querySelector('.card-progress');
    bind(card.querySelector('a'), () => i);
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') previewCard(film); });
    card.addEventListener('pointerleave', () => { if (preview === film) stopCard(); });
    video.addEventListener('timeupdate', () => {
      progress.style.setProperty('--p', video.duration ? video.currentTime / video.duration : 0);
    });
  });
  $('#viewer-prev').addEventListener('click', () => watch(current - 1));
  $('#viewer-next').addEventListener('click', () => watch(current + 1));
  $('#viewer-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => {
    if (e.target === viewer || e.target.id === 'viewer-inner') viewer.close();
  });
  viewer.addEventListener('keydown', e => {
    if (e.target === player) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      watch(current + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  player.addEventListener('error', () => {
    if (player.hasAttribute('src')) $('#viewer-error').hidden = false;
  });
  viewer.addEventListener('close', () => {
    player.pause();
    player.removeAttribute('src');
    player.load();
    syncReel();
  });
  const navLinks = [...document.querySelectorAll('.nav-links a')];
  function updateNav() {
    const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const active = bottom || $('#swara').getBoundingClientRect().top <= innerHeight * .4
      ? '#swara' : $('#work').getBoundingClientRect().top <= innerHeight * .4 ? '#work' : '';
    navLinks.forEach(link => link.setAttribute('aria-current', String(link.hash === active)));
  }
  addEventListener('scroll', updateNav, {passive:true});
  addEventListener('resize', updateNav);
  updateNav();
})();
