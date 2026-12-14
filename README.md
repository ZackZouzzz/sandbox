# 三国 · 起势

青川城经营与三国沙盘网页游戏。浏览器可继续使用旧单机存档，也可从页首「本地存档」进入独立的 X5 云端试玩账户。绑定 X5 角色后，网页和安卓都能用找回码或找回卡登录同一份进度。每台设备有独立会话。本机进度与云端分别保存。商店提供 36 初始测试金，全程使用虚拟余额。

## GitHub Pages 与 X5

[固定试玩入口](https://zackzouzzz.github.io/sandbox/) 从 `gh-pages` 分支根目录发布。浏览器本地进度按网址来源隔离。已有 X5 角色从「本地存档 → 用找回码登录」进入，首次云端试玩请及时绑定并保存找回卡。Pages 使用独立的分区会话 Cookie，找回码和角色数据不会写入发布分支。现有安卓 0.42.0 仍内置旧隧道地址，在线游玩请先使用手机浏览器。

当前 X5 使用临时隧道。隧道重启后，在能通过 SSH 访问 X5、能推送 GitHub 的开发机上运行 `python tools/publish-pages.py --refresh-x5`。它读取本次隧道的地址、检查跨域预检，只刷新线上配置与下载链接。等 Pages 发布完成，刷新游戏并用找回码重新登录。X5 停机期间可以继续本地试玩。

发布新版时先构建并按下文验证 X5，提交 `dist` 中的新版入口和资源，再运行 `python tools/publish-pages.py`。脚本仅选取 HEAD 中网页需要的静态文件，使用独立临时 Git 索引，不切换工作分支。远端名为 `github`。推送 `main` 不会自动更新 Pages。

## 开发

使用 Node 22 或更新版本与 pnpm。在项目根目录执行 `pnpm install`，然后 `pnpm dev`。开发服务同时提供网页与试玩账户接口。`pnpm test` 运行规则及接口测试。`pnpm test:ui` 运行桌面和 390 像素触控视口的 Playwright 回归，可通过 `CHROMIUM_PATH` 指定已安装的 Chromium。`pnpm build` 执行 TypeScript 检查并分别产出浏览器包和 X5 使用的服务端规则包。

生产版可在本机用 `node deploy/server.cjs dist` 启动，地址为 http://127.0.0.1:8078/ 。可用 `SANGUO_TRIAL_DIR` 指向独立的云端账户数据目录，也可用 `SANGUO_PORT` 为独立测试实例设置监听端口。部署时将该目录放在发布包之外并持续备份。当前账本使用单服务进程和同目录原子文件替换。X5 保留小时和每日快照，值守时可从独立目录实际登录恢复副本。[角色找回与备份演练](docs/cloud-role-recovery.md)

使用 Python 3.9 或更新版本运行 `python tools/publish-x5.py`，可核对 X5 在线页面、前端资源、服务端规则及当前 APK 的 SHA-256。完成网页构建与安卓签名后，`python tools/publish-x5.py --publish` 会上传新版本、切换服务并复核，校验失败时恢复上一发布目录。角色与备份目录独立于发布包。

## 目录与渲染

| 位置 | 职责 |
| --- | --- |
| src/data | 二十将稳定 ID、稀有度、六十项技能及条件 |
| src/core | 生产与培养、战斗结算、阵营合击、卡池及小时补给；网页和服务器共用规则 |
| src/save | 本地存档锁、服务器时间校准、云端指令同步 |
| src/ui、src/render、src/audio | 编队和招贤馆、二维演出、音效与配乐 |
| public/assets | 可替换原画、建筑、道具和音频；编译后自动复制 |
| deploy | X5 静态服务、试玩账户 API 和编译生成的服务端规则 |
| tests | Vitest 经济、战斗与云端幂等结算测试 |

现有地理地图使用固定地块，详细战斗同时展示两阵与有限数量的事件。沿用分层 DOM、CSS 合成动画与按需图片，保留减少动态效果和可访问控件。真实支付、跨设备账号恢复和安卓安装包需要独立发行验证。

[游戏设计总纲](docs/design.md) · [二十将与阵营](docs/officer_roster.md) · [招募经济](docs/recruitment.md)
