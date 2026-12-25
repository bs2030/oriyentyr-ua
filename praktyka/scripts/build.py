#!/usr/bin/env python3
"""data/ -> ../docs/praktyka/data/: cards.json, cards.csv, summaries.json, meta.json. Друкує підсумкову таблицю."""
import collections, csv, json, os, re
from common import CAT, DATA, INS, INSN, RES, SITE, load_index
ap = lambda s: re.sub(r"[`'ʼ]", '’', s) if isinstance(s, str) else s
rd = lambda n: json.load(open(os.path.join(DATA, n), encoding='utf-8'))


def main():
    idx, courts, chains, base = load_index(), rd('courts.json'), rd('chains.json'), rd('meta_base.json'); later = rd('later.json')
    cards, sums, skipped, seen = [], {}, [], {}
    for k in CAT:
        p = f'{DATA}/cards/{k}.json'
        if not os.path.exists(p): continue
        d = json.load(open(p, encoding='utf-8'))
        for c in d['cards']:
            i = str(c['id'])
            if i in seen: skipped.append(f'{i}: уже є в «{CAT[seen[i]]}»'); continue
            if i not in idx: skipped.append(f'{i}: немає метаданих'); continue
            seen[i] = k; m = idx[i]; name, inst = courts[m['court']]
            cards.append({'id': i, 'category': k, 'title': ap(c['title']).rstrip('.'), 'result': c['result'], 'case_number': m['cause'], 'date': m['date'],
              'court': ap(name), 'instance': INS[inst], 'asked': ap(c['asked']), 'result_note': ap(c['result_note']), 'decisive': ap(c['decisive']),
              'evidence': [ap(e) for e in c.get('evidence') or []], 'missing': ap(c.get('missing')) or None, 'force': ap(c.get('force') or 'не встановлено'),
              'appeal': ap(c.get('appeal') or 'не встановлено'), 'quote': ap(c['quote']).strip('«» '), 'topic': ap(c.get('topic') or ''),
              'registry_url': f'https://reyestr.court.gov.ua/Review/{i}', 'source_url': f"https://od.reyestr.court.gov.ua/files/{m['path']}" if m['path'] else None,
              'later': later.get(i) or f"Пізніших рішень у цій справі в наборах до {'.'.join(base['dataset_date'].split('-')[::-1])} немає.",
              'chain': [dict(x, court=ap(x['court'])) for x in chains.get(m['cause'], []) if x['id'] != i], 'checked': c.get('checked') or base['checked'],
              'status': f"перевірено адвокатом {c['reviewed']}" if c.get('reviewed') else 'чернетка, на перевірку адвокатом'})
        if d.get('summary'): sums[k] = d['summary']
    ids = {c['id'] for c in cards}
    for k, s in sums.items():
        for f in ('works', 'fails', 'evidence', 'diverge'):
            s[f] = [{'text': ap(p['text']), 'cards': [str(x) for x in p['cards'] if str(x) in ids]} for p in s.get(f) or [] if any(str(x) in ids for x in p['cards'])]
        s['note'] = ap(s.get('note') or '')
    cards.sort(key=lambda c: (c['date'], c['id']), reverse=True)
    D = f'{SITE}/data'; os.makedirs(D, exist_ok=True); w = lambda n: open(f'{D}/{n}', 'w', encoding='utf-8')
    w('cards.json').write('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in cards) + '\n]\n')
    w('summaries.json').write(json.dumps(sums, ensure_ascii=False, indent=1)); w('meta.json').write(json.dumps(base, ensure_ascii=False, indent=1))
    H = [('id', 'ID у реєстрі'), ('category', 'Категорія'), ('title', 'Суть'), ('result', 'Результат'), ('court', 'Суд'), ('instance', 'Інстанція'), ('date', 'Дата'), ('case_number', 'Номер справи'),
         ('asked', 'Чого просив позивач'), ('result_note', 'Що вирішив суд'), ('decisive', 'Що вирішило справу'), ('evidence', 'Докази'), ('missing', 'Чого не вистачило'), ('force', 'Законна сила'),
         ('appeal', 'Оскарження'), ('later', 'Що було далі'), ('quote', 'Цитата'), ('registry_url', 'Посилання в реєстрі'), ('source_url', 'Файл відкритих даних'), ('checked', 'Звірено'), ('status', 'Позначка')]
    with open(f'{D}/cards.csv', 'w', encoding='utf-8-sig', newline='') as f:
        o = csv.writer(f); o.writerow([h for _, h in H])
        for c in cards:
            r = dict(c, category=CAT[c['category']], result=RES[c['result']], instance=INSN[c['instance']], evidence='; '.join(c['evidence'])); o.writerow([r[k] or '' for k, _ in H])
    t = collections.Counter((c['category'], c['result']) for c in cards); row = lambda n, v: print(f'{n:<48}' + ''.join(f'{x:>15}' for x in v))
    row('Категорія', ['Усього', *RES.values()])
    for k in CAT: row(CAT[k], [sum(t[k, r] for r in RES), *[t[k, r] for r in RES]])
    row('Разом', [len(cards), *[sum(t[k, r] for k in CAT) for r in RES]])
    print('Інстанції:', dict(collections.Counter(INSN[c['instance']] for c in cards)), '| судів:', len({c['court'] for c in cards})); print(*(['Не увійшло:'] + skipped if skipped else []), sep='\n  ')


if __name__ == '__main__': main()
