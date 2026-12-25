# 数字园 · 空间研究与设计作品集档案

一个**零构建、模块化、可长期拓展**的静态作品集与社会学田野档案架构，可直接托管于 GitHub Pages / Cloudflare Pages / Vercel。

- **在线预览**：https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/

---

## 目录结构（拒绝单文件垃圾代码）

```text
.
├── index.html                  # 极简语义化页面骨架（无内联样式与长脚本）
├── assets/
│   └── campus-map.jpg          # 高清校园卫星底图（独立静态资源，浏览器自动缓存）
├── styles/
│   └── design-system.css       # 作品集统一设计系统（纸张肌理、字体、毛玻璃、动效与地图样式）
├── data/                       # 纯数据层：日常更新内容只需改这里
│   ├── project.config.js       # 作品集作者信息、地图坐标配置、多项目目录索引
│   ├── archive.data.js         # 28 篇文献与媒体资料（追加数组元素即可新增）
│   └── field.data.js           # 四步逻辑、24 小时节律、默认手记、角色推演、地图点位
└── js/                         # 可复用交互组件层
    ├── boundary-canvas.js      # 可复用：软边界水墨粒子物理画布
    ├── foldable-map.js         # 可复用：3D 折纸 + 自由平移缩放 + 标点 + Leaflet 卫星图
    └── app.js                  # 视图状态、文献检索、田野手记备份/导入、作品集抽屉
```

---

## 如何持续拓展为完整的个人设计作品集

1. **新增第 2、3 个设计作品**：
   - 复制 `index.html` 为新专题页（如 `project-02.html`），复用同一份 `styles/design-system.css` 和 `js/` 组件；
   - 在 `data/project.config.js` 的 `projects` 数组中填写新项目的标题、年份与链接，顶部「作品集」抽屉会自动更新目录。
2. **长期追加社会学田野手记**：
   - 直接在网页「地图与调研 → 田野观察手记」中点击 **+ 记观察** 记录原话、地点与概念标签；
   - 定期点击 **备份 JSON** 存到本地或同步进 `data/field.data.js` 的 `DEFAULT_LOGS`，实现跨设备永久沉淀；
   - 写论文或展板时，一键点击 **导出 MD** 即可获得排版完整的 Markdown 手记。
3. **新增实证文献或更换底图**：
   - 在 `data/archive.data.js` 顶部追加一条对象即可自动参与检索与收藏；
   - 新项目需要更换映射底图时，只需替换 `assets/` 下的图片并在 `data/project.config.js` 修改 `map.imageSrc` 与经纬度范围。
