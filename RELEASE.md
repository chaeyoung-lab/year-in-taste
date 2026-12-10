# Year in Taste — 开发路线与验收 / Roadmap & acceptance

Updated: 2026-12-10 (JST).

当前方向：v0.7.0 Beta PWA 基础已合并；根据 iPhone 实际编辑反馈，进入 v0.8.0 Beta 编辑体验重构，优先解决连续新增与界面拥挤。保持既有数据结构、搜索和海报渲染，不扩大其他功能范围。
Current direction: v0.8.0 Beta editor workflow redesign based on mobile feedback, while preserving v0.7.0 PWA, data and export functionality.

本路线替代旧版固定发布日期及功能冻结计划。不指定发布日期，不按日期强行发布；以功能验证与数据安全为准。保留 local-first、无需登录、跨平台的产品定位。

## 1. 当前基线 / Current baseline

| 项目 | 状态 |
| --- | --- |
| JSON 导入保护 | PR #23 已合并 |
| MusicBrainz 调度、超时及封面处理 | PR #24 已合并 |
| ListenBrainz 取消及异常处理 | PR #25 已合并 |
| TMDB、IGDB、Open Library 超时、图片与调度修复 | PR #26 已合并 |
| 中日文 IME 搜索保护 | PR #27 已合并，后续 main 自动化通过 |
| Canvas 图片资源释放 | PR #28 已合并，后续 main 自动化通过 |
| 视频录制生命周期 | PR #29 已合并，合并前自动化通过 |
| 高清图片弹窗异步保护 | PR #30 已合并，合并前自动化通过 |
| 移动端响应式、触控、底部导航及部分安全区域 | 已实现 |
| IndexedDB、JSON 备份、系统分享及图片/视频导出 | 已实现，真实 iPhone 验收仍需完成 |
| Manifest、独立应用配置、专属图标 | PR #32 CI 通过，已合并 `fcf0fa0` |
| Service Worker、离线缓存 | PR #34 CI 全通过并已合并 `abd3b16`；真机待验收 |
| 弱网保护、版本等待更新 | PR #35 CI 通过并已合并 `4e4943e`；真机待验收 |

最近已验证的 main 基线：`abd3b16bd5379545ff47c23726fd0c717843ee41`，Regression QA 与 Pages 工作流通过。PR #35 已通过合并前 CI；合并后的 main 与版本号更新部署仍需确认。#29/#30 合并后的 `a01e26d` 亦通过整体回归及 Pages 工作流；早期 `f8ff868` 有一次 MusicBrainz 短重试测试失败，PR #31 针对该边界单独修复，CI 通过并已合并 `cfeb0a0`。模拟 WebKit 不等于真实 iOS Safari 或主屏幕应用。线上实际提供商、长期存储、原生分享仍需真实环境验证。

## 2. 开发顺序 / Development sequence

| 阶段 | 范围 | 状态 |
| --- | --- | --- |
| 1 | 后端稳定性及数据导入修复 | 本轮完成 |
| 2 | 前端代码审查：异步、Canvas、图片/视频、资源释放、多语言 | 本轮完成；真机验收后置 |
| 3 | PWA 基础：Manifest、图标、standalone、安全区域、键盘 | #32/#33 已合并；最终真机验证待完成 |
| 4 | 离线与数据安全：缓存更新、离线编辑及备份迁移 | #34/#35 已合并；数据迁移与真机验收待完成 |
| 5 | iPhone 真实使用体验：导出、分享、视频、性能 | 待验证及优化 |
| 6 | 音乐搜索召回、排序、别名及海报视觉 | 后置 |

原则：只修复可确认的代码缺陷；无缺陷不强行重构。每次变更有明确范围、回归测试、通过后合并，随后核对 main。PR #22 只保留为实验依据，未证明收益前不采用其生产算法。

## 3. 前端代码审查 / Frontend review

- [x] 后端 API 及 JSON 导入保护本轮审查。
- [x] PR #27 合并（`63857eb`）。
- [x] PR #27 合并后 main 回归及部署验证（后续 main `23a0c19`）。
- [x] 本轮异步渲染、Canvas 释放与图片导出缺陷修复。PR #28 已合并（`fcd3e21`），后续 main `23a0c19` CI 通过；真机内存验证移至阶段 5。
- [x] 本轮视频录制取消、停止事件超时及帧异常修复。PR #29 解决冲突后的 CI 通过，已合并（`f8ff868`）；真实编码与缓存恢复移至阶段 5。
- [x] 本轮动态 tr 文案键核对及现有语言往返测试检查。真实设备中英日混合内容与交互留待阶段 5。
- [x] 本轮已发现的事件监听、对象 URL 与过时响应问题。PR #30 已通过 CI 并合并（`a01e26d`）。
- [x] #29/#30 合并后最终 main 回归及 Pages 工作流确认；本轮审查收尾。
- [x] 独立 PR #31：MusicBrainz 短 Retry-After 提前唤醒保护，CI 通过并已合并 `cfeb0a0`。

