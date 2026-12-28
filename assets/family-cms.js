/* خانواده امینی — مدیریت محتوای محلی */
(function () {
  'use strict';
  const DB_NAME = 'amini-family-cms-v1';
  const DB_VERSION = 1;
  const encoder = new TextEncoder();
  let dbPromise;
  let liveState = null;

  function openDb() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('مرورگر از ذخیره‌سازی محلی پشتیبانی نمی‌کند.'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        const db = request.result;
        if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: 'key' });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('بازکردن فضای ذخیره‌سازی ناموفق بود.')); };
      request.onblocked = function () { reject(new Error('فضای ذخیره‌سازی در برگه‌ی دیگری قفل شده است.')); };
    });
    return dbPromise;
  }

  async function getRecord(key) {
    const db = await openDb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction('records', 'readonly');
      const request = tx.objectStore('records').get(key);
      request.onsuccess = function () { resolve(request.result || null); };
      request.onerror = function () { reject(request.error); };
    });
  }

  async function putRecord(key, value) {
    const db = await openDb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction('records', 'readwrite');
      tx.objectStore('records').put({ key: key, value: value, updatedAt: new Date().toISOString() });
      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error || new Error('ذخیره‌سازی انجام نشد.')); };
      tx.onabort = function () { reject(tx.error || new Error('ذخیره‌سازی لغو شد.')); };
    });
  }

  function textOf(node) {
    return node ? String(node.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }
  function clean(value, max) {
    return String(value == null ? '' : value).trim().slice(0, max || 2000);
  }
  function slug(value) {
    const s = String(value || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
    return s || ('member-' + Date.now().toString(36));
  }
  function uniqueId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function extractDefaults(doc) {
    const members = Array.from(doc.querySelectorAll('.people .person')).map(function (card, index) {
      const name = textOf(card.querySelector('h3')) || 'عضو خانواده';
      const cardId = String(card.id || ('person-' + slug(name))).replace(/^person-/, '');
      const summary = textOf(card.querySelector('.person-details summary'));
      const detail = textOf(card.querySelector('.details-body'));
      return {
        id: slug(cardId),
        name: name,
        tag: textOf(card.querySelector('.person-tag')) || 'عضو خانواده',
        job: textOf(card.querySelector('.person-sub')),
        bio: textOf(card.querySelector(':scope > p')),
        storyTitle: 'داستان و مسیر ' + name,
        story: textOf(card.querySelector(':scope > p')),
        craftTitle: summary.replace(/[+＋]/g, '').trim() || 'هنر و مهارت',
        craft: detail,
        note: '',
        emoji: ['🌹', '🌸', '✨', '🧵'][index % 4],
        avatarImage: '',
        role: index === 0 ? 'mother' : (index === 1 ? 'daughter' : 'member')
      };
    });
    const photos = Array.from(doc.querySelectorAll('.gallery-grid .gallery-item')).map(function (figure) {
      const image = figure.querySelector('img');
      return {
        id: uniqueId('photo'),
        caption: textOf(figure.querySelector('figcaption')) || (image ? image.alt : 'تصویر خانوادگی'),
        category: clean(figure.getAttribute('data-category') || 'family', 30),
        src: image ? image.getAttribute('src') || '' : '',
        alt: image ? image.getAttribute('alt') || '' : ''
      };
    }).filter(function (photo) { return photo.src; });
    const hero = doc.querySelector('.hero-copy');
    const heroHeading = hero && hero.querySelector('h1');
    const texts = {
      heroEyebrow: textOf(hero && hero.querySelector('.eyebrow')),
      heroLine1: heroHeading && heroHeading.childNodes[0] ? textOf(heroHeading.childNodes[0]) : 'خانواده',
      heroLine2: textOf(heroHeading && heroHeading.querySelector('span')) || 'امینی',
      heroBody: textOf(hero && hero.querySelector(':scope > p')),
      storyEyebrow: textOf(doc.querySelector('.intro-copy .eyebrow')),
      storyHeading: textOf(doc.querySelector('.intro-copy h2')),
      storyBody: textOf(doc.querySelector('.intro-copy > p')),
      rootsHeading: textOf(doc.querySelector('#roots .section-head h2')),
      rootsBody: textOf(doc.querySelector('#roots .section-head > p')),
      journeyHeading: textOf(doc.querySelector('#journey .section-head h2')),
      journeyBody: textOf(doc.querySelector('#journey .section-head > p')),
      membersHeading: textOf(doc.querySelector('#members .section-head h2')),
      membersBody: textOf(doc.querySelector('#members .section-head > p')),
      artsHeading: textOf(doc.querySelector('#arts .section-head h2')),
      artsBody: textOf(doc.querySelector('#arts .section-head > p')),
      galleryHeading: textOf(doc.querySelector('#gallery .section-head h2')),
      galleryBody: textOf(doc.querySelector('#gallery .section-head > p')),
      faqHeading: textOf(doc.querySelector('#faq .faq-intro h2')),
      faqBody: textOf(doc.querySelector('#faq .faq-intro > p')),
      valuesHeading: textOf(doc.querySelector('#values .section-head h2')),
      valuesBody: textOf(doc.querySelector('#values .section-head > p')),
      letterHeading: textOf(doc.querySelector('#letter .section-head h2')),
      letterBody: textOf(doc.querySelector('#letter .section-head > p')),
      letterQuote: textOf(doc.querySelector('.letter-card blockquote')),
      letterSign: textOf(doc.querySelector('.letter-sign')),
      faqs: Array.from(doc.querySelectorAll('#faq .faq-item')).map(function (item) {
        const spans = item.querySelectorAll('summary span');
        return { question: textOf(spans[1] || spans[0]), answer: textOf(item.querySelector('.faq-answer')) };
      }),
      letters: Array.from(doc.querySelectorAll('#letter .mother-letter')).map(function (item) {
        return { kicker: textOf(item.querySelector('small')), heading: textOf(item.querySelector('h3')), body: textOf(item.querySelector('p')), sign: textOf(item.querySelector('b')) };
      }),
      skills: Array.from(doc.querySelectorAll('#arts .skill')).map(function (item) {
        return { tag: textOf(item.querySelector('.skill-body small')), heading: textOf(item.querySelector('.skill-body h3')), body: textOf(item.querySelector('.skill-body p')) };
      })
    };
    const heroImage = doc.querySelector('#heroRoseImage');
    return { version: 1, members: members, photos: photos, texts: texts, heroImage: heroImage ? heroImage.getAttribute('src') || '' : '' };
  }

  function applyTexts(texts) {
    if (!texts) return;
    const set = function (selector, value) {
      const node = document.querySelector(selector);
      if (node && value !== undefined && value !== null) node.textContent = value;
    };
    set('.hero-copy .eyebrow', texts.heroEyebrow);
    const heading = document.querySelector('.hero-copy h1');
    if (heading && (texts.heroLine1 !== undefined || texts.heroLine2 !== undefined)) {
      const first = document.createTextNode(clean(texts.heroLine1, 120));
      const br = document.createElement('br');
      const second = document.createElement('span');
      second.textContent = clean(texts.heroLine2, 120);
      heading.replaceChildren(first, br, second);
    }
    set('.hero-copy > p', texts.heroBody);
    set('.intro-copy .eyebrow', texts.storyEyebrow);
    set('.intro-copy h2', texts.storyHeading);
    set('.intro-copy > p', texts.storyBody);
    [['#roots', 'roots'], ['#journey', 'journey'], ['#members', 'members'], ['#arts', 'arts'], ['#gallery', 'gallery'], ['#values', 'values']].forEach(function (pair) {
      set(pair[0] + ' .section-head h2', texts[pair[1] + 'Heading']);
      set(pair[0] + ' .section-head > p', texts[pair[1] + 'Body']);
    });
    set('#faq .faq-intro h2', texts.faqHeading);
    set('#faq .faq-intro > p', texts.faqBody);
    set('#letter .section-head h2', texts.letterHeading);
    set('#letter .section-head > p', texts.letterBody);
    set('.letter-card blockquote', texts.letterQuote);
    set('.letter-sign', texts.letterSign);
    if (Array.isArray(texts.faqs)) {
      document.querySelectorAll('#faq .faq-item').forEach(function (item, index) {
        const data = texts.faqs[index]; if (!data) return;
        const spans = item.querySelectorAll('summary span');
        if (spans[1]) spans[1].textContent = clean(data.question, 180);
        const answer = item.querySelector('.faq-answer'); if (answer) answer.textContent = clean(data.answer, 1200);
      });
    }
    if (Array.isArray(texts.letters)) {
      document.querySelectorAll('#letter .mother-letter').forEach(function (item, index) {
        const data = texts.letters[index]; if (!data) return;
        setNode(item.querySelector('small'), data.kicker);
        setNode(item.querySelector('h3'), data.heading);
        setNode(item.querySelector('p'), data.body);
        setNode(item.querySelector('b'), data.sign);
      });
    }
    if (Array.isArray(texts.skills)) {
      document.querySelectorAll('#arts .skill').forEach(function (item, index) {
        const data = texts.skills[index]; if (!data) return;
        setNode(item.querySelector('.skill-body small'), data.tag);
        setNode(item.querySelector('.skill-body h3'), data.heading);
        setNode(item.querySelector('.skill-body p'), data.body);
      });
    }
  }
  function setNode(node, value) {
    if (node && value !== undefined && value !== null) node.textContent = clean(value, 2000);
  }

  function createTextElement(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = value || '';
    return el;
  }

  function renderMembers(members) {
    const grid = document.querySelector('#members .people');
    if (!grid || !Array.isArray(members)) return;
    grid.replaceChildren();
    members.forEach(function (member) {
      const card = document.createElement('article');
      card.className = 'person' + (member.role === 'mother' ? ' mother' : '') + (member.role === 'daughter' ? ' daughter' : '');
      card.id = 'person-' + slug(member.id);
      card.dataset.cmsPerson = slug(member.id);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');
      card.setAttribute('aria-label', 'نمایش پروفایل ' + clean(member.name, 80));

      const head = document.createElement('div');
      head.className = 'person-head';
      const avatar = document.createElement('div');
      avatar.className = 'avatar';
      if (member.avatarImage) {
        const image = document.createElement('img');
        image.src = member.avatarImage;
        image.alt = 'تصویر پروفایل ' + clean(member.name, 80);
        image.loading = 'lazy';
        avatar.append(image);
      } else {
        avatar.textContent = member.emoji || '✿';
      }
      const info = document.createElement('div');
      info.append(
        createTextElement('div', 'person-tag', member.tag || 'عضو خانواده'),
        createTextElement('h3', '', member.name || 'عضو خانواده'),
        createTextElement('div', 'person-sub', member.job || '')
      );
      head.append(avatar, info);
      card.append(head, createTextElement('p', '', member.bio || ''));
      if (member.craft || member.story) {
        const details = document.createElement('details');
        details.className = 'person-details';
        const summary = document.createElement('summary');
        summary.append(document.createTextNode(member.craftTitle || 'جزئیات بیشتر'));
        summary.append(createTextElement('span', '', '+'));
        details.append(summary, createTextElement('div', 'details-body', member.craft || member.story || ''));
        card.append(details);
      }
      grid.append(card);
    });
  }

  function renderPlanets(members) {
    const sky = document.querySelector('#members .sky');
    if (!sky) return;
    const planets = Array.from(sky.querySelectorAll('.planet-node')).sort(function (a, b) {
      return Number((a.className.match(/\bp(\d)\b/) || [0, 0])[1]) - Number((b.className.match(/\\bp(\\d)\\b/) || [0, 0])[1]);
    });
    const preferred = ['fereshteh', 'nemat', 'farhad', 'rozina'];
    const ordered = preferred.map(function (id) {
      return members.find(function (item) { return slug(item.id) === id; });
    }).filter(Boolean);
    members.forEach(function (item) {
      if (!ordered.some(function (current) { return slug(current.id) === slug(item.id); }) && ordered.length < 4) ordered.push(item);
    });
    planets.forEach(function (planet, index) {
      const member = ordered[index];
      if (!member) { planet.hidden = true; return; }
      planet.hidden = false;
      planet.href = '#person-' + slug(member.id);
      planet.setAttribute('aria-label', 'نمایش پروفایل ' + clean(member.name, 80));
      const icon = planet.querySelector('.planet-body i');
      const name = planet.querySelector('.planet-body b');
      const job = planet.querySelector('.planet-body small');
      if (icon) icon.textContent = member.emoji || '✿';
      if (name) name.textContent = member.name || 'عضو خانواده';
      if (job) job.textContent = clean(member.job || member.tag, 50);
    });
  }

  function renderPhotos(photos) {
    const grid = document.querySelector('#gallery .gallery-grid');
    if (!grid || !Array.isArray(photos)) return;
    grid.replaceChildren();
    photos.forEach(function (photo) {
      const figure = document.createElement('figure');
      figure.className = 'gallery-item';
      figure.dataset.cmsPhoto = slug(photo.id);
      figure.dataset.category = clean(photo.category || 'family', 30);
      const image = document.createElement('img');
      image.src = photo.src;
      image.alt = clean(photo.alt || photo.caption || 'تصویر خانواده', 180);
      image.loading = 'lazy';
      image.decoding = 'async';
      const caption = createTextElement('figcaption', '', photo.caption || 'تصویر خانواده');
      figure.append(image, caption);
      grid.append(figure);
    });
  }

  function refreshGalleryFilters() {
    const tools = document.querySelector('#gallery .gallery-tools');
    if (!tools) return;
    const wanted = [
      ['all', 'همه'], ['family', 'خانواده'], ['heritage', 'میراث'], ['mountain', 'کوهستان'],
      ['land', 'طبیعت'], ['craft', 'هنر']
    ];
    wanted.forEach(function (item) {
      let button = tools.querySelector('[data-cms-filter="' + item[0] + '"], .filter[data-filter="' + item[0] + '"]');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'filter';
        button.dataset.cmsFilter = item[0];
        button.textContent = item[1];
        tools.append(button);
      } else {
        button.dataset.cmsFilter = item[0];
      }
    });
  }

  function openCmsProfile(member) {
    const old = document.querySelector('.cms-profile-overlay');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.className = 'profile-overlay open cms-profile-overlay';
    overlay.setAttribute('aria-hidden', 'false');
    const sheet = document.createElement('section');
    sheet.className = 'profile-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'پروفایل ' + clean(member.name, 80));
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'profile-close';
    close.textContent = '×';
    close.setAttribute('aria-label', 'بستن پروفایل');
    const cover = document.createElement('div');
    cover.className = 'profile-cover';
    cover.append(createTextElement('small', '', 'پروفایل یکی از اعضای خانواده'));
    const avatar = document.createElement('div');
    avatar.className = 'profile-avatar';
    if (member.avatarImage) {
      const image = document.createElement('img');
      image.src = member.avatarImage;
      image.alt = 'تصویر ' + clean(member.name, 80);
      avatar.append(image);
    } else avatar.textContent = member.emoji || '✿';
    cover.append(avatar);
    const content = document.createElement('div');
    content.className = 'profile-content';
    const heading = document.createElement('div');
    heading.className = 'profile-heading';
    const headingText = document.createElement('div');
    headingText.append(
      createTextElement('span', 'profile-tag', member.tag || 'عضو خانواده'),
      createTextElement('h2', '', member.name || 'عضو خانواده'),
      createTextElement('p', '', member.job || '')
    );
    heading.append(headingText, createTextElement('span', 'profile-star', '✧'));
    content.append(heading, createTextElement('p', 'profile-lead', member.bio || ''));
    if (member.storyTitle || member.story) {
      const story = document.createElement('section');
      story.className = 'profile-story';
      story.append(createTextElement('span', 'profile-section-label', 'داستان و مسیر'));
      story.append(createTextElement('h3', '', member.storyTitle || 'داستان و مسیر'));
      story.append(createTextElement('p', '', member.story || ''));
      content.append(story);
    }
    if (member.craftTitle || member.craft) {
      const craft = document.createElement('section');
      craft.className = 'profile-craft';
      craft.append(createTextElement('span', 'profile-section-label', 'شغل و مهارت'));
      craft.append(createTextElement('h3', '', member.craftTitle || 'هنر و مهارت'));
      craft.append(createTextElement('p', '', member.craft || ''));
      content.append(craft);
    }
    if (member.note) content.append(createTextElement('div', 'profile-note', member.note));
    const back = createTextElement('button', 'profile-back', 'بازگشت به اعضای خانواده');
    back.type = 'button';
    content.append(back);
    sheet.append(close, cover, content);
    overlay.append(sheet);
    document.body.append(overlay);
    document.body.classList.add('profile-open');
    let onKey;
    function dismiss() {
      overlay.remove();
      document.body.classList.remove('profile-open');
      if (onKey) document.removeEventListener('keydown', onKey);
    }
    close.addEventListener('click', dismiss);
    back.addEventListener('click', dismiss);
    overlay.addEventListener('click', function (event) { if (event.target === overlay) dismiss(); });
    onKey = function (event) {
      if (event.key === 'Escape' && document.body.contains(overlay)) dismiss();
    };
    document.addEventListener('keydown', onKey);
    close.focus();
  }

  function wireHomeInteractions() {
    document.addEventListener('click', function (event) {
      const card = event.target.closest('[data-cms-person]');
      if (card && event.target.closest('details,summary')) return;
      if (card && liveState) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const member = liveState.members.find(function (item) { return slug(item.id) === card.dataset.cmsPerson; });
        if (member) openCmsProfile(member);
        return;
      }
      const planet = event.target.closest('.planet-node[href^="#person-"]');
      if (planet && liveState) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const id = planet.getAttribute('href').replace('#person-', '');
        const member = liveState.members.find(function (item) { return slug(item.id) === id; });
        if (member) openCmsProfile(member);
        return;
      }
      const filter = event.target.closest('#gallery .gallery-tools .filter');
      if (filter && liveState) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const wanted = filter.dataset.cmsFilter || filter.dataset.filter || filter.dataset.category || 'all';
        document.querySelectorAll('#gallery .gallery-tools .filter').forEach(function (button) {
          button.classList.toggle('active', button === filter);
          button.setAttribute('aria-pressed', String(button === filter));
        });
        document.querySelectorAll('#gallery .gallery-item').forEach(function (item) {
          item.hidden = wanted !== 'all' && item.dataset.category !== wanted;
        });
      }
      const photo = event.target.closest('#gallery .gallery-item');
      if (photo && liveState) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const current = Array.from(document.querySelectorAll('#gallery .gallery-item'));
        const index = current.indexOf(photo);
        showCmsPhoto(index);
      }
      const lightboxButton = event.target.closest('#lightbox .close, #lightbox .prev, #lightbox .next');
      if (lightboxButton && liveState) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (lightboxButton.classList.contains('close')) closeCmsLightbox();
        else showCmsPhoto(photoIndex + (lightboxButton.classList.contains('next') ? 1 : -1));
      }
    }, true);

    document.addEventListener('keydown', function (event) {
      const card = event.target.closest && event.target.closest('[data-cms-person]');
      if (card && event.target.closest('details,summary')) return;
      if (card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        const member = liveState && liveState.members.find(function (item) { return slug(item.id) === card.dataset.cmsPerson; });
        if (member) openCmsProfile(member);
      }
    }, true);

    document.addEventListener('keydown', function (event) {
      const isOpen = !!document.querySelector('#lightbox.open');
      if (!isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeCmsLightbox();
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopImmediatePropagation();
        showCmsPhoto(photoIndex + (event.key === 'ArrowLeft' ? 1 : -1));
      }
    }, true);
  }

  let photoIndex = 0;
  function showCmsPhoto(index) {
    const photos = liveState && liveState.photos ? liveState.photos : [];
    if (!photos.length) return;
    photoIndex = (index + photos.length) % photos.length;
    const lightbox = document.querySelector('#lightbox');
    if (!lightbox) return;
    const image = lightbox.querySelector('img');
    if (!image) return;
    image.src = photos[photoIndex].src;
    image.alt = photos[photoIndex].alt || photos[photoIndex].caption || 'تصویر خانواده';
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
  }
  function closeCmsLightbox() {
    const lightbox = document.querySelector('#lightbox');
    if (lightbox) {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
    }
  }

  async function applyToHome(state) {
    if (!document.querySelector('#mainContent')) return;
    /* Migrate older locally saved profiles so Farhad's current profession is shown. */
    if (state && Array.isArray(state.members)) {
      const farhad = state.members.find(function (member) { return slug(member.id) === 'farhad' || clean(member.name, 80) === 'فرهاد'; });
      if (farhad) {
        farhad.tag = 'رشته‌ی برق‌کاری';
        farhad.job = 'سوئیس · برق‌کار';
        farhad.bio = 'فرهاد در سوئیس زندگی می‌کند و رشته‌ی او برق‌کاری است؛ حوزه‌ای فنی که شناخت مدارها، سیم‌کشی اصولی، نصب و بررسی تجهیزات و رعایت ایمنی را در بر می‌گیرد.';
        farhad.story = 'رشته‌ی برق‌کاری با دقت، دانش فنی و مسئولیت‌پذیری پیوند دارد. از بخش‌های مرتبط با این حوزه می‌توان به شناخت مدارهای الکتریکی، سیم‌کشی اصولی، نصب تجهیزات، بررسی اتصالات و توجه به ایمنی اشاره کرد. فرهاد در سوئیس زندگی می‌کند و همچنان یکی از چهار ستاره‌ی خانواده امینی است.';
        farhad.craftTitle = 'برق‌کاری؛ دقت، مهارت و ایمنی';
        farhad.craft = 'برق‌کاری حوزه‌ای تخصصی است که شناخت مدارهای الکتریکی، سیم‌کشی اصولی، نصب و بررسی تجهیزات و رعایت استانداردهای ایمنی را شامل می‌شود. دقت، مسئولیت‌پذیری و توجه به جزئیات در این رشته اهمیت زیادی دارد.';
        farhad.note = 'برای کامل‌تر شدن معرفی، می‌توان با اجازه‌ی فرهاد عکس‌های واقعی از پروژه‌های برق‌کاری، ابزار و تجهیزات مرتبط و توضیحی کوتاه از تجربه‌ها و علاقه‌مندی‌های حرفه‌ای خودش اضافه کرد.';
      }
      if (state.texts && Array.isArray(state.texts.skills) && state.texts.skills.length >= 4) {
        const skill = state.texts.skills[state.texts.skills.length - 1];
        if (skill) { skill.tag = 'دانش فنی و ایمنی'; skill.heading = 'برق‌کاری؛ رشته‌ی فرهاد'; skill.body = 'شناخت مدارها، سیم‌کشی اصولی، نصب و بررسی تجهیزات برقی؛ با تأکید بر دقت، مسئولیت‌پذیری و رعایت استانداردهای ایمنی.'; }
      }
    }
    liveState = state;
    window.AminiFamilyContent = state;
    applyTexts(state.texts || {});
    const heroImage = document.querySelector('#heroRoseImage');
    if (heroImage) heroImage.src = state.heroImage || heroImage.dataset.defaultSrc || heroImage.src;
    renderMembers(state.members || []);
    renderPlanets(state.members || []);
    renderPhotos(state.photos || []);
    refreshGalleryFilters();
    const avatarStyles = document.createElement('style');
    avatarStyles.id = 'family-cms-image-styles';
    avatarStyles.textContent = '.person .avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.profile-avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block}.gallery-item[hidden]{display:none!important}';
    if (!document.getElementById(avatarStyles.id)) document.head.append(avatarStyles);
    const galleryStatus = document.querySelector('#galleryStatus');
    if (galleryStatus) galleryStatus.textContent = new Intl.NumberFormat('fa-IR').format((state.photos || []).length) + ' قاب تصویری';
    wireHomeInteractions();
  }

  function bytesToBase64(bytes) {
    let binary = '';
    bytes.forEach(function (byte) { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }
  function base64ToBytes(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  async function makePasswordHash(password, saltText, iterations) {
    if (!crypto.subtle) throw new Error('رمزگذاری امن در این مرورگر در دسترس نیست؛ سایت را با نشانی HTTPS باز کن.');
    const salt = saltText ? base64ToBytes(saltText) : crypto.getRandomValues(new Uint8Array(16));
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iterations || 180000, hash: 'SHA-256' }, material, 256);
    return { salt: bytesToBase64(salt), hash: bytesToBase64(new Uint8Array(bits)), iterations: iterations || 180000 };
  }
  async function setPassword(password) {
    const result = await makePasswordHash(password, null, 180000);
    await putRecord('admin-auth', result);
    return true;
  }
  async function verifyPassword(password) {
    const stored = await getRecord('admin-auth');
    if (!stored || !stored.value) return false;
    const result = await makePasswordHash(password, stored.value.salt, stored.value.iterations);
    return result.hash === stored.value.hash;
  }
  async function hasPassword() {
    const stored = await getRecord('admin-auth');
    return !!(stored && stored.value && stored.value.hash);
  }

  async function fileToImage(file, maxEdge, quality) {
    if (!file || !/^image\//i.test(file.type)) throw new Error('فقط فایل تصویری انتخاب کن.');
    if (file.size > 12 * 1024 * 1024) throw new Error('حجم تصویر خام بیشتر از ۱۲ مگابایت است.');
    if (!('createImageBitmap' in window)) throw new Error('این مرورگر امکان آماده‌سازی تصویر را ندارد.');
    const bitmap = await createImageBitmap(file);
    const edge = maxEdge || 1600;
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', quality || 0.84);
  }

  async function loadContent() {
    const record = await getRecord('site-content');
    return record ? record.value : null;
  }
  async function saveContent(state) {
    await putRecord('site-content', state);
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('amini-family-content-sync');
      channel.postMessage(state);
      channel.close();
    }
    return true;
  }

  window.AminiFamilyCMS = {
    extractDefaults: extractDefaults,
    loadContent: loadContent,
    saveContent: saveContent,
    setPassword: setPassword,
    verifyPassword: verifyPassword,
    hasPassword: hasPassword,
    fileToImage: fileToImage,
    slug: slug,
    uniqueId: uniqueId
  };

  if (document.querySelector('#mainContent')) {
    const bootHome = async function () {
      try {
        const saved = await loadContent();
        if (saved && saved.version === 1) await applyToHome(saved);
      } catch (error) {
        console.warn('Family content could not be loaded:', error);
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootHome, { once: true });
    else bootHome();
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('amini-family-content-sync');
      channel.addEventListener('message', function (event) {
        if (event.data && event.data.version === 1) applyToHome(event.data);
      });
    }
  }
})();