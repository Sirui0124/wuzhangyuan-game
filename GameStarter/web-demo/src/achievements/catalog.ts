import type { Ending } from '../endings';

export const achievementChapters = { wuzhang: '五丈原', jieting: '街亭', luofengpo: '庞统' } as const;
export type AchievementChapter = keyof typeof achievementChapters;
const milestone = (chapter: AchievementChapter, id: string, title: string, description: string, hint: string, emblem: string): Ending => ({
    id: `${chapter}-${id}`, number: '', chapter, category: 'milestone', phase: `${achievementChapters[chapter]} · 经历`, result: '', title, description, hint, kind: '行旅留痕', emblem,
});
export const milestoneAchievements: Ending[] = [
    milestone('wuzhang', 'second-night', '再赴夕阳', '再一次站在营前，夕阳仍旧。上一回没能走完的路，这回可以重新走过。', '经历第一次回溯，重返第六夜。', 'rewind'),
    milestone('wuzhang', 'inquiry', '把话问全', '敌军的动静、帐前的禁令、能够接报的人，你都亲耳问过。这次回话，有了更完整的依据。', '收集袭扰变化、敌军探问、帐前禁令与姜维代行军务的五条见闻。', 'report'),
    milestone('jieting', 'visits', '三处问明', '王平的担忧、马谡的打算、营后的见闻，你都走了一趟。山上山下的事，开始接在一起。', '完成王平、马谡与营后三处走访。', 'map'),
    milestone('jieting', 'water', '护水有兵', '护水的兵已经走到山下。取水的人身边，有了一队专门护送的兵。', '让负责护水的增援实际到营。', 'water'),
    milestone('jieting', 'ten-thousand', '万人在营', '领队报上来的数字，终于到了一万。纸上的调令变成了营中的人手，接应有了可以倚仗的队伍。', '山下实际到营人数达到一万人。', 'banner'),
    milestone('jieting', 'verified-withdrawal', '当面复命', '传令军士当面回报：山道仍通，坡脚有人接应。这次劝下山，有人能把刚走过的路说清。', '请传令军士当面核实下山通路与接应。', 'report'),
];

export const jietingEndingIds = ['hold-both', 'hold-masu-dies', 'great-victory', 'retreat', 'execution', 'mountain-trapped', 'rear-sacrifice'] as const;
export const pangtongEndingIds = ['retreat','sacrifice','feign','future'] as const;
export const extraAchievementIds = new Set([...milestoneAchievements.map(e => e.id), ...['dates','ledgers','letter','E1','E2','E3','E4-early','E4-late','E5'].map(id => `grain-${id}`), ...jietingEndingIds.map(id => `jieting-${id}`), ...pangtongEndingIds.map(id => `luofengpo-${id}`)]);

export function pangtongAchievementCatalog(story: {endings:{id:string;kind:string;title:string;description:string}[]}): Ending[] {
    return story.endings.filter(e=>e.kind==='complete' && pangtongEndingIds.some(id=>id===e.id)).map((e,i)=>({
        id:`luofengpo-${e.id}`,number:`终${i+1}`,chapter:'luofengpo',category:'ending',phase:'第七章 · 庞统',result:e.id,
        title:e.title,description:e.description,kind:'终章结局',hint:'亲历这一条归路后收录。',emblem:e.id==='future'?'lamp':e.id==='feign'?'letter':e.id==='retreat'?'mountain':'banner',
    }));
}

/** Existing ending titles and descriptions remain owned by each chapter's story. */
export function extraAchievementCatalog(jieting: { endings: { id: string; title: string; description: string; success: boolean }[] }): Ending[] {
    const endings: Ending[] = [
        ...jieting.endings.filter(e => jietingEndingIds.some(id => id === e.id)).map(e => ({ ...e, id: `jieting-${e.id}`, number: '', chapter: 'jieting', category: 'ending' as const, phase: '街亭 · 结局', result: e.id, kind: e.success ? '守城留名' : '此程留痕', hint: '亲历这个结局后收录。', emblem: e.id === 'great-victory' ? 'banner' : e.success ? 'gate' : 'mountain' })),
    ];
    return [...milestoneAchievements, ...endings].map((e, i) => ({ ...e, number: `录${String(i + 1).padStart(2, '0')}` }));
}
