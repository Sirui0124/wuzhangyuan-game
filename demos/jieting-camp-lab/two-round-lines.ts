export interface Line {
  speaker: string;
  text: string;
}

export const opening: Line[] = [
  { speaker: '马谡', text: '子均，我也想给祁山送一封捷报。' },
  { speaker: '王平', text: '我也盼着。可这封捷报，得走哪条路送？' },
  { speaker: '马谡', text: '自然打你守的路口过。挑水的，进来说。' },
  { speaker: '我', text: '将军，贺丰托我问一句，今晚山上还开火么？' },
  { speaker: '马谡', text: '灶上也听说了？我想留山上打张郃，子均惦记山下那条路。你呢？' },
];

export const stances = [
  { text: '我跟王将军想的一样。丞相叫咱们守路。', reply: '有子均守路，我放心。山上呢？你天天挑水，能等几日？' },
  { text: '我盼将军赢。丞相在祁山也能松口气。', reply: '我也盼。可张郃若不来，你这担水还挑得上来么？' },
  { text: '我想先听探马怎么说。张郃的心思，我猜不准。', reply: '探马回来我问他。先说你，今早这担水是从哪儿接的？' },
];

export const firstAnswers = [
  [
    { text: '光今早这顿饭就差点误了。半坡接的水，我挑到灶上，贺丰才敢下米。', reply: '图上才这么一截，竟叫一灶人等你。', judge: true, doubt: true },
    { text: '我只管挑。还剩多少水，得问看井的弟兄。', reply: '好，我叫管水的来。', judge: false, doubt: true },
    { text: '若要派人下山守路，算我一个。', reply: '你肯去，我知道了。旁人怎么想，我还得听听。', judge: false, doubt: false },
  ],
  [
    { text: '他若在山下扎营，明早我还怎么去井边？', reply: '原来你愁的是井口。我记下了。', judge: true, doubt: false },
    { text: '我来时贺丰还守着空锅。我的水不到，他就下不了米。', reply: '难怪他托你来问。', judge: false, doubt: true },
    { text: '将军，贺丰等我回话呢。今晚还做饭么？', reply: '嗯，你等我一句准话。', judge: false, doubt: false },
  ],
  [
    { text: '半坡接的担。贺丰在灶边等我，水到了才好下米。', reply: '原来你走的是上半程。坡底我另问人。', judge: true, doubt: true },
    { text: '我只走了上半程。坡下怎样，接担时没顾上问。', reply: '好，这一截算你亲眼见的。', judge: false, doubt: true },
    { text: '半坡接的，挑到灶边。贺丰就问，今晚还开不开火？', reply: '他还等着你呢。你替我带句话。', judge: false, doubt: false },
  ],
];

export function commission(trust:number):Line[] {
  const men=trust>=40?'三百':trust>=30?'两百':'一百';
  return [
  { speaker: '马谡', text: `先派${men}人下山。你回贺丰，山上今晚照常生火。` },
  { speaker: '我', text: '好。要是有人也想跟着走，我怎么回他？' },
  { speaker: '马谡', text: '你私下问问，谁想走，谁得留。我在跟前，他们恐怕个个都说愿意。' },
  ];
}

