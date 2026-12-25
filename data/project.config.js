/**
 * 作品集全局配置与多站点集合索引
 * --------------------------------------------------
 * 以后每完成一个新的独立专题网站，只需在 `projects` 数组中追加一条记录，
 * 独立入口页 `portfolio.html` 会自动收录展示，无需改动页面结构。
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
      subtitle: "当校园治理遇上算法里的外卖骑手——主楼群 5 号楼北侧 2 公顷林地的软边界研究与田野档案。",
      tags: ["社会学田野", "校园软边界", "互动地图"],
      url: "./index.html"
    }
  ]
};
