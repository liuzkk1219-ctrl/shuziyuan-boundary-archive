/**
 * 田野阶段、24小时边界节律、默认手记、角色推演与地图图层数据
 * 所有文字与点位集中维护于此，便于长期社会学调研更新与多项目复用。
 */
window.STAGE_DATA = [
      {
        stageKey: "发现问题",
        code: "01 / PROBLEM",
        title: "这片林子不是取餐点，是骑手躲保安歇脚的地方",
        body: "学校为了安全不让外卖进校，但学生需求太大根本堵不住，结果变成“平时不管、偶尔保安赶人”。围墙边长出好几个外卖中转点，我们这片林子就是其中一处。",
        points: [
          "先纠偏：现状不是学生跑来树林取餐，而是骑手在这中转、喘口气。",
          "真矛盾：封闭校规和骑手生计在围墙边天天碰头。"
        ]
      },
      {
        stageKey: "分析问题",
        code: "02 / DIAGNOSIS",
        title: "保安怕出事、骑手怕超时、学生怕绕远",
        body: "三方其实都没错：保安要管交通安全和垃圾；骑手被系统倒计时逼着跑，最怕停一下就被赶；学生下课时间紧，走太远去拿外卖根本不现实。",
        points: [
          "一刀切严禁或彻底放开都走不通。",
          "出路是把“灰色地带”变成有规矩的“软边界”。"
        ]
      },
      {
        stageKey: "尝试解决",
        code: "03 / PROTOTYPE",
        title: "东边给骑手体面歇脚，校内接力送最后 500 米",
        body: "不指望全校都挤来这一个点，而是“1 个主驿站 + 几个轻量围墙口”。骑手在东侧雨棚止步、能遮雨坐下喘口气；校内靠勤工助学、无人车试点和就近自取把餐接走。",
        points: [
          "拿“红线内不赶人 + 歇脚凳”换“车不进林子、垃圾入箱”。",
          "林地北边排洪渠留出 2m 巡检带，中间保留雨水花园和观鸟树林。"
        ]
      },
      {
        stageKey: "可行性反思",
        code: "04 / FEASIBILITY",
        title: "建个雨棚解决不了校规，但它值得先试出来",
        body: "雨棚和铺装造价不高、随时可改，但光靠设计改不了校规。如果学校不给合规停靠，或者搞独家专营每单多收 3 块钱，柜子一样会空着，大家还是会去翻墙。",
        points: [
          "真正跑通需要“合规停靠 + 平价接驳 + 安保公约”一起配合。",
          "这个设计不吹牛说彻底解决了问题，而是把真问题摆上台面。"
        ]
      }
    ];

