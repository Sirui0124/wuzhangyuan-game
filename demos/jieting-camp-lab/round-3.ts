import type { ReadingLine, Spot } from './story.ts';

export const clues = [
  { title: '山脚的粮和水', text: '粮是我在山脚领的，井也试过了。先遣自己带了粮水，我点的这些都留给后来的人。', oldText: '我在山脚交割过粮，井也试过了。先前下去的弟兄自带口粮和水，这次点的是新来的人能用的。' },
  { title: '旧仓的干铺', text: '旧仓我跟管铺的点过，两千个干铺，今晚就能住。', oldText: '我同管铺的走过旧仓，两千个干铺现在就能住人。' },
];

export const round = {
  title: '今夜山脚能再住几人？',
  ask: '先遣的饭我不愁。要是再去一拨，天黑到了，有饭吃么？',
  ids: [6, 7],
  aim: '根据山脚实际备妥的粮、水和铺位，请马谡再拨一批人。可以报能接下的数，也可以请他按三样里最少的一样拨。若缺一样，主张暂缓也合乎实情，增拨为零。',
  care: '能说清哪一样还欠着、为何只能住一夜，或替今晚下不去的人留好山上的饭和铺。不虚报人数，也不把先遣的供给算给后来的人。',
  choices: [
    '将军，今晚只请您拨山脚养得起的人。得人人有饭、有水，也有地方睡。缺一样，就再等等。',
    '留下的弟兄还得在山上过夜。请给他们留饭，铺盖也别收。',
  ],
  oldChoices: [
    '将军，山脚能供几人吃喝，又能铺下几个人，您就照少的那个数拨。哪样还没着落，先容我回去办。',
    '今晚下不去的弟兄，请让他们照旧在山上吃饭歇脚，先别叫他们卷铺盖。',
  ],
  follow: [
    '你在山脚亲手点过什么？',
    '照你眼下知道的，我今夜再拨多少人合适？',
    '要是今夜搬不完，留下的人在哪儿吃饭？',
  ],
};

export const prompts = [
  '仓里给新来的人留了多少粮？',
  '山脚那口井，今天提得上水吗？',
  '要是今晚就到，弟兄们能往哪里铺被褥？',
  '你来请我拨几个人？眼下还缺东西，也照实讲。',
];

