---
paths:
  - "praktyka/data/cards/**/*.json"
---
# Картка рішення
- Поля: `id`, `category`, `title` (до 90 знаків), `asked` (одне речення), `result`, `result_note`, `decisive`, `evidence` (1–5), `missing`, `force`, `appeal`, `quote` (60–350 знаків), `topic`.
- `result`: `zadovoleno`, `chastkovo`, `vidmovleno`, `novyi`. Закрите провадження без рішення по суті: `vidmovleno` з поясненням у `result_note`.
- `decisive` і `quote` передають позицію суду, який ухвалив саме це рішення, а не доводи сторони.
- `quote` копіюється з тексту символ у символ і підтверджує `decisive`.
- `force` і `appeal`: лише те, що прямо є в тексті, інакше «не встановлено».
- `missing`: чого забракло, якщо відмовили повністю або частково, інакше `null`.
- Пиши простими словами, без канцеляриту. Терміни пояснюй.
- Після правки: `python3 praktyka/scripts/check.py`, потім `python3 praktyka/scripts/build.py`.
