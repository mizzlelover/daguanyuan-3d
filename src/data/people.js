// 园中人物：形貌、性情、作息与常去处。
// 作息按 昼/昏/夜 三段，季节可覆写；at 为景点 id，off 为在该景点落脚点的世界坐标偏移。
// act：read 读书 · stroll 闲步 · chat 闲话 · gaze 临水/远眺 · play 顽笑 · stand 静立
export const PEOPLE = [
  {
    id: 'baoyu', name: '贾宝玉', short: '宝玉', title: '怡红公子', home: 'yihong',
    style: 'master', robe: 0xb23b3b, trim: 0xf0dfb2, sash: 0xd8a84a, skin: 0xe9c8a2, hair: 0x1f1a17,
    hat: 'crown', pendant: 'jade', scale: 1.0,
    bio: '衔玉而生的荣国府二爷。不喜功名，只愿在园中与姐妹们一处，今日这里，明日那里。',
    line: '这个妹妹我曾见过的。',
    sched: {
      day: { at: 'yihong', act: 'play', off: [0, 1] },
      dusk: { at: 'qinfangting', act: 'chat', off: [2, 3] },
      night: { at: 'yihong', act: 'read', off: [0, 1] },
    },
    season: {
      winter: { day: { at: 'luxue', act: 'play', off: [2, 4] } },
      autumn: { day: { at: 'hongxiang', act: 'play', off: [0, -2] } },
    },
  },
  {
    id: 'daiyu', name: '林黛玉', short: '黛玉', title: '潇湘妃子', home: 'xiaoxiang',
    style: 'lady', robe: 0xd7e4d4, trim: 0x7e9f88, sash: 0xa9c3ad, skin: 0xf0d7bd, hair: 0x241c1a,
    hat: 'bun', pin: true, fan: true, scale: 0.93,
    bio: '姑苏林家的小姐，寄居荣府。心较比干多一窍，病如西子胜三分；爱竹，也爱落花。',
    line: '花谢花飞花满天，红消香断有谁怜？',
    sched: {
      day: { at: 'xiaoxiang', act: 'read', off: [1, 2] },
      dusk: { at: 'qinfangting', act: 'gaze', off: [-1, 3] },
      night: { at: 'xiaoxiang', act: 'read', off: [1, 2] },
    },
    season: { winter: { dusk: { at: 'xiaoxiang', act: 'read', off: [1, 2] } } },
  },
  {
    id: 'baochai', name: '薛宝钗', short: '宝钗', title: '蘅芜君', home: 'hengwu',
    style: 'lady', robe: 0xe7ddc6, trim: 0x93a3ad, sash: 0xb7c4c9, skin: 0xf2ddc5, hair: 0x2a211c,
    hat: 'bun', pin: true, pendant: 'gold', scale: 0.95,
    bio: '金陵薛家的小姐。端方稳重，随分从时，屋里雪洞一般，案上只一瓶菊花、两部书。',
    line: '好风频借力，送我上青云。',
    sched: {
      day: { at: 'hengwu', act: 'read', off: [0, 1] },
      dusk: { at: 'daoxiang', act: 'chat', off: [3, 2] },
      night: { at: 'hengwu', act: 'read', off: [0, 1] },
    },
  },
  {
    id: 'tanchun', name: '贾探春', short: '探春', title: '蕉下客', home: 'qiushuang',
    style: 'lady', robe: 0xd98a5f, trim: 0x5c876a, sash: 0xe8c98f, skin: 0xf0d2ae, hair: 0x241b17,
    hat: 'bun', pin: true, scale: 0.96,
    bio: '荣府三小姐，精明有决断。三间屋子不曾隔断，一张大理石大案，笔海里插的笔如树林。',
    line: '我但凡是个男人，可以出得去，我必早走了。',
    sched: {
      day: { at: 'qiushuang', act: 'read', off: [0, 2] },
      dusk: { at: 'qinfangting', act: 'gaze', off: [3, 2] },
      night: { at: 'qiushuang', act: 'read', off: [0, 2] },
    },
  },
  {
    id: 'yingchun', name: '贾迎春', short: '迎春', title: '菱洲', home: 'zilingzhou',
    style: 'lady', robe: 0xc9a6b8, trim: 0x8a7a9a, sash: 0xd8c6b8, skin: 0xf1d7bc, hair: 0x261d1a,
    hat: 'bun', pin: true, scale: 0.94,
    bio: '荣府二小姐，性子懦弱退让，人称“二木头”。住在紫菱洲，棋盘上常留着半局残棋。',
    line: '宁可没有了，又何必生气。',
    sched: {
      day: { at: 'zilingzhou', act: 'stroll', off: [-3, 1] },
      dusk: { at: 'xiaoxiang', act: 'chat', off: [-3, 1] },
      night: { at: 'zilingzhou', act: 'read', off: [-3, 1] },
    },
  },
  {
    id: 'xichun', name: '贾惜春', short: '惜春', title: '藕榭', home: 'nuanxiang',
    style: 'lady', robe: 0xb7c9d6, trim: 0xd7e3e8, sash: 0x8fa3b0, skin: 0xf2d9c1, hair: 0x221a17,
    hat: 'bun', pin: true, scale: 0.9,
    bio: '宁府四小姐，年纪最小，性冷嘴直。会画，正在描一幅大观园图；后来剪了发出家。',
    line: '我清清白白的一个人，为什么教你们带累坏了我！',
    sched: {
      day: { at: 'nuanxiang', act: 'read', off: [0, 1] },
      dusk: { at: 'liaoting', act: 'gaze', off: [0, 2] },
      night: { at: 'nuanxiang', act: 'read', off: [0, 1] },
    },
  },
  {
    id: 'liwan', name: '李纨', short: '李纨', title: '稻香老农', home: 'daoxiang',
    style: 'lady', robe: 0x8d9479, trim: 0xded3b6, sash: 0xb3a98c, skin: 0xe8cfb4, hair: 0x2a211b,
    hat: 'bun', pin: false, scale: 0.95,
    bio: '荣府长孙贾珠之妻，青年守寡，只守着儿子贾兰过日子。稻香村纸窗木榻，她住得安然。',
    line: '我只自吃一杯，不问你们的废与兴。',
    sched: {
      day: { at: 'daoxiang', act: 'stroll', off: [0, 1] },
      dusk: { at: 'daoxiang', act: 'chat', off: [0, 1] },
      night: { at: 'daoxiang', act: 'read', off: [0, 1] },
    },
  },
  {
    id: 'miaoyu', name: '妙玉', short: '妙玉', title: '槛外人', home: 'longcui',
    style: 'monk', robe: 0xd8dfd3, trim: 0x9aa89a, sash: 0x7d8c7d, skin: 0xf0dcc6, hair: 0x241d1a,
    hat: 'veil', pin: false, scale: 0.94,
    bio: '栊翠庵带发修行的尼姑，祖上读书仕宦之家。为人孤高，却把梅花雪水收在瓮里，等知味的人。',
    line: '一杯为品，二杯即是解渴的蠢物，三杯便是饮牛饮骡了。',
    sched: {
      day: { at: 'longcui', act: 'read', off: [0, 2] },
      dusk: { at: 'aojing', act: 'gaze', off: [1, 3] },
      night: { at: 'longcui', act: 'read', off: [0, 2] },
    },
    season: { winter: { dusk: { at: 'longcui', act: 'read', off: [0, 2] } } },
  },
  {
    id: 'xiangyun', name: '史湘云', short: '湘云', title: '枕霞旧友', home: 'hongxiang',
    style: 'lady', robe: 0xe07a5f, trim: 0x467a72, sash: 0xe8c46a, skin: 0xf1d3ad, hair: 0x281e19,
    hat: 'bun', pin: true, scale: 0.97,
    bio: '保龄侯史家的小姐，宝玉的表妹。心直口快，爱吃酒，也爱笑；醉倒了便在芍药花下睡一觉。',
    line: '是真名士自风流。',
    sched: {
      day: { at: 'hongxiang', act: 'play', off: [1, 1] },
      dusk: { at: 'yihong', act: 'chat', off: [2, 2] },
      night: { at: 'yihong', act: 'play', off: [2, 2] },
    },
    season: {
      autumn: { dusk: { at: 'hongxiang', act: 'play', off: [2, 1] } },
      winter: { day: { at: 'luxue', act: 'play', off: [-2, 3] } },
    },
  },
  {
    id: 'xifeng', name: '王熙凤', short: '凤姐', title: '凤辣子', home: 'zhengmen',
    style: 'lady', robe: 0xb23a4a, trim: 0xe8c46a, sash: 0x7a1f2c, skin: 0xf1d3b2, hair: 0x201713,
    hat: 'bun', pin: true, scale: 0.97,
    bio: '荣府当家奶奶，琏二奶奶。一双丹凤三角眼，两弯柳叶吊梢眉，未见其人先闻其声。',
    line: '凭是什么事，我说要行就行。',
    sched: {
      day: { at: 'zhengmen', act: 'stand', off: [4, 2] },
      dusk: { at: 'xingqin', act: 'stand', off: [4, 1] },
      night: { at: 'xingqin', act: 'stand', off: [4, 1] },
    },
  },
  {
    id: 'jiamu', name: '贾母', short: '贾母', title: '史太君', home: 'xingqin',
    style: 'elder', robe: 0x6f3b45, trim: 0xd4b06a, sash: 0x8f6a4a, skin: 0xe2c4a4, hair: 0x8e8a86,
    hat: 'bun', pin: true, cane: true, scale: 0.9,
    bio: '荣国府的老祖宗。最疼宝玉，也最会寻乐：赏月、听笛、吃蟹、看戏，都少不了她。',
    line: '老身难得今日高兴，你们都坐下，陪我吃一杯。',
    sched: {
      day: { at: 'xingqin', act: 'stand', off: [-3, 1] },
      dusk: { at: 'ouxiang', act: 'gaze', off: [0, 2] },
      night: { at: 'xingqin', act: 'stand', off: [-3, 1] },
    },
    season: { winter: { day: { at: 'luxue', act: 'gaze', off: [0, 2] } } },
  },
  {
    id: 'jiazheng', name: '贾政', short: '贾政', title: '存周', home: 'xingqin',
    style: 'master', robe: 0x415a74, trim: 0x2e3f50, sash: 0x9b8a6b, skin: 0xe6c9a8, hair: 0x2b2622,
    hat: 'official', beard: true, scale: 1.0,
    bio: '荣国府二老爷，宝玉的父亲。端方正板，见了宝玉少有笑脸，心里却并非不疼。',
    line: '读书是第一要紧的事。',
    sched: {
      day: { at: 'xingqin', act: 'stand', off: [3, -2] },
      dusk: { at: 'daoxiang', act: 'stroll', off: [3, 3] },
      night: { at: 'xingqin', act: 'read', off: [3, -2] },
    },
  },
  {
    id: 'wangfuren', name: '王夫人', short: '王夫人', title: '荣府太太', home: 'xingqin',
    style: 'elder', robe: 0x7a6a58, trim: 0xcabf9e, sash: 0x9a8a70, skin: 0xe8cdb0, hair: 0x35302b,
    hat: 'bun', pin: true, scale: 0.92,
    bio: '宝玉的母亲。平日吃斋念佛，话不多，心里自有一本账。',
    line: '我的儿，你且歇歇罢。',
    sched: {
      day: { at: 'xingqin', act: 'stand', off: [5, 2] },
      dusk: { at: 'hengwu', act: 'chat', off: [2, 2] },
      night: { at: 'xingqin', act: 'stand', off: [5, 2] },
    },
  },
  {
    id: 'yuanchun', name: '贾元春', short: '元春', title: '贤德妃', home: 'xingqin',
    style: 'imperial', robe: 0xd9b45a, trim: 0x9b2f3a, sash: 0x7a1f2c, skin: 0xf0d6b8, hair: 0x241b17,
    hat: 'crown', pin: true, scale: 0.95,
    bio: '荣府大小姐，入宫册封贤德妃。元宵省亲一夜，园中灯火如昼，她只说太奢华过费了。',
    line: '当日既送我到那不得见人的去处……',
    hidden: true,
    appear: { winter: ['night'] },
    sched: {
      day: { at: 'xingqin', act: 'stand', off: [0, -4] },
      dusk: { at: 'xingqin', act: 'stand', off: [0, -4] },
      night: { at: 'xingqin', act: 'stand', off: [0, -4] },
    },
  },
  {
    id: 'qingwen', name: '晴雯', short: '晴雯', title: '怡红院大丫鬟', home: 'yihong',
    style: 'maid', robe: 0xd06a72, trim: 0xe8d3c0, sash: 0x9a4a50, skin: 0xf0d4b6, hair: 0x221a16,
    hat: 'twobun', pin: false, scale: 0.9,
    bio: '宝玉房里的大丫鬟。生得比别人标致，性子也最烈，撕扇子作千金一笑的是她。',
    line: '我虽生得比别人略好些，并没有私情勾引你。',
    sched: {
      day: { at: 'yihong', act: 'stroll', off: [-3, 1] },
      dusk: { at: 'qinfangting', act: 'play', off: [-3, 2] },
      night: { at: 'yihong', act: 'chat', off: [-3, 1] },
    },
  },
  {
    id: 'xiren', name: '袭人', short: '袭人', title: '怡红院大丫鬟', home: 'yihong',
    style: 'maid', robe: 0xb9a7c4, trim: 0xe3d9cf, sash: 0x8f7f9a, skin: 0xf0d6ba, hair: 0x241c18,
    hat: 'twobun', pin: false, scale: 0.91,
    bio: '宝玉房里的大丫鬟，原姓花。心里眼里只有一个宝玉，劝他读书，也替他遮掩。',
    line: '你但凡听我一句话，也不得到这步地位。',
    sched: {
      day: { at: 'yihong', act: 'stand', off: [-4, 2] },
      dusk: { at: 'daoxiang', act: 'chat', off: [-2, 3] },
      night: { at: 'yihong', act: 'stand', off: [-4, 2] },
    },
  },
  {
    id: 'xiangling', name: '香菱', short: '香菱', title: '蘅芜苑侍妾', home: 'hengwu',
    style: 'maid', robe: 0xc78f9a, trim: 0x7a9a8e, sash: 0xa8b89a, skin: 0xefd3b4, hair: 0x241b17,
    hat: 'twobun', pin: false, scale: 0.9,
    bio: '原名甄英莲，幼时被拐，后为薛蟠之妾。痴心学诗，梦里也得了好句。',
    line: '我这一首诗，到底好不好？',
    sched: {
      day: { at: 'hengwu', act: 'read', off: [3, 1] },
      dusk: { at: 'daoxiang', act: 'read', off: [-3, 2] },
      night: { at: 'hengwu', act: 'read', off: [3, 1] },
    },
  },
  {
    id: 'zijuan', name: '紫鹃', short: '紫鹃', title: '潇湘馆丫鬟', home: 'xiaoxiang',
    style: 'maid', robe: 0x7d9a84, trim: 0xd9e0cd, sash: 0x5f7d6a, skin: 0xefd3b5, hair: 0x241c18,
    hat: 'twobun', pin: false, scale: 0.88, follow: 'daiyu',
    bio: '黛玉从家里带来的丫鬟。最知道姑娘的心事，试宝玉那回，也是她。',
    line: '姑娘夜里又没睡好。',
    sched: { day: { at: 'xiaoxiang', act: 'stand' }, dusk: { at: 'qinfangting', act: 'stand' }, night: { at: 'xiaoxiang', act: 'stand' } },
  },
  {
    id: 'yinger', name: '莺儿', short: '莺儿', title: '蘅芜苑丫鬟', home: 'hengwu',
    style: 'maid', robe: 0xcabf8a, trim: 0x8a9a76, sash: 0xa89a6a, skin: 0xefd3b5, hair: 0x241c18,
    hat: 'twobun', pin: false, scale: 0.88, follow: 'baochai',
    bio: '宝钗的贴身丫鬟，手巧，会打络子，也会编花篮。',
    line: '姑娘，这络子配什么颜色好？',
    sched: { day: { at: 'hengwu', act: 'stand' }, dusk: { at: 'daoxiang', act: 'stand' }, night: { at: 'hengwu', act: 'stand' } },
  },
  {
    id: 'pinger', name: '平儿', short: '平儿', title: '凤姐陪房', home: 'zhengmen',
    style: 'maid', robe: 0xd6a7a0, trim: 0xe6d5b8, sash: 0xb08a7a, skin: 0xf0d5b7, hair: 0x241c18,
    hat: 'twobun', pin: false, scale: 0.9, follow: 'xifeng',
    bio: '凤姐的陪嫁丫鬟，后来做了贾琏的妾。在凤姐的辣手底下，难得存一副好心肠。',
    line: '奶奶的性子，你难道还不知道。',
    sched: { day: { at: 'zhengmen', act: 'stand' }, dusk: { at: 'xingqin', act: 'stand' }, night: { at: 'xingqin', act: 'stand' } },
  },
  {
    id: 'yuanyang', name: '鸳鸯', short: '鸳鸯', title: '贾母大丫鬟', home: 'xingqin',
    style: 'maid', robe: 0x8fa58f, trim: 0xd9c9a3, sash: 0x6f8a72, skin: 0xefd4b6, hair: 0x221a16,
    hat: 'twobun', pin: false, scale: 0.9, follow: 'jiamu',
    bio: '贾母最得力的丫鬟。贾赦要讨她做妾，她当着众人剪了头发，宁死不肯。',
    line: '我是横了心的，当着众人在这里，我这一辈子别说是宝玉，便是宝金、宝银、宝天王、宝皇帝，横竖不嫁人就完了！',
    sched: { day: { at: 'xingqin', act: 'stand' }, dusk: { at: 'ouxiang', act: 'stand' }, night: { at: 'xingqin', act: 'stand' } },
  },
  {
    id: 'mingyan', name: '茗烟', short: '茗烟', title: '宝玉小厮', home: 'yihong',
    style: 'servant', robe: 0x6a6f78, trim: 0x3e444a, sash: 0x4a4f55, skin: 0xe8c9a4, hair: 0x1f1a17,
    hat: 'cap', pin: false, scale: 0.9, follow: 'baoyu',
    bio: '宝玉最贴心的小厮，淘气，会看眼色。宝玉偷着出门，多半是他跟着。',
    line: '二爷，那边有好玩的。',
    sched: { day: { at: 'yihong', act: 'stand' }, dusk: { at: 'qinfangting', act: 'stand' }, night: { at: 'yihong', act: 'stand' } },
  },
];

// 各处景点旁的落脚点（世界坐标，均为可走地面/桥面）
export const SPOTS = {
  zhengmen: [0, 158], qujing: [0, 136], qinfangting: [4, 76], xiaoxiang: [-80, 114],
  daoxiang: [-112, 42], liaoting: [-54, -2], hengwu: [-90, -72], xingqin: [0, -38],
  yihong: [82, 102], qinfangzha: [102, -126], dicui: [66, 36], qiushuang: [100, 38],
  ouxiang: [-41.5, 29], nuanxiang: [-74, 40], zilingzhou: [74, 10], longcui: [62, -90],
  luxue: [-54, -2], tubi: [-26, -126], aojing: [-44, -84], hongxiang: [30, -48],
};

// 桥上/廊下的额外可走线，接入寻路图
export const NAV_EXTRA = [
  [[-6, 76], [4, 76], [12, 76]],
  [[-54, -2], [-52, 13], [-48.5, 16.5], [-47.5, 21], [-44, 24], [-41.5, 29], [-38, 34]],
];

// 人物在景中的状态词
export const ACT_CN = { read: '读书', stroll: '闲步', chat: '闲话', gaze: '临水', play: '顽笑', stand: '静立', sleep: '醉卧' };