## 4. PWA 实施范围 / PWA scope

### P0 — 基础与数据安全
- [ ] Web App Manifest：PR #32 已实现，使用相对 start URL、scope、由 start URL 默认确定应用 id、standalone 和品牌配色；双路径自动化验证通过，已合并 `fcf0fa0`；真机安装待确认。
- [ ] 应用图标及 Apple Touch Icon：PR #32 已加入深绿/米白 Y. 标识，192/512/180 PNG，CI 通过并已合并；主屏幕实机确认待完成。
- [ ] iPhone 安装引导：PR #33 已实现可关闭的提示、设置内重新查看、独立模式隐藏及中英日文案；与 #32 整合后的 CI 通过，已合并 `8831fe3`；真机确认待完成。
- [ ] 独立模式、顶部/底部安全区域、横屏、动态视口及软键盘：PR #32 安全区域修复已合并；PR #33 visualViewport 键盘保护整合后 CI 通过并已合并；真机验证待完成。
- [ ] 验证 Safari 和主屏幕应用数据边界，不假设两者共享草稿。保留 JSON 迁移及备份提示。
- [ ] 验证旧稿、恢复机制、存储失败及配额；如使用持久化请求，必须检测支持且拒绝时仍可编辑，不能承诺数据永不被清除。

### P1 — 离线、更新和系统集成
- [x] PR #34：Service Worker 仅缓存同源、当前 scope 的根页面 HTML；离线启动模拟集成通过，已合并 `abd3b16`。
- [x] PR #34：离线启动、编辑、保存、PNG 导出及离线搜索提示；三类浏览器集成测试通过，真实 iPhone 飞行模式另行验收。
- [x] PR #34/#35 网络优先回退、5 秒导航时限、完整 HTML 后写入缓存、版本缓存升级及编辑中等待更新自动化验证通过，已合并；真机验收待完成。两者均不调用 skipWaiting 或强制刷新。
- [x] PR #34 仅缓存明确应用壳，自动化验证排除搜索词、API 和其他资源；不扩大既有数据收集。
- [ ] 验证 iPhone 文件导入、系统分享、相册保存；支持受限环境下的下载/手动保存替代路径。
- [ ] 验证视频编码、播放、分享及取消重试；不承诺所有 iOS 版本均支持同一格式。

### P2 — 体验与搜索优化
- [ ] 依据真机测量优化启动、预览、内存与操作步骤。
- [ ] 搜索召回与排序：同名歌曲、原版/翻唱/重制、指定艺人及跨语言别名。复用现有 benchmark 与 offline replay，以证据决定变更。
- [ ] 海报视觉和混合语言布局的迭代，不影响已有内容与备份兼容。

## 5. 验收 / Acceptance

记录实际 pass/fail/not tested、commit、环境、iOS 版本及证据。自动化测试与真机验收分开；未勾选代表尚未确认。

### P0 — 数据安全及核心流程
- [ ] JSON 导入/导出往返完整保留文字、图片、排名及主题；无效备份不能覆盖有效草稿。
- [ ] 刷新、关闭重开、旧版草稿迁移、配额异常及多标签冲突均无静默数据覆盖或虚假保存成功。
- [ ] 实际 iPhone：Safari 创建带特殊文字、排名与图片的草稿；导出 JSON；在 Files 中定位文件；安装主屏幕应用，导入并逐项核对，关闭重开验证持久化；确认原 Safari 草稿未被删除。
- [ ] 主屏幕启动为独立应用；竖屏、横屏、软键盘及安全区域不遮挡操作。
- [ ] 已成功安装并缓存的应用，在飞行模式可重新启动、编辑保存及生成海报。
- [ ] 应用版本更新不覆盖草稿或丢失未保存编辑；缓存异常可恢复。
- [ ] 五大分类、自定义奖项、Top N、手动输入、海报导出与分享均正常；数据源异常不影响编辑。
- [ ] PC 与 Android 原有流程不退化，中英日切换保留用户内容。
- [ ] 安全及隐私无回归；不得意外公开草稿、凭据或新增搜索词记录。

