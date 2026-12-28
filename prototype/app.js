
/* Three independent layouts for the Alpika landing, switched via ?variant=. */
const variants = [
  { key: 'A', title: 'На зацепах' },
  { key: 'B', title: 'Тропа вверх' },
  { key: 'C', title: 'Точка опоры' },
];
const params = new URLSearchParams(location.search);
const outcome = params.get('outcome');
let variant = variants.findIndex(({ key }) => key === params.get('variant'));
if (variant < 0) variant = 0;
const site = document.querySelector('#site');
const dialog = document.querySelector('#booking');
const booking = document.querySelector('#booking-content');
const photoDialog = document.querySelector('#photo-dialog');
const vk = 'https://vk.ru/alpica';
const arrow = '<span aria-hidden="true">↗</span>';
const groups = {
  all: 'Тренировки для всех',
  kids: 'Детские занятия',
};
const trainingNames = { all: 'Тренировка для всех', kids: 'Детская тренировка' };
const demoWeek = {
  all: [[1, '18:30'], [3, '18:30'], [5, '18:30'], [0, '11:30']],
  kids: [[1, '17:00'], [3, '17:00']],
};
const scenes = {
  first: 'Инструктор и новичок у скалолазной стены',
  kids: 'Ребёнок на скалолазной стене',
  all: 'Скалолаз на нависающей стене',
  club: 'Участники тренировки отдыхают на матах',
  'alpika-gym': 'Стена скалодрома с жёлтыми секциями и страховочными верёвками',
  'alpika-adults': 'Скалолазка на нависающей стене у окна',
  'alpika-kids': 'Дети и взрослые тренируются на скалодроме со страховкой',
  'alpika-gallery-02': 'Скалолаз держится за зацепы под нависающей стеной',
  'alpika-gallery-03': 'Скалолаз висит вниз головой на нависании',
  'alpika-gallery-04': 'Скалолаз тянется к зацепу на соседней плоскости',
  'alpika-gallery-05': 'Скалолазка в широком распоре между стенами',
  'alpika-gallery-06': 'Двое скалолазов у нависающей стены',
};
const conceptGallery = ['first', 'kids', 'all', 'club'];
const alpikaGallery = ['alpika-gallery-02', 'alpika-gallery-03', 'alpika-gallery-04', 'alpika-gallery-05', 'alpika-gallery-06'];

function image(scene, eager = false) {
  return `<img src="./assets/${scene}.jpg" alt="${scenes[scene]}" ${eager ? '' : 'loading="lazy"'}>`;
}

function heading(kicker, title) {
  return `<p class="eyebrow">${kicker}</p><h2>${title}</h2>`;
}

function button(label, href = '#schedule', style = '') {
  return `<a class="button ${style}" href="${href}">${label} ${arrow}</a>`;
}

function mark() {
  return '<span class="mark" aria-hidden="true"></span>';
}

const nav = `
  <a href="#about">О клубе</a><a href="#directions">Занятия</a><a href="#first">Первый визит</a>
  <a href="#schedule">Расписание</a><a href="#contacts">Контакты</a>`;

function header() {
  return `<header class="site-header"><div class="shell header-inner">
    <a class="brand" href="#top" aria-label="Альпика, в начало">${mark()}<strong>Альпика</strong></a>
    <nav class="desktop-nav" aria-label="Основная навигация">${nav}</nav>
    <a class="header-cta" href="#schedule">На тренировку ${arrow}</a>
    <details class="mobile-nav"><summary aria-label="Меню"><span></span><span></span></summary>
      <nav aria-label="Мобильная навигация">${nav}</nav>
    </details>
  </div></header>`;
}

const aboutText = '«Альпика» — клуб скалолазания в Йошкар-Оле. На скалодроме можно попробовать себя на первых трассах, развивать технику и тренироваться вместе. Есть занятия для детей и тренировки для всех.';
const directionCards = [
  { scene: 'all', group: 'all', text: 'Для тех, кто хочет впервые попробовать скалолазание или продолжить тренироваться.' },
  { scene: 'kids', group: 'kids', text: 'Знакомство со скалолазанием, движение и координация на стене.' },
];