export const spots: Spot[] = [
  {
    id: 'rope', round: 2, zone: 'cook', name: '取回备用井绳', p: [16, 1, 13],
    speaker: '炊卒', give: '备用井绳',
    lines: ['带这盘去试试。灶上还有旧的，用不着还我。'],
  },
  {
    id: 'well', checksPetition: 5, round: 2, zone: 'water', name: '给汲水班送绳、试井', p: [-16, 1, 29],
    speaker: '汲水卒', need: '备用井绳', missing: '井绳够不着水。劳你跑一趟，山营灶棚还有一盘长的。',
    lines: ['这回够着了。你搭把手，别让桶碰着井沿。',
      {speaker:'我',text:'这桶是满的。要是山上的人也下来，这几口井够用么？'},
      '今儿一口口试过，加上这口，够五千人用一天。明天的水，明天还得再看。'],
  },
  {
    id: 'grain', round: 2, zone: 'clerk', name: '向粮吏领山脚仓粮牌', p: [4, 1.4, -5],
    speaker: '粮吏', give: '领粮木牌',
    lines: [
      '拿这牌去山脚开仓，五千人一天的粮。山上今晚吃的，我留出来了。',
      {speaker:'我',text:'粮领足了，天黑若还有人没处睡呢？'},
      '水站的脚户肯腾一夜棚，要一千五百份粮。你若要棚，这牌就交给他们，余下三千五百份当面点清。',
    ],
  },
  {
    id: 'stock', checksPetition: 2, round: 2, zone: 'water', name: '交牌领足五千份粮', p: [-14, 1.3, 24],
    speaker: '仓吏', need: '领粮木牌', missing: '我得收牌才开仓。牌在营务帐领。已经给了脚户，就找他们交粮。',
    lines: ['牌给我。封绳你来解，咱们当面点。',
      {speaker:'我',text:'山上的人要是今晚才下得来，这粮也留得住？'},
      '交到你手里的，当然给后来的人留着。五千人一天的粮，你照实回将军。'],
  },
  {
    id: 'grain-for-lodging', round: 2, zone: 'water', name: '交牌匀粮换脚户的棚', p: [-13, 4, 28],
    speaker: '脚户头领', need: '领粮木牌', missing: '粮牌带来了么？仓吏得凭牌分粮。你要是已经领了五千份，这棚就换不成了。',
    lines: [
      '仓吏在这儿，咱们当面分。你点点，留给弟兄的三千五百份都在这边。',
      {speaker:'我',text:'粮我点清了。要是明儿还走不了呢？'},
      '棚门开了，你进去瞧。席都铺好了，能睡一千五百人。明早我的伙计回来，还得用这棚。',
    ],
  },
  {
    id: 'beds', checksPetition: 4, round: 2, zone: 'water', name: '清点旧仓的干铺', p: [-9, 1, 28],
    speaker: '管铺卒', clue: 7,
    lines: ['你进来踩踩。这边已经干了，你同我从这头数过去。',
      {speaker:'我',text:'旧仓两千个铺。要是人再多些，旁边那间也能住吗？'},
      '西棚还潮。得先垫干草，我才敢让人把铺盖摊开。'],
  },
  {
    id: 'straw', round: 2, zone: 'cook', name: '借一车铺地干草', p: [20, 0.4, 15],
    speaker: '管草料的军士', give: '干草车',
    lines: ['上头苫过，一车都是干的。你带走吧，西棚用得着。'],
  },
  {
    id: 'shed', checksPetition: 3, round: 2, zone: 'water', name: '给西棚垫上干草', p: [-11, 1, 32],
    speaker: '管铺卒', need: '干草车', missing: '灶棚边有一车干草。垫上地，西棚才好让人住。',
    lines: ['把车赶到这头来。底下挨着湿地的地方，再铺厚些。',
      {speaker:'我',text:'我蹲下按过了，席面是干的。这回西棚也能报上去了？'},
      '能。今夜这里能睡三千人，旧仓的铺另算。'],
  },
];

// The guard heard all four petitions, but follows up here only for rolls retained in camp.
export function inspectionLines(spot:Spot,registered:readonly number[]):ReadingLine[]{
  const exchanges:Record<string,[string,string]>={
    stock:['贺丰怕几灶人一到，就叫人拆开领粮。能照原来的灶来领么？','能。叫掌锅的带本灶的人来。你先把粮点清，谁下山还得等将军的令。'],
    well:['田骥想把跑下路的骡子留下。这五千人一天的水，连牲口也算进去了？','我只敢报人喝的。你别拿这个数，回去连骡子的水也应下来。'],
    beds:['孟安托过我，想挨着他照应的伤兵睡。旧仓这排能让两个人靠着铺么？','能。人要是来了，你领他们一块儿进来，省得摸黑再找。'],
    shed:['陈茂伤了脚。若他跟阿全走得慢，晚些才到，还能挨着铺么？','铺盖还没放，能挨着。你回去告诉他们，到门口一道叫我，别分头摸黑找。'],
  };
  const pair=exchanges[spot.id];
  if(!pair||spot.checksPetition===undefined||!registered.includes(spot.checksPetition))return spot.lines;
  return [...spot.lines,{speaker:'我',text:pair[0]},pair[1]];
}

export function stock(done: readonly string[]): { grain: number; water: number; beds: number } {
  // One grain ticket settles one transaction. Keep the first receipt on replay.
  const receipt = done.find(id => id === 'stock' || id === 'grain-for-lodging');
  const traded = receipt === 'grain-for-lodging';
  const grain = traded ? 3500 : receipt === 'stock' ? 5000 : 0;
  const water = done.includes('well') ? 5000 : 0;
  const beds = (done.includes('beds') ? 2000 : 0)
    + (done.includes('shed') ? 3000 : 0)
    + (traded ? 1500 : 0);
  return { grain, water, beds };
}

export function resourceEvidence(done: readonly string[]): number[] {
  const { grain, water } = stock(done);
  const evidence: number[] = [];
  if (grain > 0 && water > 0) evidence.push(6);
  if (done.includes('beds')) evidence.push(7);
  return evidence;
}
