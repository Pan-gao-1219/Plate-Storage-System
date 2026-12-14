# 青岛物探机械 · 立体仓储设备

Streamlit 产品网站包括首页、板材库、型材库、物料库和渠道合作五页。页面使用本地图片与视频，三维模型由浏览器绘制，用户操作只改变当前页的演示状态。

## 本地运行

在仓库根目录运行以下命令。

```sh
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

Windows 安装依赖后也可以双击 `启动演示.cmd`。用终端输出的地址打开网站，默认是 <http://localhost:8501>。云端入口为 `app.py`。

## 首页与演示入口

首页可手动切换三个设备场景，手机支持左右滑动。点击「选择设备」查看三款设备的整机图，在产品系列中选择「三维交互演示」可直接进入操作区。各场景的演示视频按需播放，关闭后返回当前场景。

可用 [板材取放](http://localhost:8501/?product=plates&view=demo)、[型材库专利](http://localhost:8501/?product=profiles&view=patent) 和 [电子仓库](http://localhost:8501/?product=materials&view=inventory) 直达指定内容。把地址中的 localhost:8501 换成已部署站点的域名即可分享。

## 产品演示

| 页面 | 操作 | 演示视频 |
| --- | --- | --- |
| [板材库](http://localhost:8501/?product=plates) | 左右各六层，选择取板或放板，再点选层位。前后各四个液压缸同步升降，行车在第一层取放。 | 一层吊装版，59.5 秒 |
| [型材库](http://localhost:8501/?product=profiles) | 选层后模拟人工换插横杆，小车沿轨接架和牵出。行吊单独吊取型材，小车把活动架送回。同层连续操作保留横杆位置。 | 可抽插横杆版，54 秒 |
| [物料库](http://localhost:8501/?product=materials) | 指定货架、层位及框号，点击「取出料框」。交接位停稳后点击「放回原位」。数控模型使用绞盘、钢索和抓取机。 | 数控抓取版 68 秒，标准料框版 46.5 秒 |
| [渠道合作](http://localhost:8501/?product=partners) | 通过工况选择产品、了解分工、预约板材库看样。 | 三张产品卡片可直接进入演示页。 |

板材库、型材库初始各预留顶层供放入操作。物料库初始选中左库第六层前排第 7 位，共有 192 个可选框位。模型层数、尺寸和动作时间仅用于原理展示。

物料库的「电子仓库」用一框桥架连接片演示称重计件。点击「模拟领用 10 片」或「模拟放回 10 片」，屏幕上的净重与预计余量会一起更新。示例未连接传感器，不记录真实库存。

三款设备均支持暂停、继续、重置、拖动视角和分段观看。选择某段视频旁的动作名称可直接播放对应片段。

## 维护

- `app.py` 处理页面参数、专利数据、Jinja 模板和媒体注册。视频通过 Streamlit 媒体服务播放。
- `component/index.html` 提供页面框架，`header.html` 管理导航，`home.html` 与 `home.js` 管理首页，`hero.html`、`gallery.html` 和 `icons.html` 管理首屏、设备视图与图标，`materials.html` 与 `partners.html` 分别是物料库和合作内容。章节时间在 `films.html` 中。
- `scene.js` 与 `depth.js` 提供三维绘制。板材和型材的控制在 `app.js`，型材运动在 `profiles.js`。物料库的动作和控制在 `materials.js`。
- `component/media/` 只放展示用素材。`brand-*.webp` 为三维设备渲染图，用于产品系列、设备概览、视频封面及合作页面。`workshop-*.webp` 是 AI 生成的车间场景示意，页面已标注，不能作为实际交付照片。公开证书图片已遮挡详细地址。渠道合作文档和原始图纸单独保管。