function directions({ includeFirst = false, photos = {} } = {}) {
  return directionCards.map(({ scene, group, text }) => `<article class="direction">
    <a class="direction-image" href="#schedule" data-group-link="${group}" aria-label="${groups[group]} — к календарю">${image(photos[group] ?? scene)}</a>
    <div><h3>${groups[group]}</h3><p>${text}</p>
    <a class="text-link" href="#schedule" data-group-link="${group}">Выбрать тренировку ${arrow}</a></div>
  </article>`).join('') + (includeFirst ? `<article class="direction">
    <a class="direction-image" href="#first" aria-label="Первое посещение">${image('first')}</a>
    <div><h3>Первое посещение</h3><p>Как подготовиться к своему первому выходу на стену.</p>
    <a class="text-link" href="#first">Что взять с собой ${arrow}</a></div>
  </article>` : '');
}

const steps = [
  ['Выберите занятие', 'Откройте календарь и выберите группу, дату и время.'],
  ['Соберите вещи', 'Возьмите удобную спортивную одежду и воду. Про обувь и снаряжение уточните в группе клуба.'],
  ['Познакомьтесь со стеной', 'Скажите на первой тренировке, что вы новичок, и начните с простой трассы.'],
];

function firstVisit() {
  return `<ol class="steps">${steps.map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol>`;
}

function calendar() {
  return `<div class="calendar">
    <div class="calendar-top">
      <div class="group-tabs" role="group" aria-label="Группа тренировок">
        <button type="button" data-group="all" aria-pressed="true">${groups.all}</button>
        <button type="button" data-group="kids" aria-pressed="false">${groups.kids}</button>
      </div>
      <p class="calendar-period"></p>
    </div>
    <div class="calendar-list" aria-live="polite"></div>
  </div>`;
}

function scheduleNote() {
  return `<div class="schedule-note">
    <h3>Расписание и стоимость</h3>
    <p>В календаре показан пример расписания. Действующие часы тренировок и стоимость уточняйте в официальной группе клуба.</p>
    <a class="text-link" href="${vk}" target="_blank" rel="noopener">Уточнить во ВКонтакте ${arrow}</a>
  </div>`;
}

function gallery(photos = conceptGallery, description = 'Иллюстрации тренировок на скалодроме.') {
  return `<section id="gallery" class="section gallery-section"><div class="shell">
    <div class="section-heading">${heading('Фотогалерея', 'На стене и рядом')}<p>${description}</p></div>
    <div class="gallery">${photos.map(scene => `<button type="button" data-scene="${scene}" aria-label="Увеличить фото. ${scenes[scene]}">${image(scene)}<span aria-hidden="true">↗</span></button>`).join('')}</div>
  </div></section>`;
}

function faq() {
  const questions = [
    ['Можно прийти без опыта?', 'Да. Выберите тренировку для всех и скажите на занятии, что вы впервые на скалодроме.'],
    ['Как выбрать занятие для ребёнка?', 'Переключите календарь на детские занятия. В форме укажите имя ребёнка и контакты родителя.'],
    ['Нужно ли заранее записываться для реального посещения?', 'В официальной группе клуб сообщает, что предварительная запись не нужна. Уточните условия у клуба перед визитом.'],
    ['Где узнать стоимость и условия по снаряжению?', 'Актуальные цены и условия уточняйте в официальной группе клуба во ВКонтакте.'],
  ];
  return `<section id="faq" class="section faq-section"><div class="shell faq">
    <div class="section-heading"><h2>Частые вопросы</h2></div>
    <div class="questions">${questions.map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join('')}</div>
  </div></section>`;
}

function contacts() {
  return `<footer id="contacts" class="contacts"><div class="shell">
    <div class="contact-main"><div><p class="eyebrow">Контакты</p><h2>Клуб «Альпика»</h2><p>Йошкар-Ола, Республика Марий Эл</p></div>
    <div><p>Уточните адрес, расписание и условия посещения в официальной группе.</p>
    ${button('Клуб во ВКонтакте', vk)}</div></div>
    <div class="footer-end"><a class="brand" href="#top">${mark()}<strong>Альпика</strong></a><a href="#top">Наверх ↑</a></div>
  </div></footer>`;
}