export const visits: Record<'water' | 'cook' | 'medical', Line[]> = {
  water: [
    { speaker: '陈茂', text: '坐这儿。那块石头留我搁脚，垂着胀。' },
    { speaker: '我', text: '昨天挑水，你还走在我前头。怎么伤的？' },
    { speaker: '陈茂', text: '下坡滑了一跤。大伙儿赶着捞桶，就阿全回头来扶我。' },
    { speaker: '我', text: '今夜有人下山。你这脚，走得了么？' },
    { speaker: '陈茂', text: '我想去，得等阿全。劳你跟将军说，别单点我走。' },
  ],
  cook: [
    { speaker: '我', text: '贺丰，你问的那锅饭，将军叫你照常做。' },
    { speaker: '贺丰', text: '可算等着这句话了。梁禾，下米！哎，那只缺口碗别收。' },
    { speaker: '我', text: '缺了口还特意留着，谁的？' },
    { speaker: '梁禾', text: '值夜那兄弟的。他摸着豁口就认得。昨晚回来，只剩锅巴了。' },
    { speaker: '贺丰', text: '一灶八张嘴，就一口锅。点走一半人，这锅往哪儿背？' },
    { speaker: '我', text: '那你想让我捎句什么话？' },
    { speaker: '贺丰', text: '点到我们这一灶，先让大伙儿商量商量。今晚我掌锅，他那碗我留。' },
  ],
  medical: [
    { speaker: '孟安', text: '帘子外头说。他才睡着，刚松开我的袖子。' },
    { speaker: '我', text: '好，我站这儿。将军叫我问一声，你想不想下山？' },
    { speaker: '孟安', text: '想。挨着水，好给他洗伤布。可我走了，他醒来找谁？' },
    { speaker: '我', text: '要不要我问问，让他跟你一道走？' },
    { speaker: '石满', text: '昨夜我替孟安守了一宿。他疼醒了，还喊孟安呢。走不走，等他醒了再问吧。' },
    { speaker: '孟安', text: '劳你跟将军说，两张铺都先留着。等他能起身了，他肯走，我就陪他。' },
  ],
};

export const waterFollow: Line[] = [
  { speaker: '我', text: '阿全，老陈说要等你。今夜能跟他一道走么？' },
  { speaker: '阿全', text: '能。等有人接了我的担子，我就扶他走。' },
  { speaker: '陈茂', text: '我等你。点名时，咱俩一块儿应。' },
];

export const waterShort: Line[] = [
  { speaker: '我', text: '那我去跟将军说，请他先别催你走。' },
  { speaker: '陈茂', text: '有劳。阿全还在棚里，你见着他，也听听他的意思。' },
];

export const clueTexts: Record<'waterShort' | 'water' | 'cook' | 'medical', string> = {
  waterShort: '陈茂伤了脚，想等阿全，托我求将军先别单点他走。阿全的意思我还没问。',
  water: '陈茂想跟阿全一道下山。阿全亲口答应扶他，得等人来接班。陈茂愿等。',
  cook: '贺丰请点人前让同灶的人商量。今夜他留在山上掌锅，还要给值夜的人留一碗饭。',
  medical: '孟安想下山洗伤布，今晚仍要留下陪病人。病人睡着了，还没答应走。孟安求把两床铺都留着。',
};

export const closing: Record<'waterShort' | 'water' | 'cook' | 'medical' | 'hold', Line[]> = {
  waterShort: [
    { speaker: '我', text: '老陈，话带到了。将军答应先不催你一个人走。' },
    { speaker: '陈茂', text: '好，我就坐这儿。刚才一听外头有人喊名，我差点光脚站起来。' },
  ],
  water: [
    { speaker: '我', text: '将军准了。阿全，你交过班，再跟老陈一道走。' },
    { speaker: '阿全', text: '听见了。老陈，你先把脚裹好，我一交班就来叫你。' },
    { speaker: '陈茂', text: '那我就慢慢缠。方才光顾着听外头点名，布头都塞歪了。' },
  ],
  cook: [
    { speaker: '我', text: '贺丰，将军答应了，点人前先问你们这一灶。今夜还由你掌锅。' },
    { speaker: '贺丰', text: '正好赶上开锅。梁禾，给那只缺口碗舀稠一点。' },
    { speaker: '梁禾', text: '我拿碟子给他扣上。今儿回来，总算能赶上一碗热的。' },
  ],
  medical: [
    { speaker: '我', text: '孟安，铺给你们留着。今晚点名，不来叫你们了。' },
    { speaker: '孟安', text: '劳你放下帘子。你瞧，又攥住我的袖子了。' },
  ],
  hold: [
    { speaker: '帐中军吏', text: '是，将军。这一页我先空着。' },
  ],
};
