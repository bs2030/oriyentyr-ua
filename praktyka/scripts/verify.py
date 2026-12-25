#!/usr/bin/env python3
"""Звіряє картки з текстами рішень: номер справи, дата, цитата, результат проти резолютивної частини.

  verify.py [id ...]   без аргументів перевіряє всі картки. Код виходу 1, якщо щось не збіглося.
"""
import glob, json, os, re, sys
from common import CACHE, DATA, date_forms, load_index, norm, operative


def hint(op):
    """Груба підказка про результат. Лише для пошуку явних суперечностей, рішення лишається за людиною."""
    o = norm(op).lower()
    if re.search(r'направити[^.]{0,120}(новий|продовження) (судовий )?розгляд|для продовження розгляду', o): return {'novyi'}
    if re.search(r'(у|в) задоволенн?і (адміністративного )?позову[^.]{0,120}відмовити|позову? [^.]{0,40}відмовити повністю', o) and 'позов задовольнити частково' not in o: return {'vidmovleno', 'chastkovo'}
    if re.search(r'апеляційну скаргу особа_\d[^.]{0,80}залишити без задоволення', o): return {'vidmovleno', 'chastkovo'}
    return None


def main():
    idx, want, bad, n = load_index(), set(sys.argv[1:]), 0, 0
    for f in sorted(glob.glob(f'{DATA}/cards/*.json')):
        for c in json.load(open(f, encoding='utf-8'))['cards']:
            i = str(c['id'])
            if want and i not in want: continue
            n += 1; p = f'{CACHE}/texts/{i}.txt'; e = []
            if i not in idx: e.append('немає в data/index.tsv')
            elif not os.path.exists(p): e.append('немає тексту, запустіть fetch_texts.py')
            else:
                t = open(p, encoding='utf-8').read(); m = idx[i]; h = norm(t[:3000] + ' ' + t[-1500:])
                if re.sub(r'\s', '', m['cause']) not in re.sub(r'\s', '', t): e.append('номер справи не знайдено в тексті')
                if not any(x in h for x in date_forms(m['date'])): e.append('дату не знайдено в тексті')
                if norm(c['quote']) not in norm(t): e.append('цитати немає в тексті')
                g = hint(operative(t))
                if g and c['result'] not in g: e.append(f"результат {c['result']}, а резолютивна частина схожа на {'/'.join(g)}: перечитайте")
            if e: bad += 1; print(i, os.path.basename(f), '; '.join(e))
    print(f'Перевірено {n}, із зауваженнями {bad}'); sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
