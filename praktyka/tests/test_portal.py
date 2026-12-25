import json, os, subprocess, sys, tempfile, unittest, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + '/scripts')
import common, verify


class Text(unittest.TestCase):
    def test_rtf(self):
        body = r"{\rtf1\ansi\ansicpg1251{\fonttbl{\f0 Times;}}{\*\generator X;}\pard \b " + ''.join("\\'%02x" % b for b in 'ПОСТАНОВА'.encode('cp1251')) + r"\b0\par \u1030? \'e2\'ee\'ed\~\'e0\emdash 1\{2\}\par}"
        self.assertEqual(common.rtf_to_text(body.encode('latin-1')), 'ПОСТАНОВА\nІ вон а—1{2}')

    def test_norm_and_dates(self):
        self.assertEqual(common.norm("обов`язок  «служби»"), common.norm("обов’язок \"служби\""))
        self.assertIn('9 грудня 2026', common.date_forms('2026-12-09')); self.assertIn('09.12.2026', common.date_forms('2026-12-09'))

    def test_operative(self):
        t = 'Суд ВСТАНОВИВ:\nтекст\nП О С Т А Н О В И В:\nАпеляційну скаргу ОСОБА_1 залишити без задоволення.'
        self.assertTrue(common.operative(t).startswith('П О С Т')); self.assertEqual(verify.hint(common.operative(t)), {'vidmovleno', 'chastkovo'})
        self.assertEqual(verify.hint('справу направити на новий розгляд до суду'), {'novyi'})


class Data(unittest.TestCase):
    def test_check_and_build(self):
        for s in ('check.py', 'build.py'):
            p = subprocess.run([sys.executable, f'{R}/scripts/{s}'], capture_output=True, text=True); self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        c = json.load(open(f'{common.SITE}/data/cards.json', encoding='utf-8')); self.assertEqual(len(c), len({x['id'] for x in c})); self.assertGreater(len(c), 80)
        s = json.load(open(f'{common.SITE}/data/summaries.json', encoding='utf-8')); ids = {x['id'] for x in c}
        for v in s.values():
            for f in ('works', 'fails', 'evidence', 'diverge'):
                for p in v[f]: self.assertTrue(p['cards'] and set(p['cards']) <= ids)

    def test_dataset_reader(self):
        import fetch_index
        h = 'doc_id\tcourt_code\tjudgment_code\tjustice_kind\tcategory_code\tcause_num\tadjudication_date\treceipt_date\tjudge\tdoc_url\tstatus\tdate_publ\n'
        l = '1\t4855\t2\t4\t13788\t"1/2/26"\t"2026-01-02 00:00:00+02"\t""\t"X"\t"http://od.reyestr.court.gov.ua/files/66/ab.rtf"\t1\t""\n'
        with tempfile.TemporaryDirectory() as d:
            with zipfile.ZipFile(d + '/x.zip', 'w') as z: z.writestr('documents.csv', h + l)
            r = [fetch_index.short(x) for x in fetch_index.rows(d + '/x.zip')]
        self.assertEqual(r, [['1', '1/2/26', '2026-01-02', '4855', '66/ab.rtf', '13788', '2']])


if __name__ == '__main__': unittest.main()
