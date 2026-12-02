# Football Club Manager
Веб игра для управления футбольным клубом. Пользователь играет за клуб: управляет составом, покупает и продаёт игроков, развивает академию и стадион, проводит сезон в Ла Лиге и Лиге чемпионов.

Демо: https://hush0k.github.io/React_Course/lecture4/

## Возможности

- Главная страница: следующий матч и шансы на победу, последние результаты, турнирные таблицы Ла Лиги и Лиги чемпионов, сетка плей-офф, задачи сезона, трофеи.
- Команда: состав с фильтрами по статусу и позиции, сортировкой, продажей игроков и сменой статуса; тренерский штаб.
- Страница игрока (`/player/:id`): подробная информация, характеристики, действия с игроком.
- Трансферный рынок: поиск, фильтры, сортировка и пагинация на стороне сервера.
- Академия: создание воспитанника через форму, выбор тренировок с учётом лимита нагрузки, перевод в основной состав.
- Стадион: улучшения инфраструктуры.
- История: итоги прошлых сезонов.
- Смена недель и сезонов, увольнение при провале задач сезона, перезапуск игры.

## Стек

- React 19
- React Router 7 (HashRouter)
- Redux Toolkit + React Redux
- Vite
- Tailwind CSS 4
- ESLint

## Запуск

Требуется Node.js 20 или новее.

```
npm install
npm run dev
```

По умолчанию приложение обращается к API по адресу `http://localhost:8000`. Другой адрес задаётся переменной окружения `VITE_API_URL`, например в файле `.env.local`:

```
VITE_API_URL=http://localhost:8000
```

Для production-сборки адрес берётся из `.env.production`.

## Сборка и деплой

```
npm run build     # сборка в папку dist
npm run preview   # локальный просмотр сборки
npm run lint      # проверка ESLint
npm run deploy    # сборка и публикация на GitHub Pages
```

## Структура

```
src/
  services/     запросы к серверу и преобразование данных
  store/        Redux: слайсы, селекторы, store.js
  hooks/        useGame, useDebounce, useOnlineStatus, useCachedData, useUpdateAvailable
  context/      AuthContext — авторизация
  components/   переиспользуемые компоненты
  lib/          справочники и вспомогательные функции
  pages/        страницы приложения
  App.jsx       маршруты и общее состояние игры
  main.jsx      точка входа
```

## Сервер

Бэкенд написан на FastAPI и находится в отдельном репозитории. Production API: https://football-club-backend-livo.onrender.com

Бесплатный сервер на Render засыпает без запросов, поэтому первая загрузка может занять до минуты.

## Аутентификация

Вместо Firebase используется собственный бэкенд (JWT + Google OAuth) — замена согласована с преподавателем.

- `src/context/AuthContext.jsx` — `AuthProvider` и `useAuth()`: `user` (`uid`, `username`), `loading`, `error`, `login`, `signup`, `loginWithGoogle`, `logout`. Сессия восстанавливается из JWT при загрузке и переживает перезагрузку страницы; просроченный токен сбрасывается.
- Маршруты: `/login`, `/signup`, `/profile` (защищённый, показывает логин и UID из JWT, кнопка выхода). Неавторизованных `RequireAuth` перенаправляет на `/login`.
- NavBar: гость видит «Войти» / «Регистрация», авторизованный — «Профиль» / «Выйти».
- При входе, регистрации и выходе Redux-стор сбрасывается (`resetStore`), чтобы данные одного пользователя не попали к другому.

### Требования к паролю

При регистрации (`src/services/authValidation.js`) пароль должен содержать минимум 8 символов, хотя бы одну цифру и один специальный символ (не буква, не цифра и не пробел); также проверяется совпадение с подтверждением. Имя пользователя: 3–50 символов, латиница, цифры и `_ . -`. При входе правила сложности не проверяются.

## Переменные окружения

Скопируйте `.env.example` в `.env.local` и заполните:

| Переменная | Назначение |
| --- | --- |
| `VITE_API_URL` | адрес бэкенда |
| `VITE_GOOGLE_CLIENT_ID` | публичный Google OAuth client ID |

## Redux Toolkit

Состояние хранится в Redux (`configureStore` + `Provider` в `src/main.jsx`), UI-компоненты используют `useSelector` / `useDispatch` и не делают `fetch` напрямую.

### Слайсы (`src/store/`)

