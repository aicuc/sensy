/* =========================================================================
 * Sensy 2.0 — Academic Discipline Attribution, Real-World Action Guide,
 * 14-Day Featured Picks & Local/Hybrid Sensory Prescription Matcher
 * Covers all 415 entries in window.SENSY_DATA with zero external deps.
 * ========================================================================= */
(function () {
  'use strict';

  /* 1. CUC Academic Discipline Badges mapped by (cat + '·' + sub) */
  const SUB_SCHOOL = {
    '视觉·自然光影': '🎬 影视摄影与照明光学',
    '视觉·色彩与构图': '🎨 视觉传达与银幕构图学',
    '视觉·显示与沉浸技术': '📽️ 数字影像与虚拟制作工学',
    '视觉·动态艺术与视觉语言': '🎞️ 动画运动规律与视听语言',
    '视觉·材质与程序视觉': '💎 数字媒体与着色器美学',
    '听觉与音乐·空间声音与还原': '🎚️ 录音艺术与空间声学',
    '听觉与音乐·声音制作与特效': '🎛️ 音响导演与混音工程学',
    '听觉与音乐·声景、细节声与心理反应': '🎧 心理声学与环境声景学',
    '听觉与音乐·旋律、和声与情绪结构': '🎼 音乐作曲与配乐情绪学',
    '听觉与音乐·节奏与身体律动': '🥁 律动感知与音乐音响学',
    '听觉与音乐·音色与音质形容': '🎙️ 电声听音与音色审美学',
    '触觉与身体·按压、旋转和动作反馈': '🕹️ 交互人因与机械触觉学',
    '触觉与身体·表面与材料手感': '🧶 工业材质与表面触感设计',
    '触觉与身体·身体舒适与情境': '🌡️ 躯体知觉与热舒适心理学',
    '嗅觉·自然与清新气息': '🌿 空间气味叙事与自然嗅觉',
    '嗅觉·柔软与温暖气息': '🕯️ 嗅觉情绪安抚与氛围调香',
    '嗅觉·深度与质地气息': '🪵 香调建筑学与木质通感',
    '嗅觉·气味的空间与时间': '⏳ 气味时间轴与记忆唤醒学',
    '味觉与口感·味觉和风味结构': '🍵 风味化学与感官品评学',
    '味觉与口感·咬断、咀嚼与结构': '🥨 食品流变学与口腔声学',
    '味觉与口感·流动、融化与多汁': '🍯 质构融化动力学与风味释放',
    '味觉与口感·温度、化学感受与香气生成': '🌶️ 三叉神经化学感与鼻后嗅觉',
    '交互与游戏·游戏反馈': '🎮 游戏设计系 · 打击感与反馈',
    '交互与游戏·动态手感': '⚡ 数字媒体交互与运动曲线学',
    '交互与游戏·界面反馈': '📱 微交互设计与确认感人因',
    '交互与游戏·直接操控': '🖐️ 具身操控与物理直觉设计',
    '空间与多感官·园林与景观': '🏯 东方造园与空间框景美学',
    '空间与多感官·空间氛围': '🏛️ 环境设计与空间知觉心理学',
    '空间与多感官·跨感官组合': '🌈 跨感官联觉与通感设计学',
    '空间与多感官·沉浸艺术': '🌌 沉浸式展陈与新媒体剧场',
    '空间与多感官·体感影院': '🪑 多维体感与影院工程学',
    '心理与审美·专注与投入': '🧠 媒介心流与认知投入心理学',
    '心理与审美·审美意境': '🏮 东方古典美学与物感哲思',
    '心理与审美·亲切与温暖': '☕ 日常生活美学与情绪疗愈',
    '心理与审美·复杂情绪': '🎭 戏剧审美与复合情感共鸣',
    '心理与审美·强烈情绪': '🌊 崇高美学与视听震撼心理学',
    '心理与审美·参与与满足': '🧩 叙事完形与创造满足心理学',
    '心理与审美·欣赏与理解': '🔍 艺术批评与审美顿悟心理学',
    '心理与审美·记忆与理解': '📼 媒介记忆与怀旧通感研究'
  };

  /* 2. Subcategory baseline Real-World 0-Yuan Action & Travel/Commercial Destination */
  const SUB_GUIDE = {
    '视觉·自然光影': {
      now: '今天日落前 30 分钟关掉房间顶灯，走到朝西窗边或下楼逆光 45° 观察树叶与行人发丝的发光边缘。',
      trip: '冬季川西雪山晨雾、洱海/海边落日步道、古寺飞檐逆光走廊',
      pair: 'S209'
    },
    '视觉·色彩与构图': {
      now: '打开手机相机九宫格辅助线，只拍桌上一杯热饮与窗外冷色天空的冷暖撞色特写。',
      trip: '美术馆特展厅、老城区骑楼街巷、建筑大师几何光影空间',
      pair: 'S198'
    },
    '视觉·显示与沉浸技术': {
      now: '把房间灯光全关，在纯黑背景下全屏观看一段 4K HDR 深海或极光延时短片，感受纯黑衬托的高光动态范围。',
      trip: '球幕天文馆、IMAX 激光影厅、新媒体沉浸光影艺术展',
      pair: 'S134'
    },
    '视觉·动态艺术与视觉语言': {
      now: '用手机慢动作（120/240fps）拍一段热茶倒入玻璃杯或落叶飘落的弧线，慢放观察平时肉眼漏掉的缓冲韵律。',
      trip: '现代舞剧场、定格动画艺术展、海边观浪露台',
      pair: 'S211'
    },
    '视觉·材质与程序视觉': {
      now: '拿手电筒斜照一块冰块、玻璃杯或丝绒面料，凑近看光线在微观肌理里的折射火彩。',
      trip: '玻璃与陶瓷博物馆、矿物晶体展、冰雪大世界冰雕廊',
      pair: 'S229'
    },
    '听觉与音乐·空间声音与还原': {
      now: '戴上双耳耳机闭上眼 60 秒，挑一首现场双耳录音曲目，在脑海里用手指指出每件乐器离你眉心的距离和方位。',
      trip: '音乐厅管风琴现场、千年古刹大殿晨钟、高端智能电车全景声座舱试驾',
      pair: 'S002'
    },
    '听觉与音乐·声音制作与特效': {
      now: '戴耳机听一首氛围电子或后摇曲目，把注意力专门放在鼓点落下后尾音像雾一样散开的空间尾巴上。',
      trip: 'Livehouse 独立演出、黑胶听音室、山谷回音壁步道',
      pair: 'S014'
    },
    '听觉与音乐·声景、细节声与心理反应': {
      now: '把手机通知静音 15 分钟，戴耳机播放低音量粉红噪音或细雨声，做 5 次 4-7-8 慢呼吸给前额叶降温。',
      trip: '竹林听风民宿、雨天江南古镇茶寮、深夜独立书店角落',
      pair: 'S257'
    },
    '听觉与音乐·旋律、和声与情绪结构': {
      now: '重听一首你最爱的电影原声，专门等副歌最后一次升调或和弦解决那一秒，感受胸口被托起来的释然感。',
      trip: '交响乐团现场音乐会、海边日落公路自驾歌单、露天爵士夜',
      pair: 'S001'
    },
    '听觉与音乐·节奏与身体律动': {
      now: '站起身跟着一段 Funk 或 Bossa Nova 鼓点轻轻点头踩拍子 90 秒，让身体重心跟着反拍微微晃动。',
      trip: '复古黑胶 Jazz Bar、街头打击乐快闪、海风露营篝火夜',
      pair: 'S359'
    },
    '听觉与音乐·音色与音质形容': {
      now: '同一首歌先用手机外放听 15 秒，再戴上耳机闭眼听大提琴或人声换气的胸腔共鸣暖度。',
      trip: 'Hi-Fi 胆机黑胶咖啡馆、木质腔体古典吉他独奏会',
      pair: 'S282'
    },
    '触觉与身体·按压、旋转和动作反馈': {
      now: '找一支按动圆珠笔、机械键盘段落轴或金属旋钮，闭上眼睛慢速按压 10 次，专注感受跨过阻力拐点那一下清脆确认感。',
      trip: '复古相机拨盘体验店、客制化机械键盘展、精密钟表工坊',
      pair: 'S363'
    },
    '触觉与身体·表面与材料手感': {
      now: '放下冰冷的手机屏幕 2 分钟，用手掌心缓慢抚摸一件羊绒围巾、温润陶瓷杯壁或原木桌面，对比顺滑与微阻肌理。',
      trip: '景德镇手作陶艺坊、苏绣与丝绒织物馆、原木侘寂风茶空间',
      pair: 'S409'
    },
    '触觉与身体·身体舒适与情境': {
      now: '今晚洗完热水澡或泡完脚后，把一条晒干蓬松的厚毯子裹紧肩背，捧一杯 55℃ 热饮贴住掌心 30 秒。',
      trip: '雪山露天私汤温泉酒店、围炉煮茶小院、海风树荫吊床营地',
      pair: 'S411'
    },
    '嗅觉·自然与清新气息': {
      now: '剥开一颗新鲜橘子或柠檬皮，在距离鼻尖 10 厘米处轻轻一挤，深吸果皮油胞爆开那一秒的清冽雾气。',
      trip: '雨后松针森林徒步、植物园温室雨林馆、茶山清晨采青步道',
      pair: 'S365'
    },
    '嗅觉·柔软与温暖气息': {
      now: '把刚烘干或晒过太阳的毛巾捂在脸上深吸一口气，或点一支雪松/香草调蜡烛让暖意填满桌角。',
      trip: '手作烘焙面包房早市、精品酒店大堂香氛走廊、冬日木屋民宿',
      pair: 'S260'
    },
    '嗅觉·深度与质地气息': {
      now: '泡一杯焙火乌龙或黑咖啡，先别急着喝，双手拢住杯口深吸 3 秒干燥木质与焦糖化的深层香气。',
      trip: '古寺檀香庭院、沙龙调香师工坊、威士忌橡木桶酒窖',
      pair: 'S309'
    },
    '嗅觉·气味的空间与时间': {
      now: '推开窗让冷冽空气涌入 30 秒后再关上，对比前调清冷与室内暖香慢慢浮现的层次变化。',
      trip: '四季花事植物园、老街旧书店与香料市集',
      pair: 'S384'
    },
    '味觉与口感·味觉和风味结构': {
      now: '泡一杯清茶或热汤，小口咽下后闭嘴用鼻腔缓缓呼气 5 秒，专门捕捉喉咙深处慢慢返上来的回甘与鲜醇。',
      trip: '武夷山/潮州工夫茶席、云南菌菇鲜汤馆、精品手冲咖啡吧',
      pair: 'S381'
    },
    '味觉与口感·咬断、咀嚼与结构': {
      now: '吃一口冰镇脆苹果、坚果或酥皮点心时塞上耳朵，听酥脆结构在颅骨内传导放大的清脆咔嚓声。',
      trip: '法式现烤牛角包工坊、地方非遗酥点老字号、夜市炭烤小摊',
      pair: 'S241'
    },
    '味觉与口感·流动、融化与多汁': {
      now: '把一块黑巧或黄油曲奇含在舌尖不嚼，用体温让它从固态慢慢化开成丝滑浓浆裹满口腔。',
      trip: '温泉蛋与流心巴斯克甜品店、顺德双皮奶老铺、精品汤包馆',
      pair: 'S329'
    },
    '味觉与口感·温度、化学感受与香气生成': {
      now: '冬夜喝一口微烫的姜茶、热红酒或带气泡的冰饮，感受温度与细微麻刺感在舌面炸开的清醒暴击。',
      trip: '川渝地道红汤火锅巷、冬日热红酒市集、精酿啤酒头道麦汁酒馆',
      pair: 'S256'
    },
    '交互与游戏·游戏反馈': {
      now: '把今天最烦的一件待办拆成 3 个 5 分钟小动作，每勾掉一个就用力打个响指或给桌面一次干脆击掌确认！',
      trip: '主机游戏体验展、街机复古格斗馆、VR 节奏光剑空间',
      pair: 'S393'
    },
    '交互与游戏·动态手感': {
      now: '在屏幕上大幅度滑动并突然松手，观察惯性滑行与弹性回弹如何让你的手指产生“毫不费力的掌控感”。',
      trip: '冰场滑行体验、卡丁车弯道漂移、滑板泵道公园',
      pair: 'S241'
    },
    '交互与游戏·界面反馈': {
      now: '整理手机首屏，删掉 3 个让你焦虑的红点 App，只保留点按顺滑、反馈干净的工具。',
      trip: '科技旗舰店交互装置区、数字艺术互动双年展',
      pair: 'S359'
    },
    '交互与游戏·直接操控': {
      now: '用纸笔亲手画一条思维连线或捏一团解压泥，找回“手怎么动、世界就零延迟怎么变”的确定感。',
      trip: '手作木工/皮具工坊、攀岩抱石馆、陶轮拉坯体验课',
      pair: 'S261'
    },
    '空间与多感官·园林与景观': {
      now: '找一扇窗或门框，退后两步让窗框替你裁掉杂乱背景，把窗外一角树影或云朵变成一幅会动的立轴画。',
      trip: '苏州园林花窗、徽州古村天井、京都枯山水寺院、临湖观景茶室',
      pair: 'S004'
    },
    '空间与多感官·空间氛围': {
      now: '今晚挑一个背后靠墙、头顶有暖光台灯的小角落窝着（庇护感），视线朝向开阔的窗外夜色（眺望感）。',
      trip: '悬崖海景咖啡馆、雪景落地窗小木屋、挑高穹顶图书馆靠窗位',
      pair: 'S411'
    },
    '空间与多感官·跨感官组合': {
      now: '喝咖啡或吃甜点时换一首高频清亮钢琴曲（声音调味），亲测听觉频率如何神奇改变舌头尝到的甜苦比！',
      trip: '多感官沉浸主厨餐桌、茶酒音乐联名快闪、声光香氛疗愈SPA',
      pair: 'S309'
    },
    '空间与多感官·沉浸艺术': {
      now: '关灯戴上耳机全屏点开本场景 2 分钟，让视线边缘也被流动的光色填满，短暂切断日常琐事坐标。',
      trip: 'teamLab 无界美术馆、古建筑夜间光影秀、天文馆星空穹顶',
      pair: 'S209'
    },
    '空间与多感官·体感影院': {
      now: '放一首低音饱满的电影配乐，把掌心轻贴在桌面或音箱附近，感受低频声波传到皮肤上的物理震颤。',
      trip: '杜比影院（Dolby Cinema）、4DX 体感影厅、大型户外电子音乐节',
      pair: 'S206'
    },
    '心理与审美·专注与投入': {
      now: '设一个 20 分钟倒计时，手机扔去隔壁房间，只专注做一件难度刚刚好、能立刻看到小进展的手头小事。',
      trip: '清晨无人徒步栈道、冲浪/滑雪心流雪道、深夜安静手作室',
      pair: 'S219'
    },
    '心理与审美·审美意境': {
      now: '观察桌上旧茶杯的冰裂纹、窗外枯枝或旧书页泛黄的边角，欣赏岁月留下的不对称松弛感，不必事事完美。',
      trip: '千年古刹禅院、古镇青石板巷、宋式美学茶寮与器物展',
      pair: 'S384'
    },
    '心理与审美·亲切与温暖': {
      now: '关掉头顶惨白的吸顶大灯！只留两盏 2700K 暖黄小台灯，换上最软的家居服，和喜欢的人或宠物安静待半小时。',
      trip: '北欧风壁炉民宿、老街社区熟人小酒馆、冬日暖阳晒背公园长椅',
      pair: 'S257'
    },
    '心理与审美·复杂情绪': {
      now: '傍晚独自散步 15 分钟不刷短视频，允许自己同时感受一点点年末的怅惘与安静，像看一场老电影片尾字幕。',
      trip: '秋冬季海边灯塔、老火车站月台、雨夜爵士清吧',
      pair: 'S002'
    },
    '心理与审美·强烈情绪': {
      now: '抬头看一整片开阔夜空或站上高处远眺城市天际线 1 分钟，用宏大空间尺度把眼前的小烦恼瞬间缩成尘埃。',
      trip: '高山云海日出观景台、大峡谷与瀑布现场、巨幕太空纪录片',
      pair: 'S004'
    },
    '心理与审美·参与与满足': {
      now: '把抽屉或桌面最乱的一小格花 3 分钟按颜色/大小排齐，享受亲手把混沌归位的完形多巴胺。',
      trip: '乐高/榫卯拼装工坊、密室解谜剧场、城市集章漫游路线',
      pair: 'S241'
    },
    '心理与审美·欣赏与理解': {
      now: '挑一幅名画或一段经典电影长镜头看两遍：第一遍看故事，第二遍专门看导演把光藏在了哪里。',
      trip: '博物馆专家导览夜场、电影资料馆胶片放映厅、建筑大师巡礼',
      pair: 'S016'
    },
    '心理与审美·记忆与理解': {
      now: '找出一首你十年前冬天常听的老歌戴耳机重放前奏 15 秒，让听觉直接打开封存的时空抽屉。',
      trip: '童年老街故地重游、复古胶片照相馆、老唱片行淘碟',
      pair: 'S262'
    }
  };

  /* 3. Hand-crafted signature overrides for flagship viral daily terms */
  const STAR_OVERRIDES = {
    S001: {
      hook: '为什么日落前那 25 分钟随手拍谁都像电影主角？摄影系管这叫「黄金时刻」',
      now: '今天日落前 25 分钟走到朝西窗边或天桥，让低角度暖阳从侧后方 45° 勾出你的发丝金边。',
      trip: '冬季大理洱海西岸、北京景山万春亭落日、海边礁石栈道',
      pair: 'S209'
    },
    S002: {
      hook: '下午 5 点半千万别闷在工位！每天只有 20 分钟的免费城市王家卫滤镜',
      now: '太阳刚落山后 15 分钟推门下楼走一段：此时深蓝天光与街边暖黄路灯亮度刚好 1:1 平衡，眼睛最放松。',
      trip: '上海外滩/香港维港黄昏渡轮、冬日雪后古城街巷、江边露台清吧',
      pair: 'S198'
    },
    S004: {
      hook: '一束光劈开云层那一秒为什么让人瞬间起鸡皮疙瘩？光学上叫「云隙光」',
      now: '清晨或雨后多云时抬头找云缝，或在拉了一半窗帘的房间扬一点水雾，看光路在空气里显出体积厚度。',
      trip: '五台山佛光寺清晨松林、川西牛背山云海、哥特教堂高窗晨光',
      pair: 'S199'
    },
    S014: {
      hook: '为什么把背景虚化成柔润光斑，大脑会自动安静下来？摄影光学叫「散景 Bokeh」',
      now: '夜晚隔着有雾气的车窗看远处红绿灯，或用手机人像大光圈模式对焦手边水杯，把远处霓虹化成奶油圆斑。',
      trip: '圣诞/新年亮灯街区夜游、雨夜观景电车、霓虹夜市天桥',
      pair: 'S016'
    },
    S016: {
      hook: '为什么老胶片里的霓虹灯边总有一圈暖红呼吸感？电影调色师的秘密「胶片光晕」',
      now: '夜晚拍照时对着玻璃哈一口薄雾再拍路灯，高光边缘会自然渗出一圈温柔怀旧的暖橙晕圈。',
      trip: '重庆赛博山城夜色、复古胶片暗房工坊、老电影资料馆',
      pair: 'S014'
    },
    S019: {
      hook: '盯着池底晃动的光网发呆 1 分钟，为什么心率会自动慢下来？流体光学叫「水面焦散」',
      now: '阳光斜射时在桌面放一杯清水轻轻晃动，看折射在白纸或桌面上的呼吸光网跳动 60 秒。',
      trip: '三亚/万宁玻璃海浮潜、温泉池午后阳光面、海洋馆海底隧道',
      pair: 'S219'
    },
    S134: {
      hook: '戴上耳机像有人贴着后颈轻声说话？录音系人头麦绝技「双耳录音」',
      now: '务必戴双耳耳机打开本词条，闭眼移动鼠标，感受声音从左耳后方绕过头顶滑到右耳的空间包围感。',
      trip: '国家大剧院声学厅、全景声沉浸广播剧展、旗舰电车 7.1.4 座舱',
      pair: 'S199'
    },
    S209: {
      hook: '一耳朵把天花板掀开变成星空？音响导演私藏的仙气特效「闪烁混响」',
      now: '冬夜关灯戴耳机体验本场景，每次拨弦尾音都会自动升高八度向上发光漂浮，专治胸闷压抑。',
      trip: '冰岛极光音乐会、穹顶美术馆声光展、深夜独处冥想角',
      pair: 'S002'
    },
    S219: {
      hook: '白噪音听久了觉得刺耳？录音师自己写稿时其实都在听「粉红噪音」',
      now: '写方案或读书读不进去时，打开粉红噪音调到刚好盖过空调声的音量——高频按 1/f 衰减，就像稳稳的春雨声。',
      trip: '雨天山谷木屋民宿、森林溪流步道、静音阅读舱',
      pair: 'S393'
    },
    S241: {
      hook: '为什么狂按圆珠笔和敲机械键盘这么解压？交互人因学管这叫「段落感」',
      now: '找一个有明确“咔哒”阻力转折的开关或机械轴慢按 5 下，用清晰的物理确认感对抗工作里的模糊内耗。',
      trip: '客制化键盘博物馆、徕卡机械快门体验店、复古拨杆音响店',
      pair: 'S363'
    },
    S257: {
      hook: '为什么零下 5 度钻进热被窝比夏天舒服 10 倍？生理心理学叫「状态依赖的温度愉悦」',
      now: '先开窗吹 20 秒冬夜凉风让手背微凉，再立刻捧起一杯热可可或钻进暖毯——温差反差会把爽感放大数倍！',
      trip: '长白山/北海道雪景露天温泉、冬日围炉煮茶院落、芬兰冷热交替桑拿',
      pair: 'S411'
    },
    S262: {
      hook: '为什么一闻到下雨天泥土味整个人就松下来了？这股香气有个浪漫学名叫「Petrichor 雨后土香」',
      now: '给阳台绿植泥土浇一点温水，凑近深吸植物油脂与放线菌土臭素遇水升腾的第一口清新泥土气。',
      trip: '雨后莫干山竹海徒步、西双版纳雨林栈道、清晨山野露营地',
      pair: 'S282'
    },
    S302: {
      hook: '1+1 为什么能等于 8 倍鲜度核爆？厨师和食品科学家的作弊公式「鲜味协同」',
      now: '今晚煮汤或下面条时把“番茄/香菇（鸟苷酸）”和“牛肉/火腿/帕玛森芝士（肌苷酸+谷氨酸）”搭在一起，鲜度成倍跃升！',
      trip: '云南野生菌火锅、潮汕鲜切吊龙清汤锅、日式昆布鲣鱼高汤拉面馆',
      pair: 'S309'
    },
    S309: {
      hook: '第一口微苦、三秒后喉咙冒甜泉？茶学与风味科学最迷人的时间魔术「回甘」',
      now: '泡一杯单丛、普洱生茶或手冲黑咖，咽下去后别喝水，闭唇用鼻子慢呼气 8 秒，等舌根泛起清甜泉涌。',
      trip: '凤凰山/武夷山岩茶茶寮、杭州梅家坞山景茶席、中式美学茶空间',
      pair: 'S384'
    },
    S363: {
      hook: '为什么好游戏砍中怪物的 0.05 秒“卡顿”，能让人爽到停不下来？游戏系秘籍「顿帧 Hitstop」',
      now: '在本场景里狠狠点击击打一次，感受碰撞瞬间画面凝固几十毫秒再炸开粒子的力量重量感！',
      trip: '独立游戏展试玩区、棒球击球笼/拳击沙袋体验馆',
      pair: 'S359'
    },
    S366: {
      hook: '为什么靠窗角落永远是咖啡馆第一个被抢光的位置？环境心理学黄金定律「眺望与庇护」',
      now: '挑一个背后有实墙靠背、前方能远远望见窗外街道或天空的座位坐下，安全感与开阔感会同时拉满。',
      trip: '悬崖海景书店、古城城墙根茶馆、高空观景酒店行政酒廊',
      pair: 'S367'
    },
    S381: {
      hook: '牛津教授发现的作弊喝法：耳机里换首歌，手里的美式咖啡居然变甜了？「声音调味」',
      now: '喝一口苦咖啡或黑巧：先配低沉铜管乐尝一口，再换清脆高频风铃/钢琴曲尝一口，亲测舌头甜苦感知的神奇偏移！',
      trip: '声学特调咖啡快闪店、多感官沉浸式主厨晚宴、黑胶特调鸡尾酒吧',
      pair: 'S309'
    },
    S384: {
      hook: '不用买大房子也能让房间高级 10 倍？老祖宗造园最绝的视觉裁剪术「框景」',
      now: '把窗台杂物清干净，让窗框本身成为画框，只留一枝植物剪影和窗外天色，日常风景立刻变成宋画。',
      trip: '苏州拙政园/网师园花窗、无锡寄畅园、徽派古宅水榭、京都岚山祐斋亭',
      pair: 'S383'
    },
    S393: {
      hook: '一抬头发现两小时过去了却一点不累？大脑最顶级的低耗能高潮「心流 Flow」',
      now: '关掉所有弹窗通知，挑一件“比你当前顺手程度只难 15%”的小创作（拼装、写代码、练琴、画速写）连做 25 分钟。',
      trip: '崇礼/阿勒泰粉雪滑行、冲浪俱乐部、景德镇拉坯手作坊',
      pair: 'S219'
    },
    S411: {
      hook: '北欧人熬过漫长寒冬的五官配方：关掉惨白吸顶灯，一秒进入「温馨安适 Hygge」',
      now: '今晚到家先把头顶大白灯关掉！只开两盏齐腰高的暖黄小灯，穿上厚袜子捧一杯热饮，房间安全感瞬间翻倍。',
      trip: '冬日真火壁炉山居、北海道雪夜汤宿、胡同暖光独立书屋',
      pair: 'S257'
    }
  };

  /* 4. 14-Day Featured Winter Editorial Strip on Home Page */
  const DAILY_EDITORIAL_14 = [
    { day: 'D1 · 冬夜暴击', id: 'S257', tag: '温泉/热饮' },
    { day: 'D2 · 17:30滤镜', id: 'S002', tag: '城市漫步' },
    { day: 'D3 · 换歌变甜', id: 'S381', tag: '咖啡通感' },
    { day: 'D4 · 咔哒治内耗', id: 'S241', tag: '工位解压' },
    { day: 'D5 · 躲暖屋看雪', id: 'S366', tag: '度假选座' },
    { day: 'D6 · 关掉大白灯', id: 'S411', tag: '宅家松弛' },
    { day: 'D7 · 大脑关机声', id: 'S219', tag: '深度助眠' },
    { day: 'D8 · 1+1=8倍鲜', id: 'S302', tag: '冬日热汤' },
    { day: 'D9 · 呼吸光网', id: 'S019', tag: '洗眼放空' },
    { day: 'D10 · 雨后松林', id: 'S262', tag: '自然嗅觉' },
    { day: 'D11 · 王家卫夜色', id: 'S016', tag: '胶片夜拍' },
    { day: 'D12 · 一窗偷山水', id: 'S384', tag: '古建文旅' },
    { day: 'D13 · 破壳热浆', id: 'S329', tag: '流心甜品' },
    { day: 'D14 · 0.05秒顿帧', id: 'S363', tag: '打击爽感' }
  ];

  /* 5. Mood & Scene Quick Chips for Home AI Prescription Bar */
  const MOOD_CHIPS = [
    { id: 'overloaded', label: '🧠 脑雾过载', labelEn: '🧠 Brain Fog', kw: '加班 开会 脑子木 PPT 累 疲惫 头痛 信息爆炸' },
    { id: 'anxious', label: '⚡ 紧绷焦虑', labelEn: '⚡ Tense & Wired', kw: '焦虑 烦躁 压力 内耗 睡不着 心慌 赶进度' },
    { id: 'cold', label: '🥶 冬日阴冷', labelEn: '🥶 Chilly & Drained', kw: '冷 刮风 下雪 冬天 手脚冰凉 阴天 降温' },
    { id: 'numb', label: '😶 无聊麻木', labelEn: '😶 Under-stimulated', kw: '无聊 麻木 没劲 摸鱼 发呆 提不起神 困' },
    { id: 'creative', label: '💡 急需灵感', labelEn: '💡 Need Spark', kw: '灵感 创作 审美 拍照 写稿 设计 卡壳' },
    { id: 'sleep', label: '🌙 深夜难眠', labelEn: '🌙 Late-Night Calm', kw: '失眠 深夜 晚上 助眠 放松 安静 睡前' }
  ];

  const SCENE_CHIPS = [
    { id: 'desk', label: '💻 工位回血', labelEn: '💻 At My Desk' },
    { id: 'home', label: '🛋️ 窝在家里', labelEn: '🛋️ Cozy at Home' },
    { id: 'commute', label: '🚇 通勤路上', labelEn: '🚇 On Commute' },
    { id: 'travel', label: '✈️ 周末出游', labelEn: '✈️ Weekend Escape' }
  ];

  const CAT_EN = {
    '视觉': { name: 'Visual Optics', blurb: 'Light, color, caustics, HDR & shader aesthetics', school: '🎬 Cinematography & Visual Optics', now: 'Dim overhead lights for 60s, observe rim-light and color temperature contrast around your window or desk.', trip: 'Twilight coastal boardwalk, art museum skylight hall, or mountain mist overlook' },
    '听觉与音乐': { name: 'Audio & Psychoacoustics', blurb: 'Spatial soundstage, ASMR, groove & overtone resonance', school: '🎚️ Psychoacoustics & Spatial Audio', now: 'Put on headphones, close your eyes for 60s, and trace the 3D distance and decay tail of each sound source.', trip: 'Concert hall pipe organ, bamboo forest rain pavilion, or vinyl listening bar' },
    '触觉与身体': { name: 'Touch & Haptics', blurb: 'Tactile bumps, velvet damping, compliance & thermal comfort', school: '🕹️ Haptic Human Factors & Material Design', now: 'Step away from flat glass for 90s: slowly press a mechanical switch or feel warm ceramic and plush knit textures.', trip: 'Custom mechanical keyboard studio, hot spring bath, or artisan pottery workshop' },
    '嗅觉': { name: 'Olfactory', blurb: 'Petrichor, wood-wick accords, top-heart-base trails', school: '🌿 Olfactory Storytelling & Aroma Architecture', now: 'Inhale slowly for 4s and exhale for 6s over freshly brewed coffee, citrus peel, or rain-washed air.', trip: 'After-rain pine forest trail, botanical conservatory, or cedarwood teahouse' },
    '味觉与口感': { name: 'Taste & Mouthfeel', blurb: 'Crisp-molten contrast, sweet aftertaste, umami & effervescence', school: '🍵 Flavor Chemistry & Oral Rheology', now: 'Pause distractions before your next sip or bite: focus on the 0.3s fracture crunch, temperature contrast, and lingering finish.', trip: 'Artisan pastry bakery, traditional oolong tea room, or coastal seafood market' },
    '交互与游戏': { name: 'Game Feel & Micro-UX', blurb: 'Hitstop, screen shake, juice & direct manipulation', school: '🎮 Game Design & Interactive Juice Lab', now: 'Drag, flick, and tap rapidly inside this simulation to feel how 50ms of hitstop and spring physics create agency.', trip: 'Interactive new-media art exhibition or arcade retro-controller museum' },
    '空间与多感官': { name: 'Space & Framing', blurb: 'Classical garden framed views, refuge & synesthesia', school: '🏯 Spatial Framing & Environmental Aesthetics', now: 'Step two meters back from a window or doorway so the frame crops the outside view like a living cinema screen.', trip: 'Suzhou/Kyoto classical framed gardens, cliffside sea-view cafe, or planetarium dome' },
    '心理与审美': { name: 'Mind & Aesthetics', blurb: 'Flow state, Hygge, Wabi-sabi, awe & aha moments', school: '🧠 Aesthetic Psychology & Media Immersion', now: 'Turn off notifications for 3 minutes, light a single 2200K warm lamp, and let your attention rest without multitasking.', trip: 'Snowy cabin fireplace retreat, ancient temple courtyard, or stargazing plateau' }
  };

  /* Curated mood×scene prescription pools ensuring cross-sensory triad variety */
  const MOOD_POOLS = {
    overloaded: {
      diag: '高密度文字与切屏榨干了前额叶定向注意力，你的视网膜和听觉皮层急需「低认知负荷的柔和漫射刺激」来重启。',
      visual: ['S019', 'S014', 'S369', 'S002', 'S384'],
      audio: ['S219', 'S209', 'S198', 'S226'],
      body: ['S257', 'S309', 'S229', 'S262', 'S411']
    },
    anxious: {
      diag: '交感神经正处于悬空紧绷态，最有效的解药不是硬劝自己放松，而是给手指和耳朵「明确可预期的物理确认反馈与庇护边界」。',
      visual: ['S002', 'S367', 'S016', 'S365'],
      audio: ['S219', 'S134', 'S199', 'S226'],
      body: ['S241', 'S260', 'S254', 'S282', 'S411']
    },
    cold: {
      diag: '低温正在消耗体感安全感——但按知觉心理学「状态依赖的温度愉悦（Alliesthesia）」，寒冷恰恰是制造十倍暖意高潮的最佳底色！',
      visual: ['S001', 'S016', 'S411', 'S014'],
      audio: ['S198', 'S219', 'S186'],
      body: ['S257', 'S256', 'S258', 'S302', 'S329', 'S282']
    },
    numb: {
      diag: '感官阈值被重复日常磨钝了，需要一剂「0.05 秒高对比瞬态冲击 + 跨感官联觉惊奇」把多巴胺回路重新点亮。',
      visual: ['S004', 'S012', 'S019', 'S361'],
      audio: ['S206', 'S211', 'S186', 'S381'],
      body: ['S363', 'S359', 'S328', 'S241', 'S259']
    },
    creative: {
      diag: '灵感卡壳往往源于单一感官通道僵化——用中传视听美学里的「框景裁剪」与「跨感官通感移调」能瞬间打开新视角。',
      visual: ['S384', 'S383', 'S004', 'S016', 'S008'],
      audio: ['S209', 'S381', 'S199', 'S211'],
      body: ['S393', 'S409', 'S290', 'S309']
    },
    sleep: {
      diag: '夜晚大脑停不下来是因为环境缺乏「渐暗渐柔的感官收束信号」，需要把色温、声频和触觉同时降到低频包裹区。',
      visual: ['S011', 'S014', 'S003', 'S367'],
      audio: ['S219', 'S226', 'S198'],
      body: ['S260', 'S411', 'S229', 'S255', 'S282']
    }
  };

  /* 6. 24-SKU Per-Scene Sensory Pleasure Goods Catalog (routed via stats.hicuc.com/go/<sku>) */
  const SENSORY_GOODS = {
    'woodwick-candle': { zh: 'WoodWick 噼啪木芯蜡烛', en: 'WoodWick Crackling Candle', tagZh: '2200K暖火+壁炉白噪音', tagEn: '2200K flame + hearth crackle' },
    'sunset-lamp': { zh: '2200K 落日光学投影氛围灯', en: '2200K Golden-Hour Sunset Lamp', tagZh: '一秒把卧室变黄金/蓝调时刻', tagEn: 'Instant golden-hour rim light' },
    'prism-crystal': { zh: 'K9 光学分光三棱镜水晶', en: 'K9 Optical Dispersion Prism', tagZh: '桌面投射真实彩虹火彩焦散', tagEn: 'Cast real rainbow fire & caustics' },
    'tyndall-mist': { zh: '丁达尔光束水雾香薰机', en: 'Tyndall-Beam Ultrasonic Diffuser', tagZh: '看得见的琥珀体积光束', tagEn: 'Visible volumetric amber light beam' },
    'oled-lightbar': { zh: '屏幕声光同步拾音氛围灯带', en: 'Screen-Sync RGB Ambient Lightbar', tagZh: '暗室沉浸高动态流光溢彩', tagEn: 'HDR dark-room immersion glow' },
    'anc-headphones': { zh: '旗舰主动降噪空间音频耳机', en: 'Flagship ANC Spatial Headphones', tagZh: '一键开启深海级空间消音结界', tagEn: 'Instant 3D binaural quiet bubble' },
    'singing-bowl': { zh: '尼泊尔手工铜磬颂钵音疗组', en: 'Hand-Hammered Tibetan Singing Bowl', tagZh: '8秒绵长泛音给大脑做声波SPA', tagEn: '8s overtone resonance brain bath' },
    'vinyl-speaker': { zh: '复古黑胶木质暖声音箱', en: 'Warm Retro Vinyl Bluetooth Speaker', tagZh: '温润模拟声染色与律动包络', tagEn: 'Warm analog harmonic coloration' },
    'asmr-earpick': { zh: '鹅毛绒助眠采耳舒缓套装', en: 'Goose-Down ASMR Ear Tingle Kit', tagZh: '头皮发麻的微距酥痒放松', tagEn: 'Visceral scalp-tingling ASMR relief' },
    'mech-keypad': { zh: '客制化清脆段落轴试轴键盘', en: 'Tactile-Bump Mechanical Switch Pad', tagZh: '指尖咔哒确认感治好一切内耗', tagEn: 'Crisp tactile-bump dopamine clicks' },
    'edc-slider': { zh: 'CNC 金属磁力棘轮解压推牌', en: 'CNC Magnetic Detent Fidget Slider', tagZh: '精密刻度卡点与丝滑阻尼手感', tagEn: 'Precision magnetic detents & damping' },
    'cashmere-blanket': { zh: '软糯羊绒感雪尼尔沙发盖毯', en: 'Ultra-Plush Cashmere-Feel Throw', tagZh: '云朵级微绒触感温柔裹住全身', tagEn: 'Velvety warm cloud-like wrap' },
    'cooling-pillow': { zh: '冰丝凝露凉感眼罩/记忆枕', en: 'Cool-to-Touch Gel Silk Eye Mask', tagZh: '贴肤瞬间降温3℃的清爽抚慰', tagEn: 'Instant cool-touch thermal relief' },
    'stress-squishy': { zh: '高顺应慢回弹流体减压球', en: 'Slow-Rebound High-Compliance Ball', tagZh: '捏下柔顺贴合松手Q弹回位', tagEn: 'Addictive compliant squeeze & bounce' },
    'petrichor-diffuser': { zh: '「雨后潮土/冷杉」沙龙香薰', en: 'Petrichor & Rain-Pine Reed Diffuser', tagZh: '把雷雨后森林氧气搬进书房', tagEn: 'After-rain forest earth & pine air' },
    'sandalwood-incense': { zh: '天然老山檀香非遗线香礼盒', en: 'Aged Mysore Sandalwood Incense Set', tagZh: '沉稳木质尾调构筑静心结界', tagEn: 'Deep woody base notes & calm trail' },
    'brulee-torch': { zh: '法式焦糖布丁烤碗+喷枪套装', en: 'Crème Brûlée Torch & Ramekin Kit', tagZh: '在家亲手敲碎琥珀琉璃焦糖壳', tagEn: 'Crack glassy caramelized sugar at home' },
    'lava-chocolate': { zh: '比利时72%爆浆流心黑巧礼盒', en: '72% Belgian Molten Truffle Chocolates', tagZh: '咬破薄壳瞬间丝滑暖浆涌出', tagEn: 'Crisp shell into silky molten center' },
    'soda-maker': { zh: '冰镇气泡水机+锤目纹水晶杯', en: 'Sparkling Soda Maker & Hammered Glass', tagZh: '阳光焦散光网配炸裂绵密气泡', tagEn: 'Dazzling caustics + crisp carbonation' },
    'oolong-tea': { zh: '高香回甘凤凰单丛/岩茶品鉴盒', en: 'High-Mountain Huigan Oolong Sampler', tagZh: '微涩之后喉间涌上持久清甜', tagEn: 'Lingering sweet aftertaste & floral aroma' },
    'spicy-snack': { zh: '汉源贡椒酥脆麻辣锅巴解馋包', en: 'Sichuan Pepper Crispy Rice Crackers', tagZh: '50Hz椒麻酥颤+咔嚓声学暴击', tagEn: '50Hz sanshool tingle + loud crunch' },
    'zen-garden': { zh: '桌面枯山水白沙框景禅意摆件', en: 'Desktop Zen Sand Garden & Frame', tagZh: '一沙一石亲手耙出东方留白意境', tagEn: 'Rake tranquil Wabi-sabi waves at desk' },
    'dougong-kit': { zh: '宋式古建斗拱全木榫卯模型', en: 'Classical Dougong Wooden Joinery Kit', tagZh: '零胶水严丝合缝咬合的秩序爽感', tagEn: 'Glue-free precision interlocking joinery' },
    'hotspring-stay': { zh: '山林雪景私汤/园林框景美宿', en: 'Snow-Forest Hot Spring & Garden Stays', tagZh: '周末去满级现场全身五官大回血', tagEn: 'Full-immersion weekend sensory retreat' }
  };

  const SUB_GOODS = {
    '视觉·自然光影': ['sunset-lamp', 'tyndall-mist'],
    '视觉·色彩与构图': ['sunset-lamp', 'prism-crystal'],
    '视觉·显示与沉浸技术': ['oled-lightbar', 'anc-headphones'],
    '视觉·动态艺术与视觉语言': ['oled-lightbar', 'edc-slider'],
    '视觉·材质与程序视觉': ['prism-crystal', 'soda-maker'],
    '听觉与音乐·空间声音与还原': ['anc-headphones', 'vinyl-speaker'],
    '听觉与音乐·声音制作与特效': ['anc-headphones', 'singing-bowl'],
    '听觉与音乐·声景、细节声与心理反应': ['asmr-earpick', 'woodwick-candle'],
    '听觉与音乐·旋律、和声与情绪结构': ['vinyl-speaker', 'anc-headphones'],
    '听觉与音乐·节奏与身体律动': ['vinyl-speaker', 'edc-slider'],
    '听觉与音乐·音色与音质形容': ['vinyl-speaker', 'singing-bowl'],
    '触觉与身体·按压、旋转和动作反馈': ['mech-keypad', 'edc-slider'],
    '触觉与身体·表面与材料手感': ['cashmere-blanket', 'stress-squishy'],
    '触觉与身体·身体舒适与情境': ['cashmere-blanket', 'cooling-pillow'],
    '嗅觉·自然与清新气息': ['petrichor-diffuser', 'tyndall-mist'],
    '嗅觉·柔软与温暖气息': ['woodwick-candle', 'cashmere-blanket'],
    '嗅觉·深度与质地气息': ['sandalwood-incense', 'woodwick-candle'],
    '嗅觉·气味的空间与时间': ['sandalwood-incense', 'petrichor-diffuser'],
    '味觉与口感·味觉和风味结构': ['oolong-tea', 'lava-chocolate'],
    '味觉与口感·咬断、咀嚼与结构': ['brulee-torch', 'spicy-snack'],
    '味觉与口感·流动、融化与多汁': ['lava-chocolate', 'soda-maker'],
    '味觉与口感·温度、化学感受与香气生成': ['soda-maker', 'brulee-torch'],
    '交互与游戏·游戏反馈': ['mech-keypad', 'edc-slider'],
    '交互与游戏·动态手感': ['edc-slider', 'stress-squishy'],
    '交互与游戏·界面反馈': ['mech-keypad', 'oled-lightbar'],
    '交互与游戏·直接操控': ['edc-slider', 'dougong-kit'],
    '空间与多感官·园林与景观': ['zen-garden', 'hotspring-stay'],
    '空间与多感官·空间氛围': ['sunset-lamp', 'woodwick-candle'],
    '空间与多感官·跨感官组合': ['tyndall-mist', 'singing-bowl'],
    '空间与多感官·沉浸艺术': ['oled-lightbar', 'prism-crystal'],
    '空间与多感官·体感影院': ['oled-lightbar', 'anc-headphones'],
    '心理与审美·专注与投入': ['anc-headphones', 'zen-garden'],
    '心理与审美·审美意境': ['zen-garden', 'sandalwood-incense'],
    '心理与审美·亲切与温暖': ['woodwick-candle', 'cashmere-blanket'],
    '心理与审美·复杂情绪': ['vinyl-speaker', 'lava-chocolate'],
    '心理与审美·强烈情绪': ['hotspring-stay', 'oled-lightbar'],
    '心理与审美·参与与满足': ['dougong-kit', 'brulee-torch'],
    '心理与审美·欣赏与理解': ['dougong-kit', 'prism-crystal'],
    '心理与审美·记忆与理解': ['vinyl-speaker', 'sandalwood-incense']
  };

  function resolveSceneGoods(item) {
    const hay = (item.zh + ' ' + item.en + ' ' + item.desc).toLowerCase();
    let skus = null;
    if (/焦散|水波|清澈|气泡|碳酸|冰镇/.test(hay)) skus = ['soda-maker', 'prism-crystal'];
    else if (/丁达尔|体积光|雾|氤氲/.test(hay)) skus = ['tyndall-mist', 'sunset-lamp'];
    else if (/蓝调|Hygge|温馨安适|围炉|壁炉|烛/.test(hay)) skus = ['woodwick-candle', 'cashmere-blanket'];
    else if (/黄金时刻|夕阳|晚霞|逆光|轮廓光/.test(hay)) skus = ['sunset-lamp', 'woodwick-candle'];
    else if (/火彩|色散|彩虹|晶体|折射/.test(hay)) skus = ['prism-crystal', 'sunset-lamp'];
    else if (/asmr|耳语|头皮|颅内/.test(hay)) skus = ['asmr-earpick', 'anc-headphones'];
    else if (/颂钵|泛音|钟声|余韵|幽玄/.test(hay)) skus = ['singing-bowl', 'sandalwood-incense'];
    else if (/段落感|点击感|键|清脆确认/.test(hay)) skus = ['mech-keypad', 'edc-slider'];
    else if (/刻度|阻尼|棘轮|顿帧|打击感/.test(hay)) skus = ['edc-slider', 'mech-keypad'];
    else if (/凉感|清凉|降温|薄荷/.test(hay)) skus = ['cooling-pillow', 'soda-maker'];
    else if (/天鹅绒|绒感|羊绒|毛毯|柔软/.test(hay)) skus = ['cashmere-blanket', 'woodwick-candle'];
    else if (/回弹|顺应|Q弹|揉捏/.test(hay)) skus = ['stress-squishy', 'lava-chocolate'];
    else if (/雨后|潮土|森林|青草|海风/.test(hay)) skus = ['petrichor-diffuser', 'tyndall-mist'];
    else if (/檀|木质|焚香|沉香|尾调/.test(hay)) skus = ['sandalwood-incense', 'singing-bowl'];
    else if (/外脆|外酥|焦糖|美拉德/.test(hay)) skus = ['brulee-torch', 'lava-chocolate'];
    else if (/流心|即化|奶油|丝滑口|绵密/.test(hay)) skus = ['lava-chocolate', 'brulee-torch'];
    else if (/麻感|辣|良性受虐|酥脆/.test(hay)) skus = ['spicy-snack', 'soda-maker'];
    else if (/回甘|茶|生津|鲜味/.test(hay)) skus = ['oolong-tea', 'zen-garden'];
    else if (/框景|借景|侘寂|留白|枯山/.test(hay)) skus = ['zen-garden', 'dougong-kit'];
    else skus = SUB_GOODS[item.cat + '·' + item.sub] || ['woodwick-candle', 'sunset-lamp'];

    return skus.map((sku) => {
      const g = SENSORY_GOODS[sku] || SENSORY_GOODS['woodwick-candle'];
      return {
        id: sku,
        zh: g.zh,
        en: g.en,
        tagZh: g.tagZh,
        tagEn: g.tagEn,
        urlZh: `https://stats.hicuc.com/go/${sku}?site=sensy&entry=${item.id}&lang=zh`,
        urlEn: `https://stats.hicuc.com/go/${sku}?site=sensy&entry=${item.id}&lang=en`
      };
    });
  }

  function enrich(item) {
    if (!item) return null;
    const key = item.cat + '·' + item.sub;
    const school = SUB_SCHOOL[key] || ('🎓 传媒多感官美学 · ' + item.cat);
    const base = SUB_GUIDE[key] || {
      now: '花 60 秒关掉其他干扰，戴上耳机全屏操作本场景，再闭眼在身边寻找一个同款五官细节。',
      trip: '城市美术馆、自然山野步道或安静的独立咖啡茶空间',
      pair: 'S002'
    };
    const star = STAR_OVERRIDES[item.id] || {};
    const hook = star.hook || `为什么「${item.zh}」会让人本能地觉得这么爽？${school.replace(/^[^\s]+\s/, '')}给出了答案`;
    const cen = CAT_EN[item.cat] || CAT_EN['视觉'];
    const goods = resolveSceneGoods(item);
    return {
      id: item.id,
      school,
      schoolEn: cen.school,
      now: star.now || base.now,
      nowEn: cen.now,
      trip: star.trip || base.trip,
      tripEn: cen.trip,
      pairId: star.pair === item.id ? 'S001' : (star.pair || base.pair || 'S002'),
      hook,
      goods
    };
  }

  function detectMoodFromText(text, explicitMood) {
    if (explicitMood && MOOD_POOLS[explicitMood]) return explicitMood;
    const t = (text || '').toLowerCase();
    if (!t) {
      const hr = new Date().getHours();
      if (hr >= 22 || hr < 6) return 'sleep';
      if (hr >= 16 && hr <= 19) return 'overloaded';
      return 'cold';
    }
    if (/冷|冻|雪|风|冬|冰|降温|发抖/.test(t)) return 'cold';
    if (/睡|失眠|熬夜|晚安|半夜|凌晨/.test(t)) return 'sleep';
    if (/焦|烦|压力|内耗|崩|紧绷|慌|急/.test(t)) return 'anxious';
    if (/无聊|麻|困|摸鱼|没劲|发呆|腻/.test(t)) return 'numb';
    if (/灵感|创作|写|拍|设计|审美|旅游|旅行|周末|出游/.test(t)) return 'creative';
    return 'overloaded';
  }

  function localPrescribe(opts) {
    const DATA = window.SENSY_DATA || [];
    const byId = {};
    DATA.forEach((d) => { byId[d.id] = d; });

    const text = (opts && opts.text ? String(opts.text).trim() : '');
    const mood = detectMoodFromText(text, opts && opts.mood);
    const scene = (opts && opts.scene) || 'home';
    const pool = MOOD_POOLS[mood] || MOOD_POOLS.overloaded;

    // Also score direct keyword hits in SENSY_DATA if user typed specific words (e.g. 雨, 茶, 咖啡, 海, 寺, 猫, 键盘)
    const directHits = [];
    if (text.length >= 1) {
      const concreteTopics = ['下雨', '雨声', '下雪', '雪景', '泡茶', '喝茶', '茶香', '咖啡', '大海', '海浪', '日落', '夕阳', '黄昏', '夜景', '霓虹', '篝火', '壁炉', '木质', '檀香', '甜品', '巧克力', '酥脆', '键盘', '钢琴', '温泉', '泡汤', '园林', '古寺'];
      DATA.forEach((d) => {
        let sc = 0;
        const hay = (d.zh + ' ' + d.en + ' ' + d.desc + ' ' + d.sub).toLowerCase();
        concreteTopics.forEach((kw) => {
          if (text.includes(kw) && hay.includes(kw.slice(-1))) sc += (d.zh.includes(kw.slice(-1)) ? 6 : 3);
        });
        if (text.length <= 8 && hay.includes(text.toLowerCase())) sc += 10;
        if (sc >= 6) directHits.push({ id: d.id, sc });
      });
      directHits.sort((a, b) => b.sc - a.sc);
    }

    // Deterministic rotation mixed with current minute/seed so repeated clicks offer fresh gems too
    const seed = (opts && opts.shuffleSeed) || 0;
    const pickFrom = (arr, avoidSet) => {
      for (let i = 0; i < arr.length; i++) {
        const id = arr[(i + seed) % arr.length];
        if (byId[id] && !avoidSet.has(id)) {
          avoidSet.add(id);
          return id;
        }
      }
      return 'S002';
    };

    const chosen = new Set();
    let id1 = directHits[0] ? directHits[0].id : null;
    if (id1 && byId[id1]) chosen.add(id1);
    else id1 = pickFrom(scene === 'travel' ? ['S384', 'S366', 'S004', 'S001', 'S002'] : pool.visual, chosen);

    const id2 = pickFrom(pool.audio, chosen);
    const id3 = pickFrom(scene === 'desk' ? ['S241', 'S363', 'S309', 'S381'] : pool.body, chosen);

    const isEn = opts && opts.lang === 'en';
    const roles = isEn
      ? ['Primary Visual / Spatial Reset', 'Psychoacoustic Companion', 'Tactile & Flavor Grounding']
      : ['主感官开爽 · 视觉/空间', '颅内伴侣 · 听觉声景', '落地回血 · 躯体/味嗅'];
    const ids = [id1, id2, id3];
    const items = ids.map((id, idx) => {
      const raw = byId[id] || DATA[idx];
      const ex = enrich(raw);
      return {
        role: roles[idx],
        id: raw.id,
        zh: raw.zh,
        en: raw.en,
        cat: raw.cat,
        school: isEn ? ex.schoolEn : ex.school,
        why: isEn ? `${raw.en} (${raw.zh}) resets sensory fatigue through curated contrast and tactile presence.` : raw.desc,
        action: isEn ? (scene === 'travel' ? ('Destination: ' + ex.tripEn) : ex.nowEn) : (scene === 'travel' ? ('满级现场：' + ex.trip) : ex.now),
        trip: isEn ? ex.tripEn : ex.trip,
        goods: ex.goods
      };
    });

    if (isEn) {
      const sceneLabelEn = { desk: '3-Min Desk Reset', home: 'Zero-Cost Cozy Tonight', commute: 'Headphone Sanctuary', travel: 'Weekend Sensory Escape' }[scene] || 'Bespoke Multisensory Rx';
      const diagEn = {
        overloaded: 'Dense screens drained your directed prefrontal attention. Your visual and auditory cortex need low-load soft fascination and warm tactile grounding.',
        anxious: 'Your sympathetic nervous system is hovering on alert. Crisp, predictable physical feedback and clear spatial refuge boundaries restore calm fastest.',
        cold: 'Low temperatures heighten thermal alliesthesia—making 2200K amber light, acoustic warmth, and rich mouthfeel feel ten times more rewarding right now.',
        numb: 'Repetitive routines dulled your sensory threshold. A 50ms high-contrast transient crunch paired with cross-modal synesthesia re-ignites dopamine.',
        creative: 'Creative blocks happen when one sensory channel stalls. Classical garden framing and cross-sensory transposition instantly unlock fresh perspective.',
        sleep: 'Racing late-night thoughts need a gentle sensory ramp-down: shift color temperature, room acoustics, and touch simultaneously into low-frequency warmth.'
      }[mood] || 'A balanced triad across optics, psychoacoustics, and tactile human factors.';
      return {
        source: 'local',
        title: `${sceneLabelEn} · 3-Step Sensory Rx`,
        diagnosis: diagEn,
        ritual: `3-Min Ritual: Open [${items[0].en}] for 30s visual reset → put on headphones for [${items[1].en}] → replicate [${items[2].en}] tonight.`,
        items
      };
    }

    const sceneLabel = { desk: '工位 3 分钟微回血', home: '今晚宅家零成本松弛', commute: '通勤路上耳机结界', travel: '周末逃离满级寻爽' }[scene] || '今日定制五官处方';

    return {
      source: 'local',
      title: `${sceneLabel} · 三联感官爽方`,
      diagnosis: pool.diag,
      ritual: `建议顺序：先点开【${items[0].zh}】用画面洗眼 30 秒 → 戴耳机叠上【${items[1].zh}】包裹听觉 → 今晚照着【${items[2].zh}】做一次现实复刻。`,
      items
    };
  }

  window.SensyCurated = {
    enrich,
    localPrescribe,
    DAILY_EDITORIAL_14,
    MOOD_CHIPS,
    SCENE_CHIPS,
    CAT_EN
  };
})();
