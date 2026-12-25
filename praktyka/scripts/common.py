"""Спільне: шляхи, коди, перетворення RTF у текст, нормалізація."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'cache')
DATA = os.path.join(ROOT, 'data')
SITE = os.path.join(os.path.dirname(ROOT), 'docs', 'praktyka')
RES = {'zadovoleno': 'Задоволено', 'chastkovo': 'Частково', 'vidmovleno': 'Відмовлено', 'novyi': 'Новий розгляд'}
# Порядок важливий: рішення з двох тем лишається в першій
CAT = {'vlk': 'Оскарження висновку ВЛК', 'rozshuk': 'Розшук ТЦК', 'tck': 'Дії та бездіяльність ТЦК, повістки', 'vidstr': 'Відстрочка',
       'bron': 'Бронювання', 'zatr': 'Затримання і доставлення до ТЦК', 'mob': 'Оскарження мобілізації та звільнення зі служби', 'shtr': 'Штрафи за порушення військового обліку'}
INS = {'1': 'SC', '2': 'AP', '3': 'FI'}
INSN = {'SC': 'Верховний Суд', 'AP': 'Апеляція', 'FI': 'Перша інстанція'}
FORMS = {'1': 'Вирок', '2': 'Постанова', '3': 'Рішення', '4': 'Судовий наказ', '5': 'Ухвала', '6': 'Окрема ухвала', '7': 'Додаткове рішення', '10': 'Окрема думка'}
MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня']
SKIP = {'fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'generator', 'themedata', 'colorschememapping',
        'latentstyles', 'datastore', 'listtable', 'listoverridetable', 'rsidtbl', 'xmlnstbl'}
_CW = re.compile(r'\\([a-zA-Z]+)(-?\d+)? ?')
_SYM = {'emdash': '—', 'endash': '–', 'lquote': '‘', 'rquote': '’', 'ldblquote': '“', 'rdblquote': '”'}


def rtf_to_text(raw: bytes) -> str:
    s, out, i, stack, skip, uc = raw.decode('latin-1'), [], 0, [], False, 1
    cp = lambda b: bytes([b]).decode('cp1251', 'replace')
    n = len(s)
    while i < n:
        c = s[i]
        if c == '{': stack.append((skip, uc)); i += 1; continue
        if c == '}':
            if stack: skip, uc = stack.pop()
            i += 1; continue
        if c == '\\':
            d = s[i + 1] if i + 1 < n else ''
            if d == "'":
                if not skip: out.append(cp(int(s[i + 2:i + 4], 16)))
                i += 4; continue
            if d == '*': skip = True; i += 2; continue
            if d in '~_-\\{}\r\n' and d:
                if not skip: out.append({'~': ' ', '_': '-', '-': '', '\r': '\n', '\n': '\n'}.get(d, d))
                i += 2; continue
            m = _CW.match(s, i)
            if not m: i += 1; continue
            i = m.end(); w, v = m.group(1), m.group(2)
            if w in SKIP: skip = True; continue
            if w == 'bin' and v: i += int(v); continue
            if w == 'uc': uc = int(v or 1); continue
            if skip: continue
            if w == 'u' and v:
                out.append(chr(int(v) % 65536)); k = uc
                while k > 0: i += 4 if s[i:i + 2] == "\\'" else 1; k -= 1
            elif w in ('par', 'line', 'row', 'sect', 'page'): out.append('\n')
            elif w in ('tab', 'cell'): out.append(' ')
            elif w in _SYM: out.append(_SYM[w])
            continue
        if c in '\r\n': i += 1; continue
        if not skip: out.append(c if ord(c) < 128 else cp(ord(c)))
        i += 1
    t = ''.join(out).replace('\x00', '')
    t = re.sub(r'[ \t\xa0]+', ' ', t); t = re.sub(r' ?\n ?', '\n', t)
    return re.sub(r'\n{2,}', '\n', t).strip()


def norm(s: str) -> str:
    """Для порівняння цитат: однакові апострофи, лапки й пробіли."""
    s = re.sub(r"[`'ʼ‘’]", '’', s); s = re.sub(r'[“”„«»"]', '"', s)
    return re.sub(r'\s+', ' ', s).strip()


def date_forms(iso: str):
    y, m, d = iso.split('-')
    return [f'{int(d)} {MONTHS[int(m) - 1]} {y}', f'{d} {MONTHS[int(m) - 1]} {y}', f'{d}.{m}.{y}', f'{d}.{m}.{y[2:]}']


_OP = re.compile(r'(?:П\s*О\s*С\s*Т\s*А\s*Н\s*О\s*В\s*И\s*(?:В|Л\s*А|Л\s*И|Л)|В\s*И\s*Р\s*І\s*Ш\s*И\s*(?:В|Л\s*А|Л)|У\s*Х\s*В\s*А\s*Л\s*И\s*(?:В|Л\s*А|Л))\s*:?', re.I)


def operative(text: str) -> str:
    """Резолютивна частина: усе після останнього «ПОСТАНОВИВ / ВИРІШИВ / УХВАЛИВ»."""
    m = None
    for m in re.finditer(_OP.pattern + r'\s*\n', text, re.I): pass
    return text[m.start():] if m else text[-1200:]


def load_index():
    out = {}
    with open(os.path.join(DATA, 'index.tsv'), encoding='utf-8') as f:
        for l in f:
            p = l.rstrip('\n').split('\t')
            if len(p) >= 5: out[p[0]] = dict(id=p[0], cause=p[1], date=p[2], court=p[3], path=p[4])
    return out
