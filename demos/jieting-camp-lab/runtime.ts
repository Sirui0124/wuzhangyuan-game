// The chapter iframe lives on the game's own origin. The workbench runs at its own root.
export const campaign = location.pathname.startsWith('/jieting-camp/');
const campaignKey = new URLSearchParams(location.search).has('playtest') ? 'jieting-camp-session-v3:playtest' : 'jieting-camp-session-v3';
export const saveKey = campaign ? campaignKey : 'jieting-camp-lab.v3';
export const respondUrl = campaign ? 'http://127.0.0.1:8787/api/game/respond' : '/api/respond';
export const campPortraits = new Map<string, string>([
  ['抬水卒', './art/people/pail-carrier.webp'],
  ['山道挑夫', './art/people/hill-porter.webp'],
  ['驮队脚户', './art/people/mule-handler.webp'],
  ['草场杂役', './art/people/fodder-hand.webp'],
  ['守仓卒', './art/people/store-guard.webp'],
  ['营门守卒', './art/people/gate-guard.webp'],
  ['值夜士卒', './art/people/night-guard.webp'],
  ['王平', './art/people/wang-ping.webp'],
  ['马谡', './art/people/ma-su.webp'],
  ['老驮夫', './art/people/driver.webp'],
  ['田骥', './art/people/tian-ji.webp'],
  ['陈茂', './art/people/chen-mao.webp'],
  ['阿全', './art/people/a-quan.webp'],
  ['掌书记', './art/people/scribe.webp'],
  ['亲随', './art/people/aide.webp'],
  ['贺丰', './art/people/he-feng.webp'],
  ['孟安', './art/people/meng-an.webp'],
  ['粮吏', './art/people/grain.webp'],
  ['仓吏', './art/people/store.webp'],
  ['脚户头领', './art/people/foreman.webp'],
  ['点名军吏', './art/people/rollcall.webp'],
  ['炊卒', './art/people/kitchen.webp'],
  ['汲水卒', './art/people/waterman.webp'],
  ['管铺卒', './art/people/bedding.webp'],
  ['管草料的军士', './art/people/fodder.webp'],
  ['梁禾', './art/people/liang-he.webp'],
  ['石满', './art/people/shi-man.webp'],
  ['罗午', './art/people/luo-wu.webp'],
  ['医工', './art/people/medic.webp'],
  ['帐中军吏', './art/people/tent-clerk.webp'],
  ['收筐人', './art/people/basket.webp'],
]);
export const art = {
  cook: './art/cook.webp',
  clerk: './art/clerk.webp',
  water: './art/water.webp',
  dawn: './art/dawn.webp',
  tent: '/media/scenes-jieting_masu_tent.png',
  masu: '/media/characters-masu.png'
} as const;
