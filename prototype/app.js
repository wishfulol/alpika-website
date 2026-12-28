/* Visual prototype for the Alpika landing. */
const params = new URLSearchParams(location.search);
const outcome = params.get('outcome');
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
  'alpika-gym': 'Стена скалодрома с жёлтыми секциями и страховочными верёвками',
  'alpika-adults': 'Скалолазка на нависающей стене у окна',
  'alpika-kids': 'Дети и взрослые тренируются на скалодроме со страховкой',
  'alpika-gallery-02': 'Скалолаз держится за зацепы под нависающей стеной',
  'alpika-gallery-03': 'Скалолаз висит вниз головой на нависании',
  'alpika-gallery-04': 'Скалолаз тянется к зацепу на соседней плоскости',
  'alpika-gallery-05': 'Скалолазка в широком распоре между стенами',
  'alpika-gallery-06': 'Двое скалолазов у нависающей стены',
};
const alpikaGallery = ['alpika-gallery-02', 'alpika-gallery-03', 'alpika-gallery-04', 'alpika-gallery-05', 'alpika-gallery-06'];

function image(scene) {
  return `<img src="./assets/${scene}.jpg" alt="${scenes[scene]}" loading="lazy">`;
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
  { scene: 'alpika-adults', group: 'all', text: 'Для тех, кто хочет впервые попробовать скалолазание или продолжить тренироваться.' },
  { scene: 'alpika-kids', group: 'kids', text: 'Знакомство со скалолазанием, движение и координация на стене.' },
];

function directions() {
  return directionCards.map(({ scene, group, text }) => `<article class="direction">
    <a class="direction-image" href="#schedule" data-group-link="${group}" aria-label="${groups[group]} — к календарю">${image(scene)}</a>
    <div><h3>${groups[group]}</h3><p>${text}</p>
    <a class="text-link" href="#schedule" data-group-link="${group}">Выбрать тренировку ${arrow}</a></div>
  </article>`).join('');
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

function gallery() {
  return `<section id="gallery" class="section gallery-section"><div class="shell">
    <div class="section-heading">${heading('Фотогалерея', 'На стене и рядом')}<p>Фотографии со скалодрома.</p></div>
    <div class="gallery">${alpikaGallery.map(scene => `<button type="button" data-scene="${scene}" aria-label="Увеличить фото. ${scenes[scene]}">${image(scene)}<span aria-hidden="true">↗</span></button>`).join('')}</div>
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
    <div class="contact-main">
      <div>
        <p class="eyebrow">Контакты</p><h2>Клуб «Альпика»</h2>
        <p>Йошкар-Ола, Республика Марий Эл<br>ул. Советская, 158а<br>Вход со двора, второй этаж.</p>
      </div>
      <a class="contact-phone" href="tel:+79276842193">+7 (927) 684-21-93</a>
    </div>
    <div class="footer-end">
      <div>
        <a class="brand" href="#top">${mark()}<strong>Альпика</strong></a>
        <nav class="contact-links" aria-label="Соцсети и карта">
          <a href="${vk}" target="_blank" rel="noopener" aria-label="Группа ВКонтакте" title="ВКонтакте">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.1 18.5c-6.3 0-9.9-4.3-10.1-11.5h3.2c.2 5.3 2.5 7.5 4.3 8V7h3v4.6c1.8-.2 3.7-2.2 4.4-4.6h3c-.5 2.8-2.6 4.8-4 5.6 1.4.7 3.9 2.5 4.9 5.9h-3.3c-.7-2.2-2.4-3.9-5-4.1v4.1z"/></svg>
          </a>
          <a href="https://www.instagram.com/alpica_climbclub/" target="_blank" rel="noopener" aria-label="Страница в Instagram" title="Instagram">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="3.7"/><circle cx="17.3" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>
          </a>
          <a href="https://2gis.ru/yoshkarola/firm/70000001023336622/47.891601%2C56.629004" target="_blank" rel="noopener" aria-label="Клуб на карте 2ГИС" title="2ГИС">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 10c0 4.5-7 11-7 11s-7-6.5-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></svg>
          </a>
        </nav>
      </div>
      <a href="#top">Наверх ↑</a>
    </div>
  </div></footer>`;
}

function landing() {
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
      <div class="directions">${directions()}</div>
    </div></section>
    <section id="first" class="section first-section"><div class="shell">
      <div class="section-heading">${heading('Первое посещение', 'Что нужно для старта')}</div>${firstVisit()}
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

site.innerHTML = `<div id="top">${landing()}</div>`;
showCalendar();
