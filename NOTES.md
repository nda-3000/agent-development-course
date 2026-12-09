# Notes

## Feature 1

### Prompt

Створи сторінку-каталог з картками картин. 
Дані бери з Cleveland Museum of Art . 
Документація API: https://openaccess-api.clevelandart.org. 
Стек: Vite + React і Tailwind CSS. 
Готово, коли сторінка завантажує дані з API і показує їх картками. На кожній картці є картинка і два-три поля, наприклад назва і рік. Поки дані завантажуються, видно індикатор. Якщо запит не вдався, з'являється повідомлення про помилку.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 1» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Painting catalog: Cleveland Museum of Art

##### Context

The repo has only NOTES.md. We need a page that loads paintings from the Cleveland Museum of Art Open Access API and shows them as cards. Each card has an image, title, artist and year. The page shows a loader while data loads and an error message if a request fails. A "Load more" button adds the next 24 cards.

Facts checked before the plan:
- `GET https://openaccess-api.clevelandart.org/api/artworks/?type=Painting&has_image=1&limit=24&skip=0&fields=id,title,creation_date,creators,images` returns `{ info: { total }, data: [...] }`. Total now: 3964.
- The API sends `access-control-allow-origin: *`. The browser can call it directly. No proxy is needed.
- Image: `images.web.url`. Year: `creation_date` (a string, for example "c. 1765"). Artist: `creators[0].description`, for example "John Singleton Copley (American, ... 1738–1815)".
- Node 24.22.1, npm 11.19.1.

Decisions from your answers: project in the repo root, TypeScript, UI text in Ukrainian, Load more, no automated tests, browser check with Playwright via npx.

##### Steps

###### 1. Update NOTES.md

Add the section "Feature 1" with the subsections Prompt, Plan changes and Plan, as you asked. Do this before any code.

###### 2. Scaffold the project

1. Run `npm create vite@latest` with the `react-ts` template in a scratchpad folder. The repo root is not empty, and the generator could offer to delete files there.
2. Copy the generated files to the repo root. Do not copy the template README.md.
3. Run `npm install`.
4. Add Tailwind CSS v4 with its Vite plugin: `npm install tailwindcss @tailwindcss/vite`. Check the installed version and the official Tailwind docs for Vite before setup.
5. Add the plugin in `vite.config.ts`. Replace the template CSS in `src/index.css` with `@import "tailwindcss";`. Delete `src/App.css` and the template assets that the app no longer uses.

###### 3. Write the code

- `src/api.ts`
  - Types `Artwork` (id, title, creation_date, creators, images.web.url) and `ArtworksResponse`.
  - `fetchPaintings(skip: number, signal?: AbortSignal)`. It calls the URL above. It throws an error if `response.ok` is false.
  - `getArtistName(artwork)`: the text of `creators[0].description` before " (". If there is no creator, return `null`.
- `src/components/ArtworkCard.tsx`
  - Image with `loading="lazy"`, `alt` = title, fixed aspect ratio, `object-cover`.
  - Title, artist ("Невідомий автор" if missing), year ("Дата невідома" if missing).
- `src/App.tsx`
  - State: `artworks`, `total`, `status` (`loading` | `success` | `error`), `isLoadingMore`, `loadMoreError`.
  - First load in `useEffect` with `AbortController`, so React StrictMode does not send a duplicate visible request.
  - Heading "Каталог картин" and source line "Дані: Cleveland Museum of Art Open Access".
  - First load: spinner (Tailwind `animate-spin`) with the text "Завантаження…".
  - First-load error: message "Не вдалося завантажити картини." with error details and a button "Спробувати ще раз".
  - Grid of cards: 1 column on mobile, up to 4 on wide screens.
  - Button "Завантажити ще": shows a spinner while it loads and is disabled. It is hidden when `artworks.length >= total`.
  - Load-more error: the cards stay, a message appears under the grid, and the button can retry.

###### 4. Check