### P1 — 真机体验与质量
- [ ] 实际 iPhone Safari 与主屏幕应用均验证图片生成、保存相册、系统分享及 JSON 导入。
- [ ] 实际 iPhone 验证视频生成、播放、保存/分享及异常后的替代路径。
- [ ] 长草稿、连续导出、内存占用及异常关闭的真实设备检查。
- [ ] MusicBrainz 等提供商使用受控上游验证真实 Workers 环境的并发、取消、间隔、超时与冷却；不对公共上游进行压力测试。现有调度为单 isolate 尽力控制，并非全局限流。
- [ ] 搜索质量通过固定离线数据与真实请求分开测量；记录成功率、覆盖率、Hit@3、p50/p95、样本量及排除项，不把上游失败计作排序缺陷。

### 合并与发布原则
发现可复现的数据丢失、隐私问题、核心流程失效或必过测试失败，不发布该变更。每轮核对 CI、实际影响与回滚目标；真实 iPhone 验收未完成时不得宣称完全适配。最终发布由项目维护者决定，不设未经确认的冻结日期。

## 6. 暂不纳入 / Out of scope

账号、服务器端草稿同步、云数据库、社交功能、Swift 原生 App、大规模前端框架重构、新数据源、默认搜索词遥测，以及未经评估的生产搜索算法替换。普通浏览器访问和静态备用站继续可用。

## 7. 权利与隐私 / Rights & privacy

保留提供商归属声明；素材权利归对应权利人，提示不等于授权。新增数据源或素材分发前核查适用条款。坚持本地优先，不默认上传私人草稿或新增分析追踪。

## Evidence

