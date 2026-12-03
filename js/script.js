/* ==========================================================================
   Обслуживание и настройка ПК — СРС 1.2
   Чистый JavaScript (ES6+), без библиотек. Точка входа — IIFE.
   Блоки: тема, мобильное меню, поиск, активный пункт, вкладки, аккордеон,
   карусель, лайки, прогресс чтения, модалка, появление секций, форма, тест.
   ========================================================================== */
(() => {
  'use strict';

  /* Короткие помощники для выборки и безопасного localStorage ---------- */
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const storage = {
    get(key, fallback = null) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* приватный режим или переполнение — просто игнорируем */
      }
    }
  };

  /* 1. Светлая и тёмная тема ------------------------------------------- */
  const themeButton = $('#theme-toggle');
  const themeMeta = $('meta[name="theme-color"]');
  const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  const savedTheme = storage.get('pc-theme');
  const initialTheme = ['light', 'dark'].includes(savedTheme)
    ? savedTheme
    : (systemPrefersDark.matches ? 'dark' : 'light');

  const applyTheme = (theme) => {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = theme;
    if (themeMeta) themeMeta.setAttribute('content', isDark ? '#0b1220' : '#0b3d91');
    if (themeButton) {
      themeButton.setAttribute('aria-pressed', String(isDark));
      themeButton.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
    }
  };

  applyTheme(initialTheme);

  themeButton?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    storage.set('pc-theme', next);
  });

  /* 2. Мобильное меню --------------------------------------------------- */
  const sidebar = $('#site-nav');
  const overlay = $('#sidebar-overlay');
  const navOpenButton = $('#nav-toggle');
  const navCloseButton = $('#nav-close');
  const desktopQuery = window.matchMedia('(min-width: 900px)');

  const isNavOpen = () => sidebar?.classList.contains('is-open') ?? false;

  const openNav = () => {
    if (!sidebar || !overlay || !navOpenButton) return;
    sidebar.classList.add('is-open');
    overlay.hidden = false;
    navOpenButton.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-locked');
    navCloseButton?.focus();
  };

  const closeNav = ({ restoreFocus = true } = {}) => {
    if (!sidebar || !overlay || !navOpenButton || !isNavOpen()) return;
    sidebar.classList.remove('is-open');
    overlay.hidden = true;
    navOpenButton.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
    if (restoreFocus) navOpenButton.focus();
  };

  navOpenButton?.addEventListener('click', () => {
    if (isNavOpen()) closeNav();
    else openNav();
  });
  navCloseButton?.addEventListener('click', () => closeNav());
  overlay?.addEventListener('click', () => closeNav());

  $$('.nav-list a').forEach((link) => {
    link.addEventListener('click', () => closeNav({ restoreFocus: false }));
  });

  desktopQuery.addEventListener('change', (event) => {
    if (event.matches) closeNav({ restoreFocus: false });
  });

  /* 3. Поиск по темам --------------------------------------------------- */
  const searchInput = $('#nav-search');
  const searchCount = $('#search-count');
  const navItems = $$('.nav-list li');
  const navGroups = $$('.nav-group');

  const normalize = (value) => value.toLowerCase().replace(/\s+/g, ' ').trim();

  const filterTopics = () => {
    if (!searchInput) return;
    const query = normalize(searchInput.value);
    let visible = 0;

    navItems.forEach((item) => {
      const link = item.querySelector('a');
      if (!link) return;
      const haystack = normalize(`${link.textContent} ${link.dataset.keywords || ''}`);
      const match = query === '' || haystack.includes(query);
      item.hidden = !match;
      if (match) visible += 1;
    });

    navGroups.forEach((group) => {
      const hasVisible = $$('.nav-list li', group).some((item) => !item.hidden);
      group.hidden = !hasVisible;
    });

    if (searchCount) {
      searchCount.textContent = query === ''
        ? `${navItems.length} тем`
        : `Найдено: ${visible} из ${navItems.length}`;
    }
  };

  searchInput?.addEventListener('input', filterTopics);

  /* 4. Активный пункт меню при прокрутке -------------------------------- */
  const navLinks = $$('.nav-list a');
  const linkById = new Map(
    navLinks.map((link) => [link.getAttribute('href').slice(1), link])
  );

  const setActiveLink = (id) => {
    navLinks.forEach((link) => {
      const active = link === linkById.get(id);
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const sections = $$('section.topic');
  if (sections.length > 0 && 'IntersectionObserver' in window) {
    const activeObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveLink(entry.target.id);
        });
      },
      { rootMargin: '-40% 0px -55% 0px', threshold: 0 }
    );
    sections.forEach((section) => activeObserver.observe(section));
  }

  const initialHash = window.location.hash.replace('#', '');
  if (initialHash && linkById.has(initialHash)) setActiveLink(initialHash);

  /* 5. Вкладки ---------------------------------------------------------- */
  $$('[data-tabs]').forEach((tabs) => {
    const buttons = $$('[role="tab"]', tabs);
    if (buttons.length === 0) return;

    const activate = (button) => {
      buttons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle('is-active', selected);
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;

        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !selected;
      });
    };

    buttons.forEach((button, index) => {
      button.addEventListener('click', () => activate(button));

      button.addEventListener('keydown', (event) => {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        event.preventDefault();

        let nextIndex = index;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % buttons.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + buttons.length) % buttons.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = buttons.length - 1;

        activate(buttons[nextIndex]);
        buttons[nextIndex].focus();
      });
    });
  });

  /* 6. Аккордеон -------------------------------------------------------- */
  $$('[data-accordion]').forEach((accordion) => {
    $$('.acc__btn', accordion).forEach((button) => {
      button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        const panel = document.getElementById(button.getAttribute('aria-controls'));
        button.setAttribute('aria-expanded', String(!expanded));
        if (panel) panel.hidden = expanded;
      });
    });
  });

  /* 7. Карусели --------------------------------------------------------- */
  $$('[data-carousel]').forEach((carousel) => {
    const slides = $$('.carousel__slide', carousel);
    const dots = $$('.carousel__dot', carousel);
    if (slides.length === 0) return;

    let current = 0;

    const show = (index) => {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, position) => {
        slide.hidden = position !== current;
      });
      dots.forEach((dot, position) => {
        dot.classList.toggle('is-active', position === current);
        dot.setAttribute('aria-current', String(position === current));
      });
    };

    $$('[data-next]', carousel).forEach((button) => {
      button.addEventListener('click', () => show(current + 1));
    });
    $$('[data-prev]', carousel).forEach((button) => {
      button.addEventListener('click', () => show(current - 1));
    });
    dots.forEach((dot, position) => {
      dot.addEventListener('click', () => show(position));
    });
  });

  /* 8. Лайки тем (localStorage) ----------------------------------------- */
  const likes = storage.get('pc-likes', {});
  $$('.like').forEach((button) => {
    const id = button.dataset.like;
    const counter = button.querySelector('.like__count');
    let liked = Boolean(likes[id]);

    const render = () => {
      button.setAttribute('aria-pressed', String(liked));
      if (counter) counter.textContent = liked ? '1' : '0';
    };

    render();

    button.addEventListener('click', () => {
      liked = !liked;
      likes[id] = liked;
      storage.set('pc-likes', likes);
      render();

      if (liked) {
        button.classList.add('is-bumped');
        window.setTimeout(() => button.classList.remove('is-bumped'), 360);
      }
    });
  });

  /* 9. Прогресс чтения и кнопка «наверх» -------------------------------- */
  const progressBar = $('#progress-bar');
  const toTop = $('#to-top');
  const toTopFooter = $('#to-top-footer');

  const updateScrollUi = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const percent = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0;
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (toTop) toTop.hidden = window.scrollY < 600;
  };

  window.addEventListener('scroll', updateScrollUi, { passive: true });
  updateScrollUi();

  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  toTop?.addEventListener('click', scrollTop);
  toTopFooter?.addEventListener('click', scrollTop);

  /* 10. Модальное окно с иллюстрацией ----------------------------------- */
  const modal = $('#img-modal');
  const modalImage = $('#modal-img');
  const modalCaption = $('#modal-caption');
  let lastFocused = null;

  const openModal = (image) => {
    if (!modal || !modalImage || !modalCaption) return;
    const figure = image.closest('figure');
    const caption = figure ? figure.querySelector('figcaption') : null;

    lastFocused = document.activeElement;
    modalImage.src = image.currentSrc || image.src;
    modalImage.alt = image.alt || '';
    modalCaption.textContent = caption ? caption.textContent.trim() : '';
    modal.hidden = false;
    document.body.classList.add('is-locked');
    $('.modal__close', modal)?.focus();
  };

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('is-locked');
    if (lastFocused instanceof HTMLElement) lastFocused.focus();
  };

  document.addEventListener('click', (event) => {
    const zoomButton = event.target.closest('.figure__zoom');
    if (!zoomButton) return;
    const image = zoomButton.querySelector('img');
    if (image) openModal(image);
  });

  modal && $$('[data-modal-close]', modal).forEach((element) => {
    element.addEventListener('click', closeModal);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (modal && !modal.hidden) closeModal();
      else if (isNavOpen()) closeNav();
    }
  });

  /* 11. Плавное появление секций при прокрутке -------------------------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && 'IntersectionObserver' in window && sections.length > 0) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    sections.forEach((section) => {
      section.classList.add('reveal');
      revealObserver.observe(section);
    });
  }

  /* 12. Даты и счётчик посещений ---------------------------------------- */
  const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const today = dateFormatter.format(new Date());

  const lastUpdated = $('#last-updated');
  if (lastUpdated) lastUpdated.textContent = today;
  $$('.js-updated').forEach((element) => {
    element.textContent = today;
  });

  const visits = Number(storage.get('pc-visits', 0)) + 1;
  storage.set('pc-visits', visits);
  const visitCounter = $('#visit-count');
  if (visitCounter) visitCounter.textContent = String(visits);

  /* 13. Валидация формы обратной связи ---------------------------------- */
  const form = $('#feedback-form');
  if (form) {
    const fields = {
      name: $('#f-name'),
      email: $('#f-email'),
      topic: $('#f-topic'),
      message: $('#f-message')
    };
    const errors = {
      name: $('#err-name'),
      email: $('#err-email'),
      topic: $('#err-topic'),
      message: $('#err-message')
    };
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const setError = (key, message) => {
      const input = fields[key];
      const box = errors[key];
      if (!input || !box) return;
      box.textContent = message;
      input.classList.toggle('is-invalid', Boolean(message));
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    };

    const validate = () => {
      const checks = [
        ['name', fields.name.value.trim().length >= 2, 'Укажите имя (минимум 2 символа).'],
        ['email', emailPattern.test(fields.email.value.trim()), 'Введите корректный email.'],
        ['topic', fields.topic.value !== '', 'Выберите тему обращения.'],
        ['message', fields.message.value.trim().length >= 10, 'Сообщение должно содержать минимум 10 символов.']
      ];

      let firstInvalid = null;
      let valid = true;

      checks.forEach(([key, condition, message]) => {
        setError(key, condition ? '' : message);
        if (!condition) {
          valid = false;
          if (!firstInvalid) firstInvalid = fields[key];
        }
      });

      if (firstInvalid) firstInvalid.focus();
      return valid;
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const status = $('#form-status');
      if (status) {
        status.style.color = '';
        status.textContent = '';
      }

      if (!validate()) {
        if (status) {
          status.style.color = 'var(--danger)';
          status.textContent = 'Проверьте выделенные поля.';
        }
        return;
      }

      if (status) {
        status.textContent = `Спасибо, ${fields.name.value.trim()}! Сообщение проверено. Это демо: данные не отправляются на сервер.`;
      }
      form.reset();
      Object.keys(fields).forEach((key) => setError(key, ''));
    });

    Object.entries(fields).forEach(([key, input]) => {
      if (!input) return;
      const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(eventName, () => {
        if (input.classList.contains('is-invalid')) setError(key, '');
      });
    });
  }

  /* 14. Тест по материалам ---------------------------------------------- */
  const quiz = $('[data-quiz]');
  if (quiz) {
    const items = $$('[data-quiz-item]', quiz);
    const total = items.length;
    const progressCurrent = $('[data-quiz-current]', quiz);
    const progressTotal = $('[data-quiz-total]', quiz);
    const resultBox = $('[data-quiz-result]', quiz);
    const restartButton = $('[data-quiz-restart]', quiz);

    let answered = 0;
    let score = 0;

    if (progressTotal) progressTotal.textContent = String(total);

    const resetQuiz = () => {
      answered = 0;
      score = 0;
      if (progressCurrent) progressCurrent.textContent = '0';
      if (resultBox) {
        resultBox.hidden = true;
        resultBox.textContent = '';
      }
      if (restartButton) restartButton.hidden = true;

      items.forEach((item) => {
        delete item.dataset.done;
        const feedback = $('.quiz__feedback', item);
        if (feedback) {
          feedback.textContent = '';
          feedback.className = 'quiz__feedback';
        }
        $$('.quiz__answer', item).forEach((button) => {
          button.disabled = false;
          button.classList.remove('is-correct', 'is-wrong');
        });
      });
    };

    items.forEach((item) => {
      const answers = $$('.quiz__answer', item);

      answers.forEach((button) => {
        button.addEventListener('click', () => {
          if (item.dataset.done === '1') return;
          item.dataset.done = '1';

          const correctButton = answers.find((candidate) => candidate.dataset.correct === 'true');
          const isCorrect = button.dataset.correct === 'true';

          answers.forEach((candidate) => {
            candidate.disabled = true;
            if (candidate.dataset.correct === 'true') candidate.classList.add('is-correct');
          });

          if (!isCorrect) button.classList.add('is-wrong');
          if (isCorrect) score += 1;

          answered += 1;
          if (progressCurrent) progressCurrent.textContent = String(answered);

          const feedback = $('.quiz__feedback', item);
          if (feedback) {
            feedback.textContent = isCorrect
              ? 'Верно!'
              : `Неверно. Правильный ответ: ${correctButton ? correctButton.textContent.trim() : '—'}`;
            feedback.classList.add(isCorrect ? 'is-ok' : 'is-bad');
          }

          if (answered === total && resultBox && restartButton) {
            const percent = Math.round((score / total) * 100);
            let verdict = 'Стоит повторить материалы и попробовать снова.';
            if (score === total) verdict = 'Отлично! Все ответы верные.';
            else if (score >= Math.ceil(total * 0.6)) verdict = 'Хорошо: база усвоена, отдельные темы стоит повторить.';

            resultBox.textContent = `Результат: ${score} из ${total} (${percent}%). ${verdict}`;
            resultBox.hidden = false;
            restartButton.hidden = false;
            restartButton.focus();
          }
        });
      });
    });

    restartButton?.addEventListener('click', resetQuiz);
  }
})();
