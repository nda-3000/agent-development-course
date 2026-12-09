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
