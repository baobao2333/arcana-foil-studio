# Arcana Foil Studio · 星仪藏卡室

一副能在浏览器里拿起来端详的塔罗牌。左右拖动，牌框会露出侧面，仪器的指针和刻度会轻微错开，印在牌上的箔纹随角度改变。公开演示用几何图形绘制了 78 张正位牌，支持 18 种镀层、7 种粒子和 5 种粒子配色。

**直接体验**　下载 `arcana.html`，保存到本地后用桌面或手机浏览器打开。试试「反向闪＋冰蓝边缘电弧」，可以同时看到底纸的反光、主体的原色和框边的放电。编辑分层可下载 `layers.zip`，找牌可看 `index.jpg`。[下载公开演示与分层文件](https://github.com/baobao2333/arcana-foil-studio/releases/latest)

## 从艾朵「魔术师」开始

最初的目标，是让艾朵手中的杖看起来可以越过牌框，同时让人物五官在倾斜时依然对得上。下面是当时的第一张正位「魔术师」。

<img src="examples/ai-duo/the-magician.jpg" width="256" alt="最初的艾朵魔术师正位卡，玫红线稿，白底，人物举杖">

**这张图单独授权。** 项目维护者依据有限授权展示这一张合成图。艾朵角色及示例图不适用项目的 MIT 许可证。可下载的互动牌组、分层包与索引均由公开代码绘制。[示例图权利说明](examples/ai-duo/RIGHTS.md) · [项目 MIT 许可证](LICENSE)

## 一张牌是怎样做出来的

1. **先定正面。** 以最初的魔术师检查轮廓、杖尖、牌框和标题在同一画面里的关系。进入立体阶段后，仍以正面合成图为对齐基准。
2. **把牌框做成有厚度的物体。** 星空在最后面，框面有内外两圈侧壁，近处的装饰独立放置。拖动时共用同一套透视投影，前后遮挡和框沿厚度随视角变化。
3. **把主体再分三层。** 人物可以拆成身体、头部和前发，公开演示拆成仪器外壳、刻盘和指针。三层共享配准原点，局部错位小于主体与牌框之间的位移。切口向遮挡处补入少量邻近颜色，减轻倾斜时露缝。
4. **扩展到全副牌。** 22 张大阿尔卡那加四组各 14 张小阿尔卡那。每张有稳定编号，牌组决定星空色调，牌序决定仪器细节、刻度方向和星座布局。构建时裁去透明边缘、记录原坐标，重复纹理只存一次。
5. **给不同的工艺指定受光部位。** 经典闪箔沿印刷遮罩扫过，碎冰箔分片变色。反向闪只影响背板，浮雕压纹从线条两侧取样计算明暗。把光纹固定在纸面坐标上，转动时就能看出箔膜和普通调色的区别。
6. **把粒子单独画。** 星尘、星轨、流星、余烬、辉光气泡、落花和边缘电弧有各自的轨迹，可叠在任一镀层上。粒子默认关闭，开启后只更新透明前景。页面隐藏或牌面滚出视口时暂停，系统启用减少动态效果时使用静态粒子。
7. **导出并实测。** 同一份图层生成离线 HTML、OpenRaster 分层文件和全牌索引。验证逐张比对分层重组后的像素，并在浏览器中实际切牌、切材质、拖动和启停粒子。公开发行时用程序生成的星仪牌组重新构建全部下载件。

## 在自己的电脑上构建

使用 Python 3.11 或更新版本。在仓库根目录执行以下命令。

```sh
python -m pip install -r requirements.txt
python build.py
```

| 产物 | 用途 |
| --- | --- |
| `dist/arcana.html` | 独立互动牌组，双击即可离线使用，支持触摸、鼠标和方向键 |
| `dist/layers.zip` | 78 个可在 Krita 等编辑器中打开的 `.ora` 文件，含分层、印刷遮罩和合成预览 |
| `dist/index.jpg` | 按牌序排列的整副牌索引 |

### 换成你有权使用的画稿

为一张牌准备三张 **512 × 768 RGBA PNG**，在同一透明画布上对齐。以魔术师为例，放在 `local-art/01-magician/` 下，依次命名为 `subject-base.png`、`subject-detail.png`、`subject-front.png`。只有提供了图层的牌会替换主体。

```sh
python build.py --art-dir local-art
```

如果手上是已去底的整张主体，可以另外画两张同尺寸黑白遮罩。白色指定要切出的区域，两张遮罩重叠时，最前层优先。工具会补好遮挡边缘，并把三张图写到指定目录。

```sh
python split_subject.py subject.png detail-mask.png front-mask.png local-art/01-magician
python build.py --art-dir local-art
```

## 源码与验证

| 想改什么 | 入口 |
| --- | --- |
| 牌序、牌名、牌组配色 | `deck.py` |
| 公开演示的星空、仪器、牌框和题字 | `artwork.py` |
| 主体切层与边缘补色 | `split_subject.py` |
| 图层位置、景深、纹理合并与导出 | `build.py` |
| 镀层定义、光纹、两种渲染后端 | `web/finishes.js`、`web/optics.js`、`web/render.js`、`web/software-print.js` |
| 粒子、切牌与输入交互 | `web/particles.js`、`web/controls.js`、`web/studio.html` |

构建完成后，可安装验证依赖并运行整副牌的检查。

```sh
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python verify.py
```

检查覆盖 78 张牌的图层重组、78 × 18 组 WebGL 材质、Canvas 2D 回退、独立粒子刷新、键盘旋转、离线加载和移动端触控模拟。结果会输出当前浏览器的帧间隔，桌面和模拟手机截图保存在 `dist/checks/`。如需使用已安装的 Google Chrome，可把环境变量 `BROWSER_CHANNEL` 设为 `chrome`。
