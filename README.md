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