function variantA() {
  return `${header()}<main id="main">
    <section class="hero hero-a" aria-labelledby="hero-title">
      <div class="shell hero-copy"><p class="eyebrow">Клуб скалолазания · Йошкар-Ола</p>
        <h1 id="hero-title">На стену.<br><em>За своим.</em></h1>
        <p>Скалолазание для детей и взрослых.<br>Выберите тренировку и сделайте первый шаг.</p>
        ${button('Смотреть расписание')}
      </div>
    </section>
    <section id="about" class="section about-a"><div class="shell about-a-layout">
      <div class="circle-photo">${image('alpika-gym')}</div>
      <div>${heading('О клубе', 'Свои люди<br>на стене')}<p>${aboutText}</p>${button('Выбрать занятие', '#directions', 'outline')}</div>
    </div></section>
    <section id="directions" class="section directions-section"><div class="shell">
      <div class="section-heading">${heading('Направления', 'Найдите свою трассу')}</div>
      <div class="directions">${directions({ photos: { all: 'alpika-adults', kids: 'alpika-kids' } })}</div>
    </div></section>
    <section id="first" class="section first-section"><div class="shell">
      <div class="section-heading">${heading('Первое посещение', 'Что нужно для старта')}</div>${firstVisit()}
    </div></section>
    <section id="schedule" class="section schedule-section"><div class="shell">
      <div class="section-heading">${heading('Ближайшие 14 дней', 'Календарь тренировок')}</div>
      <div class="schedule-body">${calendar()}${scheduleNote()}</div>
    </div></section>
    ${gallery(alpikaGallery, 'Фотографии со скалодрома.')}${faq()}
  </main>${contacts()}`;
}

function variantB() {
  return `${header()}<main id="main">
    <section class="hero hero-b" aria-labelledby="hero-title">
      <div class="shell hero-copy"><span class="sun-mark" aria-hidden="true">${mark()}</span>
        <p class="eyebrow">Клуб скалолазания в Йошкар-Оле</p>
        <h1 id="hero-title">Тропа вверх</h1>
        <p>Первый шаг к скалолазанию начинается здесь.</p>
        ${button('Найти своё занятие', '#directions')}
      </div>
    </section>
    <section id="directions" class="section directions-section"><div class="shell">
      <div class="section-heading">${heading('Начните с простого', 'Выберите занятие')}</div>
      <div class="directions">${directions({ includeFirst: true })}</div>
    </div></section>
    <section id="about" class="section about-b"><div class="shell about-b-layout">
      <div>${heading('О клубе', 'У каждой трассы — своё начало')}<p>${aboutText}</p>${button('Как проходит первый визит', '#first', 'outline')}</div>
      <figure>${image('club')}</figure>
    </div></section>
    <section id="first" class="section first-section"><div class="shell first-layout">
      <div class="section-heading">${heading('Первое посещение', 'Впервые на скалодроме?')}</div>${firstVisit()}
    </div></section>
    <section id="schedule" class="section schedule-section"><div class="shell">
      <div class="section-heading">${heading('Ближайшие 14 дней', 'Когда встречаемся')}</div>
      <div class="schedule-body">${calendar()}${scheduleNote()}</div>
    </div></section>
    ${gallery()}${faq()}
  </main>${contacts()}`;
}

function variantC() {
  return `${header()}<main id="main">
    <section class="hero hero-c" aria-labelledby="hero-title">
      <div class="shell hero-copy"><p class="eyebrow"><span></span> Клуб скалолазания · Йошкар-Ола</p>
        <h1 id="hero-title">Найди свою<br><em>точку опоры</em></h1>
        <p>Детские занятия и тренировки для всех.<br>От первого движения до своей трассы.</p>
        <div class="hero-actions">${button('Выбрать тренировку')}<a class="text-link" href="#first">Первый визит ${arrow}</a></div>
        <div class="hero-index"><a href="#schedule" data-group-link="all">Тренировки<br><strong>для всех</strong></a><a href="#schedule" data-group-link="kids">Занятия<br><strong>для детей</strong></a></div>
        <a class="hero-sticker" href="#first"><span aria-hidden="true">↗</span><strong>Первый раз на стене?</strong><small>Как подготовиться</small></a>
      </div>
    </section>
    <section id="about" class="section about-c"><div class="shell">
      <div class="about-c-layout">${heading('О клубе', 'Скалолазание<br>в городе')}<p>${aboutText}</p></div>
    </div></section>
    <section id="directions" class="section directions-section"><div class="shell">
      <div class="section-heading">${heading('Направления', 'Две группы. Одна стена.')}</div>
      <div class="directions">${directions()}</div>
    </div></section>
    <section id="first" class="section first-section"><div class="shell">
      <div class="section-heading">${heading('Первое посещение', 'Подготовьтесь к старту')}</div>${firstVisit()}
    </div></section>
    <section id="schedule" class="section schedule-section"><div class="shell">
      <div class="section-heading">${heading('Ближайшие 14 дней', 'Календарь тренировок')}</div>
      <div class="schedule-body">${calendar()}${scheduleNote()}</div>
    </div></section>
    ${gallery()}${faq()}
  </main>${contacts()}`;
}

