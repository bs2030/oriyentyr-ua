/** Донат і Telegram. Без посилання в data/support.json прохання про донат не показуємо. */
const SITE = 'https://oriyentyr.comptechm.com.ua/';
const TEXT = 'Чи ближчає перемир’я і як змінюється безпека в Києві та Одесі: дані з датами й джерелами';
const KEY = 'donate-pop-until';
const DAY = 864e5;

const valid = (u, re) => (typeof u === 'string' && re.test(u) ? u : null);
const quietUntil = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const quiet = (days) => { try { localStorage.setItem(KEY, String(Date.now() + days * DAY)); } catch { /* без пам’яті браузера */ } };
const each = (sel, fn) => document.querySelectorAll(sel).forEach(fn);

export function initSupport({ url, telegram }) {
  const donate = valid(url, /^https:\/\//);
  const channel = valid(telegram, /^https:\/\/t\.me\//);
  each('[data-share]', (a) => { a.href = `https://t.me/share/url?url=${encodeURIComponent(SITE)}&text=${encodeURIComponent(TEXT)}`; });
  if (channel) each('[data-channel]', (a) => { a.href = channel; a.hidden = false; });
  if (!donate) return;

  document.getElementById('support-title').textContent = 'Підтримати портал';
  document.getElementById('support-text').textContent = 'Портал безкоштовний, без реклами. Донат отримує студія Comptech Maxi, яка створила портал. Доступ до даних від донату не залежить.';
  const pop = document.getElementById('donate-pop');
  each('[data-donate]', (a) => { a.href = donate; a.hidden = false; a.addEventListener('click', () => { quiet(30); if (pop.open) pop.close(); }); });
  each('[data-close]', (b) => b.addEventListener('click', () => pop.close()));
  pop.addEventListener('click', (e) => { if (e.target === pop) pop.close(); });

  // Один раз за візит: через 20 секунд або після половини сторінки. Закрили — мовчимо добу, задонатили — місяць.
  if (quietUntil() > Date.now()) return;
  let done = false;
  const show = () => {
    if (done || document.hidden) return;
    done = true;
    clearInterval(timer);
    removeEventListener('scroll', onScroll);
    quiet(1);
    pop.showModal();
  };
  const start = Date.now();
  const timer = setInterval(() => { if (Date.now() - start > 20000) show(); }, 1000);
  const onScroll = () => { if (scrollY + innerHeight > document.documentElement.scrollHeight / 2 && Date.now() - start > 5000) show(); };
  addEventListener('scroll', onScroll, { passive: true });
}
