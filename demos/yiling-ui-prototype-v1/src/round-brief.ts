import type { RouteStage, Session } from './campaign-client.js';
import { batchName, names, tasks } from './campaign-intent.js';

type Report = NonNullable<Session['lastReport']>;

// Only the batch that got out this round can send word of the separation.
const partingWords: Record<string, string> = {
    'sha:chief': '出了谷口，他逢人便问可曾见过他的族人。',
    'camp:front': '出了营口，张南还在问：“冯将军伤着没有？”',
    'ma:messenger': '他临走还在问：“拿着军书的那个呢？”',
    'cheng:wounded': '有人伏在船舷边，朝末船那头喊程祭酒。',
    'huang:first': '上岸时，有人站在浅水里朝北岸招手。',
};

// Read the saved roll for this round. The assessment on the card can already
// include losses taken after the roll.
export function roundBrief(report: Report, searchVerified?: boolean | null): string {
    const leads: { priority: number; change: number; text: string }[] = [];
    for (const front of report.fronts) {
        const change = Math.abs(front.after - front.before);
        const stages = front.stages || [];
        const label = (group: RouteStage) => {
            if (front.id === 'cheng' && group.id === 'wounded') return '程畿船上的伤员';
            if (front.id === 'ma' && group.id === 'party') return '马良的随员';
            return batchName(front.id, group, searchVerified);
        };
        const escaped = stages.filter(g => g.status === 'safe' && g.lastResolution?.round === report.round);
        const arrived = stages.filter(g => g.status === 'home' && g.lastResolution?.outcome === 'safe' && g.lastResolution.round === report.round - 1);
        const waiting = stages.filter(g => g.status === 'holding');
        const units = report.units.filter(u => u.target === front.id);
        const marching = units.find(u => u.state === 'marching' && u.task === tasks.rescue);
        const current = waiting.filter(g => g.lastResolution?.round === report.round);
        const rear = current.find(g => g.lastResolution?.reasons?.some(r => r.includes('后队伤员')));
        const group = rear || current[0];
        const roll = group?.lastResolution;
        let detail = '';
        if (group && roll) {
            const who = label(group);
            const needsEscort = roll.reasons?.some(r => r.includes('护送队尚未在岗'));
            if (roll.mode === 'autonomous') detail = who + '已经认清退路，这一轮仍未走出险地。';
            else if (rear) detail = (marching ? marching.name + '还在赶往旧营，' : '') + who
                + (needsEscort && !marching ? '还在等人护送和掩护。' : '还在等人掩护。');
            else if (needsEscort) {
                detail = marching ? marching.name + '还在赶路，尚未接到' + who + '。' : who + '仍在等护送队。';
            } else if (roll.eligible) {
                const coverShort = roll.reasons?.some(r => r.includes('掩护兵力不足'));
                const news = roll.probability === 0 ? '护送队已经赶到，追兵仍逼得紧。'
                    : coverShort ? '护送队已经赶到，掩护的人手还少。虽有撤离机会，' : '已有队伍护送，虽有撤离机会，';
                detail = news + who + '这一轮仍未撤出。';
            } else detail = who + '仍未撤出。';
        }
        if (escaped.length) {
            const how = escaped.every(g => g.lastResolution?.mode === 'autonomous') ? '沿已核实的退路自行撤出' : '已经脱险';
            const word = waiting.length ? partingWords[front.id + ':' + escaped[0].id] ?? '' : '';
            leads.push({ priority: waiting.length ? 6 : 5, change, text: escaped.map(label).join('、') + how + '，正在回营。' + word + detail });
        } else if (arrived.length) {
            leads.push({ priority: 4, change, text: arrived.map(label).join('、') + '已回到营中。' + detail });
        } else if (detail) {
            const involved = units.some(u => u.state !== 'ready' && u.state !== 'home');
            const event = front.lastCrisisEvent;
            const scene = event?.round === report.round ? event.text : '';
            leads.push({ priority: involved || roll?.mode === 'autonomous' ? 3 : 2, change, text: scene + detail });
        } else if (front.status === 'holding' && front.lastCrisisEvent?.round === report.round) {
            leads.push({ priority: 1, change, text: names[front.id] + '一路传来消息。' + front.lastCrisisEvent.text });
        }
    }
    return leads.sort((a, b) => b.priority - a.priority || b.change - a.change)[0]?.text
        || (report.fronts.length && report.fronts.every(f => f.status === 'home' || f.status === 'safe')
            ? '本轮来报的各路人员都已脱险，归营情况见下表。' : '本轮收到的人员去向和接应队回报列在下方。');
}