| Слайс | Файл | Состояние |
| --- | --- | --- |
| `game` | `gameSlice.js` | данные игры (`finance`, `squad`, `market`, `staff`, `upgrades`, `upcoming`, `matches`, `standings`, `stats`, `season`, `objectives`, `power`, `trophies`), `status`, `currentRequestId`, `loadError`, `actionError`, `weekLoading`, `seasonLoading` |
| `history` | `historySlice.js` | `seasons`, `status`, `currentRequestId` |
| `publicData` | `publicDataSlice.js` | `data` (таблица и рынок из кэша), `status` |
| `player` | `playerSlice.js` | `id`, `player`, `status` |
| `market` | `marketSlice.js` | `players`, `total`, `params`, `status` |
| `academy` | `academySlice.js` | `academy`, `status`, `currentRequestId`, `mutationStatus`, `mutationError` |

Локальный UI-стейт (диалоги, поля форм, `restartConfirmOpen`, `seasonResultClosed`) остаётся в компонентах, авторизация — в `AuthContext`. Хук `useGame` — тонкая обёртка над `useSelector` / `useDispatch`.

### Thunks (`createAsyncThunk`)

| Thunk | Тип | Назначение |
| --- | --- | --- |
| `loadGame` | список | все данные игры; после успеха диспатчит `refreshAll` |
| `loadMarket` | список | рынок: поиск, фильтры, сортировка, страница |
| `loadAcademy` | список | воспитанники академии |
| `loadHistory` | список | итоги прошлых сезонов |
| `loadPublicData` | список | сохранённые данные для офлайна |
| `loadPlayer` | детали | игрок по `id` |
| `promoteYouth` | мутация | перевод воспитанника в основной состав |
| `changeTraining` | мутация | смена тренировки воспитанника |
| `runQueuedAction` | мутация | покупка/продажа/повышение/улучшение стадиона: очередь запросов, синхронизация один раз после очереди |
| `nextWeek`, `nextSeason`, `restartGame` | мутация | ход недели, новый сезон, перезапуск игры |
| `refreshAll` | обновление | перезагрузка открытых `market`, `player`, `academy`, `history` |

Оптимистичные изменения (`optimisticSell`, `optimisticBuy`, `optimisticPromote`, `optimisticUpgrade`) применяются в reducers сразу; при ошибке данные откатываются повторным `loadGame`.

Каждый thunk обрабатывается в `extraReducers` (`pending` / `fulfilled` / `rejected`): для `loadGame`, `loadMarket` и т. п. — статус и данные, для мутаций — `mutationStatus` / `mutationError` (`academy`) или `actionError`, `weekLoading`, `seasonLoading` (`game`). `refreshAll` — составной thunk без собственного состояния, он диспатчит перечисленные load-thunks.

### Селекторы (`src/store/selectors.js`)

| Селектор | Мемоизация | Назначение |
| --- | --- | --- |
| `selectMarketStatus` | нет | статус загрузки рынка |
| `selectGame` | нет | состояние слайса `game` |
| `selectMarketView` | `createSelector` | игроки, страницы и признак «пусто» для рынка |
| `selectSimilarPlayers` | `createSelector` | похожие игроки на странице игрока |
| `selectSeasonOver` | `createSelector` | сезон завершён |
| `selectSeasonResult` | `createSelector` | итог сезона (`win` / `lose` / ...) |
| `selectGameDate` | `createSelector` | дата ближайшего тура |
| `selectUpcomingMatches` | `createSelector` | матчи ближайшего тура |

### Защита от устаревших ответов

В `pending` слайс запоминает `currentRequestId`; `fulfilled` / `rejected` с другим `requestId` игнорируются. Запросы рынка и игрока дополнительно получают `AbortSignal` и отменяются при новом запросе или уходе со страницы.

### Состояния и обновление данных

- На каждой странице обрабатываются loading / error / empty; при ошибке кнопка «Повторить» заново вызывает thunk.
- После любой мутации (покупка/продажа, повышение из академии, создание игрока, тренировки, улучшение стадиона, следующая неделя, новый сезон, перезапуск) диспатчится `loadGame`: он один раз перезагружает данные игры и затем через `refreshAll` — только уже открытые срезы (без дублирующих запросов).
- При входе и выходе диспатчится `resetStore`, и все слайсы возвращаются в начальное состояние.

## Маршруты приложения

