#!/usr/bin/env python3
"""Набір ДСА -> кандидати на картки.

  fetch_index.py [--year 2026]     завантажити набір, оновити cache/candidates.tsv, показати вилучені рішення
  fetch_index.py --add ID ...      додати рядки рішень у data/index.tsv
  fetch_index.py --chains          оновити data/chains.json: інші рішення в тих самих справах
"""
import argparse, csv, io, json, os, sys, urllib.request, urllib.parse, zipfile
from common import CACHE, DATA, FORMS, load_index
API = 'https://data.gov.ua/api/3/action/package_search?rows=5&q=' 
# Категорії справ реєстру: військовий облік і мобілізація; звільнення з військової служби; охорона здоров'я; МСЕ
MAIN = {'13788', '13781', '40174', '40175'}
# Для Верховного Суду ще проходження служби, оборона й безпека
SC_EXTRA = {'13780', '40167'}
SC = {'9901', '9921', '9951'}


def dataset_url(year):
    q = urllib.parse.quote(f'title:"Єдиний державний реєстр судових рішень за {year} рік"')
    with urllib.request.urlopen(API + q, timeout=60) as r: res = json.load(r)['result']['results']
    for p in res:
        for x in p['resources']:
            if x['url'].endswith(f'edrsr_data_{year}.zip'): return x['url'], x.get('last_modified', '')
    sys.exit(f'Не знайшов набір за {year} рік на data.gov.ua')


def get_zip(year):
    os.makedirs(CACHE, exist_ok=True); url, mod = dataset_url(year); f = f'{CACHE}/edrsr_{year}_{mod[:10]}.zip'
    if not os.path.exists(f):
        print('Завантажую', url); urllib.request.urlretrieve(url, f + '.part'); os.rename(f + '.part', f)
    return f


def rows(zf):
    with zipfile.ZipFile(zf) as z, z.open('documents.csv') as f:
        yield from csv.DictReader(io.TextIOWrapper(f, 'utf-8'), delimiter='\t')


def short(r): return [r['doc_id'], r['cause_num'], r['adjudication_date'][:10], r['court_code'], r['doc_url'].split('/files/')[-1], r['category_code'], r['judgment_code']]


def main():
    a = argparse.ArgumentParser(); a.add_argument('--year', default='2026'); a.add_argument('--add', nargs='*'); a.add_argument('--chains', action='store_true'); a = a.parse_args()
    idx = load_index()
    if a.add:
        cand = {l.split('\t')[0]: l.rstrip('\n').split('\t') for l in open(f'{CACHE}/candidates.tsv', encoding='utf-8')}
        with open(f'{DATA}/index.tsv', 'a', encoding='utf-8') as o:
            for i in a.add:
                if i in idx: print(i, 'вже є')
                elif i not in cand: print(i, 'немає серед кандидатів')
                else: o.write('\t'.join(cand[i][:5]) + '\n'); print(i, 'додано')
        return
    f = get_zip(a.year)
    if a.chains:
        cs = {v['cause'] for v in idx.values()}; p = f'{DATA}/chains.json'; ch = json.load(open(p)) if os.path.exists(p) else {}
        courts = {k: v[0] for k, v in json.load(open(f'{DATA}/courts.json')).items()}
        for r in rows(f):
            if r['status'] == '1' and r['cause_num'] in cs and (r['judgment_code'] in '1237' or r['court_code'] in SC):
                l = ch.setdefault(r['cause_num'], [])
                if r['doc_id'] not in {x['id'] for x in l}: l.append({'id': r['doc_id'], 'date': r['adjudication_date'][:10], 'court': courts.get(r['court_code'], 'суд ' + r['court_code']), 'form': FORMS[r['judgment_code']]})
        for l in ch.values(): l.sort(key=lambda x: x['date'])
        json.dump(ch, open(p, 'w'), ensure_ascii=False, indent=1); print('Справ із рухом:', len(ch)); return
    n = 0; gone = []
    with open(f'{CACHE}/candidates.tsv', 'w', encoding='utf-8') as o:
        for r in rows(f):
            if r['status'] != '1':
                if r['doc_id'] in idx: gone.append(r['doc_id'])
                continue
            c = r['category_code']
            if r['judgment_code'] in '23' and (c in MAIN or (r['court_code'] in SC and c in SC_EXTRA)) and r['doc_id'] not in idx: o.write('\t'.join(short(r)) + '\n'); n += 1
    print('Кандидатів:', n); print('Вилучені з реєстру, прибрати картки:', ', '.join(gone) or 'немає')


if __name__ == '__main__': main()
