# Year in Taste · v0.4.2 Public Beta

个人年度最佳编辑器。无需登录、无需后端。支持自定义奖项、图片上传、主题、自适应封面排版、高清 PNG、批量系统分享、拼图/长图、自动幻灯片、无声竖屏视频（Beta）、ZIP 和 JSON 备份。

## 部署
将 `index.html` 放在公开 GitHub 仓库根目录。Settings → Pages → Deploy from a branch → main → /(root) → Save。

## 数据与隐私
草稿和图片保存在当前浏览器。跨设备或从本地 HTML 迁移到网站时，请使用 JSON 导出和导入。没有服务器端账号或同步，也没有分析追踪代码。公开版仅含通用示例；用户需自行确认上传素材的使用权。

## Beta 测试说明
手机布局和系统图片分享依赖浏览器支持。真实 iOS Safari、Android 和 Windows ZIP 安全策略仍需实机验证。若 ZIP 被拦截，使用单张 PNG 导出，不要绕过组织安全限制。

## v0.4 手机导出
- 默认按图片宽高比选择竖版、方形或横版布局，可手动切换；无封面使用文字布局。
- 单张通过系统分享或长按高清图保存；系统不允许网页静默写入相册。
- 批量分享与拼图每组最多 9 张，浏览器不支持批量分享时可长按图片。长图在部分设备上可能触发 Canvas 尺寸限制。
- 自动幻灯片支持全部卡片；无声视频每段最多 20 张，720×1280、24 FPS 目标帧率，优先 MP4，回退 WebM。视频录制期间保持网页在前台；不同浏览器的格式、性能、系统分享和相册兼容性仍需实机测试。
- 原有 JSON 与本地存储继续兼容。所有新功能在浏览器本地处理，无需后端。

## v0.4.1 草稿恢复与可靠性
- 草稿采用带 SchemaVersion、Revision、时间戳的记录。读取旧版 IndexedDB / LocalStorage 草稿，编辑后迁移到新键；不会清除旧键。降级到旧版代码时不能读取新键的最新草稿，请先备份 JSON。
- 优先比较最新版本；保留上一次成功保存的草稿，数据管理中可恢复。小型草稿另有同步紧急日志，异常退出后尝试恢复。较大的图片草稿仍依赖异步 IndexedDB，不能保证在强制终止时零丢失。
- 通过数据库事务版本检查、Storage 事件和 BroadcastChannel 检测多标签冲突，暂停覆盖性保存，并提供备份/重新载入入口。仅 LocalStorage 降级模式的并发操作不能保证严格原子性。
- 视频失败或取消可直接重试，已完成且不超过 40 MiB 的视频尝试保存在 IndexedDB；重新打开视频页面可恢复上一次视频。录制中断不支持断点续录。
- 浏览器清理存储、设备更换、跨域访问仍需 JSON 备份。真实 iOS Safari 强制退出、多标签竞争与视频存储仍需实机测试。

## v0.4.2 QA / 回归测试
- BUG-001：草稿超过同步日志限制或写入日志失败时，移除旧日志，避免错误恢复。超大草稿仍可能在强制关闭时丢失未提交修改。
- BUG-002：LocalStorage 备用存储将当前及上一版本作为一个 JSON 记录原子写入，兼容此前独立历史键。空间不足会保留已成功写入的旧记录；仅本地存储模式仍不具备跨标签事务保证。
- Node 回归测试：`node --test tests/regression.cjs`（28 个用例）。
- 浏览器测试：`npm install --no-save --package-lock=false @playwright/test@1.56.1`，`npx playwright install chromium webkit`，`npx playwright test`。8 个场景 × 3 个项目：桌面 Chromium、Pixel 7 模拟 Chromium、iPhone 13 模拟 WebKit。
- GitHub Actions：PR 和 main 提交触发 Regression QA；浏览器报告保留 7 天。合并前检查两个 job 是否通过；未配置强制分支保护规则。WebKit 模拟不等同真实 iOS Safari，系统相册分享、视频编码和手机异常关机仍需实机验证。

