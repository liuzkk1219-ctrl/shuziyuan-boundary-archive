/**
 * 作品集全局配置与项目索引（可持续拓展入口）
 * --------------------------------------------------
 * 未来深化成完整设计作品集时：
 * 1. 在 `projects` 数组中追加新项目，即可在顶部「作品集目录」中自动展示；
 * 2. 新项目可直接复用 `styles/design-system.css`、`js/boundary-canvas.js` 与 `js/foldable-map.js`。
 */
window.PORTFOLIO_CONFIG = {
  author: {
    name: "柳志锟",
    id: "LSA23007",
    school: "厦门大学嘉庚学院 · 风景园林",
    statement: "关注城市日常边缘、平台劳动与公共空间治理，以田野调查与轻干预景观探索更具包容性的空间边界。"
  },
  currentProjectId: "digital-oasis-01",
  map: {
    imageSrc: "./assets/campus-map.jpg",
    geoBounds: { latN: 24.375245, latS: 24.369615, lonW: 118.040543, lonE: 118.047409 },
    center: [24.37243, 118.043976],
    zoom: 17,
    siteRectPct: [[30, 66], [65, 42]],
    attribution: "Tiles &copy; Esri — 厦门大学漳州校区"
  },
  projects: [
    {
      id: "digital-oasis-01",
      folio: "01",
      year: "2026",
      title: "数字园 · 隐形边界",
      subtitle: "校园围墙、算法外卖骑手与 2 公顷边缘林地的软边界转译",
      tags: ["社会学田野", "景观干预", "互动地图"],
      status: "当前展陈",
      url: "./index.html"
    },
    {
      id: "future-02",
      folio: "02",
      year: "2027",
      title: "预留课题 · 城市水岸与非正式公共生活",
      subtitle: "可在 data/project.config.js 中替换标题与链接，直接挂载第二个作品集专题页。",
      tags: ["可持续拓展", "作品集槽位"],
      status: "筹备中",
      url: ""
    },
    {
      id: "future-03",
      folio: "03",
      year: "2027",
      title: "预留课题 · 社区微更新与生态基础设施",
      subtitle: "复用同一套设计系统与田野手记引擎，保持作品集视觉与代码长期统一。",
      tags: ["可持续拓展", "作品集槽位"],
      status: "规划中",
      url: ""
    }
  ]
};
