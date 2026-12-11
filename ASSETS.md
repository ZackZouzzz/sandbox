# 游戏素材替换

编辑 public/assets 下的源图和音乐，构建时复制到 dist。所有素材路径集中在 [media.js](src/render/media.js)。游戏数值、训练、战斗和武将存档独立于素材文件。缺图时，界面仍会显示兵种简称、武将势力或技能文字。

| 素材 | 目录 | 当前尺寸 | 用法 |
| --- | --- | --- | --- |
| 主城设施 | `public/assets/buildings/{设施名}-{等级}.webp` | 320 × 296 | town、farm、forest、quarry、camp 各有 1 至 10 级。建议保留透明背景、地基居中贴底。沙盘、当前外观和升级预览共用此图，映射及外观名称在 `media.js` |
| 河谷地形 | `public/assets/buildings/valley.webp` | 1536 × 1024 | 空地底图，五处设施按存档等级单独叠加 |
| 武将立绘 | `public/assets/heroes/` | 320 × 320 | 名册、培养和招募。脸部尽量居中 |
| 兵种图标 | `public/assets/units/` | 128 × 128 | 军营与混编界面 |
| 武器图标 | `public/assets/items/` | 128 × 128 | `weapons.default` 为共用图。也可以用武将素材名配置独立图，例如 `weapons['guan-yu']` |
| 技能动图 | `public/assets/effects/` | 64 × 64 | 建议使用透明底、一次播放的 GIF 或动画 WebP。战报回合和技能名称由游戏绘制 |
| 详细战场 | `public/assets/effects/battlefield.jpg` | 1440 × 960 | `effects.battlefield`。舞台按视口裁切，主要景物可放在边缘或上方 |
| 守军立绘 | `public/assets/heroes/garrison.jpg` | 320 × 320 | `effects.garrison`。敌方有明确历史身份时仍以战报文字为准 |
| 战场前线角色 | `public/assets/effects/*-commander.webp` | 高约 480 px | `effects.alliedFighter` 与 `effects.enemyFighter`。建议透明底、脚尖贴近底边、我方向右敌方向左 |
| 主题配乐 | `public/assets/audio/` | 约 28–43 秒 | `music.city`、`music.world` 与 `music.battle`，按场景自动切换并循环 |
| 战斗音效 | `public/assets/audio/` | 约 0.2–0.8 秒 | `sounds` 管理普通命中、暴击、三类技能和胜利提示 |

保留文件名可以直接覆盖。更换文件名或格式时，在 `media.js` 修改相对路径，并发布同一版本中的文件和清单。静态服务支持 `jpg`、`jpeg`、`png`、`webp`、`gif` 和 `avif`。文件名使用小写英文字母、数字和连字符。若发布时改了路径或文件内容，可在清单的对应素材路径后加 `?v=2` 让浏览器立即取新版。

配乐和音效支持 MP3、OGG、WAV。可以用 `skillFx` 按武将素材名覆盖默认技能动图，例如 `skillFx['guan-yu']`。音频生成脚本为 [compose_audio.py](tools/compose_audio.py)，使用 NumPy 和 lameenc。主城配乐采用传统《茉莉花》旋律并重新配器。地图、战斗曲和音效均为本项目制作。

## 成都粮田 2.5D 小样

`battlefield.html` 使用内置 ImageGen 单独生成的原创场景与人物。替换 `public/assets/effects/chengdu-field.webp` 可更新战场，人物图遵循脚底中心锚点，透明背景。文件为 `chengdu-spear.webp`、`chengdu-bow.webp`、`chengdu-horse.webp`、`chengdu-general.webp` 与红方步兵配色 `chengdu-foe-spear.webp`。演出通过 Canvas 的景深排序、位移和姿态变化完成。