- [PR #21: search benchmark and rate-limit diagnostics](https://github.com/chaeyoung-lab/year-in-taste/pull/21)
- [Production benchmark](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47339369275): successful searches 14/16 → 16/16; end-to-end Hit@3 10/18 → 12/18; sampled covers 16/18 → 18/19. Limited observations, not causal proof.
- [PR #22: experimental recall probe](https://github.com/chaeyoung-lab/year-in-taste/pull/22)
- [Offline recall replay](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47348316032): 11 paired queries, 14 targets; union Hit@3 8/14 vs baseline 6/14, with six queries excluded. Experimental only, no production adoption.

- [PR #23: backup import guards](https://github.com/chaeyoung-lab/year-in-taste/pull/23)
- [PR #24: provider scheduling and MusicBrainz timeouts](https://github.com/chaeyoung-lab/year-in-taste/pull/24)
- [PR #25: ListenBrainz cancellation](https://github.com/chaeyoung-lab/year-in-taste/pull/25)
- [PR #26: provider body deadlines and scheduling](https://github.com/chaeyoung-lab/year-in-taste/pull/26)
- [Merged main regression](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47945574520) and [Pages workflow](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47945572468).
- [PR #27: IME composition](https://github.com/chaeyoung-lab/year-in-taste/pull/27), [pre-merge QA](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47945903165): passed; merged at `63857eb`.
- [PR #28: temporary image canvas release](https://github.com/chaeyoung-lab/year-in-taste/pull/28): [CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47949008650), merged `fcd3e21`; real iPhone memory measurements not yet performed.

- [PR #29: video recorder lifecycle](https://github.com/chaeyoung-lab/year-in-taste/pull/29): [Initial CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47948285574); merge conflict resolved in `a441460`, [fresh CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47950465752), merged `f8ff868`. Synthetic recorder tests do not establish real-device encoding compatibility.

- [PR #30: high-resolution dialog stale-result guard](https://github.com/chaeyoung-lab/year-in-taste/pull/30): [CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47951057629), merged `a01e26d`.
- [Final combined regression](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47960503340) and [Pages workflow](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47960501096): passed; latest docs-only baseline `b83f8e3` also [regression passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47960581170) and [Pages passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47960580213).

- [PR #31: MusicBrainz short retry wakeup](https://github.com/chaeyoung-lab/year-in-taste/pull/31): [CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48178974646), merged `cfeb0a0`. Earlier intermittent 429 regression [run](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47960469360).
- [PR #32: PWA foundation](https://github.com/chaeyoung-lab/year-in-taste/pull/32): revised manifest identity in `fac00af`, [CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48180366496), merged `fcf0fa0`; installation metadata, icons and safe areas only. No Service Worker or offline guarantee; iPhone installation and migration not verified.

- [PR #33: iOS install guide and keyboard protection](https://github.com/chaeyoung-lab/year-in-taste/pull/33): [initial CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48180283837); conflict with #32 resolved in `61b813f`, [combined CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48181560248), merged `8831fe3`; backup guidance and synthetic viewport tests. No offline cache or schema changes.

- [PR #34: offline application shell](https://github.com/chaeyoung-lab/year-in-taste/pull/34): initial unit passed but browser run failed (113 passed, 16 failed); integrated #32/#33 and isolated mocked API tests from SW tests in `8edb284`, with server-side connection outage replacing browser offline emulation, [final CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48202800767), merged `abd3b16`; network-first HTML fallback and offline manual entry; no API or draft caching, no forced refresh. Real iPhone offline acceptance pending; server-outage browser tests including WebKit passed, but actual flight-mode behavior is unverified.

- [PR #35: bounded navigation and version transition](https://github.com/chaeyoung-lab/year-in-taste/pull/35): `9c13854`, [CI passed](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48424010941), merged `4e4943e`. Five-second request deadline, separate cache version and waiting-worker integration regression; no forced reload or data schema change.

## v0.8.0 Beta — 编辑体验重构（已确认设计，分阶段实施）

- [x] Step 1 — 紧凑奖项卡片（封面、奖项/作品名称、分类与 Top N）、单一展开编辑、固定移动端新增入口、分类/奖项/榜单规模底部弹窗、完成并新增下一个。PR #36 第一轮单元测试通过，浏览器 135/141 通过；6 项为刷新后未展开奖项即点击预览。已修正测试操作，并补迟到封面上传不抢占其他奖项编辑焦点的回归测试，[最终 CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48442762202)，已合并 `afbf097`。保持当前会话分类与奖项选择；榜单规模默认恢复为单项。重命名视频卡片范围。暂保留原有编辑字段与操作。
- [x] Step 2a — 独立手机专注编辑页、作品与封面并列、默认折叠高级设置、返回列表/前后奖项、完成与连续新增；PR #37 最终 [CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48465236684)，已合并 `74b0673`（单元 80/80、浏览器 147/147）；main 回归及真机验收待确认。保留桌面列表与实时预览。
- [x] Step 2b — 排行榜逐名次紧凑编辑；PR #38 [CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48467426016)，已合并 `e1af18d`。含第一名在内的封面/作品/作者摘要、填写进度、同一时刻一个名次展开（初始第一名）、下一名和收起操作。保留排名调整、缩短确认、搜索、封面和备份；新增同奖项内迟到封面上传不打断另一名次编辑的测试。
- [x] Step 3a — 分类筛选与数量、空分类提示、当前分类新增、全量独立排序模式、删除收纳至更多菜单。PR #39 [CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48479181754)，已合并 `3d8b46b`；筛选不修改数据，排序同步到海报/导出；回归覆盖筛选与排序组合、备份和刷新。
- [x] Step 3b — 年鉴设置与数据管理独立弹窗，首页保留名称/年份摘要及两个入口；有奖项后压缩介绍区。PR #40 首轮 CI (`aa0fe91`) 单元通过、浏览器 156/159 通过；3 项同为刷新后未打开年鉴设置弹窗就检查主题按钮，已修正测试路径；第二轮 CI 单元通过、浏览器 158/159 通过，唯一失败为 WebKit worker 更新后离线重载显示默认名称。尚未确认是激活时序、存储读取还是产品缺陷；已增加完整激活/控制等待及失败诊断，保留原草稿断言，[第三轮 CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48495713172)，已合并 `d2804c4`（单元 80/80、浏览器 159/159；WebKit 离线恢复未复现，根因尚未完全确认），保留原有数据、备份/导入/恢复、确认和存储锁定机制，新增弹窗内状态及键盘适配测试路径。
- [x] Step 3c — 1360px 起桌面三栏：左侧列表、中间同一奖项编辑器、右侧实时海报；851–1359px 保留双栏，850px 以下保留移动专注编辑。PR #41 [CI 全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48521642913)，已合并 `4e8bea1`；新增三栏几何、跨断点输入/焦点、排序与备份、无横向溢出的回归。保持原始全局奖项顺序、海报预览及导出结果。
- [x] Step 4 — Beta 发布验收：用户于 2026-12-11 反馈新版使用无问题并同意发布；[main 回归全通过](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48526024596)，[GitHub Pages 部署成功](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/48526022859)。升级显示版本及 MusicBrainz UA 至 v0.8.0。用户总体确认不等同于逐项真机测试记录；PWA 安装/飞行模式、系统分享、备份迁移、键盘及其他设备细项仍保留未验证状态。发布提交本身的 CI 与 Cloudflare 生产部署待确认。

No schema migration; no new providers or poster rendering changes. v0.8.0 Beta approved for release. Outstanding physical-device PWA acceptance remains tracked separately; do not claim every scenario has been individually verified.
