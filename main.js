(() => {
  const root = document.documentElement;
  const body = document.body;
  const page = document.getElementById('page');
  const works = document.getElementById('works');
  const runway = document.getElementById('runway');
  const footer = document.getElementById('contacts');
  const link = document.getElementById('contacts-link');
  const header = link.closest('.header');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Лента: карточки по кругу раскладываются в 1 / 2 / 3 колонки ---------- */
  const cards = works ? [...works.children] : [];
  const tablet = matchMedia('(min-width: 768px)');
  const desktop = matchMedia('(min-width: 1024px)');
  function layout() {
    const n = desktop.matches ? 3 : tablet.matches ? 2 : 1;
    const columns = Array.from({ length: n }, () => {
      const el = document.createElement('div');
      el.className = 'works__column';
      return el;
    });
    cards.forEach((card, i) => columns[i % n].append(card));
    works.replaceChildren(...columns);
  }
  if (works) {
    layout();
    tablet.addEventListener('change', layout);
    desktop.addEventListener('change', layout);
  }

  /* ---------- Видео-обложка ----------
     Без звука и кнопок, по кругу. Плеер виден сразу, без картинки-заставки.
     Если браузер запретил автозапуск (энергосбережение, настройки, «уменьшение движения»),
     показываем обычный плеер с кнопкой Play. */
  document.querySelectorAll('[data-vimeo]').forEach(box => {
    const origin = 'https://player.vimeo.com';
    const base = `${origin}/video/${box.dataset.vimeo}?muted=1&loop=1&autopause=0&dnt=1`;
    const frame = document.createElement('iframe');
    const send = (method, value) => frame.contentWindow.postMessage(JSON.stringify({ method, value }), origin);
    let manual = calm.matches;
    let timer = 0;
    const load = () => { frame.src = base + (manual ? '&title=0&byline=0&portrait=0' : '&background=1&autoplay=1'); };
    // ждём старта только пока вкладка на экране: в фоне браузеры видео не запускают
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.hidden) return document.addEventListener('visibilitychange', wait, { once: true });
        manual = true;
        load();
      }, 4000);
    };
    frame.allow = 'autoplay; fullscreen';
    frame.title = 'Video cover';
    addEventListener('message', e => {
      if (e.origin !== origin || e.source !== frame.contentWindow) return;
      let data = e.data;
      if (typeof data === 'string') try { data = JSON.parse(data); } catch { return; }
      if (data.event === 'ready') {
        if (manual) return box.classList.add('is-manual');
        send('addEventListener', 'playProgress');
        wait();
      }
      if (data.event === 'playProgress' && data.data.seconds > 0) clearTimeout(timer);
    });
    load();
    box.prepend(frame);
  });

  /* ---------- Футер ----------
     Футер выезжает двумя способами, анимация общая:
     scrolled — докрутили ленту до конца и листаем дальше;
     opened   — нажали Contacts, страница при этом остаётся на месте. */
  let vh = 0, footerH = 1, pageH = 0;
  let opened = 0;      // текущее значение 0…1
  let goal = 0;        // куда идём
  let tween = null;    // анимация по клику
  let raf = 0;
  let last = 0;        // время прошлого кадра
  let lastY = scrollY;

  function measure() {
    vh = window.innerHeight;
    footerH = footer.offsetHeight || 1;
    pageH = page.offsetHeight;
    runway.style.height = footerH + 'px';
    page.style.setProperty('--pin', Math.min(0, vh - pageH) + 'px');
    render();
  }

  const scrolledPart = () => clamp((scrollY + vh - pageH) / footerH);

  function render() {
    const scrolled = scrolledPart();
    const p = Math.max(scrolled, opened);
    // если футер выше окна, контент досжимается к моменту, когда футер закрыл экран
    const shrink = clamp(p * footerH / Math.min(footerH, vh));
    // сжимаем к центру того, что сейчас видно в окне
    page.style.setProperty('--origin', vh / 2 - page.getBoundingClientRect().top + 'px');
    page.style.setProperty('--shrink', shrink.toFixed(4));
    footer.style.setProperty('--p', p.toFixed(4));
    body.classList.toggle('is-moving', p > 0);
    body.classList.toggle('is-open', opened > 0);
  }

  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

  function frame(now) {
    raf = 0;
    const dt = last ? now - last : 16;
    last = now;
    if (tween) {
      const t = clamp((now - tween.start) / tween.time);
      opened = tween.from + (goal - tween.from) * ease(t);
      if (t === 1) { opened = goal; tween = null; }
    } else {
      opened += (goal - opened) * (1 - Math.exp(-dt / 65)); // одинаково на 60 и 120 Гц
      if (Math.abs(goal - opened) < .001) opened = goal;
    }
    render();
    if (opened !== goal) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function moveTo(value) {
    goal = value;
    if (calm.matches) { opened = value; tween = null; return render(); }
    tween = { from: opened, start: performance.now(), time: 900 };
    run();
  }
  function open() {
    // футер не помещается под шапкой: показываем его с начала, остальное — листанием
    moveTo(Math.min(1, (vh - header.offsetHeight) / footerH));
    footer.focus({ preventScroll: true });
  }
  function close(returnFocus) {
    moveTo(0);
    if (returnFocus) link.focus({ preventScroll: true });
  }
  // листание, пока футер открыт по клику, двигает футер, а не страницу
  function scrub(delta) {
    tween = null;
    goal = clamp(goal + delta / footerH);
    run();
  }

  link.addEventListener('click', e => {
    e.preventDefault();
    const scrolled = scrolledPart();
    // мы в самом низу страницы: тот же футер, поэтому просто докручиваем или откатываем прокрутку
    if (!goal && scrolled > 0) {
      const end = pageH - vh;
      const behavior = calm.matches ? 'auto' : 'smooth';
      return scrollTo({ top: scrolled > .99 ? end : end + footerH, behavior });
    }
    goal > 0 ? close() : open();
  });

  // клик по сжатому контенту закрывает футер
  page.addEventListener('click', e => {
    if (goal > 0) { e.preventDefault(); close(); }
  }, true);

  addEventListener('wheel', e => {
    if (!opened && !goal) return;
    if (e.ctrlKey) return; // масштабирование
    e.preventDefault();
    if (tween && goal > 0 && e.deltaY > 0) return;
    scrub(e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vh : 1));
  }, { passive: false });

  // логотип ведёт на главную; на самой главной — плавно возвращает к началу
  if (works) document.getElementById('logo').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (goal > 0) close();
    scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  });

  let touchY = null;
  addEventListener('touchstart', e => { touchY = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => {
    if (touchY === null || (!opened && !goal)) return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    scrub(touchY - y);
    touchY = y;
  }, { passive: false });

  addEventListener('keydown', e => {
    if (!opened && !goal) return;
    if (e.key === 'Escape') { e.preventDefault(); return close(true); }
    if (e.target.closest('a') && (e.key === ' ' || e.key === 'Enter')) return;
    const step = { ArrowUp: -80, PageUp: -vh, Home: -footerH, ArrowDown: 80, PageDown: vh, End: footerH, ' ': e.shiftKey ? -vh : vh }[e.key];
    if (step) { e.preventDefault(); scrub(step); }
  });

  // Tab дошёл до ссылок в футере, а он ещё за экраном
  footer.addEventListener('focusin', e => {
    if (e.target !== footer && parseFloat(footer.style.getPropertyValue('--p')) < 1) moveTo(1);
  });

  addEventListener('scroll', () => {
    // страницу всё же сдвинули (полосой прокрутки) — футер уходит
    if (goal > 0 && Math.abs(scrollY - lastY) > 2 && !footer.contains(document.activeElement)) close();
    lastY = scrollY;
    render();
  }, { passive: true });

  new ResizeObserver(measure).observe(page);
  new ResizeObserver(measure).observe(footer);
  addEventListener('resize', measure);
  measure();
  if (location.hash === '#contacts') open();
})();
