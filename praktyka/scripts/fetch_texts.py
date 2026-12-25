#!/usr/bin/env python3
"""Завантажує тексти рішень із сервера відкритих даних у cache/texts/<id>.txt (не більше 3 запитів одночасно).

  fetch_texts.py            тексти всіх карток з data/index.tsv
  fetch_texts.py --new [N]  N найновіших кандидатів (типово 600: спершу Верховний Суд, далі апеляція рівномірно за датою)
"""
import os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from common import CACHE, load_index, rtf_to_text
HOST = 'https://od.reyestr.court.gov.ua/files/'


def one(x):
    i, path = x; f = f'{CACHE}/texts/{i}.txt'
    if os.path.exists(f): return 'є'
    if not path: return 'немає посилання: ' + i
    for t in range(3):
        try:
            with urllib.request.urlopen(HOST + path, timeout=60) as r: open(f, 'w', encoding='utf-8').write(rtf_to_text(r.read()))
            time.sleep(.15); return 'ok'
        except Exception as e: err = e; time.sleep(5 * (t + 1))
    return f'помилка {i}: {err}'


def main():
    os.makedirs(f'{CACHE}/texts', exist_ok=True)
    if '--new' in sys.argv:
        n = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 600
        c = [l.rstrip('\n').split('\t') for l in open(f'{CACHE}/candidates.tsv', encoding='utf-8')]; c.sort(key=lambda r: r[2], reverse=True)
        sc = [r for r in c if r[3].startswith('99')]; ap = [r for r in c if r[3].startswith('48')]; k = max(1, len(ap) / max(1, n - len(sc)))
        todo = [(r[0], r[4]) for r in sc + [ap[int(j * k)] for j in range(int(len(ap) / k))]]
    else: todo = [(v['id'], v['path']) for v in load_index().values()]
    with ThreadPoolExecutor(3) as p: res = list(p.map(one, todo))
    print('Усього', len(res), '| нових', res.count('ok'), '| вже були', res.count('є')); print(*[r for r in res if r not in ('ok', 'є')], sep='\n')


if __name__ == '__main__': main()