## v0.5.0 — Top N 排行榜
- 在奖项区选择「＋ 排行榜」或将现有奖项的榜单类型切换为单项最佳 / Top 3 / Top 5 / Top 10。第 1 名复用原作品、作者、封面及理由字段，其余名次提供作品与补充信息，可上下调整；第 1 名需直接编辑，暂不提供交换第 1 名与其他名次的按钮。
- 缩短排行榜时，如果将移除有内容的名次，先提示确认。排行海报、总榜、文案、PNG、ZIP、拼图、视频复用同一渲染及导出链路。每个排行榜输出一张海报，Top 10 为紧凑版（不展示长理由），完整理由仍保留于数据与文案。
- JSON 与草稿的 schemaVersion 仍为 2，增加可选 ranking 数组；旧数据迁移为单项最佳。降级到 v0.4.x 后编辑可能丢失新增排名字段，回滚前请备份 JSON。
- 新增 4 个 Node 用例及 1 个 E2E 场景（3 个浏览器项目）。此版本不包含国际化，多语言将独立开发。

## v0.5.1 — 内容分类与批量导入
- 默认五大类：电影、剧集、游戏、音乐、书籍；另有自定义入口。子类型只是可编辑模板，不限制作品、奖项或封面。旧草稿通过已知奖项名称推断分类，未知类型保留为自定义。
- 批量导入每行一个作品，可带序号，用 Tab 或 `|` 分隔作品名与作者。预览后追加，不覆盖已有奖项。排行榜最多10个作品（允许2–10个任意长度），独立奖项模式受总数100个限制。
- 新增可选 category、media 元数据（source、sourceId、originalTitle、year）；手动作品无须来源。仍使用 schemaVersion 2，旧稿可读；降级编辑前请备份 JSON。
- 本版不联网匹配作品、不自动获取封面。真实 TMDB/IGDB 等 API 需另行接入与配置，用户可继续手动上传、更换、移除封面。
- 新增4个 Node 用例与3个 E2E 场景，运行现有 GitHub Actions 全量回归。

## v0.5.2 — TMDB 在线搜索
- 电影与整部剧集支持中文、英文、日文等名称查询；选中结果后加载详情、电影导演或剧集主创、年份与最多12张候选海报。可选不使用海报、手动上传或替换、手动修改所有标题与补充信息。已有电影或剧集奖项以及排行榜名次也支持查询，仍只有第一名支持独立封面。
- Cloudflare Pages Functions 路径 `/api/tmdb`；生产环境设置加密 Secret `TMDB_ACCESS_TOKEN`（Read Access Token），需要重新部署才能生效。Preview 环境按需要单独配置。GitHub Pages 纯静态部署不支持搜索，仍可手动编辑。绝不将真实 Token 写入仓库、前端、日志或测试。
- API 仅允许固定的 TMDB 主机和搜索、详情、海报操作，校验参数、限制结果数量和图片大小、过滤成人结果、处理认证/限流/网络异常。封面转成现有的本机 JPEG 数据格式，避免 Canvas 跨域问题。查询会发送给 TMDB；榜单不上传。
- 关于/数据来源区域显示 TMDB 署名和免责声明。API 非商业条件与第三方图片版权仍需遵守。建议公开推广前配置 Cloudflare 请求频率限制，当前未实施全站强制限流。
- CI 使用模拟 API 响应，不消耗真实配额；实际 Cloudflare Secret、TMDB 连通性、Logo 可访问性需部署后验证。季度、人物、批量联网匹配和其他三类 API 后续实现。

