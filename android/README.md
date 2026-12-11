# 《三国 · 起势》安卓原生版

安装 `release/sanguo-native-0.42.0.apk` 后，桌面入口为「三国 · 起势 原生版」。最低系统为 Android 8.0。首次打开直接进入本机的青川城，数据保存在应用私有目录。主城的「进入 X5 云端试玩」切换到独立的云端角色。「返回本机进度」取回本机存档。可覆盖安装上一版原生 APK，保留本机进度。早期网页封装版使用独立应用 ID，可与原生版并存。

已进入云端的旧角色可以直接绑定。点顶部「云端 ▾」，选「绑定当前云端角色」，将找回码保存到手机之外并确认。在网页或另一台手机选择「用找回码登录」，即可回到同一角色。安卓离线启动时可继续本机进度，网络恢复后点顶部「重连」即可回到上次角色。角色菜单会显示当前武将、领地、战报数量，也可以从这里继续行军、备战或打开最近战报。

## 客户端

- `GameActivity.java` 使用 Android View 绘制经营、武将、配兵和战报操作界面，负责应用生命周期、音频和本机持久化。
- `AtlasView.java` 绘制城池建筑、地块和地点名牌。战区首先聚焦已有目标，可双指缩放或点击「全图」。`BattlefieldPainter.java` 使用同一条战报事件流绘制军阵、技能、暴击和兵力变化。
- `native-game.js` 将 `src/core` 的同一份游戏规则接到原生界面。构建时打包规则，运行时由应用内置的 Rhino 解释执行。地图、建筑、武将和音乐也随 APK 安装。
- `TrialClient.java` 通过 HTTPS 与 X5 交换游戏指令和军情。云端会话及待确认的指令保存在本机。本机模式可以断网运行。

## 构建与验证

从工程根目录用 PowerShell 执行：

```powershell
./android/build.ps1 -Sdk 'E:/workspace/tools/sanguo-android/sdk' -Jdk 'E:/workspace/tools/sanguo-android/jdk'
```

脚本需要项目的 pnpm 依赖、JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。它会检查内置 Rhino 的 SHA-256，运行离线规则测试，生成 DEX，签名并校验 APK。签名沿用当前构建账户的本地密钥。武将肖像取自 `public/assets/heroes/<asset>.jpg`，构建时转入安卓 drawable-nodpi 资源。招贤馆横幅为 `android/res/drawable-nodpi/recruit_hall.webp`，主体在右侧，左侧为标题留白。建筑来自 `public/assets/buildings`，战场来自 `public/assets/effects`，三张战区图来自 `public/shudao-art/region-*.webp`。构建时这些场景图同样编入 drawable-nodpi，替换源图后重新打包即可。Rhino 的许可与来源见 `vendor/rhino-notices.txt`。

