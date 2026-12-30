// Екокомерс-НЕК: списък за запитване, форма, калкулатор, филтри. Работи и без анимациите.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const num = n => n.toLocaleString('bg-BG', { maximumFractionDigits: 1 });
  const body = document.body, base = body.dataset.base || '';
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  document.documentElement.classList.add('js');

  /* Меню */
  const menuBtn = $('#menu-btn');
  menuBtn.addEventListener('click', () => menuBtn.setAttribute('aria-expanded', $('#menu').classList.toggle('open')));

  /* Списък за запитване */
  const KEY = 'nek-ask';
  let ask = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(saved)) ask = saved.filter(i => i && typeof i.name === 'string' && i.qty > 0);
  } catch { ask = []; }
  let timer;
  const toast = text => {
    const t = $('#toast'); t.textContent = text; t.classList.add('on');
    clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 2800);
  };
  const line = i => `${i.name}, ${i.opt}: ${num(i.qty)} × ${i.per}`;
  function store() {
    try { ask.length ? localStorage.setItem(KEY, JSON.stringify(ask)) : localStorage.removeItem(KEY); } catch { /* без запис */ }
    $$('.ask-count').forEach(c => { c.textContent = ask.length; c.hidden = !ask.length; });
  }
  function add(item) {
    if (!(item.qty > 0)) { toast('Въведете количество'); return; }
    const same = ask.find(i => i.id === item.id && i.opt === item.opt);
    if (same) same.qty = item.qty; else ask.push(item);
    store(); drawBasket(); toast(`Добавено: ${item.name}`);
  }
  function drawBasket() {
    const box = $('#basket'); if (!box) return;
    const head = el('h2', { textContent: 'Продукти и услуги в запитването' });
    if (!ask.length) {
      box.replaceChildren(head, el('p', {}, 'Още няма избрани. Добавете от ', el('a', { href: `${base}/produkti/`, textContent: 'продуктите' }), ' или опишете какво ви трябва.'));
      return;
    }
    const list = el('ul');
    ask.forEach((i, n) => {
      const qty = el('input', { type: 'number', min: '0.1', step: 'any', value: i.qty, id: `q-${n}` });
      qty.setAttribute('aria-label', `Количество: ${i.name}`);
      qty.addEventListener('change', () => { if (+qty.value > 0) { i.qty = +qty.value; store(); } else qty.value = i.qty; });
      const del = el('button', { type: 'button', textContent: 'Премахни' });
      del.setAttribute('aria-label', `Премахни ${i.name}`);
      del.addEventListener('click', () => { ask.splice(n, 1); store(); drawBasket(); });
      list.append(el('li', {}, el('span', {}, i.name, el('small', { textContent: i.opt })), qty, el('span', { textContent: i.per }), del));
    });
    box.replaceChildren(head, list);
  }
  store(); drawBasket();

  /* Продуктова страница */
  const buy = $('.buy');
  if (buy) {
    // Цена без ДДС, ДДС и общо за избрания вид и количество (сметките са в центове)
    const rate = +$('.price').dataset.vat, eur = c => `${(c / 100).toLocaleString('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
    const price = () => {
      const o = $('input[name=opt]:checked', buy), qty = +$('#qty').value > 0 ? +$('#qty').value : 1;
      const net = o.dataset.net ? Math.round(+o.dataset.net * qty) : null, vat = Math.round(net * rate / 100);
      $('#p-for').textContent = `${num(qty)} × ${o.dataset.per}`;
      $('#p-net').textContent = net === null ? 'По запитване' : eur(net);
      $('#p-vat').textContent = net === null ? 'Според цената' : eur(vat);
      $('#p-sum').textContent = net === null ? 'По запитване' : eur(net + vat);
    };
    buy.addEventListener('input', price); price();
  }
  if (buy) buy.addEventListener('submit', e => {
    e.preventDefault();
    const o = $('input[name=opt]:checked', buy);
    add({ id: buy.dataset.slug, name: buy.dataset.name, opt: o.value, per: o.dataset.per, qty: +$('#qty').value });
  });
  $$('.thumbs button').forEach(b => b.addEventListener('click', () => {
    const img = $('img', b); $('#shot').src = img.src;
    $$('.thumbs button').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));

  /* Калкулатор: kWh за пространствен м³ дърва / 4,8 kWh за кг брикети */
  if ($('#calc-m')) {
    let tons = 0;
    const calc = () => {
      const m = +$('#calc-m').value;
      tons = Math.round(m * +$('#calc-t').value / 4800 * 10) / 10;
      $('#calc-m-out').textContent = m;
      $('#calc-r').textContent = `≈ ${num(tons)} тона`;
      $('#bar-w').style.width = `${m / 25 * 100}%`; $('#bar-wt').textContent = `${m} м³`;
      $('#bar-b').style.width = `${tons / 25 * 100}%`; $('#bar-bt').textContent = `≈ ${num(tons)} м³`;
    };
    $('#calc-m').addEventListener('input', calc); $('#calc-t').addEventListener('change', calc); calc();
    $('#calc-add').addEventListener('click', () => add({ id: '/produkti/darveni-ekobriketi/', name: 'Дървени екобрикети', opt: 'Насипно или на палет', per: 'тон', qty: tons }));
  }

  /* Каталог: филтър и търсене */
  if ($('#catalog')) {
    let cat = 'all';
    const cards = $$('#catalog .card');
    const apply = () => {
      const q = $('#find').value.trim().toLowerCase();
      const state = window.Flip && !matchMedia('(prefers-reduced-motion: reduce)').matches ? Flip.getState(cards) : null;
      let shown = 0;
      cards.forEach(c => { const ok = (cat === 'all' || c.dataset.cat === cat) && c.dataset.find.includes(q); c.hidden = !ok; shown += ok; });
      $('#none').hidden = shown > 0;
      if (state) Flip.from(state, { duration: .5, ease: 'power2.inOut', absolute: true, onEnter: n => gsap.fromTo(n, { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .4 }), onLeave: n => gsap.to(n, { opacity: 0, duration: .2 }), onComplete: () => { gsap.set(cards, { clearProps: 'all' }); window.ScrollTrigger?.refresh(); } });
    };
    $('#chips').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      cat = b.dataset.k; $$('#chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); apply();
    });
    $('#find').addEventListener('input', apply);
  }

  /* Форма: през Formspree, ако има код, иначе през имейл програмата на клиента */
  const form = $('#form');
  if (form) form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#form-msg'), fields = [...form.elements].filter(x => x.willValidate);
    const bad = fields.filter(x => !x.checkValidity());
    fields.forEach(x => x.classList.toggle('bad', bad.includes(x)));
    if (bad.length) {
      msg.textContent = bad[0].id === 'f-ok' ? 'Отбележете, че сте запознати с Политиката за поверителност.' : bad[0].id === 'f-mail' ? 'Проверете имейла, изглежда непълен.' : 'Попълнете име и телефон, за да можем да ви отговорим.';
      bad[0].focus(); return;
    }
    if ($('#f-gotcha').value) return;
    const data = new FormData(form); data.delete('_gotcha');
    if (ask.length) data.append('Продукти', ask.map(line).join('\n'));
    if (body.dataset.form) {
      msg.textContent = 'Изпращаме запитването…';
      try {
        const r = await fetch(`https://formspree.io/f/${body.dataset.form}`, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!r.ok) throw new Error(r.status);
        ask = []; store(); drawBasket(); form.reset();
        msg.textContent = 'Запитването е изпратено. Ще се свържем с вас.';
      } catch { msg.textContent = 'Запитването не се изпрати. Опитайте отново или ни се обадете.'; }
      return;
    }
    const text = [...data].filter(([, v]) => v).map(([k, v]) => `${k === 'email' ? 'Имейл' : k}: ${k === 'Продукти' ? '\n' : ''}${v}`).join('\n');
    location.href = `mailto:${body.dataset.mail}?subject=${encodeURIComponent('Запитване от сайта')}&body=${encodeURIComponent(text)}`;
    const copy = el('button', { type: 'button', className: 'btn', textContent: 'Копирай текста' });
    copy.addEventListener('click', () => navigator.clipboard.writeText(text).then(() => { copy.textContent = 'Копирано'; }, () => { copy.textContent = 'Копирането не е разрешено'; }));
    msg.replaceChildren(el('span', { textContent: `Отворихме имейл програмата ви с готово писмо. Натиснете „Изпрати“ в нея. Ако не се отвори, копирайте текста и го изпратете на ${body.dataset.mail}. ` }), copy);
  });
})();