| Путь | Страница | Доступ |
| --- | --- | --- |
| `/login`, `/signup` | вход и регистрация | все |
| `/offline` | офлайн-страница | все |
| `/` | главная | авторизованные |
| `/team`, `/academy`, `/stadium`, `/history` | команда, академия, стадион, история | авторизованные |
| `/market` | трансферный рынок | авторизованные |
| `/player/:id` | страница игрока | авторизованные |
| `/profile` | профиль | авторизованные |
| `*` | страница 404 | авторизованные |

Все страницы, кроме главной, загружаются лениво (`React.lazy` + `Suspense`). Защищённые маршруты вложены в общий `RootLayout` под `RequireAuth`.

## Кастомные хуки (`src/hooks/`)

| Хук | Назначение |
| --- | --- |
| `useDebounce(value, delay)` | отложенное значение; используется для поиска на рынке (300 мс) |
| `useGame` | состояние игры и действия поверх Redux |
| `useOnlineStatus` | online/offline статус |
| `useCachedData` | признак показа данных из кэша Service Worker |
| `useUpdateAvailable` | доступна ли новая версия приложения |

## API

Базовый адрес — `VITE_API_URL`. Все запросы, кроме `/auth/*`, отправляются с заголовком `Authorization: Bearer <JWT>`; ответ 401 сбрасывает сессию. Данные игры привязаны к пользователю.

### Аутентификация

| Метод | Путь | Тело | Ответ |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{username, password}` | `{access_token}` |
| POST | `/auth/login` | `{username, password}` | `{access_token}` |
| POST | `/auth/google` | `{credential}` | `{access_token}` |

### Игроки

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/player` | список игроков; заголовок ответа `X-Total-Count` содержит общее число |
| GET | `/player/{id}` | один игрок; 404/422 при неверном id |
| POST | `/player` | создать воспитанника академии |
| PATCH | `/player/{id}/training` | сменить тренировку, тело `{training}` |
| POST | `/player/{id}/buy`, `/sell`, `/promote` | купить, продать, перевести в основной состав |
| GET | `/player/academy` | воспитанники и лимит нагрузки (`weight_used`, `weight_limit`, `players`) |

Параметры `GET /player` (все серверные):

| Параметр | Значения |
| --- | --- |
| `status` | `market`, `squad` |
| `search` | часть имени или фамилии |
| `rank` | `world_class`, `starter`, `reserve` |
| `group` | группа позиций |
| `affordable` | `true` — только доступные по бюджету |
| `sort` | `power`, `price`, `salary`, `age`, `name` |
| `reverse` | `true` — по убыванию |
| `limit`, `offset` | пагинация |

### Остальные ресурсы

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/finance` | бюджеты клуба |
| GET | `/coach` | тренерский штаб |
| GET | `/team` | клубы |
| GET | `/stadium/upgrades` | улучшения стадиона |
| POST | `/stadium/upgrades/{id}/level-up` | повысить уровень улучшения |
| GET | `/season/next-week`, `/season/standings`, `/season/schedule?competition=`, `/season/history` | сезон, таблица, расписание, история |
| POST | `/season/round` | сыграть тур, тело `{date}` |
| GET | `/league-of-champions/standings`, `/league-of-champions/playoff` | Лига чемпионов |
| GET | `/objectives` | задачи сезона |
| GET | `/game-engine/team-power`, `/game-engine/win-chance/{id}` | сила команды, шансы на победу |
| POST | `/game/reset` | перезапуск игры |

### Модель игрока

`id`, `name`, `last_name`, `position`, `age`, `power`, `price`, `salary`, `status` (`market` / `squad` / `academy`), `line_up`, `img_url`. На клиенте поля преобразуются в camelCase (`lastName`, `lineUp`, `imgUrl`) в `services/service.js`. Рынок содержит около 120 игроков.

## PWA и офлайн

- `public/manifest.json` — название, иконки 192/512, `display: standalone`.
- `src/sw.js` (Workbox, `injectManifest`): precache оболочки и статики; `CacheFirst` для изображений и шрифтов; `NetworkFirst` для публичных ответов API; при недоступной сети навигация перенаправляется на `/offline`.
- `ConnectionStatus` показывает статус online/offline, `UpdateBanner` предлагает обновить приложение.

## Деплой

- Демо: https://hush0k.github.io/React_Course/lecture4/

Параметры поиска и фильтров рынка, debounce, сортировка, пагинация, авторизация, защищённые маршруты, PWA и офлайн-режим сохранены.