原始场景提示词
Original premium real-time tactics game environment, ultrawide cinematic 2.1:1 landscape. Late Eastern Han Chengdu plain, golden harvest rice paddies, oblique elevated camera about 35 degrees looking over a BROAD EMPTY LEVEL DRY earthen threshing field, foreground and entire middle TWO THIRDS clear trampled warm taupe dirt for placing armies, a few wheel tracks. Back third irrigated terraced gold rice fields, a distant compact walled Han Chinese farm hamlet and dark cypress ridges against pale teal mist. Far right squarish watchtower. Light from top left; grounded detailed hand-painted historical strategy concept art, brush texture, muted jade / warm ochre, beautifully composed with clear spatial depth, sophisticated subtle vignette. Battlefield diorama without any visible edges. No humans, no animals, no flags, no lettering, no UI, no graphics. Wide landscape.

原始角色图集提示词
Video game production sprite atlas, landscape canvas 3:2 and EXACT 2 columns by 2 rows of individual FULL-BODY isolated painted tactical unit sprites, truly transparent RGBA background. Each unit completely within its separate quarter with generous empty transparent margins on all sides, equal cells no lines. All are distinct museum-miniature quality, late Eastern Han Three Kingdoms realistic Chinese lamellar armour, historical Chinese characters, beautifully detailed painted 2.5D RTS figurines from elevated 30 degree side-on view, lighting high left, NO bases, NO shadows on ground, no lettering. TOP LEFT: foot spearman in deep jade teal scarf, dark Han helmet, pointing a medium spear diagonally upward towards RIGHT, powerful stance walking RIGHT. TOP RIGHT: jade teal armored foot archer, standing facing RIGHT, drawing recurved wood bow. BOTTOM LEFT: entire russet chestnut warhorse and crimson/scarlet caped enemy rider, charging towards LEFT in a stretched galloping pose, weapon short curved dao; important horse faces left, entire tail included. BOTTOM RIGHT: allied foot general Zhang Liang with bright ochre-yellow turban and a jade green flowing cloak, steel shoulder armour, holding curved dao extended right, commanding pose facing RIGHT. All four strictly separated. Strong silhouettes, energetic poses.

## 正式详细战斗

出征与战报使用同一事件驱动的 Canvas 战场。粮田复用小样背景，林地与矿道分别使用 `public/assets/effects/forest-field.webp`、`public/assets/effects/quarry-field.webp`，其他据点沿用 `battlefield.jpg`。护运栈道使用林地背景，短岭使用石场背景。新增 `allied-horse.webp` 和 `foe-bow.webp` 是小样兵种的阵营配色。场上通用武将、守军与角色头像沿用原素材。挂接入口为 `src/battlefield/encounter.js`，替换人物时保留脚底中心锚点。双方兵力超过 16 时按兵种分配模型，小队代表多名士兵，面板显示确切人数。

两张新战场使用内置 ImageGen，原始提示词如下。
Original 2.5D historical tactics battlefield landscape, ultrawide 2.1:1 ratio. Eastern Han China. Hanzhong mountain forest logging clearing; pines, jade bamboo, misty mountain spurs, stacked timber along distant right edge. Warm shafts of sun. Broad flat open dusty clearing covering lower 70 percent, ideal to place charging horses on. Elevated oblique perspective about 30 degrees down, refined painted miniature realism with atmospheric depth, earthy gouache game art. Background architecture and hills only in upper third. No troops, people, animals, characters, writing or UI. Wide balanced image.

Original 2.5D historical tactics battlefield landscape, ultrawide 2.1:1 ratio. Eastern Han China. Qishan stone quarry; gray limestone ledges, a Han wood crane and low stone breastwork on distant right edge, ochre and slate-blue hills at back, late afternoon slanting light. Broad flat pale gravel yard covering lower 70 percent perfect for placing soldiers. Elevated oblique perspective about 30 degrees down, refined painted miniature realism with atmospheric depth, earthy gouache game art. Background architecture and hills only in upper third. No troops, people, animals, characters, writing or UI. Wide balanced image.

## 大地图六角地形