window.DEFAULT_LOGS = [
      { id: "log-1", date: "2026-12-18", weather: "午高峰 12:10 · 晴", category: "现场踏勘", location: "主楼群 5 号楼北侧林地", title: "现状纠偏：这里不是学生取餐点，是骑手歇脚与中转灰区", quote: "“平时没人管就靠树荫停一下，保安骑车过来我们就先绕走，等会儿再回来。”", tags: ["非正式空间", "空间协商", "平台劳动"], content: "实地核对确认：学校原则禁外卖，但平时默许、偶尔保安驱逐。围墙沿线有好几处中转点，这片树林主要是外卖小哥躲保安、整餐和歇脚的地方。", reflection: "推翻“学生来林地取餐”的假定，把设计核心聚焦到封闭边界与骑手的真实博弈。", isBaseline: true },
      { id: "log-2", date: "2026-12-20", weather: "下午 15:30 · 多云", category: "现场踏勘", location: "北侧排洪渠与西侧水岸", title: "核实四向边界与生态红线", quote: "", tags: ["边界治理", "生态红线", "空间分区"], content: "北边排洪渠直穿东侧主路，场内留 2.00 m 巡检带且不能直排；西边是贯通校道和水岸；南边是主楼群 5 号楼。", reflection: "把人车交接全收束在东边主路，林地中间留给雨水花园，北边留给安静观鸟。", isBaseline: true },
      { id: "log-3", date: "2026-12-23", weather: "文献整理", category: "制度追踪", location: "多校案例比对", title: "正反案例对照：北大双面柜 vs. 专营涨价争议", quote: "“不是不愿意用柜子，是专营一单多收三块，学生和骑手两边都不买账。”", tags: ["制度边界", "平台经济", "公共性"], content: "北大 287 格双面柜做到了外放内取，但有的学校搞专营加价近 3 元引发吐槽，说明光建硬件不够，机制必须开放透明。", reflection: "专门加上“行不行得通”反思模块，诚实讲出空间设计的边界。", isBaseline: true }
    ];

    window.DEFAULT_SUGGESTIONS = [
      { id: "sug-1", role: "外卖骑手", topic: "骑手歇脚设施", author: "东门片区视角（示例）", date: "2026-12-22", content: "最怕停在树林边随时被保安赶。只要东边划块合规停靠区、能遮雨歇十分钟，大家其实很愿意守规矩不往林子里钻。", votes: 12, voted: false, replies: [{ author: "柳志锟", role: "设计者", text: "已把“不赶人换车不入林”写进软边界公约。", date: "2026-12-23" }] },
      { id: "sug-2", role: "在校学生", topic: "校内双段接驳", author: "主楼群 5 号楼同学（示例）", date: "2026-12-22", content: "离宿舍太远肯定没人愿意自己走过来拿。建议和校内勤工助学平价代拿结合，千万别搞独家垄断加价。", votes: 15, voted: false, replies: [] },
      { id: "sug-3", role: "校园保安/物业", topic: "安保与边界公约", author: "巡查视角（示例）", date: "2026-12-23", content: "我们最担心电动车进校撞人，还有围墙边乱扔餐盒。只要车停在东路红线外、不堵排洪渠巡检带，规范中转区反而省心。", votes: 9, voted: false, replies: [] },
      { id: "sug-4", role: "教师/研究者", topic: "可行性质疑", author: "评图视角（示例）", date: "2026-12-23", content: "建议把围墙边其他几个中转点也记录下来，说清楚为什么骑手偏偏喜欢停在这片林子。", votes: 11, voted: false, replies: [] }
    ];

    window.SURVEY_DATA = {
      identities: [
        { id: "student", label: "在校学生", sub: "日常点外卖、上下课穿林" },
        { id: "rider", label: "外卖骑手", sub: "赶算法倒计时、找歇脚处" },
        { id: "security", label: "校园安保", sub: "管交通安全、两难巡查" },
        { id: "visitor", label: "老师 / 访客", sub: "关注校园秩序与林地生态" }
      ],
      questions: [
        {
          id: "q_pain",
          stepTitle: "校园限制外卖入校，你最直观的感受是？",
          options: [
            { id: "walk", label: "取餐太远，课间根本来不及", sub: "主楼群到校门往返耗时", scene: { wall: "hard", rider: "rush", alert: true }, caption: "硬围墙挡住了车流，也拉长了取餐距离。" },
            { id: "safety", label: "怕电动车进校撞到步行学生", sub: "安全担责是校方最大顾虑", scene: { wall: "hard", rider: "stop", alert: true }, caption: "下课人流密集时，人车混行确实隐患很大。" },
            { id: "gray", label: "平时不管、偶尔驱赶最尴尬", sub: "规矩模糊反而制造对立", scene: { wall: "gray", rider: "hide", alert: true }, caption: "灰色地带让保安与骑手天天在围墙边博弈。" }
          ]
        },
        {
          id: "q_forest",
          stepTitle: "平峰时骑手躲在东侧树林歇脚、躲保安，你怎么看？",
          options: [
            { id: "empathy", label: "理解，但需要划一块合规歇脚地", sub: "给遮雨棚换“车不入林”", scene: { wall: "soft", canopy: true, rider: "rest", alert: false }, caption: "东侧亮起 28m 遮雨棚，骑手不再需要躲进树林。" },
            { id: "eco", label: "树林应该还给安静散步和观鸟", sub: "把物流交接全部收束到东缘", scene: { wall: "soft", canopy: true, eco: true, rider: "rest", alert: false }, caption: "把车流留在东边，中央雨园与北侧林鸟恢复静谧。" },
            { id: "strict", label: "还是应该严格禁止停留", sub: "防止垃圾堆积与踩踏", scene: { wall: "hard", rider: "stop", alert: true }, caption: "只堵不疏，骑手往往会转移到更隐蔽的围墙缝。" }
          ]
        },
        {
          id: "q_relay",
          stepTitle: "如果骑手在东侧雨棚止步，最后 500 米你能接受哪种接驳？",
          options: [
            { id: "hybrid", label: "勤工助学 + 无人车平价试行", sub: "开放透明，拒绝垄断加价", scene: { wall: "soft", canopy: true, relay: true, rider: "rest", alert: false }, caption: "校内平价接力环启动，兼顾安全与学生钱包。" },
            { id: "pickup", label: "双面柜免费自取就够了", sub: "像北大 287 格双面柜一样顺路拿", scene: { wall: "soft", canopy: true, rider: "rest", alert: false }, caption: "外放内取零加价，主楼群同学下课顺路取走。" },
            { id: "no_monopoly", label: "绝不接受专营加价 3 元", sub: "宁可走远点也不愿被垄断", scene: { wall: "soft", canopy: true, relay: true, rider: "rest", alert: false }, caption: "反面案例证明：一搞垄断加价，柜子很快会空置。" }
          ]
        }
      ],
      designVotes: [
        { id: "canopy", label: "东侧 28m 双面雨棚 + 歇脚凳", sub: "合规停靠不赶人，换车不入林", baseVotes: 38 },
        { id: "relay", label: "勤工助学 + 无人车平价接驳", sub: "打破垄断加价，打通最后 500 米", baseVotes: 31 },
        { id: "raingarden", label: "中央雨水花园 + 树荫慢行桌", sub: "把消极暗角变成可停留的绿洲", baseVotes: 24 },
        { id: "canal", label: "守住北渠 2m 保护带 + 观鸟屏", sub: "保工程红线与低干扰林鸟生境", baseVotes: 21 }
      ]
    };

