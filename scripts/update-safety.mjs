/**
 * Автоматичне оновлення розділу «Ризик у місті» (раз на місяць, 1-го числа).
 * Правила:
 *  - П'ять міст: Київ, Одеса, Харків, Львів, Запоріжжя. Для останніх трьох бал є з листопада 2026.
 *  - Тільки закриті місяці з 2022 року (поточний неповний місяць автоматично відсікається).
 *  - Прогноз на 2027–2028 береться тільки з файлу даних автора.
 *  - Без файлу даних (data-sources/safety-input.json) формується чесна заглушка, цифри НЕ вигадуються.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const INPUT_PATH = path.resolve('data-sources/safety-input.json');
const OUT_PATH = path.resolve('docs/data/safety-index.json');
const NAMES = { kyiv: 'Київ', odesa: 'Одеса', kharkiv: 'Харків', lviv: 'Львів', zaporizhzhia: 'Запоріжжя' };
const ALLOWED_CITIES = Object.keys(NAMES);

function nowIso() {
  return new Date().toISOString();
}

function getCurrentYearMonth() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

async function main() {
  const currentMonth = getCurrentYearMonth();
  let raw = null;

  try {
    const content = await fs.readFile(INPUT_PATH, 'utf8');
    raw = JSON.parse(content);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  }

  if (!raw || !raw.cities) {
    const stub = {
      schemaVersion: 1,
      status: 'awaiting_source_file',
      updatedAt: nowIso(),
      schedule: 'Раз на місяць (1-го числа, тільки закриті місяці без поточного неповного)',
      currentExcludedMonth: currentMonth,
      source: 'Очікується файл методики та даних від автора (data-sources/safety-input.json)',
      sourceUrl: null,
      methodology: {
        summary:
          'Індекс безпеки міст відображатиме помісячні бали небезпеки з 2022 року (лише завершені календарні місяці) та прогноз на 2027–2028 роки.',
        citiesIncluded: ['Київ', 'Одеса'],
        closedMonthsRule: `Поточний неповний місяць (${currentMonth}) завжди виключається з розрахунку до його завершення.`,
        expectedInputFile: 'data-sources/safety-input.json',
      },
      cities: {
        kyiv: { nameUk: 'Київ', historical: [], forecast: [] },
        odesa: { nameUk: 'Одеса', historical: [], forecast: [] },
      },
    };

    await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
    await fs.writeFile(OUT_PATH, JSON.stringify(stub, null, 2) + '\n', 'utf8');
    console.log(`[safety] No source file found at ${INPUT_PATH}. Wrote stub to ${OUT_PATH}`);
    return;
  }

  // Якщо автор додав файл data-sources/safety-input.json — валідуємо та фільтруємо неповний поточний місяць
  const citiesOut = {};
  for (const cityKey of ALLOWED_CITIES) {
    const cityData = raw.cities[cityKey] || {};
    const historical = (cityData.historical || [])
      .filter((row) => typeof row.month === 'string' && row.month >= '2022-01' && row.month < currentMonth)
      .sort((a, b) => a.month.localeCompare(b.month));

    const forecast = (cityData.forecast || [])
      .filter((row) => typeof row.month === 'string' && row.month >= '2027-01' && row.month <= '2028-12')
      .sort((a, b) => a.month.localeCompare(b.month));

    citiesOut[cityKey] = {
      nameUk: NAMES[cityKey],
      historical,
      forecast,
      forecastYearly: cityData.forecastYearly || null,
      sources: cityData.sources || {},
      flags: cityData.flags || {},
      atLeast: cityData.atLeast || [],
    };
  }

  const output = {
    schemaVersion: 1,
    status: 'ready',
    updatedAt: nowIso(),
    schedule: 'Раз на місяць (1-го числа, тільки закриті місяці без поточного неповного)',
    currentExcludedMonth: currentMonth,
    source: raw.source || 'Файл даних автора проєкту',
    sourceUrl: raw.sourceUrl || null,
    dataAsOf: raw.dataAsOf || null,
    forecastMade: raw.forecastMade || null,
    methodology: raw.methodology || {
      summary: 'Помісячні бали небезпеки для Києва та Одеси з 2022 року та прогноз на 2027–2028.',
      citiesIncluded: ['Київ', 'Одеса'],
      closedMonthsRule: `Поточний неповний місяць (${currentMonth}) виключено.`,
    },
    cities: citiesOut,
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`[safety] Processed author dataset into ${OUT_PATH}`);
}

main().catch((err) => {
  console.error('[safety] Fatal error:', err);
  process.exit(1);
});