天下讨寇与益州、中原、江东三个资源战区共用一套地形。经纬度决定营寨和行军位置，地形插画由客户端读取。总览仍采用中国地理底图。

替换美术时，编辑 `tools/terrain/props.webp`。这是透明的四列两行图集，每格只放一个完整物件，以底部中心作为落地点。第一行从左至右为草丛、野花、阔叶树、松树，第二行为石丘、山峰、芦苇、梯田。保持格序与相同的斜俯视视角即可。河道、海岸与地块底色由生成器绘制。

安装 Pillow 后在工程根目录执行 `python tools/bake_world_terrain.py`，生成的 `public/shudao-art/world-tiles.json` 记录每格地形编号。逻辑坐标以左上角为原点，横向六角格尺寸为 44 × 28，相邻列错开半格。八张 WebP 分块、低清总览和三个战区裁切图使用同一份布局；发布时一起更新。地图上的草木朝向、大小和疏密由固定种子确定，刷新后地块保持原位。

## 战场武将贴图

武将名册和施法者头像共用 `public/assets/heroes/<asset>.jpg`，使用正方形构图，脸部居中。双方队伍各有三个军位，同一人物在两侧使用同一幅画。姓名与资源键以 `src/data/officers.json` 为准。无名守军和缺图使用自己的名签或阵旗。

要替换成透明立绘，将面向右侧、脚底居中、推荐高 512 像素的 WebP 放入 `public/assets/effects/`。在 `src/data/battle-figures.json` 中以武将资源键映射文件名，例如 `{"zhou-yu":"officer-zhou-yu.webp"}`。网页和安卓构建共用此映射。未配置或立绘缺失时使用该武将的名册画。技能视频及封面仍按 `public/assets/ultimates/` 的原约定独立替换。

横江火船场景使用内置 ImageGen 生成的 `public/assets/effects/hengjiang-field.webp` 和 `public/assets/effects/fire-skiff.webp`。引船贴图保留透明通道，火焰和绳索随战斗事件绘制。

底图生成提示：三国江东横江渡，横向 3:2 的 2.5D 策略游戏战场空景。俯瞰两岸相对的土石滩头，一条墨青色江汊从远景中央蜿蜒向近景流来，画面中下部横向 38% 至 72% 为可行船的真实水面，两边留下开阔的岸地安放部队。宋式青绿山水融合写实游戏手绘，柔和晨光、芦苇、浅滩和少量远处木栈道，低对比以衬托棋子。无人物、船只、火焰、文字或界面。

引船生成提示：游戏透明道具贴图：一艘单独的三国时期江东火攻引船，船头朝画面左下，船尾朝右上，略微俯视的三分之四侧面。狭长的木制平底战船，无帆、无桅杆，无人，船舷包着粗绳，船腹装着浅金色干柴和三捆草束，船头有牵引绳。与青绿山水战场协调的写实手绘小比例游戏模型，清晰深棕轮廓、檀木、磨损的船舷，形体精简，小尺寸仍能辨认。完整船体，居中紧凑构图，横向船身，透明背景，无水面、倒影、火焰、文字、底座。

## 战场动作与远景

二十名武将各有一张 `public/assets/effects/figure-<asset>.webp`。立绘参考同名名册原画生成，保留头饰、衣甲、兵器和胡须。左右阵营由渲染端镜像。另有 `cast-<asset>.webp` 对应该武将出招时的姿势，由同一站姿原画变化而来，并以 `src/data/battle-casts.json` 映射。替换单张时使用同一文件名即可。

两军的四种兵种各用一张透明横排动作图，文件名遵循 `<ally|enemy>-<horse|spear|bow|engineer>-poses.webp`。从左到右四个等宽帧，足底同高，面向右侧；马匹收腿、腾空、落蹄、蹬地，步兵依次起手、蓄力、出招、收势。换图时保留整张宽度可被四整除、各帧的比例和足底锚点。

