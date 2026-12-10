# Year in Taste · Public Beta

**English / 简体中文**

Personal annual rankings and poster editor. No account required. Drafts and images stay in the browser; online discovery uses optional server-side provider APIs. Create custom awards and rankings, upload covers, choose themes, export high-resolution PNGs, share batches, generate collages/long images, play slideshows, record silent vertical videos (Beta), and export ZIP or JSON backups.

个人年度最佳榜单与海报编辑器。无需注册登录。草稿和图片保存在浏览器；在线搜索使用可选的服务端数据源接口。支持自定义奖项、排行榜、封面上传、主题、高分辨率 PNG、批量分享、拼图/长图、幻灯片、无声竖屏视频（Beta）、ZIP 和 JSON 备份。

## Current deployment / 当前部署

- Production / 正式站：[Cloudflare Pages](https://year-in-taste.pages.dev/)
- Static fallback / 纯静态备用站：[GitHub Pages](https://chaeyoung-lab.github.io/year-in-taste/)
- This README documents development through v0.8.0 Beta; verify the deployed version in the site footer. Release notes below describe historical behavior at each version, not necessarily current limitations.
  本文档记录至 v0.8.0 Beta；实际部署版本以网站页脚为准。下方版本记录描述各版本发布时的行为，不代表当前仍存在全部历史限制。

## v0.8.0 Beta — Editor workspace / 编辑工作台

- Compact award list, category counts and filters, continuous creation, dedicated mobile editing, collapsible advanced settings and individual Top N rank editors.
- Explicit all-awards reorder mode; separate yearbook settings and data management dialogs; responsive three-column workspace at widths of 1360px and above.
- No schema migration, new providers, poster renderer changes or forced Service Worker refresh. Existing local drafts and JSON backups remain compatible.
- PRs #36–#41 merged. [Final pre-release main regression](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48526024596) passed; 80 unit tests and 160 applicable browser tests, with two desktop-only cases skipped on mobile. On December 11, 2026, the user confirmed the updated experience was satisfactory and approved the Beta release. Individual physical-device PWA/offline/share checks remain unverified; a prior intermittent WebKit offline recovery failure did not recur after strengthening activation checks, but its root cause is not established.
- 紧凑奖项列表、分类筛选、连续新增、独立手机编辑、高级设置收纳及 Top N 逐名次编辑；全量排序、年鉴与数据管理独立弹窗、宽屏三栏工作台。
- 保留原数据结构、现有备份兼容性、海报渲染及 PWA 更新机制。自动化回归通过，用户于 2026-12-11 确认新版体验无问题并同意发布 Beta；未逐项确认真机安装、飞行模式和系统分享，保留后续验证。

## v0.7.0 Beta — Installable web app / 主屏幕应用

- Install from Safari via Add to Home Screen. The app includes its own icons, standalone display and mobile safe-area/keyboard adjustments.
- After a successful online visit and Service Worker installation, the editor can reopen from its cached HTML when the network fails. Manual editing, local saving and PNG export passed server-outage browser integration tests. Online search still needs connectivity.
- The Service Worker caches only the scoped application shell, not drafts, uploads or API responses. Updates do not force a reload of active editing sessions. Storage schema remains 2.
- Export a JSON backup before installation; Safari and installed-app storage must not be assumed identical. Real iPhone installation, flight-mode relaunch, photo saving, video and migration remain unverified.

- Safari 可添加到主屏幕，支持独立窗口、专属图标、安全区域及键盘基础适配。
- 首次联网访问并成功安装 Service Worker 后，断网可通过缓存打开编辑器；离线编辑、保存和 PNG 导出已通过模拟服务器断网的浏览器集成测试。在线搜索仍需联网。
- Service Worker 只缓存当前 scope 的应用壳，不缓存草稿、上传文件或 API 响应；更新不强制刷新编辑页面。数据 schemaVersion 仍为 2。
- 安装前请导出 JSON 备份；不要假设 Safari 与主屏幕应用共享存储。真实 iPhone 安装、飞行模式启动、相册保存、视频及迁移仍待验收。

## Deployment / 部署
Deploy `index.html` at the root of a public GitHub repository. Settings → Pages → Deploy from a branch → main → /(root) → Save. This is the static fallback; online search requires Cloudflare Pages Functions, as described below.

将 `index.html` 放在公开 GitHub 仓库根目录。Settings → Pages → Deploy from a branch → main → /(root) → Save。


## Data & privacy / 数据与隐私
Drafts and images are stored in the current browser. Use JSON export/import to move between devices or from a local HTML file to the hosted site. There are no server-side accounts, synchronization or analytics tracking code. The public version includes generic examples only; users are responsible for the rights to uploaded materials.

草稿和图片保存在当前浏览器。跨设备或从本地 HTML 迁移到网站时，请使用 JSON 导出和导入。没有服务器端账号或同步，也没有分析追踪代码。公开版仅含通用示例；用户需自行确认上传素材的使用权。


## Beta testing notes / Beta 测试说明
Mobile layout and native image sharing depend on browser support. Real iOS Safari, Android and Windows ZIP security policies still require device testing. If ZIP downloads are blocked, export individual PNG files rather than bypass organizational security restrictions.

手机布局和系统图片分享依赖浏览器支持。真实 iOS Safari、Android 和 Windows ZIP 安全策略仍需实机验证。若 ZIP 被拦截，使用单张 PNG 导出，不要绕过组织安全限制。


## v0.4 — Mobile export / 手机导出
- Choose portrait, square or landscape automatically from the image aspect ratio, with manual overrides; use a text layout when there is no cover.
  默认按图片宽高比选择竖版、方形或横版布局，可手动切换；无封面使用文字布局。

- Save a single poster using native sharing or by long-pressing the full-size image; websites cannot silently write to the system photo library.
  单张通过系统分享或长按高清图保存；系统不允许网页静默写入相册。

- Batch sharing and collages support up to nine images per group. Long-press images if batch sharing is unavailable. Long images may hit canvas size limits on some devices.
  批量分享与拼图每组最多 9 张，浏览器不支持批量分享时可长按图片。长图在部分设备上可能触发 Canvas 尺寸限制。

- Automatic slideshows support all cards. Silent video supports up to 20 cards per segment at 720×1280 and a target of 24 FPS, preferring MP4 and falling back to WebM. Keep the page in the foreground while recording; formats, performance, sharing and photo-library compatibility require device testing.
  自动幻灯片支持全部卡片；无声视频每段最多 20 张，720×1280、24 FPS 目标帧率，优先 MP4，回退 WebM。视频录制期间保持网页在前台；不同浏览器的格式、性能、系统分享和相册兼容性仍需实机测试。

- Existing JSON and local storage remain compatible. All new export features run locally in the browser, without a backend.
  原有 JSON 与本地存储继续兼容。所有新功能在浏览器本地处理，无需后端。


## v0.4.1 — Draft recovery & reliability / 草稿恢复与可靠性
- Draft records include schema version, revision and timestamps. Legacy IndexedDB/LocalStorage drafts are read and migrated to new keys on edit; old keys are not erased. Older code cannot read the newest drafts in the new keys; export JSON before downgrading.
  草稿采用带 SchemaVersion、Revision、时间戳的记录。读取旧版 IndexedDB / LocalStorage 草稿，编辑后迁移到新键；不会清除旧键。降级到旧版代码时不能读取新键的最新草稿，请先备份 JSON。

- Prefer the latest revision; retain the last successfully saved draft for recovery in Data management. Small drafts also have a synchronous emergency journal for recovery after abnormal exits. Large image drafts still depend on asynchronous IndexedDB; zero loss on forced termination cannot be guaranteed.
  优先比较最新版本；保留上一次成功保存的草稿，数据管理中可恢复。小型草稿另有同步紧急日志，异常退出后尝试恢复。较大的图片草稿仍依赖异步 IndexedDB，不能保证在强制终止时零丢失。

- Detect multi-tab conflicts through transactional revision checks, storage events and BroadcastChannel. Pause writes that would overwrite another draft and offer backup/reload. LocalStorage-only fallback cannot guarantee strictly atomic concurrent writes.
  通过数据库事务版本检查、Storage 事件和 BroadcastChannel 检测多标签冲突，暂停覆盖性保存，并提供备份/重新载入入口。仅 LocalStorage 降级模式的并发操作不能保证严格原子性。

- Failed or cancelled video generation can be retried. Completed videos up to 40 MiB are cached in IndexedDB when possible and restored when the video dialog is reopened. Interrupted recording cannot resume from a checkpoint.
  视频失败或取消可直接重试，已完成且不超过 40 MiB 的视频尝试保存在 IndexedDB；重新打开视频页面可恢复上一次视频。录制中断不支持断点续录。

- Export JSON before browser storage cleanup, device changes or origin changes. Forced exits, multi-tab races and video storage on actual iOS Safari still require device testing.
  浏览器清理存储、设备更换、跨域访问仍需 JSON 备份。真实 iOS Safari 强制退出、多标签竞争与视频存储仍需实机测试。


## v0.4.2 — QA & regression tests / 回归测试
- BUG-001: Remove the old journal when the draft exceeds the synchronous journal limit or journal writes fail, preventing incorrect recovery. Large drafts may still lose uncommitted edits if forcibly closed.
  BUG-001：草稿超过同步日志限制或写入日志失败时，移除旧日志，避免错误恢复。超大草稿仍可能在强制关闭时丢失未提交修改。

- BUG-002: LocalStorage fallback atomically writes current and previous versions in a single JSON record, with compatibility for older separate history keys. Quota failures preserve the last successful write; LocalStorage-only mode still lacks cross-tab transactional guarantees.
  BUG-002：LocalStorage 备用存储将当前及上一版本作为一个 JSON 记录原子写入，兼容此前独立历史键。空间不足会保留已成功写入的旧记录；仅本地存储模式仍不具备跨标签事务保证。

- Node regression tests: `node --test tests/regression.cjs` (28 cases at this release).
  Node 回归测试：`node --test tests/regression.cjs`（28 个用例）。

- Browser tests: `npm install --no-save --package-lock=false @playwright/test@1.56.1`, `npx playwright install chromium webkit`, `npx playwright test`. At this release: 8 scenarios × 3 projects—desktop Chromium, Pixel 7 emulated Chromium, and iPhone 13 emulated WebKit.
  浏览器测试：`npm install --no-save --package-lock=false @playwright/test@1.56.1`，`npx playwright install chromium webkit`，`npx playwright test`。8 个场景 × 3 个项目：桌面 Chromium、Pixel 7 模拟 Chromium、iPhone 13 模拟 WebKit。

- GitHub Actions: PRs and main commits trigger Regression QA; browser reports are retained for seven days. Verify both jobs before merging; mandatory branch protection was not configured at this release. WebKit emulation is not actual iOS Safari; native photo sharing, video encoding and abrupt device shutdown require device testing.
  GitHub Actions：PR 和 main 提交触发 Regression QA；浏览器报告保留 7 天。合并前检查两个 job 是否通过；未配置强制分支保护规则。WebKit 模拟不等同真实 iOS Safari，系统相册分享、视频编码和手机异常关机仍需实机验证。


## v0.5.0 — Top N rankings / 排行榜
- Choose + Ranking in the awards area or switch an existing award to Single / Top 3 / Top 5 / Top 10. First place reuses the original title, creator, cover and notes; other places support titles, details and reordering. At this release, first place had to be edited directly and could not be swapped with other places.
  在奖项区选择「＋ 排行榜」或将现有奖项的榜单类型切换为单项最佳 / Top 3 / Top 5 / Top 10。第 1 名复用原作品、作者、封面及理由字段，其余名次提供作品与补充信息，可上下调整；第 1 名需直接编辑，暂不提供交换第 1 名与其他名次的按钮。

- Confirm before shortening a ranking if populated entries would be removed. Ranking posters, overview, copy, PNG, ZIP, collages and videos use the same rendering/export pipeline. Each ranking produces one poster; Top 10 is compact and omits long notes, which remain in the data and copied text.
  缩短排行榜时，如果将移除有内容的名次，先提示确认。排行海报、总榜、文案、PNG、ZIP、拼图、视频复用同一渲染及导出链路。每个排行榜输出一张海报，Top 10 为紧凑版（不展示长理由），完整理由仍保留于数据与文案。

- JSON and draft `schemaVersion` remain 2, adding an optional `ranking` array. Older records become single awards. Editing after downgrading to v0.4.x may discard ranking fields; export JSON first.
  JSON 与草稿的 schemaVersion 仍为 2，增加可选 ranking 数组；旧数据迁移为单项最佳。降级到 v0.4.x 后编辑可能丢失新增排名字段，回滚前请备份 JSON。

- Adds four Node cases and one E2E scenario across three browser projects. This release did not include internationalization; it was planned separately.
  新增 4 个 Node 用例及 1 个 E2E 场景（3 个浏览器项目）。此版本不包含国际化，多语言将独立开发。


## v0.5.1 — Categories & batch import / 内容分类与批量导入
- Five default categories: film, series, games, music and books, plus custom. Subtypes are editable templates, not restrictions on works, awards or covers. Known award labels are used to infer categories in legacy drafts; unknown categories remain custom.
  默认五大类：电影、剧集、游戏、音乐、书籍；另有自定义入口。子类型只是可编辑模板，不限制作品、奖项或封面。旧草稿通过已知奖项名称推断分类，未知类型保留为自定义。

- Batch import accepted one work per line, optional numbering, and Tab or `|` between title and creator. Preview before appending; existing awards are not overwritten. Rankings support 2–10 works; independent awards are limited to 100 total.
  批量导入每行一个作品，可带序号，用 Tab 或 `|` 分隔作品名与作者。预览后追加，不覆盖已有奖项。排行榜最多10个作品（允许2–10个任意长度），独立奖项模式受总数100个限制。

- Adds optional `category` and `media` metadata (`source`, `sourceId`, `originalTitle`, `year`). Manual entries need no source. Schema 2 remains compatible with earlier drafts; back up JSON before editing in older versions.
  新增可选 category、media 元数据（source、sourceId、originalTitle、year）；手动作品无须来源。仍使用 schemaVersion 2，旧稿可读；降级编辑前请备份 JSON。

- This release did not match works online or retrieve covers automatically. TMDB/IGDB and other APIs required separate integration and configuration; users could still upload, replace or remove covers manually.
  本版不联网匹配作品、不自动获取封面。真实 TMDB/IGDB 等 API 需另行接入与配置，用户可继续手动上传、更换、移除封面。

- Adds four Node cases and three E2E scenarios, using the existing full GitHub Actions regression suite.
  新增4个 Node 用例与3个 E2E 场景，运行现有 GitHub Actions 全量回归。


## v0.5.2 — TMDB online search / 在线搜索
- Search films and entire TV series by Chinese, English, Japanese and other titles. Selecting a result loads details, film directors or series creators, year and up to 12 candidate posters. Covers are optional and editable; title and creator/details can be changed manually. Existing film/series awards and ranking entries support search. At this release, only first place had its own cover.
  电影与整部剧集支持中文、英文、日文等名称查询；选中结果后加载详情、电影导演或剧集主创、年份与最多12张候选海报。可选不使用海报、手动上传或替换、手动修改所有标题与补充信息。已有电影或剧集奖项以及排行榜名次也支持查询，仍只有第一名支持独立封面。

- Cloudflare Pages Functions endpoint: `/api/tmdb`. Set encrypted production secret `TMDB_ACCESS_TOKEN` (Read Access Token); redeploy to apply. Configure Preview separately when needed. Static GitHub Pages cannot search online, but manual editing remains available. Never put real tokens in the repository, frontend, logs or tests.
  Cloudflare Pages Functions 路径 `/api/tmdb`；生产环境设置加密 Secret `TMDB_ACCESS_TOKEN`（Read Access Token），需要重新部署才能生效。Preview 环境按需要单独配置。GitHub Pages 纯静态部署不支持搜索，仍可手动编辑。绝不将真实 Token 写入仓库、前端、日志或测试。

- The API uses fixed TMDB hosts and permitted search, detail and poster operations, validates parameters, limits results and image size, filters adult search results, and handles authentication, rate-limit and network errors. Covers are converted to the existing local JPEG format to avoid cross-origin canvas issues. Search terms go to TMDB; rankings are not uploaded.
  API 仅允许固定的 TMDB 主机和搜索、详情、海报操作，校验参数、限制结果数量和图片大小、过滤成人结果、处理认证/限流/网络异常。封面转成现有的本机 JPEG 数据格式，避免 Canvas 跨域问题。查询会发送给 TMDB；榜单不上传。

- The credits area includes TMDB attribution and disclaimer. Follow API non-commercial terms and third-party image rights. Configure Cloudflare rate limits before public promotion; site-wide enforced limits were not implemented at this release.
  关于/数据来源区域显示 TMDB 署名和免责声明。API 非商业条件与第三方图片版权仍需遵守。建议公开推广前配置 Cloudflare 请求频率限制，当前未实施全站强制限流。

- CI uses mock API responses without consuming real quotas. Validate the Cloudflare secret, TMDB connectivity and logo availability after deployment. Seasons, people, batch online matching and the three remaining providers were planned separately.
  CI 使用模拟 API 响应，不消耗真实配额；实际 Cloudflare Secret、TMDB 连通性、Logo 可访问性需部署后验证。季度、人物、批量联网匹配和其他三类 API 后续实现。


## v0.5.3 — IGDB game search / 游戏搜索
- Search game titles, developers, years, covers and official artwork. Search results and rankings remain manually editable, including cover upload/removal. Chinese and other aliases are queried when the primary search has no results; coverage depends on IGDB, and localized names or nicknames may not match.
  游戏名称、开发商、年份、封面及官方 artwork；搜索结果和排行榜继续支持手动修改、上传或移除封面。中文等别名在原始搜索无结果时补查，覆盖程度取决于 IGDB 数据；不保证中文本地化或俗称命中。

- The Twitch developer app must be Confidential. Configure Cloudflare Pages production secrets `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`. `/api/igdb` obtains an app access token through client_credentials, caches it per instance and refreshes it according to expiry. No user Twitch login is required.
  Twitch 开发者应用须为 Confidential，Cloudflare Pages Production Secrets：`IGDB_CLIENT_ID` 与 `IGDB_CLIENT_SECRET`。后端 `/api/igdb` 通过 client_credentials 取得 app access token，在当前运行实例缓存并自动按有效期更新；不需要用户 Twitch 登录。

- Fixed upstream hosts, rejected redirects, sanitized query syntax, parameter/image limits and per-instance throttling. This is not global rate limiting; configure site-wide limits before public promotion.
  固定上游主机、拒绝重定向、过滤查询语法字符、参数及图片限制、实例内请求节流。此节流不是全局限流；公开推广前仍需配置全站限流。

- CI mocks OAuth and IGDB responses. Validate actual credentials and public deployment separately. Follow the Twitch Developer Service Agreement for IGDB non-commercial use and respect cover rights.
  CI 使用模拟 OAuth 和 IGDB 返回值；实际凭证及公网部署需验证。IGDB 非商业使用遵守 Twitch Developer Service Agreement，注意封面权利。


### v0.5.3 — Search-first editor / 搜索优先编辑器
- Search became the primary action, with manual entry retained. Removed the batch text-import UI and parser; existing awards, rankings and JSON backups remain compatible. Film, series and game search debounces input for about 500 ms and also supports manual submission; changing the query or closing the dialog cancels obsolete requests. Mobile search uses a full-screen dialog; ranks have individual search launchers. Music, books and custom awards remained manual before their database integrations.
  搜索作为主操作，手动添加保留；删除批量文本导入入口及解析逻辑（现有奖项、排行榜与 JSON 备份仍兼容）。电影、剧集、游戏支持停止输入约 500ms 自动搜索及手动提交；切换查询或关闭窗口时取消旧请求。移动端搜索使用全屏对话框，排行榜各项搜索入口独立排版。音乐、书籍、自定义在数据库接入前保留手动添加。


### v0.5.3.1 — IGDB Chinese search fix / 中文搜索修复
- When original-name/alias searches return no results, query IGDB `game_localizations` and return localized names from records. Includes limited explicit Chinese/English mappings for Baldur's Gate. Unlisted localizations may still produce no results; English search and manual entry remain available. This is not a complete Chinese game-name dictionary.
  原名/别名搜索无结果时查询 IGDB `game_localizations`，返回记录中的本地化名称；为博德之门系列提供有限的明确中英文查询映射。未收录的本地化名称仍可能无结果，支持英文搜索及手动填写。不是完整中文游戏词库。


## v0.5.4 — MusicBrainz music search / 音乐搜索
- Three types: songs (recording), albums (release-group) and artists (including bands). No API key; legacy musician/band awards remain compatible. Cover Art Archive provides song/album covers; artist photos are uploaded manually. Year and cover availability depends on the source. Search/details use local caching and approximately 1.1-second per-instance request spacing; production traffic needs global rate limiting, and live Cloudflare connectivity was not yet verified at this release. Music search debounces for 850 ms.
  三类：歌曲（recording）、专辑（release-group）、艺人（artist，含乐队）。无需 API 密钥，旧音乐人/乐队奖项继续兼容。歌曲/专辑封面由 Cover Art Archive 提供，艺人照片手动上传；年份/封面覆盖取决于来源。搜索和详情使用本机缓存及每实例约 1.1 秒请求间隔；生产大流量需全局限流，当前未验证实际 Cloudflare 连通性。音乐自动搜索防抖 850ms。


## v0.5.5 — Open Library book search / 书籍搜索
- Search books/novels and authors. Book searches accept title, author or ISBN; selecting a work loads author, first publication year and candidate covers at work level, not necessarily the exact ISBN edition. Missing author photos can be uploaded manually. No API key; cache and limits are per instance. Chinese/Japanese coverage depends on Open Library; public connectivity was pending at this release.
  支持书籍/小说、作家搜索；书籍可用书名、作者、ISBN，选择作品后获取作者、首次出版年份与候选封面（作品级，不保证精确对应 ISBN 版本）。作家照片若无可手动上传。无 API 密钥；缓存和限流仅限当前实例。中文、日文覆盖取决于 Open Library 数据，真实公网连接尚待验证。


## v0.5.6 — Search experience & safeguards / 搜索体验与基础防护
- Songs/albums support combined `title / artist` queries. Recordings with the same title and artist are grouped; earlier releases in the returned candidates are preferred, and alternatives can be expanded (not a guarantee of original recordings or a complete version list). Albums prioritize exact titles and Album primary type.
  歌曲/专辑支持 `名称 / 艺人` 联合检索；歌曲同标题同艺人记录分组，当前结果中较早发行记录优先展示，其他版本可展开选择（不保证原版或完整版本列表）。专辑优先匹配完整标题及 Album 类型。

- The API middleware caches successful public JSON searches/details according to the existing Cache-Control TTL. Cloudflare Cache API is shared only in the current data center, not globally. A per-instance token bucket limits cache misses by source IP and provider (burst 12, replenishing about one token per second); no persistent IP logs or daily quotas. Errors are not cached; images retain the existing proxy policy. Deployment-wide WAF, cross-region rate limiting and global request coalescing are not implemented; configure them before public promotion. Caches may contain public work queries. Rankings remain local.
  API 中间件对成功的公开 JSON 搜索/详情按原有 Cache-Control TTL 缓存；Cloudflare Cache API 缓存仅在当前数据中心共享，不是全局缓存。每实例按来源 IP 与数据源对未命中请求实行短时令牌桶（突发12，约每秒恢复1），不持久记录 IP、不设每日配额。错误不缓存，图片仍按现有代理策略。没有部署级 WAF、跨区域全局限流或全局请求合并；公开推广前需进一步配置。缓存可能包含公开作品查询词。所有榜单继续本地保存。


### Open Library production diagnostics / 生产环境诊断
- Distinguishes upstream forbidden, invalid JSON, network and timeout responses; logs only operation, kind, error code and HTTP status. Optional server-side `OPENLIBRARY_CONTACT_EMAIL` should be a real application contact mailbox, as recommended by Open Library; no API key. Does not bypass upstream restrictions. Request-local fetch with per-instance slot scheduling avoids shared in-flight I/O across Worker requests. Live cause and success remain unverified.
  区分上游拒绝访问、无效 JSON、网络错误和超时响应；仅记录操作、类型、错误代码与 HTTP 状态。可选服务端 `OPENLIBRARY_CONTACT_EMAIL` 应为真实应用联系邮箱，符合 Open Library 建议；无需 API 密钥。不绕过上游限制。按请求执行 fetch，并通过实例内时隙调度避免 Worker 请求之间共享进行中的 I/O。实际故障原因和恢复情况尚未验证。


## v0.6.0 — Editorial Studio / 年鉴编辑器
- Same-route product introduction with safe start/sample entry; existing editor, preview and exports remain directly accessible. Responsive editorial typography, green/cream palette, cleaner section hierarchy, preview and dialogs. Original CSS-only sample graphics, no additional network assets.
  同一路由提供产品介绍、安全的新建/示例入口，现有编辑器、预览及导出仍可直接访问。响应式编辑风格排版、绿色/奶油色配色、更清晰的区块层级、预览及对话框。示例图形由 CSS 原创绘制，无新增网络资源。

- Adds Forest Yearbook (`editorial`) and Terracotta (`terracotta`) theme palettes and cover layouts; existing themes, canvas dimensions, JSON schema, draft recovery and export formats unchanged. New theme identifiers fall back to vintage when opened by older versions. New layouts are initial designs, browser and actual visual review required.
  新增森林年鉴（`editorial`）和赤陶画报（`terracotta`）配色与封面布局；原有主题、Canvas 尺寸、JSON Schema、草稿恢复与导出格式不变。旧版本打开新增主题标识时回退至 vintage。新布局为初版设计，仍需浏览器及实际视觉验收。


### Product copy / 产品文案
- Replaced conversational onboarding copy with short product labels, removed duplicate demo entry and instructions, moved device-specific saving guidance into expandable help. Retains privacy notices, provider attribution, destructive-action confirmation, error and recovery instructions. Version remains v0.6.0 Beta.
  将对话式引导替换为简洁的产品标签，删除重复的示例入口与说明，将设备特定的保存指南移至可展开帮助。保留隐私提示、数据源署名、危险操作确认、错误及恢复说明。版本仍为 v0.6.0 Beta。


## v0.6.1 — Ranking covers / 全名次封面
- All media categories and custom rankings support independent local cover uploads per rank; online search can select a cover for any rank for supported providers. Images and source metadata move with the work, including promotion into first place; award-level note and layout remain fixed.
  所有媒体分类及自定义排行榜的每个名次均支持独立上传本地封面；已接入的数据源支持为任意名次通过在线搜索选择封面。封面与来源元数据随作品移动，包括升至第一名；奖项级理由和布局保持不变。

- Top 3/5 use vertical adaptive image/text rows; Top 10 uses two columns. All formats share the canvas renderer. Missing covers render as text without empty image boxes. Secondary covers compressed to 640px; IndexedDB remains primary storage and fallback journal size accounting includes rank covers. Existing schemaVersion 2 drafts import unchanged; older app versions may discard secondary covers, so back up before downgrading. Visual and live browser acceptance pending.
  Top 3/5 采用自适应纵向图文行，Top 10 采用双列布局。所有导出格式复用 Canvas 渲染器。无封面时仅显示文字，不保留空白图片框。次要名次封面压缩至 640px；IndexedDB 仍为主要存储，备用日志大小统计包含各名次封面。现有 Schema 2 草稿可直接导入；旧版本可能丢弃次要封面，降级前请备份。视觉和真实浏览器验收仍待完成。


## v0.6.2 — Local storage management / 本机存储管理
- Data management adds an expandable usage estimate, clear video cache, clear recovery backups, and clear all local data. Usage is an estimate of serialized readable records, not actual browser or system disk usage.
  数据管理内新增可展开的容量估算、清理视频缓存、清理恢复备份、清除全部本地数据。容量为应用可读取记录的序列化估算，不等于浏览器/系统实际磁盘占用。

- Video cache expires after seven days on app open or video recovery; no background task is required. Each cached video remains limited to 40 MiB. Cleanup does not remove files already saved to Photos or Files.
  视频缓存最长 7 天，在打开应用或恢复视频时清理，不依赖后台任务；单个视频仍限制 40 MiB。清理不删除用户已下载到相册或文件的副本。

- After a successful IndexedDB save, when the serialized current and previous drafts exceed about 1.8 MB, LocalStorage stops duplicating the previous revision. IndexedDB retains recovery history; existing fallback behavior remains available on failure. Recovery cleanup preserves the current saved yearbook and recent unsaved journals from other tabs. Full cleanup requires two confirmations and retains a blank revision marker without personal content to block stale tabs. Cleanup is refused when the database is unavailable to avoid deleting the only copy; export a backup first.
  IndexedDB 保存成功后，当前+前一版本序列化超过约 1.8 MB 时 LocalStorage 不再重复保存前一版本；IDB 仍保留恢复记录，异常时保留原有备用机制。清理恢复备份不删除当前已保存年鉴；其他标签页最近的未保存日志保留。全部清除需两次确认，以无个人内容的空白修订标记防止旧标签页覆盖。数据库不可用时拒绝清理，避免误删仅有副本；提示先备份。

- CI adds tests for usage, expiry, cleanup, cross-tab behavior and legacy draft protection. Actual mobile storage and deployment still require acceptance. The browser/OS manages actual disk capacity and reclamation.
  CI 新增容量、过期、清理、跨标签页、旧稿保护测试。仍需实际手机存储和部署验收。浏览器实际容量及回收由系统管理。


## v0.6.3 — Languages & appearance / 多语言与外观
- Simplified Chinese, English and Japanese UI; initial locale follows browser (unsupported languages fall back to English), manual language setting applies after safe save/reload. Static menus, form labels, generated UI statuses, preset names and new/default poster text localized through a bundled dictionary. Existing user-entered and imported content remains unchanged, including old award labels. Search results retain provider-supplied language; no machine translation. Fixed English editorial brand text remains unchanged. Preferences stored separately from draft data.
  支持简体中文、英文和日文界面；首次访问跟随浏览器语言（不支持的语言回退至英文），手动设置在安全保存并重新加载后生效。静态菜单、表单标签、动态界面状态、预设名称及新建/默认海报文案使用内置词典翻译。已有用户输入及导入内容保持原样，包括旧奖项名称。搜索结果保留数据源返回语言，不做机器翻译。固定英文品牌设计文字保持不变。偏好设置独立于草稿保存。

- Settings gear with System/Light/Dark appearance. System appearance tracks live prefers-color-scheme changes; independent of canvas themes/export colors. Dark UI uses separate surface colors. Test default locale pinned to zh-CN; added English/Japanese and color-scheme browser cases. Visual review and production verification pending.
  设置齿轮提供跟随系统/浅色/深色外观。系统模式实时跟随 `prefers-color-scheme` 变化，与 Canvas 海报主题和导出配色独立。深色界面使用独立的表面配色。测试默认语言固定为 zh-CN，并新增中英日语言及配色模式浏览器用例。视觉及正式环境验收仍待完成。


## v0.6.4 — TMDB grouped season search / 剧集季度分组搜索
- TV/animation results retain the full-series row; only the first result automatically expands its seasons, with other results loaded on demand. Season list is limited to 200 entries; regular seasons precede specials. Query suffixes such as 第三季, Season 3, S03, シーズン3 prioritize the requested season inside each expanded group. No automatic selection.
  剧集/动画结果保留整部剧集入口，仅第一条结果自动展开季度，其余按需加载。每个剧集最多展示 200 条季度，普通季度排在特别篇之前。支持第三季、Season 3、S03、シーズン3 等查询后缀，在各展开分组中优先显示指定季度，但不自动选择。

- New TMDB operations `seasons` and `season_detail` use the series ID and season number. Dedicated season posters and air year are selectable; source metadata keeps `source:'tmdb'`, `sourceId`, `kind:'season'` and integer `seasonNumber` in existing schema 2, including ranking entries. Existing full-series and film records unchanged.
  新增 TMDB 操作 `seasons` 和 `season_detail`，使用剧集 ID 和季度编号。可选独立季度海报及播出年份；现有 Schema 2 内的来源元数据保存 `source:'tmdb'`、`sourceId`、`kind:'season'` 和整数 `seasonNumber`，包括排行榜各名次。已有完整剧集和电影记录不变。

- TMDB UI requests use zh-CN/en-US/ja-JP based on interface language. New cache keys include operation, language, series ID and season number; miss throttling covers new endpoints. Other providers unchanged. No new secret required. Tests added for query parsing, metadata, cache isolation, lazy loading and language. Actual provider data and mobile visuals require deployment acceptance.
  TMDB 界面请求按界面语言使用 zh-CN/en-US/ja-JP。新缓存 Key 包含操作、语言、剧集 ID 和季度编号；未命中请求限流覆盖新接口。其他数据源不变，无需新增 Secret。新增查询解析、元数据、缓存隔离、按需加载及语言测试。真实数据源返回值及手机端视觉效果需部署后验收。


## v0.6.5 — Music ranking & cover resilience / 音乐排序与封面容错

- MusicBrainz song search retrieves up to 100 recordings using a boosted exact phrase plus a broader query in one request. Explicit `title / artist` constraints remain supported. Album and artist search keep their existing limits. A new cache schema invalidates previous MusicBrainz results; other providers retain their existing cache keys.
  MusicBrainz 歌曲搜索使用短语加权与宽松查询组合，在一次请求中召回最多 100 条录音。保留 `名称 / 艺人` 联合查询，专辑及艺人搜索维持原有限制。更新 MusicBrainz 缓存版本以淘汰旧排序，其他数据源缓存 Key 不变。

- Pure ranking module `functions/lib/music-ranking.js` groups conservative, recognized version suffixes by base title and artist identity. Scores use title match, capped distinct release-group (or edition) and recording counts, official album/single/EP signals, cover/tribute penalties and a small upstream relevance contribution. Explicit artist matches take priority. Prefer a relevant studio/official version; keep up to seven alternative recordings. Compilations are not excluded. This is heuristic ranking, not verified popularity or proof of original authorship; candidates absent from the first 100 cannot be recovered by ranking.
  独立纯排序模块 `functions/lib/music-ranking.js` 仅处理明确版本后缀，按基础歌名与艺人身份分组。依据标题匹配、设上限的不同发行组（或发行版本）及录音数量、正式专辑/单曲/EP 信号、翻唱或致敬标记惩罚及少量上游相关度加权；明确指定艺人优先。默认选择较匹配的正式录音，最多保留七个可展开版本。不硬过滤合辑。该排序为启发式算法，并非真实热度或原唱证明；前 100 条候选外的作品仍无法通过排序找回。

- Search results across all media categories use fixed-size thumbnail slots and theme-aware placeholders. MusicBrainz returns up to three thumbnail candidates per recording; failed images try the next candidate, and exhausted candidates show a placeholder. Unavailable detail posters are disabled, with a remaining cover or no-cover choice selected if necessary. Full-size export cover acquisition still uses the selected cover and existing failure handling.
  所有媒体分类的搜索结果使用固定尺寸缩略图及适配主题的占位符。每条 MusicBrainz 录音最多返回三张缩略图候选，失败时依次尝试，全部失败显示占位符。详情中的失效海报禁用，必要时切换剩余候选或无封面选项。高清封面获取仍使用所选封面与现有失败处理。

- No new provider, secret, storage schema or migration. Added offline synthetic ranking and browser regressions; these test behavior, not actual search quality. The live MusicBrainz recording response for Smooth Operator was inaccessible from the development session. Real provider snapshots, Hit@3, response times, cover availability and production Pages module bundling still require verification. ListenBrainz is deliberately deferred to v0.6.6.
  无新增数据源、Secret、存储 Schema 或迁移。新增离线模拟排序及浏览器回归用例；这些仅验证行为，不证明真实搜索质量。当前开发会话无法读取 Smooth Operator 的 MusicBrainz 实时录音返回。实际数据源快照、Hit@3、响应时间、封面成功率及 Pages 正式环境模块打包仍需验收。ListenBrainz 明确延后至 v0.6.6。

## v0.6.5.1 — Draft consistency & localization / 数据一致性与国际化

- Stable `awardType` and `labelMode` distinguish system award presets from user-edited labels, with `nameMode` for the default yearbook title. Presets localize on load; user-edited titles, works, creators, reasons, covers and rankings remain unchanged. Schema 2 remains compatible. Legacy drafts migrate in memory only; exact known label/English-title pairs are treated as presets (including the old generic TOP PICKS label when a media category is known). Recognized default yearbook names without an explicit mode are treated as presets; ambiguous or customized award labels are retained. Prior text is not rewritten in the stored record until a subsequent save. Back up JSON before downgrading; older versions may discard new optional fields.
  稳定的 `awardType`、`labelMode` 区分系统预设与自定义奖项，`nameMode` 区分默认年鉴标题。载入时本地化预设，用户修改的名称、作品、作者、理由、封面及排名保持原样。继续兼容 Schema 2。旧稿仅在内存中转换：明确匹配已知名称及英文标题的奖项视为预设（包括已有分类的旧版通用 TOP PICKS）；未标记模式的已知默认年鉴名称视为预设；不明确或自定义奖项保留。下次保存前不重写原存储记录。降级前请备份 JSON，旧版本可能丢弃新增可选字段。

- Category and award type are linked. Changing either preserves user text and covers, but detaches previous provider identity to avoid attributing an old work to a new type. Customized names remain until explicitly reset. Music/book search follows the selected award type; directors, actors and game characters are manual-only until suitable person/character lookup exists. Season awards require a season choice. Newly created demo awards have correct categories.
  分类与奖项类型联动。切换时保留用户文字及封面，解除旧来源标识，避免跨类型误关联。自定义名称保留至主动恢复预设。音乐与书籍按选定奖项类型搜索；导演、演员及游戏角色暂仅支持手动填写，待接入对应检索。年度季度必须选择具体季度。新示例奖项使用正确分类。

- Language changes retain the current tab, preview page, category selection and expanded awards when the same saved revision can be restored; sessionStorage is optional. Configured ranking slots remain editable, while blank slots are omitted from rendered ranking cards and copied text, retaining actual rank numbers; incomplete rankings do not claim a complete Top N. Shared canvas layout improvements are planned separately. Main-cover upload ignores removed/replaced awards after asynchronous processing.
  切换语言时若可恢复同一已保存版本，则恢复当前页签、预览页、分类选择及展开状态；sessionStorage 为可选机制。编辑器保留设定名次，海报和复制文案不输出空白名次并保留原排名编号；未完成榜单不标为完整 Top N。共享 Canvas 排版将在后续版本优化。主封面异步上传完成时忽略已删除或替换的奖项。

- Added migration, category/type changes, locale round-trip, view state and rank-gap tests. Actual mobile behavior, older-draft migration and export visuals still require production acceptance. No additional API, secret or new storage database is required.
  新增迁移、分类与类型变化、多语言往返、页面状态及名次空缺测试。真实移动设备、旧稿转换及导出视觉仍需部署后验收。无需新增 API、Secret 或存储数据库。

## v0.6.5.2 — Adaptive poster layout / 自适应海报排版

- Shared canvas rendering now measures actual text heights, balances image and text groups and adapts to the number of visible ranking entries. Portrait, square, landscape and text-only award layouts retain the user's fit choice. Ranking notes are supported even with ten entries; sparse ranks preserve original numbers. In fixed-size posters, unusually long text may still be shortened with an ellipsis.
  共享 Canvas 渲染按实际文字高度排列，平衡图文重心，并随有效名次数量调整布局。竖图、方图、横图及纯文字奖项保留用户的封面适配选择。Top 10 也支持奖项理由；空缺名次保留原编号。固定尺寸海报中超长文字仍可能以省略号截断。

- Summary pages adapt row height to the number of awards (up to eight per page), include the leading filled work's cover and corresponding creator, and distinguish the award label from the work title. The summary remains a winner overview rather than a complete ranking export.
  总榜每页最多八项，随奖项数量自适应行高，展示首个有效作品的封面及对应作者，区分奖项与作品标题。总榜仍为领衔作品概览，不替代完整排行榜海报。

- Word-aware wrapping preserves ordinary Latin words, season/episode number phrases and grapheme clusters where they fit; very long unbroken tokens may wrap. Branding and the six existing color themes are unchanged. All image exports continue using the shared renderer; no schema or provider changes.
  按词换行尽量保留完整拉丁字母单词、季度/集数短语及字素簇；超长不可分词允许拆行。保留品牌与六套原有配色主题，图片导出继续共用渲染逻辑；不修改数据结构及搜索接口。

- Added bounded-layout tests, mixed-language wrapping tests, a six-theme browser render matrix with sample PNG attachments, and summary preview/export pixel comparison. CI and actual device visual acceptance are required before claiming complete validation.
  新增布局边界、多语言换行测试、六主题浏览器渲染矩阵（附示例 PNG）以及总榜预览与导出像素一致性检查。完整验收仍需 CI 及真实设备视觉检查。

## v0.6.5.3 — Workflow regression and async safety / 组合操作回归与异步安全

- PNG, summary, ZIP, collage, gallery and video generation read a fixed visual draft snapshot captured at the start of each operation. Later edits do not alter the theme, year, page list or work/rank text of an in-flight export. Preview requests discard superseded results. Slideshow captures the current draft for each rendered frame; generated videos capture once for the entire recording. Image data strings are shared safely; rendering does not modify saved drafts.
  PNG、总榜、ZIP、拼图、整套海报和视频在每次生成开始时固定视觉草稿快照。后续编辑不会改变正在导出的主题、年份、页数或作品及排名文字。预览丢弃过时结果；幻灯片逐帧读取当前草稿，视频录制全程使用同一快照。封面图片字符串安全共享，渲染不修改保存数据。

- Closing search immediately invalidates the search generation. Old responses or cover application completions cannot update a newly opened search. Cover-upload tokens reject superseded uploads after removal, replacement or rank promotion; language switching is blocked while an upload is being processed. No storage schema, API or secret changes.
  关闭搜索时立即使当前请求失效，旧搜索结果或封面添加请求不能影响新开的搜索。封面上传标识拒绝移除、替换及排名提升后的过期操作；封面处理期间暂时禁止切换语言。不修改存储结构、API 或 Secret。

- Added deterministic stale-response tests, visual snapshot isolation, cover-operation tests and a combined workflow covering all five media categories, rank promotion, locale/appearance switching, backup restore, reload and ZIP export. These are automated browser simulations using fixtures; real devices, actual provider behavior and sustained large-draft stress testing remain acceptance tasks.
  新增过期响应、视觉快照隔离及封面操作测试，以及五大媒体分类、排名提升、语言与外观切换、备份恢复、重新加载及 ZIP 导出的组合流程测试。自动化浏览器使用模拟数据；真实设备、真实数据源和大容量草稿持续压力测试仍需验收。

## v0.6.6 — Optional ListenBrainz popularity / 可选收听热度增强

- Song search retains MusicBrainz recall, title/artist matching, official releases and version grouping. Public [ListenBrainz recording popularity](https://listenbrainz.readthedocs.io/en/latest/users/api/popularity.html) adds a bounded bonus based on the maximum unique-listener count among up to two representative recordings per group, for the top 25 baseline groups (at most 50 MBIDs). The bonus is capped at 24 points; explicit artist priority and representative recording selection remain unchanged. Album and artist searches do not use this signal. Listener counts are not summed and do not represent worldwide popularity.
  歌曲搜索保留 MusicBrainz 召回、名称及艺人匹配、正式发行与版本聚合。公开 ListenBrainz 录音热度接口对基础排序前 25 组、每组最多两个录音（最多 50 个 MBID）获取独立听众数，取组内最大值并给予最多 24 分的附加权重。指定艺人的优先级及代表录音选择不变，专辑和艺人搜索不使用该信号。不累加听众数，也不将其视为全球流行度。

- One optional batch request, 1.2-second deadline including response parsing, no retries on the request path. Successful counts and explicit null counts are cached per isolate for 24 hours (maximum 4096 entries). Missing, malformed, throttled or unavailable data falls back to the baseline or available cached counts. Per-isolate best-effort throttling honors rate-limit headers; requests are skipped while busy or cooling down. No shared cross-request promises or new bindings. Global distributed limits are not guaranteed; successful search responses, including baseline fallback, may be cached by the existing five-minute cache.
  单次可选批量请求，包含响应解析在内的额外截止时间为 1.2 秒，请求路径不重试。有效计数及明确的 null 计数在单个 isolate 内缓存 24 小时（最多 4096 条）。缺失、格式错误、限流或服务不可用时退回基础排序或使用已有缓存计数。单实例尽力限流并遵守限流响应头，忙碌或冷却期间跳过请求；不跨请求共享异步 Promise，无需新增绑定。无法保证分布式全局限流；成功搜索响应（包括降级结果）可能由现有缓存保留五分钟。

- No user authentication, personal listening history, Secret or schema change. Only public recording MBIDs are sent to ListenBrainz. Tests use synthetic counts and mocked responses; real search accuracy, provider availability, latency and Hit@3 need production evaluation in v0.6.7.
  无需用户登录、个人收听历史、Secret 或数据结构变更。仅向 ListenBrainz 发送公开录音 MBID。测试使用模拟计数及响应；实际搜索准确率、服务可用性、延迟与 Hit@3 需在 v0.6.7 正式验收。

## v0.6.7 — Search evaluation (phase 1) / 搜索评测（第一阶段）

- Fixed, reviewable music benchmark: 16 queries and 18 intended title/artist targets spanning ambiguous titles, cover versions, explicit artist queries, Chinese/Japanese titles, albums and artist lookup. Expected targets are editorial test expectations, not universal popularity labels. Run `node tests/music-search-benchmark.mjs --self-test` to check the metric logic and `node tests/music-search-benchmark.mjs` to measure the deployed API with Node 22. Set `YIT_BENCHMARK_BASE` to an HTTPS preview deployment or localhost if needed.
  固定且可审查的音乐评测集包含 16 个查询及 18 个预期作品/艺人目标，覆盖同名歌曲、翻唱、指定艺人、中日文标题、专辑及艺人检索。预期目标属于人工测试标准，并非全球热度定义。使用 Node 22 执行 `node tests/music-search-benchmark.mjs --self-test` 验证指标逻辑，执行 `node tests/music-search-benchmark.mjs` 测量已部署 API；可通过 `YIT_BENCHMARK_BASE` 指定 HTTPS 预览环境或本机。

- Measures target-level Hit@1/3/15 on successful responses, end-to-end Hit@3 including request failures, query-level any/all target Hit@3, successful search p50/p95 latency, and sampled thumbnail availability with fallback candidates and basic image signatures. Transient image failures are reported separately from confirmed unavailable covers. Three repeat queries record cache headers and latency; no cold-cache guarantee. Artist photos are excluded. Raw public search results are saved as JSON in the workflow artifact for 14 days. No private data or credentials required.
  衡量成功请求的目标级 Hit@1/3/15、包含请求失败的端到端 Hit@3、查询级任一/全部目标 Hit@3、成功搜索的 p50/p95 延迟，并通过候选封面及基本图片签名检查抽样缩略图可用性。临时图片故障与确认不可用分开统计。三次重复查询记录缓存响应头和延迟，不保证冷缓存；不统计艺人照片。公开搜索结果作为 JSON 工作流产物保留 14 天，无需私人数据或凭据。

- This phase establishes measurement only; it does not change the production ranking, cache, UI or version number. Actual results must be collected before algorithm tuning. The live benchmark runs on relevant pull-request changes and can also be manually dispatched after merging. Network failures are reported, not silently converted to ranking misses.
  本阶段只建立测量机制，不修改正式站排序、缓存、界面或版本号。收集实际结果后再调优算法。评测在相关 PR 变更时运行，合并后也可手动触发。网络故障单独报告，不静默转换为排序未命中。

### Observed baseline — 2026-12-04 / 实测基线

The first production benchmark ([Actions run 47335698969](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47335698969)) completed 12 of 16 queries successfully; four returned HTTP 429. Among 14 targets in successful queries, Hit@1 was 64.29%, Hit@3 78.57%, Hit@15 85.71%; end-to-end Hit@3 across all 18 targets was 61.11%. All 14 sampled thumbnail checks succeeded. Successful-query p50/p95 latency was 1080/2077 ms. Two repeated requests were cache hits (21 and 47 ms). These figures describe one run, not a sustained service-level guarantee. The 429 source is not established by these logs.
首轮正式站评测中 16 个查询成功 12 个，4 个返回 HTTP 429。成功查询的 14 个目标中，Hit@1 为 64.29%，Hit@3 为 78.57%，Hit@15 为 85.71%；全部 18 个目标的端到端 Hit@3 为 61.11%。14 个抽样缩略图均可用。成功请求 p50/p95 为 1080/2077 ms；两个重复请求命中缓存，耗时 21 和 47 ms。这是单轮结果而非长期服务保证，日志不足以确认 429 来源。

### Candidate experiment / 候选算法实验

The next experiment compares the v0.6.6 ranker with a wider popularity reranker on identical raw rows, then compares a one-request recall variant using optional exact-title and official release / primary release-type boosts. Albums additionally sample public release-group listener counts. Up to 100 recording/release-group IDs per popularity batch, up to two batches per query during offline evaluation; this is not a production request budget. Raw MusicBrainz rows and public ListenBrainz counts are retained in a 14-day artifact. The experiment calls upstream services directly, so latency and rate limits are not directly comparable to the deployed endpoint. Metrics compare only paired successful queries and report provider statuses separately. Production code and version remain unchanged until actual evidence supports a change.
下一轮实验对同一批原始数据比较 v0.6.6 与更广范围热度重排，再比较使用可选精确标题及正式发行/主要发行类型加权的单请求召回变体。专辑额外抽取公开发行组独立听众数。离线评测每批最多 100 个录音或发行组 ID，每个查询最多两批；这不是生产请求预算。原始 MusicBrainz 数据及公开 ListenBrainz 计数保留在 14 天有效的工作流产物中。实验直接请求上游，响应时间与限流不可直接等同于正式站；仅对成对成功查询比较命中率，并单独报告上游状态。实际数据支持变更前不修改生产代码或版本号。

### Offline replay findings and rate-limit diagnostics / 离线重放结论及限流诊断

On the captured 13-query / 15-target paired set ([offline replay](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47338438581)), baseline Hit@1/3/15 counts were 8/10/11; widened recall with baseline ranking achieved 9/11/12; widened recall with stronger popularity achieved 10/10/11; rank fusion achieved 9/10/12; album-only tuning achieved 9/10/11. The two album targets are insufficient to establish generalization. Radiohead's Creep was absent from both retrieved pools; combining them did not solve recall. Wider recall would also require additional production requests. The experimental ranking remains isolated from the production adapter; no artist-specific hardcoding or weight changes are applied.
在固定的 13 个查询、15 个目标成对样本上，基础排序的 Hit@1/3/15 命中数为 8/10/11；合并召回后沿用基础排序为 9/11/12；合并召回后增强热度排序为 10/10/11；排名融合为 9/10/12；仅专辑调优为 9/10/11。两项专辑样本不足以证明泛化。Radiohead 的 Creep 在两个召回集合中均缺失，合并未解决问题；扩大召回还会增加生产请求。实验算法继续与生产适配器隔离，不硬编码艺人或更改排序权重。

A later deployed benchmark ([run 47338438446](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47338438446)) succeeded on 10/16 requests, with six HTTP 429 responses; end-to-end Hit@3 was 50%. The 429 responses had X-YIT-Cache: MISS, consistent with an adapter-side failure rather than the site's pre-adapter miss budget, but did not distinguish upstream overload from adapter queue saturation. New responses expose fixed, non-identifying rateLimitSource values (site_miss_budget, musicbrainz_upstream, musicbrainz_cooldown, musicbrainz_queue), optional upstreamStatus and retryAfter. The MusicBrainz adapter observes an isolate-local cooldown after 429/503 and retries once only for a short explicit Retry-After (at most 2.5 seconds, with no other queued work at the decision point). Errors remain uncached. No distributed rate-limit guarantee or demonstrated production improvement yet. Benchmark output records these fields.
后续正式站评测 16 次请求成功 10 次、6 次 HTTP 429，端到端 Hit@3 为 50%。429 响应带有 X-YIT-Cache: MISS，与适配器层故障相符而非站内前置限流，但无法区分上游过载与适配器队列饱和。新增固定且不包含身份信息的 rateLimitSource、可选 upstreamStatus 和 retryAfter。MusicBrainz 遭遇 429/503 后启用单实例冷却，仅当明确的 Retry-After 不超过 2.5 秒且决策时无其他排队请求才重试一次；错误仍不缓存。尚未证明正式站改善，也不保证分布式全局限流。评测输出记录这些字段。
