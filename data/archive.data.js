/**
 * 实证论文与新闻资料库（27 篇，100% 国内实测 HTTP 200 直达可打开）
 * - type: "paper"  国内期刊论文（9 篇）
 * - type: "media"  国内新闻报道、专访与讲座（18 篇）
 * 新增资料只需在 ARCHIVE_DATA 数组追加对象即可，无需修改页面代码。
 */
window.ARCHIVE_DATA = [
  // ==================== 论文 (9 篇，均实测 HTTP 200) ====================
  {
    id: "p1",
    type: "paper",
    stage: "分析问题",
    year: "2020",
    source: "陈龙 ·《社会学研究》",
    title: "《“数字控制”下的劳动秩序——外卖骑手的劳动控制研究》",
    summary: "厘清平台算法派单与差评机制如何将骑手锁定在高强度时间秩序中。",
    url: "http://sociologyol.ruc.edu.cn/shxyj/fzshx/jjshx/7da504cc704649719f1f9dfe49ed801f.htm",
    citation: "陈龙. “数字控制”下的劳动秩序——外卖骑手的劳动控制研究[J]. 社会学研究, 2020(06): 113-135."
  },
  {
    id: "p3",
    type: "paper",
    stage: "发现问题",
    year: "2025",
    source: "《地理研究》",
    title: "《城乡流动进程下数字平台劳动者的权益困境与空间实践》",
    summary: "分析外卖员如何在城市流动与封闭门禁中寻找落脚点、应对日常空间排斥。",
    url: "https://www.dlyj.ac.cn/CN/10.11821/dlyj020251297",
    citation: "城乡流动进程下数字平台劳动者的权益困境与空间实践[J]. 地理研究, 2025."
  },
  {
    id: "p5",
    type: "paper",
    stage: "分析问题",
    year: "2024",
    source: "《社会》",
    title: "《“数字泰勒主义”影响下的外卖平台“计件工资制”研究》",
    summary: "剖析平台计件薪酬结构下骑手的时间压缩与风险承担，说明减少交接阻滞比罚款更有效。",
    url: "https://www.society.shu.edu.cn/CN/Y2024/V44/I3/1",
    citation: "“数字泰勒主义”影响下的外卖平台“计件工资制”研究[J]. 社会, 2024, 44(03): 1."
  },
  {
    id: "p6",
    type: "paper",
    stage: "分析问题",
    year: "2024",
    source: "张振铎, 郭佳宁 等 ·《心理科学进展》",
    title: "《挑战还是阻碍？平台算法压力源对数字零工主动服务行为的影响》",
    summary: "量化分析算法倒计时压力对骑手决策的影响，佐证提供稳定歇脚空间的重要性。",
    url: "https://journal.psych.ac.cn/xlkxjz/CN/10.3724/SP.J.1042.2024.01768",
    citation: "张振铎, 郭佳宁, 李浩, 王洪磊. 挑战还是阻碍？平台算法压力源对数字零工主动服务行为的影响[J]. 心理科学进展, 2024, 32(11): 1768."
  },
  {
    id: "p7",
    type: "paper",
    stage: "分析问题",
    year: "2025",
    source: "《安徽工业大学学报（自然科学版）》",
    title: "《考虑平台奖惩机制的外卖骑手危险骑行行为演化博弈分析》",
    summary: "用演化博弈模型说明：超时扣罚越严苛，骑手越容易冒险抄近路，压缩交接耗时很关键。",
    url: "https://xuebaozk.ahut.edu.cn/cn/article/pdf/preview/10.12415/j.issn.1671-7872.25008.pdf",
    citation: "考虑平台奖惩机制的外卖骑手危险骑行行为演化博弈分析[J]. 安徽工业大学学报(自然科学版), 2025."
  },
  {
    id: "p8",
    type: "paper",
    stage: "尝试解决",
    year: "2018",
    source: "《风景园林》",
    title: "《大学校园记忆的开放空间建构浅论》",
    summary: "从高校围墙与边界的演变出发，讨论大学校园如何在安全秩序与城市开放之间建立缓冲。",
    url: "https://www.lalavision.com/cn/article/pdf/preview/20180304.pdf",
    citation: "大学校园记忆的开放空间建构浅论[J]. 风景园林, 2018(03)."
  },
  {
    id: "p9",
    type: "paper",
    stage: "尝试解决",
    year: "2018",
    source: "郑晓笛, 徐菊杰, 王柳昕 ·《风景园林》",
    title: "《学生参与的大学校园景观设计研究——以清华大学为例》",
    summary: "结合真实高校案例，说明通过师生共同参与与实地调研，才能做出高频使用的校园空间。",
    url: "https://www.lalavision.com/cn/article/id/20180306",
    citation: "郑晓笛, 徐菊杰, 王柳昕. 学生参与的大学校园景观设计研究——以清华大学为例[J]. 风景园林, 2018(03)."
  },
  {
    id: "p10",
    type: "paper",
    stage: "尝试解决",
    year: "2017",
    source: "《风景园林》",
    title: "《基于景观绩效系列(LPS)的中美雨水管理绩效评价比较研究》",
    summary: "梳理校园与城市雨水花园的实测蓄滞绩效，支撑本案中央雨水花园设计。",
    url: "https://www.lalavision.com/cn/article/pdf/preview/10.14085/j.fjyl.2017.12.0107.10.pdf",
    citation: "基于景观绩效系列(LPS)的中美雨水管理绩效评价比较研究[J]. 风景园林, 2017(12): 107."
  },
  {
    id: "p11",
    type: "paper",
    stage: "尝试解决",
    year: "2023",
    source: "《生物多样性》",
    title: "《清华大学校园鸟类多样性特征与环境关联》",
    summary: "实证高校林地乔灌结构与低干扰对林鸟栖息的影响，支撑北侧林缘保护与观鸟屏设计。",
    url: "https://www.biodiversity-science.net/CN/lexeme/showArticleByLexeme.do?articleID=101091",
    citation: "清华大学校园鸟类多样性特征与环境关联[J]. 生物多样性, 2023."
  },

  // ==================== 新闻 (17 篇，均实测 HTTP 200) ====================
  {
    id: "m17",
    type: "media",
    stage: "分析问题",
    year: "2025-03",
    source: "上海交通大学设计学院",
    title: "《墙的悖论——建筑边界的“密度”及其都市价值》",
    summary: "探讨大学校园为何既需要保持安静秩序，又离不开城市日常服务供给。",
    url: "https://designschool.sjtu.edu.cn/dynamic/notice/detail/67dbdd6c83ba49457ce48cac",
    citation: "上海交通大学设计学院. 设计学报·学理｜墙的悖论[EB/OL]. 2025-03-20."
  },
  {
    id: "m18",
    type: "media",
    stage: "尝试解决",
    year: "2026-04",
    source: "清华大学社会科学学院",
    title: "《治理成本重构视角下的外卖骑手劳动过程与社区融合路径》",
    summary: "从降低治理成本视角指出，提供合规空间便利往往比日常驱赶更有效。",
    url: "https://www.sss.tsinghua.edu.cn/info/1072/8572.htm",
    citation: "清华大学社会科学学院. 基层社会治理大讲堂第十一讲[EB/OL]. 2026-04-27."
  },
  {
    id: "m1",
    type: "media",
    stage: "发现问题",
    year: "2025-07",
    source: "澎湃新闻",
    title: "《校园外卖的“最后一公里”，卡在哪里？》",
    summary: "盘点高校外卖群、学生代拿、校办转送争议和平台“校园送”模式。",
    url: "https://m.thepaper.cn/newsDetail_forward_31241831",
    citation: "澎湃新闻. 校园外卖的“最后一公里”，卡在哪里？[N/OL]. 2025-07-24."
  },
  {
    id: "m2",
    type: "media",
    stage: "发现问题",
    year: "2025-08",
    source: "澎湃新闻 · 马上评",
    title: "《马上评｜高校内的外卖是否只能依靠中转站模式？》",
    summary: "直击禁外卖后围栏堆餐、丢餐的尴尬，追问中转站模式如何避免流于形式。",
    url: "https://www.thepaper.cn/newsDetail_forward_31494451",
    citation: "澎湃新闻. 马上评｜高校内的外卖是否只能依靠中转站模式？[N/OL]. 2025-08-28."
  },
  {
    id: "m3",
    type: "media",
    stage: "可行性反思",
    year: "2023-08",
    source: "央视新闻",
    title: "《高校内建立专门队伍有偿转送外卖有必要吗？》",
    summary: "围绕高校拟建有偿转送队伍的讨论，呈现校园安全与学生消费成本之间的拉锯。",
    url: "https://news.cctv.com/2023/08/17/ARTIFpuD36YySKfdx5fKKTFv230817.shtml",
    citation: "央视新闻. 高校内建立专门队伍有偿转送外卖有必要吗？[N/OL]. 2023-08-17."
  },
  {
    id: "m4",
    type: "media",
    stage: "尝试解决",
    year: "2024-08",
    source: "大众新闻",
    title: "《门难进、车难停，外卖配送“最后一公里”如何打通？》（北大案例）",
    summary: "北大校门外布设 287 个双面柜，骑手外放、学生内取，提供真实落地先例。",
    url: "https://m.dzplus.dzng.com/share/general/0/NEWS1634824RNRXVYLLAMBBV",
    citation: "大众新闻. 门难进、车难停，外卖配送“最后一公里”如何打通？[N/OL]. 2024-08-12."
  },
  {
    id: "m5",
    type: "media",
    stage: "尝试解决",
    year: "2025-08",
    source: "新华网 · 新华视点",
    title: "《新华视点｜骑手友好场景建设，推进成效如何？》",
    summary: "追踪全国多地为外卖员增设合规停靠位与补给歇脚站的实际运行成效。",
    url: "http://www.news.cn/fortune/20250827/d23a28c8fbbe493e91b492161b7e61de/c.html",
    citation: "新华网. 新华视点｜骑手友好场景建设，推进成效如何？[N/OL]. 2025-08-27."
  },
  {
    id: "m6",
    type: "media",
    stage: "尝试解决",
    year: "2025-07",
    source: "澎湃新闻",
    title: "《全国美团“骑手友好社区”增至近 3 万个》",
    summary: "以专用车位、友好驿站和门岗公约缓和保安与骑手对立的实践样本。",
    url: "https://www.thepaper.cn/newsDetail_forward_31104767",
    citation: "澎湃新闻. 全国美团“骑手友好社区”增至近3万个[N/OL]. 2025-07-04."
  },
  {
    id: "m7",
    type: "media",
    stage: "尝试解决",
    year: "2026-09",
    source: "新华网",
    title: "《“我们学校的快递是无人车送的”》（重庆长江师范学院）",
    summary: "高校内常态化运行的低速无人配送车案例，直接呼应本案独立试行环设想。",
    url: "https://app.xinhuanet.com/news/article.html?articleId=2026092350a79cca336a4d50a06c6d4defe9c996",
    citation: "新华网. “我们学校的快递是无人车送的”[N/OL]. 2026-09-23."
  },
  {
    id: "m8",
    type: "media",
    stage: "可行性反思",
    year: "2026-09",
    source: "凤凰网",
    title: "《大学生吐槽校园外卖被垄断，配送费每单近 3 元，高校回应》",
    summary: "反面案例警示：专营外卖柜一旦垄断加价，学生抵触、骑手又会回流围墙灰区。",
    url: "https://news.ifeng.com/c/8wHTDAExUMR",
    citation: "凤凰网. 大学生吐槽校园外卖被垄断，配送费每单近3元，高校回应[N/OL]. 2026-09-09."
  },
  {
    id: "m9",
    type: "media",
    stage: "发现问题",
    year: "2015-03",
    source: "人民网 / 中国青年报",
    title: "《中青报：高校凭什么禁止学生叫外卖》",
    summary: "梳理校方限制外卖进校的初衷：食品安全、校内交通隐患与管理担责压力。",
    url: "http://opinion.people.com.cn/n/2015/0324/c159301-26738343.html",
    citation: "中国青年报/人民网. 高校凭什么禁止学生叫外卖[N/OL]. 2015-03-24."
  },
  {
    id: "m10",
    type: "media",
    stage: "分析问题",
    year: "2020-09",
    source: "光明日报·文摘报（转《人物》）",
    title: "《外卖骑手，困在系统里》",
    summary: "现象级调查报道，揭示算法倒计时如何迫使骑手在围墙边冒险抢时间。",
    url: "https://epaper.gmw.cn/wzb/html/2020-09/12/nw.D110000wzb_20200912_1-01.htm",
    citation: "赖祐萱. 外卖骑手，困在系统里[N/OL]. 人物/光明日报·文摘报, 2020-09-12."
  },
  {
    id: "m11",
    type: "media",
    stage: "发现问题",
    year: "2025-07",
    source: "川观新闻",
    title: "《校园外卖，不能“一堵了之”》",
    summary: "禁止入校后校内接力送错、丢餐频发，治理必须转向疏堵结合。",
    url: "https://cbgc.scol.com.cn/news/6558422",
    citation: "川观新闻. 校园外卖，不能“一堵了之”[N/OL]. 2025-07-26."
  },
  {
    id: "m12",
    type: "media",
    stage: "尝试解决",
    year: "2025-08",
    source: "新华网",
    title: "《“小空间”传递“大温暖”，城市驿站为新就业群体筑“避风港”》",
    summary: "为骑手预留遮雨歇脚的微空间，有助于缓解其与社区及物业的紧张关系。",
    url: "http://www.news.cn/20250831/f364aa6669624884bf43e74d3e2ba584/c.html",
    citation: "新华网. “小空间”传递“大温暖”，城市驿站为新就业群体筑“避风港”[N/OL]. 2025-08-31."
  },
  {
    id: "m13",
    type: "media",
    stage: "可行性反思",
    year: "2016-07",
    source: "人民网 / 中国青年报",
    title: "《中国青年报：高校“大院”开不开为何如此敏感》",
    summary: "解释国内高校围墙为何难以一拆了之，帮助看清校园开放背后的制度顾虑。",
    url: "http://cpc.people.com.cn/pinglun/n1/2016/0728/c78779-28591158.html",
    citation: "中国青年报/人民网. 高校“大院”开不开为何如此敏感[N/OL]. 2016-07-28."
  },
  {
    id: "m14",
    type: "media",
    stage: "可行性反思",
    year: "2016-07",
    source: "人民网 / 京华时报",
    title: "《高校逐步拆掉围墙是开放社会趋势》",
    summary: "讨论高校围墙如何渐进柔化，而非非黑即白地全封或全拆。",
    url: "http://opinion.people.com.cn/n1/2016/0729/c1003-28594036.html",
    citation: "京华时报/人民网. 高校逐步拆掉围墙是开放社会趋势[N/OL]. 2016-07-29."
  },
  {
    id: "m15",
    type: "media",
    stage: "尝试解决",
    year: "2025-02",
    source: "新华网",
    title: "《到隔壁学校去上课——“拆”掉围墙，“互选互认”促高校资源共享》",
    summary: "大学城打破物理与管理围墙的新近实践，展示高校边界柔化的可能路径。",
    url: "http://www.news.cn/local/20250218/a67979f625e3404fac87ee3eeb11a924/c.html",
    citation: "新华网. 到隔壁学校去上课[N/OL]. 2025-02-18."
  }
];