`battle-cloud.webp` 是带透明边缘的横幅云，远近两层共用一张纹理。位移取自回放进度，可随暂停、跳转和减动态设置静止。安卓与网页从同一素材目录构建。

本轮 ImageGen 原画参照与制作提示分别为二十名名册原画的五列四行对照表、面向右的四兵种四阶段动作表、写实青绿山水中具有柔软透明边缘的淡云。单体按透明边界裁出，动作帧按兵种统一足底与尺寸后导出。

## 专属技能特效

战场从 `public/assets/effects/spell-<武将资源键>.webp` 读取透明八帧图集。四列两行，从左到右再换行；内置每格 288 × 144，按左边部队向右释放的方向绘制，敌方在运行时镜像。帧 0–1 蓄势、2–4 展开、5–7 消散。减少动态效果时使用第 4 帧（从 0 计）。两端使用相同图集。十二套原画由 ImageGen 生成，以青龙刀光、赤壁火浪、八阵阵图等对应各人专属技能。

武将图鉴和战斗插片使用 `public/assets/ultimates/<武将资源键>.mp4` 与同名 WebP 封面。只换视频时可直接替换这一对文件。要让内置影片同步使用修改过的图集和武将立绘，可用 `tools/render-ultimates.py` 重新导出。安卓仍可从图鉴为单个大招选取本机视频。战场图集和影片都只负责画面；受益兵种与兵力变化来自战报。

## 出招拍点与受击动作

`src/data/battle-beats.json` 指定大招释放拍、命中拍以及十二位武将的音色。内置影片使用 24 fps，第 18 帧同时切换出招和展开特效，音轨从该帧开始。运行 `tools/render-ultimates.py` 会重新生成六种短音效和带 AAC 音轨的 MP4。替换影片时可直接提供带有同步音轨的 MP4。自动战斗按战报在战场播放；点选大招回看影片。已在安卓图鉴指定的自定义视频仍随施放播放。

`public/assets/effects/<ally|enemy>-<horse|spear|bow|engineer>-fall.webp` 为透明横向四帧，依次画受击、失衡、着地、倒伏。每帧等宽，脚底基线一致，敌方由客户端镜像。只有战报记载暴击且对应兵种实际减员时才调用倒地动作，大编制按小队比例展示。动作图由 ImageGen 参照既有骑兵绘制。

### 兵种动作与命中帧

骑兵冲锋读取 `public/assets/effects/ally-horse-gallop.webp` 和 `enemy-horse-gallop.webp`。每张横排八个 208 × 156 的透明帧，各帧以相同的马躯中心和地平线对齐，保留腾空时蹄底的高度差。画面朝右，敌方在运行时镜像。美术源提示（内置 ImageGen）：东汉披甲持矛骑手与棕色战马、向右侧视、同一骑手坐骑的八个连续跑步相位、区分后蹄蹬地、伸展腾空、前蹄着地、四蹄收拢，透明背景、青色阵营布料。两军共享步态，敌方布料为朱红色。

长矛和弓手使用已有四帧姿势图。长矛依次持矛、架矛、伸臂刺出、收矛；弓手依次搭箭、满弓、松弦、复位。`src/data/battle-beats.json` 中的 `troops` 配置动作在本击内的相位，`impact` 对应战报扣兵、受击和声音。更换立绘时保持弓口和矛尖在出招帧中的位置，以免弹道脱手。

### 横江火攻

`public/assets/effects/hengjiang-{pier,flame,steam,splash}.webp` 是渡口、火焰、蒸汽和水花的独立透明图。保留主体边界与长宽比即可替换，火船使用 `fire-skiff.webp`。素材由内置 ImageGen 生成，提示为同一套三国写实兵棋小景的四格透明素材：东汉木栈桥及右端系缆柱、橙金火焰、灰白蒸汽、青绿色扇形水花。网页和安卓共用 `src/battlefield/fire-skiff.js` 内的 360 × 210 场景坐标与姿势时刻。