1. `npm run build` (includes `tsc`) and `npm run lint` must pass.
2. Start `npm run dev` in the background.
3. In the scratchpad, install `playwright` and Chromium (not in the project's package.json). Write a script that:
   - opens the page and takes a screenshot while the loader is visible (API response delayed with `page.route`);
   - waits for the cards, counts them (expect 24), checks that each card has an image, title and year, takes a screenshot;
   - clicks "Завантажити ще" and checks 48 cards;
   - opens the page with the API request aborted by `page.route`, checks the error message, takes a screenshot;
   - collects all console messages of type error and warning, and failed requests.
4. Look at the screenshots myself.

##### Report

What I checked, what I saw (with screenshots), what I did not check (for example real slow networks, Safari and Firefox, screen readers), and the full text of any console errors.

##### Files

New: `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/api.ts`, `src/components/ArtworkCard.tsx`, `public/` (Vite template).
Changed: `NOTES.md`.
No commit until you ask.

### Code review

/code-review знайшов 7 проблем: 4 важливі (🔴 Important) і 3 дрібні (🟡 Nit). Щодо всіх знахідок ви вирішили: «виправ всі».

1. 🔴 `src/App.tsx`: «Завантажити ще» може показати ту саму картину двічі, і React попередить про однакові ключі. Причина: наступна сторінка береться за зсувом, а сортування в запиті не задане. Рішення: виправити. Я додав відсів дублікатів за `id` і рахую зсув за записами, які повернув API. Явне сортування не додав: параметр `orderby` в API з будь-яким значенням повертає 0 записів, а `sort=id` API ігнорує.
2. 🔴 `src/App.tsx`: кнопка «Завантажити ще» може лишатися на екрані й нічого не додавати, бо `hasMore` залежить лише від `info.total`. Рішення: виправити. Тепер кнопка ховається, якщо сторінка повернула менше ніж 24 записи або порожній список.
3. 🔴 `src/App.tsx`: запит «Завантажити ще» ніколи не скасовується, і його відповідь може додатися до застарілого списку. Рішення: виправити. Я додав `AbortController` у `useRef` і скасовую запит при демонтуванні та в `retry`.
4. 🔴 `src/api.ts`: відповідь 200 з неочікуваним тілом ламає рендер замість повідомлення про помилку. Рішення: виправити. Тепер код перевіряє `info.total`, `data` та `id` і `title` кожного елемента, а також ловить відповідь, яка не є JSON.
5. 🟡 `src/components/ArtworkCard.tsx`: картка без `images.web` показує порожній сірий блок. Рішення: виправити. Тепер на ній видно напис «Зображення відсутнє».
6. 🟡 `src/App.tsx`: в українському інтерфейсі видно англійські помилки браузера, наприклад «Failed to fetch». Рішення: виправити. Помилки мережі, HTTP і формату тепер мають українські тексти.
7. 🟡 `NOTES.md`: план у NOTES.md називає `eslint.config.js` і ESLint, а проєкт використовує oxlint. Рішення: виправити так, як радило рев'ю. Перехід на oxlint я назвав як своє рішення у звіті. Затверджений план у NOTES.md не змінено.

### After review

- Виправити всі 7 знахідок /code-review («виправ всі»).

### Browser check

Усі перевірки зроблено в headless Chromium через Playwright. Перший прохід ішов на dev-сервері, другий (після рев'ю) — на production-збірці (`vite preview`). Слова «підмінений» і «обірваний» означають, що відповідь API я замінив або обірвав через `page.route`.

Перший прохід, до рев'ю:
- Відкрив сторінку із затримкою відповіді API 1,5 с — побачив спінер і текст «Завантаження…».
- Дочекався відповіді — спінер зник, з'явилися 24 картки з картинкою, назвою, автором і роком (перша: «Nathaniel Hurd», John Singleton Copley, c. 1765).
- Переглянув скриншот карток — картинки мали різну висоту. Після виправлення повторив прохід — висота однакова.
- Перевірив картинки першого ряду — усі чотири завантажилися.
- Натиснув «Завантажити ще» — кнопка стала неактивною, на ній з'явилися спінер і текст «Завантаження…», потім карток стало 48, усі назви різні.
- Прокрутив сторінку донизу — завантажилися всі 48 картинок із 48.
- Змінив ширину вікна на 390 px — картки стали в одну колонку.
- Відкрив сторінку з обірваним першим запитом — побачив «Не вдалося завантажити картини.», «Failed to fetch» і кнопку «Спробувати ще раз», карток немає.
- Натиснув «Спробувати ще раз» без обриву запиту — з'явилися 24 картки.
- Відкрив сторінку з підміненою відповіддю HTTP 500 — побачив помилку з текстом «HTTP 500 Internal Server Error».
- Обірвав запит наступної сторінки і натиснув «Завантажити ще» — 24 картки лишилися, під ними з'явилося «Не вдалося завантажити наступні картини. Failed to fetch», кнопка лишилася активною.
- Консоль у звичайному сценарії — помилок і попереджень немає. У сценаріях із навмисним обривом або відповіддю 500 є лише `Failed to load resource`.

Другий прохід, після рев'ю:
- Повторив усі перевірки першого проходу на справжньому API — усе пройшло. Тексти помилок тепер українські: «Немає з'єднання з сервером. Перевірте інтернет і спробуйте ще раз.» і «Сервер відповів помилкою (код 500).»
- Підмінив другу сторінку так, щоб 12 записів повторювали першу, і двічі натиснув «Завантажити ще» — побачив 36, потім 60 карток без повторів. Запити йшли з `skip` 0, 24, 48. Попереджень React про однакові ключі немає.
- Підмінив другу сторінку на 10 записів (`total` = 1000) і натиснув «Завантажити ще» — з'явилося 34 картки, кнопка зникла.
- Підмінив другу сторінку на порожній список і натиснув «Завантажити ще» — лишилося 24 картки, кнопка зникла, нових запитів не було.
- Відкрив сторінку з першою сторінкою на 5 записів — кнопки «Завантажити ще» немає.
- Відкрив сторінку з 4 видами некоректної відповіді 200 (`{"error": ...}`, без `data`, елемент без `id`, HTML замість JSON) — щоразу побачив «Не вдалося завантажити картини.» і «Сервер повернув дані в неочікуваному форматі.», сторінка не впала.
- Відкрив сторінку з карткою без `images.web` — на картці напис «Зображення відсутнє», елемента `img` немає.
- Відкрив сторінку з обірваним першим запитом і натиснув «Спробувати ще раз» — з'явилися 24 картки.
- Консоль — помилок сторінки немає. Є лише `Failed to load resource` у сценаріях із навмисним обривом або відповіддю 500.

## Feature 2

### Prompt

Додай над каталогом поле пошуку за ключовими словами.
Коли нічого не знайдено, сторінка показує повідомлення про це.
Готово, коли після введення запиту лишаються тільки картки, які йому відповідають. Коли нічого не знайдено, з'являється повідомлення про це..
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 2» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Keyword search for the painting catalog

##### Context

The catalog shows paintings from the Cleveland Museum of Art API, 24 per page, with "Завантажити ще". We need a search field above the catalog. After the user types a query, only matching cards stay. When nothing matches, the page shows a message.

Facts checked before the plan:
- The API supports `q`, and it works together with `type=Painting&has_image=1`. `q=portrait` → total 313. `q=copley` → total 3 (all by John Singleton Copley). `q=zzqxw` → total 0, `data: []`.
- The server decides which fields `q` matches (title, artist, description and others). A found card may not show the keyword in its visible title or artist.
- Vite 8.4.2 is installed. Vitest 5.1.2 supports Vite `^8.0.0`. @testing-library/react 16.3.3 supports React 19.

Decisions from your answers: search through the API across all paintings; search while typing with a 400 ms delay; sync the query with `?q=` in the address; add automated tests with Vitest + Testing Library; browser check with Playwright from the scratchpad, as in Feature 1.

##### Steps

###### 1. Update NOTES.md

Add the section "Feature 2" with the subsections Prompt, Plan changes and Plan, as you asked. Do this before any code.

###### 2. API: `src/api.ts`

- `fetchPaintings(skip, query, signal?)`: add the `q` parameter when `query.trim()` is not empty. Otherwise the request stays as now.

###### 3. Page: `src/App.tsx`

- State `query` (the input value). Its initial value comes from `?q=` in `window.location.search`.
- State `searchQuery`: the trimmed query, updated 400 ms after the last keystroke (`setTimeout` in `useEffect`, cleared on change). On first render it equals the initial query, so the first request has no delay.
- The existing first-load effect depends on `[reloadKey, searchQuery]`. At its start it aborts an in-flight "load more" request and resets `artworks`, `total`, `nextSkip`, `lastPageFull`, `isLoadingMore`, `loadMoreError`, `error`, and sets `status` to `loading`. It then calls `fetchPaintings(0, searchQuery, signal)`. The existing `AbortController` drops stale responses when the query changes fast.
- `retry` keeps its behavior but uses the same reset (no duplicated reset code).
- `loadMore` passes `searchQuery`, so "Завантажити ще" works for search results.
- URL sync: when `searchQuery` changes, `history.replaceState` writes `?q=<query>`, or removes `q` when the query is empty. `replaceState`, so typing does not add history entries.
- Search field between the header and the catalog: `<input type="search">` with a visible label "Пошук", placeholder "Назва, автор, ключове слово…". It stays visible while loading and on errors.
- Empty result: if the query is not empty, show "За запитом «<query>» нічого не знайдено." Otherwise keep the existing "Картин не знайдено."
- UI text in Ukrainian, as in the existing UI.

###### 4. Automated tests

New devDependencies (you chose them): `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`. Before setup I check the installed versions and the official Vitest docs for the config syntax.

- `vite.config.ts`: add `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }`.
- `src/test/setup.ts`: imports `@testing-library/jest-dom/vitest` and runs `cleanup` after each test.
- `package.json`: script `"test": "vitest run"`.
- `src/App.test.tsx`, with `fetch` replaced by `vi.stubGlobal`. The fake API returns cards that depend on `q`:
  1. Without a query, the page requests no `q` and shows all fake cards.
  2. Typing "copley" sends a request with `q=copley`, and only the matching cards stay.
  3. A query with no results shows "За запитом «…» нічого не знайдено." and no cards.
  4. Clearing the field shows all cards again, and `q` disappears from the address.
  5. Opening the page with `?q=copley` fills the field and sends the first request with `q=copley`.
  6. Typing updates `?q=` in the address.
- `src/api.test.ts`: `fetchPaintings` adds `q` for a query and omits it for an empty or whitespace-only query.

###### 5. Check

1. `npm test`, `npm run build` (includes `tsc`) and `npm run lint` must pass.
2. Start `npm run dev` in the background.
3. Playwright script in the scratchpad (not in package.json), real API:
   - open the page, see 24 cards and the search field above them;
   - type "copley", wait, see only 3 cards, all by Copley; the address has `?q=copley`; screenshot;
   - type "zzqxw", see the "nothing found" message and no cards; screenshot;
   - clear the field, see 24 cards again, `q` gone from the address;
   - type "portrait", click "Завантажити ще", see 48 cards;
   - open `/?q=copley` directly, see the field filled and 3 cards;
   - collect console errors and warnings, and failed requests.
4. Look at the screenshots myself.

##### Report

Results of the checks, what I saw (with screenshots), what I did not check (for example Safari and Firefox, slow networks, screen readers), the full text of any console errors, and decisions I made.

##### Files

Changed: `NOTES.md`, `src/api.ts`, `src/App.tsx`, `vite.config.ts`, `package.json`, `package-lock.json`.
New: `src/test/setup.ts`, `src/App.test.tsx`, `src/api.test.ts`.
No commit until you ask.

### Partial search

#### Prompt

copley works, but copl - does not. 
allow for partial search

#### Причина

API шукає лише цілі слова. Перевірив: `q=copl`, `q=copl*`, `title=nath` і `artists=copl` повертають 0 записів, а `q=copley` повертає 3.

#### Рішення

Ви обрали варіант «Індекс у браузері + API»:
- Після відкриття сторінки у фоні завантажується список усіх 3964 картин: 4 запити по 1000 записів, ~4 МБ (≈1 МБ стиснуто).
- Частковий збіг шукає в назві, авторі й даті, без урахування регістру. Кожне слово запиту має бути частиною цих полів.
- До часткових збігів додаються збіги API за цілими словами в інших полях, наприклад в описі.
- Поки список вантажиться, пошук працює через API лише за цілими словами. Під полем видно підказку. Якщо список не завантажився, підказка повідомляє про помилку.
- Коли список готовий, «Завантажити ще» показує наступні 24 результати без нових запитів.

#### Зміни

- `src/api.ts`: нові `fetchAllPaintings` і `fetchMatchingIds`, спільна функція `requestPage`. Поведінка `fetchPaintings` не змінилася.
- `src/search.ts`: нова функція `matchesQuery`.
- `src/App.tsx`: пошук по списку, локальне «Завантажити ще», підказка під полем.
- Тести: оновлено `src/App.test.tsx` і `src/api.test.ts`, додано `src/search.test.ts`.

#### Перевірки

- `npm test`: 25 тестів із 25 пройшли. Тест «finds paintings by part of a word» падає, якщо тимчасово повернути пошук лише цілих слів.
- `npm run build`: збірка пройшла без помилок.
- `npm run lint`: без попереджень.

#### Browser check

Headless Chromium через Playwright, справжній API, dev-сервер.
- Перша сторінка з'явилася за 264 мс, під полем була підказка. Список усіх картин завантажився за 1,8 с, і підказка зникла.
- «copl» — 3 картки, усі від John Singleton Copley, усі картинки завантажилися.
- «NATH cop» — 1 картка, «Nathaniel Hurd».
- «portr» — 24 картки, у назві кожної є «portr». Після «Завантажити ще» карток стало 48.
- «mone» — 5 карток, усі від Claude Monet.
- «zzqxw» — «За запитом «zzqxw» нічого не знайдено.», карток немає.
- Очистив поле — знову 24 картки, `q` зникло з адреси.
- Консоль — помилок і попереджень немає. Два запити мають `ERR_ABORTED` через повторний запуск ефектів у dev-режимі StrictMode.

Не перевірено:
- Повільне завантаження списку. Через curl запити займали від 7 до 33 с на сторінку, причина невідома.
- Пошук до готовності списку в браузері. Цей режим покривають лише автотести.
- Safari, Firefox, мобільні пристрої, production-збірка в браузері, екранні читачі.

### Code review

/code-review знайшов 8 проблем: 4 важливі (🔴 Important) і 4 дрібні (🟡 Nit). Щодо всіх знахідок ви вирішили: «fix all».

1. 🔴 `src/App.tsx`: коли запит `id` до API не вдається, сторінка показує помилку, хоча індекс уже знайшов збіги. Рішення: виправити. Тепер сторінка показує збіги з індексу і напис «Не вдалося перевірити описи картин. Показано лише збіги в назві, авторі й даті.».
2. 🔴 `src/App.tsx`: результати з індексу чекають на запит `id` до API, і весь цей час видно спінер. Рішення: виправити. Тепер збіги з індексу з'являються одразу, а збіги API додаються, коли запит завершиться.
3. 🔴 `src/App.tsx`: якщо API поєднує слова через OR, запит із кількох слів може дати картки, які відповідають лише одному слову. Рішення: перевірити. API поєднує слова через AND: `monet` дає 12, `water` дає 199, `monet water` дає 3. Код не змінювався. Я додав коментар до `mergeResults` і тест.
4. 🔴 `src/App.tsx`: коли індекс завантажується посеред пошуку, вже завантажені картки замінюються. Їх стає 24, і порядок змінюється. Рішення: виправити. Тепер картки зі сторінок API, які вже на екрані, лишаються першими в тому ж порядку, і їхня кількість не зменшується.
5. 🟡 `src/App.tsx`: відповідь «Завантажити ще» може прийти після перемикання на індекс і змішати стан. Рішення: виправити. Тепер такий запит скасовується, коли приходять збіги API.
6. 🟡 `src/App.tsx`: якщо індекс не завантажився, повторної спроби немає до перезавантаження сторінки. Рішення: виправити. У підказці з'явилася кнопка «Завантажити список ще раз». Кнопка «Спробувати ще раз» теж перезавантажує індекс після помилки.
7. 🟡 `src/api.ts`: коли одна сторінка bulk-завантаження падає, решта запитів продовжує завантаження. Рішення: виправити. Тепер решта запитів скасовується.
8. 🟡 `src/App.tsx`: з індексом результати йдуть у порядку індексу, а без індексу — у порядку API. Рішення: виправити. Тепер порядок такий: спершу картки, які вже на екрані зі сторінок API, потім збіги API в порядку API, потім збіги з індексу.

### After review

- Виправити всі 8 знахідок /code-review («fix all»).

### Browser check

Усі перевірки зроблено в headless Chromium через Playwright на dev-сервері і справжньому API. Слова «підмінив» і «затримав» означають, що відповідь API я змінив або притримав через `page.route`. Перевірку часткового пошуку описано в підрозділі «Partial search».

Перший прохід, до часткового пошуку:
- Відкрив сторінку — побачив 24 картки, над ними поле «Пошук» з підказкою «Назва, автор, ключове слово…».
- Ввів «copley» — лишилися 3 картки («Nathaniel Hurd», «Catherine Greene», «Anna Dummer Powell»), усі від John Singleton Copley. В адресі з'явилося `?q=copley`.
- Дочекався картинок на `/?q=copley` — усі 3 завантажилися.
- Ввів «zzqxw» — побачив «За запитом «zzqxw» нічого не знайдено.», карток немає.
- Очистив поле — знову 24 картки, `q` зникло з адреси.
- Ввів «portrait» і натиснув «Завантажити ще» — стало 48 карток.
- Відкрив `/?q=copley` — поле заповнене «copley», видно 3 картки.
- Перезавантажив сторінку — запит «copley» лишився, видно 3 картки.
- Консоль — помилок і попереджень немає. Деякі запити мають `ERR_ABORTED` через повторний запуск ефектів у StrictMode і очищення карток під час нового пошуку.

Після рев'ю:
- Ввів «portr» — картки з'явилися за 437 мс разом із затримкою пошуку 400 мс, без спінера. Видно 24 картки, у назві кожної є «portr».
- Натиснув «Завантажити ще» — стало 48 карток.
- Ввів «monet water» — побачив 3 картки: дві від Claude Monet і одну від Charles François Daubigny.
- Підмінив запит `id` на відповідь 500 і ввів «copl» — побачив 3 картки Copley і напис «Не вдалося перевірити описи картин. Показано лише збіги в назві, авторі й даті.». Помилки сторінки немає.
- Затримав індекс, відкрив `/?q=portrait`, натиснув «Завантажити ще», потім відпустив індекс — у першій спробі порядок змінився з 24-ї картки. Після виправлення повторив — 48 карток лишилися в тому ж порядку.
- Підмінив індекс на відповідь 500 — під полем побачив червону підказку з кнопкою «Завантажити список ще раз».
- Прибрав підміну, натиснув «Завантажити список ще раз» і ввів «copl» — підказка зникла, видно 3 картки Copley.
- Консоль — помилок і попереджень немає, крім `Failed to load resource` у сценаріях із навмисною відповіддю 500.

## Feature 3

### Prompt

Додай перемикач світлої і темної теми.
Вибрана тема зберігається після перезавантаження сторінки.
Готово, коли на сторінці є перемикач світлої і темної теми. Вибрана тема лишається після перезавантаження.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 3» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Light and dark theme toggle

##### Context

The catalog has only a light look now (`bg-stone-50`, `text-stone-900`, white cards). We need a toggle for a light and a dark theme. The chosen theme must stay after a page reload.

Decisions from your answers:
- With nothing saved, the theme follows the system (`prefers-color-scheme`). After the first click the choice is saved and no longer follows the system.
- Two states: light and dark.
- An icon button (sun/moon) to the right of the heading "Каталог картин".

Facts checked before the plan:
- Tailwind 4 (`@tailwindcss/vite`), `src/index.css` has only `@import "tailwindcss"`. By default the `dark:` variant follows `prefers-color-scheme`, so a manual toggle needs a class-based variant. Before the change I check the installed Tailwind version and its official docs for the exact syntax (expected: `@custom-variant dark (&:where(.dark, .dark *));`).
- Colors are hard-coded in `src/App.tsx` and `src/components/ArtworkCard.tsx`. There is no theme code yet.
- jsdom has no `window.matchMedia`, so the code must work without it.

##### Steps

###### 1. Update NOTES.md

Add the section "Feature 3" with the subsections Prompt, Plan changes and Plan, as you asked. Do this before any code.

###### 2. Theme logic: new `src/theme.ts`

- `type Theme = 'light' | 'dark'`, storage key `'theme'` in `localStorage`.
- `getInitialTheme()`: the saved value if it is `'light'` or `'dark'`; otherwise `matchMedia('(prefers-color-scheme: dark)')` if it exists; otherwise `'light'`. Wrap `localStorage` access in `try/catch` (it can throw in private mode).
- `applyTheme(theme)`: toggles the class `dark` on `document.documentElement` and sets `style.colorScheme` (so native controls such as the search field and scrollbars match).
- `saveTheme(theme)`: writes to `localStorage`, errors ignored.

###### 3. No flash on load: `index.html`

A small inline script in `<head>` does the same as `getInitialTheme` + `applyTheme` before React loads. Without it, a dark page shows white for a moment on reload.

###### 4. CSS: `src/index.css`

Add the class-based `dark` custom variant (syntax checked in the docs).

###### 5. Toggle: new `src/components/ThemeToggle.tsx`

- State from `getInitialTheme()`. On click: switch, `applyTheme`, `saveTheme`.
- `<button type="button">` with an inline SVG icon (moon in light theme, sun in dark theme). No new dependency.
- `aria-label` in Ukrainian, as the existing UI: "Увімкнути темну тему" / "Увімкнути світлу тему". `aria-pressed` is not used, because the label already says the action.

###### 6. Dark styles

- `src/App.tsx`: the header becomes a flex row with the heading block on the left and `<ThemeToggle />` on the right. Add `dark:` classes to the page background and text, the link, the search label and field, the hints, the spinner, the error box, the "nothing found" text and the "Завантажити ще" button.
- `src/components/ArtworkCard.tsx`: `dark:` classes for the card background, ring, image placeholder and texts.
- Palette: `stone-950`/`stone-900` backgrounds, `stone-100`/`stone-400` texts, red shades for errors that stay readable on dark.
- No other logic in `App.tsx` changes.

###### 7. Automated tests: new `src/theme.test.tsx`

1. With nothing saved and no `matchMedia`, the page is light, the button says "Увімкнути темну тему".
2. With a stubbed `matchMedia` that prefers dark, the page starts dark.
3. Click → `<html>` gets the class `dark`, `localStorage.theme === 'dark'`, the label changes. Second click → back to light, saved `'light'`.
4. A saved `'dark'` wins over a system preference for light (simulates a reload).
5. An invalid saved value is ignored.
`localStorage` and the `dark` class are cleared after each test (in the test file).

###### 8. Check

1. `npm test`, `npm run build` and `npm run lint` must pass.
2. Start `npm run dev` in the background.
3. Playwright script in the scratchpad (not in package.json), as before:
   - open the page with `colorScheme: 'light'`: light page, toggle visible next to the heading; screenshot;
   - click the toggle: page dark, `<html class="dark">`, `localStorage.theme = 'dark'`; screenshot;
   - reload: still dark; screenshot;
   - click again, reload: light stays;
   - new context with `colorScheme: 'dark'` and empty storage: page starts dark;
   - check the loading state and a search with no results in the dark theme (screenshots);
   - collect console errors and warnings.
4. Look at the screenshots myself.

##### Report

Results of the checks, what I saw (with screenshots), what I did not check (for example Safari and Firefox, contrast measured with tools, screen readers), the full text of any console errors, and decisions I made.

##### Files

Changed: `NOTES.md`, `index.html`, `src/index.css`, `src/App.tsx`, `src/components/ArtworkCard.tsx`.
New: `src/theme.ts`, `src/components/ThemeToggle.tsx`, `src/theme.test.tsx`.
No new dependencies. No commit until you ask.

### Code review

/code-review знайшов 6 проблем: 1 важливу (🔴 Important), 1 давню (🟣 Pre-existing) і 4 дрібні (🟡 Nit). Щодо всіх знахідок ви вирішили: «fix all».

1. 🔴 `src/App.tsx`: у темній темі спінер у кнопці «Завантажити ще» не видно: світла дуга на світлій кнопці. Рішення: виправити. Спінер у кнопці тепер має власні кольори: біла дуга на темній кнопці, темна дуга на світлій кнопці.
2. 🟣 `src/App.tsx`: у світлій темі спінер у кнопці «Завантажити ще» теж ледь видно: темна дуга на темній кнопці. Рішення: виправити тим самим зміненням, що й пункт 1.
3. 🟡 `src/components/ThemeToggle.tsx`: якщо користувач ще не вибрав тему, сторінка не реагує, коли змінюється тема системи. Рішення: виправити. Тепер перемикач слухає зміни `prefers-color-scheme`. Після вибору користувача тема системи вже не впливає.
4. 🟡 `src/components/ThemeToggle.tsx`: інші відкриті вкладки не оновлюються після перемикання. Рішення: виправити. Тепер перемикач слухає подію `storage` і бере тему, вибрану в іншій вкладці.
5. 🟡 `index.html`: вбудований скрипт повторює логіку з `src/theme.ts`, і жоден тест його не перевіряє. Рішення: виправити. Тест у `src/theme.test.tsx` запускає цей скрипт у шести випадках і порівнює результат із `getInitialTheme` + `applyTheme`.
6. 🟡 `src/components/ArtworkCard.tsx`: у темній темі автор і дата мають однаковий колір. Рішення: виправити. Автор тепер `dark:text-stone-300`, дата лишилася `dark:text-stone-400`.

### After review

- Виправити всі 6 знахідок /code-review («fix all»).

### Browser check

Усі перевірки зроблено в headless Chromium через Playwright на dev-сервері і справжньому API.

Перший прохід, до рев'ю:
- Відкрив сторінку з light-темою системи, нічого не збережено — сторінка світла, праворуч від заголовка кнопка з місяцем «Увімкнути темну тему», 24 картки.
- Натиснув кнопку — сторінка темна, `<html class="dark">`, `localStorage.theme = "dark"`, кнопка тепер «Увімкнути світлу тему».
- Перезавантажив сторінку — лишилася темна, на кнопці сонце; клас `dark` уже є на DOMContentLoaded, до запуску React.
- Ввів «zzqxw» у темній темі — повідомлення «нічого не знайдено» читається, поле пошуку темне.
- Натиснув кнопку, щоб увімкнути світлу тему, і перезавантажив сторінку — лишилася світла, збережено `light`.
- Відкрив сторінку з dark-темою системи, нічого не збережено, відповіді API затримано — сторінка одразу темна, спінер завантаження видно.
- Змінив ширину вікна на 375 px у темній темі — кнопка поруч із заголовком, нічого не перекривається.
- Переглянув консоль — помилок і попереджень немає.

Після рев'ю:
- У світлій темі затримав другу сторінку каталогу і натиснув «Завантажити ще» — у кнопці видно спінер з білою дугою.
- У темній темі затримав другу сторінку каталогу і натиснув «Завантажити ще» — у кнопці видно спінер з темною дугою.
- Подивився на першу картку в темній темі — автор світліший за дату.
- Нічого не збережено, змінив тему системи на темну — сторінка стала темною.
- Змінив тему системи назад на світлу — сторінка стала світлою.
- Натиснув кнопку, щоб увімкнути темну тему, потім змінив тему системи на темну і на світлу — сторінка лишилася темною.
- Відкрив другу вкладку B — вона темна, як вкладка A.
- Натиснув кнопку світлої теми у вкладці A — вкладка B стала світлою, її кнопка «Увімкнути темну тему».
- Натиснув кнопку темної теми у вкладці B — вкладка A стала темною, збережено `dark`.
- Переглянув консоль — помилок і попереджень немає.
