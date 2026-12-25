---
name: publish
description: Викласти зміни порталу на публічний сайт. Лише за командою автора.
disable-model-invocation: true
---
1. `python3 praktyka/scripts/check.py`, `python3 praktyka/scripts/build.py` і `python3 -m unittest discover -s praktyka/tests` мають пройти. Не пройшли: зупинись.
2. Покажи автору, що зміниться на сайті. Пуш у `main` одразу робить це публічним, тому потрібне його пряме «Так».
3. Перед пушем `git fetch` і `git rebase origin/main`: «Орієнтир» правлять і з інших сесій.
4. Після пушу відкрий https://bs2030.github.io/oriyentyr-ua/praktyka/ і перевір головну, каталог, одну картку й методику.