const zone = 'Europe/Moscow';
const dateISO = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const shortDate = new Intl.DateTimeFormat('ru', { timeZone: zone, day: 'numeric', month: 'long' });
const fullDate = new Intl.DateTimeFormat('ru', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' });
const weekday = new Intl.DateTimeFormat('ru', { timeZone: zone, weekday: 'short' });
const dayNumber = new Intl.DateTimeFormat('ru', { timeZone: zone, day: 'numeric' });
const monthName = new Intl.DateTimeFormat('ru', { timeZone: zone, month: 'short' });
const today = dateISO.format(new Date());
const days = Array.from({ length: 14 }, (_, offset) => new Date(Date.parse(today + 'T12:00:00+03:00') + offset * 86400000));
const sessions = Object.entries(demoWeek).flatMap(([group, slots]) => days.flatMap((day, offset) => {
  const iso = dateISO.format(day);
  if (['12-31', '01-01', '01-02', '01-03'].includes(iso.slice(5))) return [];
  return slots.filter(([dow]) => dow === day.getUTCDay()).map(([, time]) => ({
    id: iso + time + group,
    day, time, group,
    starts: Date.parse(iso + 'T' + time + ':00+03:00'),
    seats: [6, 3, 0, 8, 2, 4, 1][(offset + (group === 'kids' ? 3 : 0)) % 7],
  }));
}));
const fullSessions = new Set();
const startedSessions = new Set();
let group = 'all';
let selected;
let simulated = false;
let bookingTrigger;

function showCalendar() {
  const calendar = document.querySelector('.calendar');
  calendar.querySelector('.calendar-period').textContent =
    shortDate.format(days[0]) + ' — ' + shortDate.format(days.at(-1)) + ' · Йошкар-Ола';
  calendar.querySelectorAll('[data-group]').forEach(tab => {
    tab.setAttribute('aria-pressed', String(tab.dataset.group === group));
  });
  const upcoming = outcome === 'empty' ? [] : sessions.filter(session =>
    session.group === group && session.starts > Date.now() && !startedSessions.has(session.id)
  );
  calendar.querySelector('.calendar-list').innerHTML = upcoming.length ? upcoming.map(session => {
    const { day, time, seats, id } = session;
    const available = seats > 0 && !fullSessions.has(id);
    return `<article class="training">
      <div class="training-date" aria-label="${fullDate.format(day)}"><strong>${dayNumber.format(day)}</strong><span>${monthName.format(day)}<br>${weekday.format(day)}</span></div>
      <div class="training-info"><h3>${trainingNames[group]}</h3><p><strong>${time}</strong><span>${available ? 'Свободно ' + seats + ' из 8' : 'Мест нет'}</span></p></div>
      <button class="button training-button" type="button" data-session="${id}" ${available ? '' : 'disabled'}>${available ? 'Записаться ' + arrow : 'Нет мест'}</button>
    </article>`;
  }).join('') : '<p class="empty">На ближайшие 14 дней тренировок этой группы нет. Посмотрите другую группу.</p>';
}

function render() {
  const { key, title } = variants[variant];
  document.body.dataset.variant = key;
  site.innerHTML = `<div id="top">${[variantA, variantB, variantC][variant]()}</div>`;
  document.querySelector('#variant-label').textContent = key + ' · ' + title;
  document.querySelector('meta[name=theme-color]').content = ['#293c28', '#132923', '#dce4e7'][variant];
  showCalendar();
}

function cycle(direction) {
  variant = (variant + direction + variants.length) % variants.length;
  const url = new URL(location.href);
  url.searchParams.set('variant', variants[variant].key);
  history.replaceState(null, '', url);
  render();
}

const closeBooking = '<button class="close" type="button" data-close aria-label="Закрыть окно">×</button>';

function bookingSummary(session) {
  return `<p class="booking-summary"><strong>${trainingNames[session.group]}</strong><br>${fullDate.format(session.day)} · ${session.time}</p>`;
}

function openBooking(trigger) {
  selected = sessions.find(session => session.id === trigger.dataset.session);
  bookingTrigger = trigger;
  booking.innerHTML = `${closeBooking}<p class="eyebrow">Клуб «Альпика»</p>
    <h2 id="booking-title">Запись на тренировку</h2>${bookingSummary(selected)}
    <form id="signup" novalidate>
      <label for="participant">Имя участника</label><input id="participant" name="participant" required maxlength="80" autocomplete="off" placeholder="Например, Анна" aria-describedby="participant-error"><p class="field-error" id="participant-error"></p>
      <label for="phone">${selected.group === 'kids' ? 'Телефон родителя' : 'Телефон для связи'}</label><input id="phone" name="phone" type="tel" required maxlength="24" autocomplete="off" placeholder="+7 (900) 000-00-00" aria-describedby="phone-error"><p class="field-error" id="phone-error"></p>
      <label for="email">${selected.group === 'kids' ? 'Электронная почта родителя' : 'Электронная почта'}</label><input id="email" name="email" type="email" required maxlength="254" autocomplete="off" placeholder="anna@example.com" aria-describedby="email-error"><p class="field-error" id="email-error"></p>
      <p class="submit-error" role="alert" hidden></p>
      <button class="button submit" type="submit">Подтвердить запись ${arrow}</button>
    </form>`;
  dialog.showModal();
  booking.querySelector('#participant').focus();
}

document.addEventListener('click', event => {
  const cycleButton = event.target.closest('[data-cycle]');
  if (cycleButton) cycle(Number(cycleButton.dataset.cycle));
  const groupButton = event.target.closest('[data-group], [data-group-link]');
  if (groupButton) {
    group = groupButton.dataset.group || groupButton.dataset.groupLink;
    showCalendar();
  }
  const sessionButton = event.target.closest('[data-session]:not(:disabled)');
  if (sessionButton) openBooking(sessionButton);
  const sceneButton = event.target.closest('[data-scene]');
  if (sceneButton) {
    const preview = photoDialog.querySelector('img');
    preview.src = sceneButton.querySelector('img').src;
    preview.alt = scenes[sceneButton.dataset.scene];
    photoDialog.showModal();
  }
  if (event.target.closest('.mobile-nav a')) document.querySelector('.mobile-nav').open = false;
  if (event.target.closest('[data-close]') || event.target === dialog) dialog.close();
  if (event.target === photoDialog) photoDialog.close();
});

document.addEventListener('keydown', event => {
  if (dialog.open || photoDialog.open || event.target.closest('input, textarea, select, [contenteditable]') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    cycle(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

dialog.addEventListener('close', () => {
  if (bookingTrigger?.isConnected && !bookingTrigger.disabled) bookingTrigger.focus();
  else {
    const next = [...document.querySelectorAll('[data-session]')].find(button => button.dataset.session === selected?.id);
    (next && !next.disabled ? next : document.querySelector('[data-group][aria-pressed=true]'))?.focus();
  }
});

booking.addEventListener('submit', event => {
  event.preventDefault();
  const { participant, phone, email } = event.target.elements;
  const phoneValue = phone.value.trim();
  const digits = phoneValue.replace(/\D/g, '');
  const errors = [
    [participant, participant.value.trim().length < 2 ? 'Укажите имя участника (от двух символов).' : ''],
    [phone, !/^\+?[\d\s()-]+$/.test(phoneValue) || digits.length < 10 || digits.length > 15 ? 'Введите номер телефона с кодом.' : ''],
    [email, !email.validity.valid || !/\.[^\s.]+$/.test(email.value) ? 'Введите электронную почту в формате name@example.com.' : ''],
  ];
  for (const [field, error] of errors) {
    field.setAttribute('aria-invalid', String(Boolean(error)));
    booking.querySelector('#' + field.id + '-error').textContent = error;
  }
  const firstError = errors.find(([, error]) => error);
  if (firstError) return firstError[0].focus();
  if (outcome === 'offline' && !simulated) {
    simulated = true;
    const message = booking.querySelector('.submit-error');
    message.hidden = false;
    message.textContent = 'Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.';
    return;
  }
  if ((!simulated && ['full', 'started'].includes(outcome)) || selected.starts <= Date.now()) {
    const isFull = !simulated && outcome === 'full' && selected.starts > Date.now();
    simulated = true;
    (isFull ? fullSessions : startedSessions).add(selected.id);
    showCalendar();
    booking.innerHTML = `${closeBooking}<h2 id="booking-title" tabindex="-1">${isFull ? 'Мест больше нет' : 'Тренировка уже началась'}</h2>
      ${bookingSummary(selected)}<p>Выберите другое занятие в календаре.</p><button class="button" data-close type="button">Вернуться к календарю ${arrow}</button>`;
  } else {
    selected.seats -= 1;
    showCalendar();
    booking.innerHTML = `${closeBooking}<span class="success-icon" aria-hidden="true">✓</span>
      <h2 id="booking-title" tabindex="-1">Вы записаны!</h2>${bookingSummary(selected)}
      <button class="button" data-close type="button">Готово ${arrow}</button>`;
  }
  booking.querySelector('h2').focus();
});

render();
