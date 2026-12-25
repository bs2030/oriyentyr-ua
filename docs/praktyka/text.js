// Назви категорій і тексти сторінок «Методика», «Method», «Про проєкт»
window.CATEGORIES = [
  ['vlk', 'Оскарження висновку ВЛК', 'Придатність до служби, причинний зв’язок хвороби, відмова переглянути висновок військово-лікарської комісії.'],
  ['rozshuk', 'Розшук ТЦК', 'Звернення ТЦК до поліції, відмітка про розшук у Резерв+ і Оберезі, зняття з розшуку.'],
  ['tck', 'Дії та бездіяльність ТЦК, повістки', 'Військовий облік, дані в реєстрі, повістки й направлення, відмова відповісти або прийняти документи.'],
  ['vidstr', 'Відстрочка', 'Відмова або зволікання ТЦК із відстрочкою від призову під час мобілізації.'],
  ['bron', 'Бронювання', 'Призов заброньованих працівників, скасування броні, врахування бронювання в обліку.'],
  ['zatr', 'Затримання і доставлення до ТЦК', 'Зупинка, примусове доставлення, утримання в приміщенні ТЦК, дії поліції та груп оповіщення.'],
  ['mob', 'Оскарження мобілізації та звільнення зі служби', 'Наказ про призов під час мобілізації та відмова звільнити з військової служби.'],
  ['shtr', 'Штрафи за порушення військового обліку', 'Постанови ТЦК за статтями 210 і 210-1 Кодексу про адміністративні правопорушення.']
];
{
const fmt = d => d ? d.split('-').reverse().join('.') : '';
const num = (n, l) => Number(n || 0).toLocaleString(l);
const src = '<a href="https://data.gov.ua/dataset/2a95ae17-ed46-42ae-ad66-dd9b7a727bb7">2025</a>, <a href="https://data.gov.ua/dataset/16ab7f06-7414-405f-8354-0a492475272d">2026</a>';

window.METHOD_UK = (m, c) => `<p><strong>Українською</strong> · <a href="#method-en" lang="en">In English</a></p>
<h1>Методика</h1>
<p>Тут описано, звідки взяті рішення, як їх відбирали, хто складав картки і що ще не перевірено. Кожен крок можна повторити за тими самими відкритими даними.</p>
<h2>Джерело</h2>
<p>Єдине джерело: Єдиний державний реєстр судових рішень. Ми беремо щорічні набори відкритих даних Державної судової адміністрації України на data.gov.ua (${src}). Їх оновлюють щодня, умови використання: Creative Commons із зазначенням джерела. Ця версія порталу зроблена за наборами від ${fmt(m.dataset_date)}.</p>
<p>Правила сайту реєстру забороняють автоматичний пошук і копіювання. Тому сайт ми не опитуємо програмою: тексти завантажені з сервера відкритих даних, а посилання «Відкрити в реєстрі» веде на офіційну сторінку рішення.</p>
<h2>Як відбирали рішення</h2>
<ol>
<li>У наборах за 2025 і 2026 роки знайшли постанови й рішення в категорії «військового обліку, мобілізаційної підготовки та мобілізації». Це ${num(m.pop.sc, 'uk')} постанови Верховного Суду, ${num(m.pop.ap, 'uk')} апеляційних рішень і ${num(m.pop.fi, 'uk')} рішень першої інстанції.</li>
<li>До них додали суміжні категорії: охорона здоров’я й медико-соціальна експертиза, оборона та безпека, проходження військової служби і звільнення з неї.</li>
<li>Завантажили ${num(m.texts, 'uk')} текстів. Постанови Верховного Суду в цих категоріях узяли всі, ${num(m.texts_sc, 'uk')}. Апеляцію та першу інстанцію взяли рівномірною вибіркою за датою: кожне N-те рішення.</li>
<li>Програма розклала тексти за вісьмома темами порталу за словами в позовних вимогах.</li>
<li>З кожної теми відібрали до 12 рішень: спершу Верховний Суд і апеляція, рішення по суті, різні суди, різні причини перемоги й поразки.</li>
</ol>
<p>Останній крок залежить від судження того, хто відбирає. Тому числа на порталі описують добірку, а не судову практику загалом, і відсотків перемог ми не рахуємо.</p>
<h2>Що означає результат</h2>
<ul>
<li><strong>Задоволено.</strong> Після цього рішення вимоги людини задоволені, зокрема коли суд відхилив скаргу ТЦК на рішення на користь людини.</li>
<li><strong>Частково.</strong> Задоволена лише частина вимог.</li>
<li><strong>Відмовлено.</strong> Людина не отримала того, чого просила. Сюди ж належать справи, які суд закрив без рішення по суті: у картці це пояснено.</li>
<li><strong>Новий розгляд.</strong> Суд скасував попередні рішення і повернув справу. Спір ще не вирішено.</li>
</ul>
<h2>Хто склав картки</h2>
<p>Картки й висновки склав штучний інтелект (Claude, компанія Anthropic) за повним текстом кожного рішення. Адвокат їх ще не перевіряв, тому на кожній стоїть позначка «чернетка, на перевірку адвокатом». Перш ніж посилатися на картку, відкрийте текст рішення.</p>
<h2>Що перевірено</h2>
<ul>
<li>Суд, дата і номер справи підставлені з набору даних, а не набрані вручну. Програма звірила їх із текстом кожного рішення.</li>
<li>Кожна цитата дослівно є в тексті рішення.</li>
<li>Результат кожної картки звірено з резолютивною частиною.</li>
<li>${esc0(m.recheck_uk)}</li>
<li>Рішення, які не вдалося звірити, не опубліковані.</li>
</ul>
<h2>Законна сила й оскарження</h2>
<p>Ці поля заповнені лише за текстом рішення. Якщо в тексті цього немає, стоїть «не встановлено». Перелік інших рішень у тій самій справі взято з наборів за 2025 і 2026 роки, тож раніших рішень там немає. Там, де після нашого рішення суди ухвалили нові, ми прочитали їх і написали в полі «Що було далі», чим закінчилося.</p>
<h2>Відомі обмеження</h2>
<ul>
<li>Суди ставлять категорію вручну, тому частина потрібних рішень може лежати в інших категоріях і до добірки не потрапити.</li>
<li>Частину постанов Верховного Суду про публічну службу в загальних категоріях ми ще не переглянули.</li>
<li>Реєстр знеособлює тексти. Замість назв ТЦК і частин у них стоять позначки, тому прив’язати рішення до конкретного ТЦК часто не можна.</li>
<li>Закон змінюється. Рішення описує норми, чинні на час спору, а не на сьогодні.</li>
</ul>
<h2>Персональні дані</h2>
<p>Імен сторін, адвокатів і суддів, адрес, номерів частин і докладних діагнозів на порталі немає, навіть якщо вони лишилися в тексті реєстру.</p>
<h2>Оновлення</h2>
<p>Набір за поточний рік оновлюють щодня. Базу порталу планується доповнювати раз на місяць. Рішення, які реєстр вилучив, треба прибирати і тут: у наборі вони мають статус «0».</p>`;

window.METHOD_EN = (m, c) => `<div lang="en" style="display:grid;gap:14px"><p><a href="#method" lang="uk">Українською</a> · <strong>In English</strong></p>
<h1>Methodology</h1>
<p>This page explains where the decisions come from, how they were selected, who wrote the summaries and what has not been checked yet. Every step can be repeated with the same open data.</p>
<h2>Source</h2>
<p>The only source is Ukraine’s Unified State Register of Court Decisions. We use the yearly open datasets that the State Judicial Administration publishes on data.gov.ua (${src}). They are updated daily under a Creative Commons Attribution licence. This version uses the datasets of ${fmt(m.dataset_date)}.</p>
<p>The register’s website forbids automated searching and copying, so we do not query it with software. Texts were downloaded from the open-data server, and each “Відкрити в реєстрі” link leads to the official page of the decision.</p>
<h2>How decisions were selected</h2>
<ol>
<li>In the 2025 and 2026 datasets we found judgments in the category “military registration, mobilisation preparation and mobilisation”: ${num(m.pop.sc, 'en-GB')} by the Supreme Court, ${num(m.pop.ap, 'en-GB')} on appeal and ${num(m.pop.fi, 'en-GB')} at first instance.</li>
<li>We added related categories: health care and disability assessment, defence and security, military service and discharge from it.</li>
<li>We downloaded ${num(m.texts, 'en-GB')} texts. All ${num(m.texts_sc, 'en-GB')} Supreme Court judgments in these categories were taken. Appeal and first-instance decisions were sampled evenly by date, taking every Nth decision.</li>
<li>Software sorted the texts into the portal’s eight topics by the wording of the claims.</li>
<li>Up to 12 decisions were chosen per topic, with priority for the Supreme Court and appeal courts, rulings on the merits, different courts, and different reasons for winning and losing.</li>
</ol>
<p>The last step depends on judgement. The numbers on this portal therefore describe a selection, not court practice as a whole, and we do not publish success rates.</p>
<h2>What the outcomes mean</h2>
<ul>
<li><strong>Granted (Задоволено).</strong> After this ruling the person’s claims stand granted, including where the court dismissed an appeal by a recruitment centre.</li>
<li><strong>Partly granted (Частково).</strong> Only some of the claims were granted.</li>
<li><strong>Refused (Відмовлено).</strong> The person did not obtain what they asked for. This includes cases closed without a ruling on the merits, which the card explains.</li>
<li><strong>Remitted (Новий розгляд).</strong> Earlier rulings were set aside and the case was sent back. The dispute is not yet resolved.</li>
</ul>
<h2>Who wrote the summaries</h2>
<p>The summaries and topic conclusions were drafted by an AI system (Claude, made by Anthropic) from the full text of each decision. No lawyer has reviewed them yet, so each one is marked as a draft for review by an advocate. Open the decision itself before relying on a summary.</p>
<h2>What has been checked</h2>
<ul>
<li>Court, date and case number come from the dataset, not from manual typing, and software matched them against the text of every decision.</li>
<li>Every quotation appears word for word in the decision.</li>
<li>The outcome of every summary was compared with the operative part.</li>
<li>${esc0(m.recheck_en)}</li>
<li>Decisions that could not be verified are not published.</li>
</ul>
<h2>Legal force and appeals</h2>
<p>These fields rely only on the text of the decision. Where the text is silent, the card says “не встановлено” (not established). Lists of other rulings in the same case cover the 2025 and 2026 datasets only. Where courts issued later rulings, we read them and added the outcome under “Що було далі” (What happened next).</p>
<h2>Known limits</h2>
<ul>
<li>Courts assign categories by hand, so some relevant decisions may sit in other categories and be missing here.</li>
<li>Some Supreme Court judgments filed under general public-service categories have not been reviewed yet.</li>
<li>The register anonymises its texts. Names of recruitment centres and units are replaced with placeholders, so a decision often cannot be linked to a particular centre.</li>
<li>The law changes. Each decision applies the rules in force at the time of the dispute, not today’s.</li>
</ul>
<h2>Personal data</h2>
<p>The portal shows no names of parties, lawyers or judges, no addresses, no unit numbers and no detailed diagnoses, even where the register’s text still contains them.</p>
<h2>Updates</h2>
<p>The current year’s dataset is refreshed daily. The plan is to extend this database once a month. Decisions withdrawn from the register must be removed here too: the dataset marks them with status “0”.</p>
<p><strong>This is information, not legal advice.</strong></p></div>`;

window.ABOUT = (m, c) => `<h1>Про проєкт</h1>
<p>Портал збирає судові рішення у справах про мобілізацію і пояснює простими словами, що саме їх вирішило. Він для людей, яких зачепила мобілізація, і для адвокатів, які ведуть такі справи.</p>
<h2>Навіщо він</h2>
<p>Рішення відкриті, але знайти серед десятків тисяч текстів схожу справу важко, а зрозуміти, чому людина виграла чи програла, ще важче. Головне поле картки тут не результат, а обставини й докази, які його дали.</p>
<h2>Правила</h2>
<ul>
<li>Лише рішення з відкритого реєстру, кожне з посиланням на текст.</li>
<li>Програні справи публікуються нарівні з виграними.</li>
<li>Жодних обіцянок і відсотків перемог.</li>
<li>Жодних імен і персональних даних.</li>
<li>Відкриті дані й <a href="#method">відкрита методика</a>.</li>
</ul>
<h2>Що є зараз</h2>
<p>Тестова версія: ${c.length} рішень у восьми категоріях. Усі картки є чернетками на перевірку адвокатом. Позасудові випадки, нормативка й інструкції з’являться згодом.${document.documentElement.dataset.home ? ' Індекс безпеки міст і шанси на перемир’я є на головній сторінці <a href="' + document.documentElement.dataset.home + '">«Орієнтира»</a>.' : ''}</p>
<h2>Чого тут немає</h2>
<p>На порталі немає послуг, цін і форм заявок. Користуватися ним можна безкоштовно, а донат автору добровільний і не є оплатою юридичної допомоги. Це незалежний проєкт автора. Матеріали портала є інформацією, а не юридичною консультацією.</p>`;

function esc0(s) { return String(s || '').replace(/[&<>]/g, x => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[x])); }
}