window.FM_LAYERS = {
        grayzone: {
          label: "现状灰区",
          pins: [
            { id: "gz-1", title: "东侧隐蔽转运边", x: 66, y: 52, kind: "core", role: "无设施隐蔽交接边", loc: "林地东缘 · 紧邻校园主路", summary: "学校原则上不让外卖进校，但饭点大家都要吃饭。东侧围墙和树带成了默认的灰区，骑手在这里递餐，保安巡逻时会临时劝离。" },
            { id: "gz-2", title: "林地南缘歇脚角", x: 51, y: 63, kind: "core", role: "躲保安与喘口气角落", loc: "2 公顷林地南缘现状空地", summary: "这片林地并不是学生取餐点，而是骑手避开保安、短暂停车看手机和喘口气的隐蔽角落。现状没有遮雨棚，也没有合法停靠位。" },
            { id: "gz-3", title: "2 公顷校园林地", x: 47, y: 53, kind: "core", role: "被穿行的缓冲绿地", loc: "主楼群 5 号楼正北侧", summary: "场地保留了 151 株乔木与林下鸟类生境。电动车穿林抄近道不仅惊扰林地生态，也带来人车混行的安全隐患。" },
            { id: "gz-4", title: "主楼群 5 号楼", x: 39, y: 75, kind: "ref", role: "紧邻场地的教学建筑", loc: "场地正南侧（跨南侧校道）", summary: "学生上下课高频经过这里。因为林地不是取餐点，大家去围墙或东门取餐往往要多绕一大段路。" },
            { id: "gz-5", title: "北侧排洪渠", x: 48, y: 41, kind: "ref", role: "2.00m 无设施巡检底线", loc: "林地正北边界", summary: "排洪渠南岸必须保留 2.00 米宽的无设施巡检通道，严禁擅自接管直排，也是整个林地改造不可突破的工程红线。" },
            { id: "gz-6", title: "东门校外入口", x: 71, y: 94, kind: "ref", role: "校外外卖主要来向", loc: "场地东南侧校门", summary: "绝大多数校外餐饮订单从东门及东侧市政道路涌入，在门禁卡口受阻后，顺着围墙向北寻找缝隙和隐蔽转运点。" }
          ]
        },
        fieldpin: { label: "我的调研", pins: [] }
      };

window.RHYTHM_DATA = [
  {
    time: "08:00 · 早课",
    role: "校园安全边界",
    title: "林地安静，围墙看起来完全有效",
    desc: "早八订单极少，东侧主路与北渠保持静谧——这是管理视角最常看到的“理想秩序”。",
    quote: "“早上八点绕林子走一圈，几乎看不到一辆外卖车。”",
    algo: 15, friction: 12, shelter: 18,
    concept: "#秩序可见性  #日常周期"
  },
  {
    time: "12:15 · 午高峰",
    role: "隐蔽中转灰区",
    title: "算法倒计时拉满，东侧树荫变成临时中转站",
    desc: "下课铃响后订单集中爆发，骑手在东侧林缘快速分拣交接，保安经过时短暂散开。",
    quote: "“还有 4 分钟超时，停树底下打个电话马上就走。”",
    algo: 95, friction: 88, shelter: 72,
    concept: "#算法时间  #非正式空间"
  },
  {
    time: "15:00 · 午后",
    role: "非正式休息室",
    title: "烈日下的 20 分钟喘息",
    desc: "订单回落，2 公顷树荫成为骑手避暑、看手机、吃口午饭的隐蔽庇护所。",
    quote: "“树荫下凉快，就是得随时抬头看保安有没有过来。”",
    algo: 32, friction: 40, shelter: 94,
    concept: "#劳动休息权  #隐形基础设施"
  },
  {
    time: "18:30 · 晚高峰",
    role: "人车摩擦带",
    title: "学生放学流与外卖车流在南侧校道交汇",
    desc: "天色渐暗，主楼群 5 号楼步行流与绕行电动车产生盲区，这也是校方最真实的安全顾虑。",
    quote: "“傍晚学生一堆堆走出来，真撞到了谁都担不起责。”",
    algo: 86, friction: 92, shelter: 55,
    concept: "#风险治理  #空间安全"
  },
  {
    time: "22:30 · 夜间",
    role: "宵夜补给线",
    title: "食堂打烊后，围墙缝隙再度亮起",
    desc: "校内供给收束，夜宵刚需高度依赖校外外卖，证明需求无法靠单向封堵消除。",
    quote: "“十点半食堂早没饭了，围墙边亮着一排电动车尾灯。”",
    algo: 64, friction: 48, shelter: 42,
    concept: "#即时消费  #日常协商"
  }
];