## v0.5.3 — IGDB 游戏搜索
- 游戏名称、开发商、年份、封面及官方 artwork；搜索结果和排行榜继续支持手动修改、上传或移除封面。中文等别名在原始搜索无结果时补查，覆盖程度取决于 IGDB 数据；不保证中文本地化或俗称命中。
- Twitch 开发者应用须为 Confidential，Cloudflare Pages Production Secrets：`IGDB_CLIENT_ID` 与 `IGDB_CLIENT_SECRET`。后端 `/api/igdb` 通过 client_credentials 取得 app access token，在当前运行实例缓存并自动按有效期更新；不需要用户 Twitch 登录。
- 固定上游主机、拒绝重定向、过滤查询语法字符、参数及图片限制、实例内请求节流。此节流不是全局限流；公开推广前仍需配置全站限流。
- CI 使用模拟 OAuth 和 IGDB 返回值；实际凭证及公网部署需验证。IGDB 非商业使用遵守 Twitch Developer Service Agreement，注意封面权利。

### v0.5.3 — Search-first editor
- 搜索作为主操作，手动添加保留；删除批量文本导入入口及解析逻辑（现有奖项、排行榜与 JSON 备份仍兼容）。电影、剧集、游戏支持停止输入约 500ms 自动搜索及手动提交；切换查询或关闭窗口时取消旧请求。移动端搜索使用全屏对话框，排行榜各项搜索入口独立排版。音乐、书籍、自定义在数据库接入前保留手动添加。

### v0.5.3.1 — IGDB 中文搜索修复
- 原名/别名搜索无结果时查询 IGDB `game_localizations`，返回记录中的本地化名称；为博德之门系列提供有限的明确中英文查询映射。未收录的本地化名称仍可能无结果，支持英文搜索及手动填写。不是完整中文游戏词库。

## v0.5.4 — MusicBrainz 音乐搜索
- 三类：歌曲（recording）、专辑（release-group）、艺人（artist，含乐队）。无需 API 密钥，旧音乐人/乐队奖项继续兼容。歌曲/专辑封面由 Cover Art Archive 提供，艺人照片手动上传；年份/封面覆盖取决于来源。搜索和详情使用本机缓存及每实例约 1.1 秒请求间隔；生产大流量需全局限流，当前未验证实际 Cloudflare 连通性。音乐自动搜索防抖 850ms。

## v0.5.5 — Open Library 书籍搜索
- 支持书籍/小说、作家搜索；书籍可用书名、作者、ISBN，选择作品后获取作者、首次出版年份与候选封面（作品级，不保证精确对应 ISBN 版本）。作家照片若无可手动上传。无 API 密钥；缓存和限流仅限当前实例。中文、日文覆盖取决于 Open Library 数据，真实公网连接尚待验证。

## v0.5.6 — 搜索体验与基础防护
- 歌曲/专辑支持 `名称 / 艺人` 联合检索；歌曲同标题同艺人记录分组，当前结果中较早发行记录优先展示，其他版本可展开选择（不保证原版或完整版本列表）。专辑优先匹配完整标题及 Album 类型。
- API 中间件对成功的公开 JSON 搜索/详情按原有 Cache-Control TTL 缓存；Cloudflare Cache API 缓存仅在当前数据中心共享，不是全局缓存。每实例按来源 IP 与数据源对未命中请求实行短时令牌桶（突发12，约每秒恢复1），不持久记录 IP、不设每日配额。错误不缓存，图片仍按现有代理策略。没有部署级 WAF、跨区域全局限流或全局请求合并；公开推广前需进一步配置。缓存可能包含公开作品查询词。所有榜单继续本地保存。

### Open Library production diagnostics
- Distinguishes upstream forbidden, invalid JSON, network and timeout responses; logs only operation, kind, error code and HTTP status. Optional server-side `OPENLIBRARY_CONTACT_EMAIL` should be a real application contact mailbox, as recommended by Open Library; no API key. Does not bypass upstream restrictions. Request-local fetch with per-instance slot scheduling avoids shared in-flight I/O across Worker requests. Live cause and success remain unverified.

## v0.6.0 — Editorial Studio
- Same-route product introduction with safe start/sample entry; existing editor, preview and exports remain directly accessible. Responsive editorial typography, green/cream palette, cleaner section hierarchy, preview and dialogs. Original CSS-only sample graphics, no additional network assets.
- Adds Forest Yearbook (`editorial`) and Terracotta (`terracotta`) theme palettes and cover layouts; existing themes, canvas dimensions, JSON schema, draft recovery and export formats unchanged. New theme identifiers fall back to vintage when opened by older versions. New layouts are initial designs, browser and actual visual review required.

### Product copy
- Replaced conversational onboarding copy with short product labels, removed duplicate demo entry and instructions, moved device-specific saving guidance into expandable help. Retains privacy notices, provider attribution, destructive-action confirmation, error and recovery instructions. Version remains v0.6.0 Beta.

## v0.6.1 — Ranking covers
- All media categories and custom rankings support independent local cover uploads per rank; online search can select a cover for any rank for supported providers. Images and source metadata move with the work, including promotion into first place; award-level note and layout remain fixed.
- Top 3/5 use vertical adaptive image/text rows; Top 10 uses two columns. All formats share the canvas renderer. Missing covers render as text without empty image boxes. Secondary covers compressed to 640px; IndexedDB remains primary storage and fallback journal size accounting includes rank covers. Existing schemaVersion 2 drafts import unchanged; older app versions may discard secondary covers, so back up before downgrading. Visual and live browser acceptance pending.

## v0.6.2 — 本机存储管理
- 数据管理内新增可展开的容量估算、清理视频缓存、清理恢复备份、清除全部本地数据。容量为应用可读取记录的序列化估算，不等于浏览器/系统实际磁盘占用。
- 视频缓存最长 7 天，在打开应用或恢复视频时清理，不依赖后台任务；单个视频仍限制 40 MiB。清理不删除用户已下载到相册或文件的副本。
- IndexedDB 保存成功后，当前+前一版本序列化超过约 1.8 MB 时 LocalStorage 不再重复保存前一版本；IDB 仍保留恢复记录，异常时保留原有备用机制。清理恢复备份不删除当前已保存年鉴；其他标签页最近的未保存日志保留。全部清除需两次确认，以无个人内容的空白修订标记防止旧标签页覆盖。数据库不可用时拒绝清理，避免误删仅有副本；提示先备份。
- CI 新增容量、过期、清理、跨标签页、旧稿保护测试。仍需实际手机存储和部署验收。浏览器实际容量及回收由系统管理。

## v0.6.3 — Languages & appearance
- Simplified Chinese, English and Japanese UI; initial locale follows browser (unsupported languages fall back to English), manual language setting applies after safe save/reload. Static menus, form labels, generated UI statuses, preset names and new/default poster text localized through a bundled dictionary. Existing user-entered and imported content remains unchanged, including old award labels. Search results retain provider-supplied language; no machine translation. Fixed English editorial brand text remains unchanged. Preferences stored separately from draft data.
- Settings gear with System/Light/Dark appearance. System appearance tracks live prefers-color-scheme changes; independent of canvas themes/export colors. Dark UI uses separate surface colors. Test default locale pinned to zh-CN; added English/Japanese and color-scheme browser cases. Visual review and production verification pending.

## v0.6.4 — TMDB grouped season search
- TV/animation results retain the full-series row; only the first result automatically expands its seasons, with other results loaded on demand. Season list is limited to 200 entries; regular seasons precede specials. Query suffixes such as 第三季, Season 3, S03, シーズン3 prioritize the requested season inside each expanded group. No automatic selection.
- New TMDB operations `seasons` and `season_detail` use the series ID and season number. Dedicated season posters and air year are selectable; source metadata keeps `source:'tmdb'`, `sourceId`, `kind:'season'` and integer `seasonNumber` in existing schema 2, including ranking entries. Existing full-series and film records unchanged.
- TMDB UI requests use zh-CN/en-US/ja-JP based on interface language. New cache keys include operation, language, series ID and season number; miss throttling covers new endpoints. Other providers unchanged. No new secret required. Tests added for query parsing, metadata, cache isolation, lazy loading and language. Actual provider data and mobile visuals require deployment acceptance.
