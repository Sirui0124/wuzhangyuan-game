import type { Session } from './campaign-client.js';
import { batchName, names, statusText, type Front } from './campaign-intent.js';
import { dispatches, secondAccounts } from './dispatch-stories.js';
import { ENDING_STORIES } from './ending-report.js';

// Historical outcomes are for the reader. Only the live session supplies current military intelligence.
const HISTORY: Record<Front, string> = {
    sha: '沙摩柯率部随刘备东征。陆逊火攻蜀营后，吴军连破各营，沙摩柯在这一战中身亡。',
    camp: '冯习领军，张南为前部督，二人都随刘备东征。陆逊火攻得手后，冯习、张南均战死。',
    fu: '傅肜随刘备东征。夷陵兵败后，他留下断后，拒绝向吴军投降，最终战死。',
    ma: '马良是刘备的侍中。东征时，他奉命到武陵联络五溪各部，刘备兵败夷陵时也遇害。',
    cheng: '程畿随刘备东征。蜀军败退时，吴军追上他的船，他与追兵交战而死。',
    du: '杜路、刘宁是刘备部将。蜀营被攻破后，两部陷入困境，最终向吴军请降。',
    wang: '王甫曾任荆州议曹从事。他随刘备征吴，在秭归兵败后遇害。',
    huang: '黄权统率江北部队防备魏军。刘备在江南兵败，黄权的退路被吴军切断，后来率部降魏。',
};

const OPENING: Record<Front, string> = {
    camp: '张南领前队从旧营寻路撤退，冯习留下收拢跟不上的伤兵。',
    fu: '傅肜在山口断后，部下已尽数战死。吴将声称刘备已死，傅肜仍不肯降。',
    cheng: '程畿乘船向上游撤退。吴船追上来，他持戟迎战，已被围在江上。',
    du: '杜路、刘宁被围，粮食将尽，伤兵难行。逃出的士卒报信说，营外还有一条窄道。',
    huang: '吴军截断归路。黄权派人过江求船，让部众分批渡江，自己留在北岸掩护。',
    sha: '营火烧起时，沙摩柯与部众失散。回神后，他认出营口的小卒，随即骑马出营寻人。谷道里还有谁、在哪里会合，都要等前线核实。',
    ma: '马良带随员在外联络，撤军的消息还未送到。驿卒认得他们走过的路，营中还在等一行人的下落。',
    wang: '王甫一行在向秭归撤退时失去联络。亲随认得队伍的标记，沿路还有落后的伤员等待接应。',
};

type FrontFilm = { src: string; title: string; subtitles?: string };
const FRONT_FILMS: Partial<Record<Front, FrontFilm>> = {
    sha: {
        src: '/video/current/CH04-shamoke-v4.3-20261122.mp4',
        title: '沙摩柯 · 火夜寻人',
        subtitles: '/video/subtitles/CH04-shamoke-v4.3-20261122.vtt',
    },
};
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const dialog = $<HTMLDialogElement>('front-story');
const filmHost = $('story-film');
let active: { front: Front; film?: FrontFilm; illustrated: boolean; cover: string; caption: string } | null = null;

const strengthNote = '在岗按现有实兵计算，低于参考人数也能出力。';
function routeNeed(front:Front,session:Session){
    const route=session.fronts[front],d=route.deployment;
    if(session.ended||route.status!=='holding'||!d)return '';
    const needs:Partial<Record<Front,string>>={camp:'后队伤员须有人掩护。',ma:'护送队可随驿卒直接找人。',wang:'护送队可随亲随直接辨认王甫。',sha:'护送队可沿谷道边找边接人。',fu:'核实刘备消息有助劝撤，也可直接派队护送、掩护。',du:'护送队到位即可接应突围。',cheng:'护送队到江上即可接人。',huang:'护送队到渡口即可接应两岸。'};
    if(session.fieldStory&&front==='ma'){
        needs.ma=route.located?'撤令已送到，马良和随员的去向分别等候回报。':'驿卒认得旧路。探路的人能替他送撤令，护送队也能跟他去接人。';
    }
    if(session.fieldStory&&front==='camp')needs.camp='前后两队可分别接应，后队伤兵须有人掩护。';
    if(session.fieldStory&&front==='camp'&&route.stages?.some(st=>st.id==='front'&&st.status==='home')&&route.stages.some(st=>st.id==='rear'&&st.status==='holding')){
        const delivered=session.fieldStory.notes.some(n=>n.key==='front_word_received');
        needs.camp=delivered?'前队平安的口信已到冯习手里。后队伤员仍须掩护。':'张南已在营里，冯习还守着伤员。后队仍须掩护。';
    }
    if (session.crisisRules?.routeTactics === 1) {
        if (front === 'cheng') {
            needs.cheng = route.stages?.find(group => group.id === 'wounded')?.status === 'holding'
                ? '护送船多一些，伤员容易先转走。想让末船也脱身，可以再派一队掩护。'
                : '伤员已经撤出。留住护送船，另派一队掩护，能帮程畿的末船脱身。';
        }
        if (front === 'wang') {
            needs.wang = route.responseFacts?.scout
                ? '侦察队已随亲随认过路。让护送队接上伤员，整队撤出会更容易。'
                : '护送队可以随亲随直接找人。也可以先派人随他认路，后到的护送队带伤员撤出会更容易。';
        }
        if (front === 'du') needs.du = '护送队能接人突围。若另有一队掩护出口，走得慢的伤兵也容易跟上。';
        if (front === 'huang') {
            needs.huang = route.stages?.find(group => group.id === 'first')?.status === 'holding'
                ? '接应船可以分批渡人。若前批先过江，留下护送队继续渡运，下一趟更容易接走黄权和末批将士。'
                : '前批已经渡过江。留下护送队继续渡运，接走黄权和末批将士会更容易。';
        }
    }
    const waiting = (route.stages || []).filter(batch => batch.status === 'holding');
    const ready = waiting.filter(batch => batch.assessment?.eligible);
    if (ready.length) {
        const names = ready.map(batch => batch.name).join('、');
        const remaining = session.round + 1 < (session.roundLimit ?? 6)
            ? '若本轮未撤出，接应条件仍在就可再试。' : '本轮是最后一次撤离机会。';
        return names + '已有撤离机会。' + remaining + (needs[front] || '');
    }
    return needs[front] || '';
}
export function routeBrief(front:Front,session:Session){
    const need = routeNeed(front, session);
    const d = session.fronts[front].deployment;
    if (!need || !d) return '';
    return need+' 在岗／参考兵力：护送 '+d.escort+'／'+d.escortReference+'，掩护 '+d.cover+'／'+d.coverReference+'。'+strengthNote;
}
function currentIntelligence(front: Front, session: Session) {
    const route = session.fronts[front];
    if (route.status === 'home') return '已归营。';
    if (route.status === 'safe') return '已脱险，正在归营。';
    if (session.ended) return '营救已结束，仍待撤出的人员列在下方。';
    if (route.urgency===100) return '追击极紧，眼下仍能接应。最迟须在第'+(session.roundLimit??8)+'轮结束前脱险。';
    if (route.assessment?.autonomousEligible) return '退路已经核实，前线有人可以自行撤离。';
    if (front === 'sha' && session.routeInfo?.sha?.searchVerified) return '谷道会合处已核实，仍待撤出。';
    if (front === 'fu' && session.facts.liubeiAliveVerified) {
        return '刘备仍在的可信消息已送达傅肜。' +
            (session.facts.withdrawalAccepted ? '傅肜已答应撤离，仍待脱险回报。' : '傅肜仍在后阵。');
    }
    return route.lastCrisisEvent?.round === session.round ? route.lastCrisisEvent.text : '仍待接应。';
}

let beats: (typeof dispatches)[Front] = [];
let page = 0;
let playing = false;
let timer: ReturnType<typeof setTimeout> | undefined;
function stopPages() {
    clearTimeout(timer);
    playing = false;
    $('story-pages').hidden = true;
    dialog.classList.remove('reading-stills');
}
function showCover() {
    stopPages();
    if (!active) return;
    const image = $<HTMLImageElement>('story-image');
    image.src = active.cover;
    image.alt = active.caption;
    $('story-caption').textContent = active.caption;
}
function renderPage() {
    clearTimeout(timer);
    if (!active || !active.illustrated) return;
    const [asset, seconds, caption] = beats[page];
    const image = $<HTMLImageElement>('story-image');
    image.src = '/art/dispatch/' + asset + '.webp';
    image.alt = '';
    $('story-caption').textContent = caption;
    $('page-index').textContent = (page + 1) + ' / ' + beats.length;
    $<HTMLButtonElement>('page-back').disabled = page === 0;
    $('page-next').setAttribute('aria-label', page === beats.length - 1 ? '查看军情' : '下一幅');
    $('page-play').textContent = playing ? '暂停' : '自动播放';
    if (playing && !document.hidden) timer = setTimeout(nextPage, seconds * 1000);
}
function nextPage() {
    if (!active) return;
    if (page + 1 === beats.length) { showCover(); $('story-opening-heading').focus(); return; }
    page++;
    renderPage();
}
function startPages(second = false) {
    if (!active?.illustrated) return;
    beats = (second && secondAccounts[active.front]?.beats) || dispatches[active.front];
    page = 0;
    playing = true;
    dialog.classList.add('reading-stills');
    $('story-pages').hidden = false;
    dialog.scrollTop = 0;
    $('story-title').focus();
    renderPage();
}
$('page-back').onclick = () => { page = Math.max(0, page - 1); renderPage(); };
$('page-next').onclick = nextPage;
$('page-play').onclick = () => { playing = !playing; renderPage(); };
$('page-exit').onclick = () => { showCover(); $('story-opening-heading').focus(); };
$('story-stills-replay').onclick = () => startPages();
$('story-second').onclick = () => startPages(true);
$('story-still').onclick = () => { if (!$('story-pages').hidden) nextPage(); };
dialog.addEventListener('keydown', e => {
    if (e.code === 'Space' && !$('story-pages').hidden && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        nextPage();
    }
});
document.addEventListener('visibilitychange', () => { if (!$('story-pages').hidden) renderPage(); });

function stopFilm() {
    if (document.fullscreenElement === filmHost) void document.exitFullscreen().catch(() => {});
    const video = filmHost.querySelector('video');
    if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
    }
    filmHost.hidden = true;
    dialog.classList.remove('playing-film');
}

function showReading(focus = false, pages = false) {
    stopFilm();
    $('story-reading').hidden = false;
    dialog.scrollTop = 0;
    if (pages && active?.illustrated) startPages();
    else showCover();
    if (focus) (pages ? $('story-title') : $('story-opening-heading')).focus();
}

export function playStoryFilm() {
    const film = active?.film;
    if (!film || !dialog.open) return;
    stopPages();
    stopFilm();
    $('story-reading').hidden = true;
    dialog.classList.add('playing-film');
    filmHost.hidden = false;
    const video = document.createElement('video');
    let rate = 1.25;
    try {
        const saved = Number(localStorage.getItem('wuzhang-playback-rate-v1'));
        if ([1, 1.25, 1.5, 2].includes(saved)) rate = saved;
    } catch { /* Use the default if storage is unavailable. */ }
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('aria-label', film.title);
    if (film.subtitles) {
        const track = document.createElement('track');
        track.kind = 'subtitles';
        track.srclang = 'zh';
        track.label = '中文';
        track.src = film.subtitles;
        track.default = true;
        video.append(track);
    }
    $('story-skip').before(video);
    const finish = () => {
        if (dialog.open && filmHost.contains(video)) showReading(true, true);
    };
    video.addEventListener('ended', finish, { once: true });
    video.addEventListener('error', finish, { once: true });
    video.src = film.src;
    $('story-skip').focus();
    // The viewport player also covers the whole chapter when native fullscreen is unavailable.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
        void filmHost.requestFullscreen().then(() => {
            if (filmHost.hidden && document.fullscreenElement === filmHost) return document.exitFullscreen();
        }).catch(() => {});
    }
    void video.play().catch(() => { /* The player stays available when autoplay is blocked. */ });
}

export function openFrontStory(front: Front, session: Session, firstVisit: boolean) {
    if (dialog.open || !session.fronts[front] || session.fronts[front].status === 'locked') return;
    const oldSha = front === 'sha' && !session.routeInfo?.sha && !session.routeVersion;
    const story = ENDING_STORIES[front];
    const film = oldSha ? undefined : FRONT_FILMS[front];

    $('story-title').textContent = names[front];
    $('story-crisis').textContent = `危机系数 ${session.fronts[front].urgency}`;
    const image = $<HTMLImageElement>('story-image');
    const caption = oldSha ? '山林向导送来的初报' : story.caption;
    image.src = oldSha ? '/art/intro/sha.png' : `/art/ending/${story.image}.png`;
    active = { front, film, illustrated: !oldSha, cover: image.src, caption };
    $('story-stills-replay').hidden = oldSha;
    const second = secondAccounts[front];
    $('story-second').hidden = !second;
    $('story-second').textContent = second?.name + '的见闻';
    $('story-stills-replay').textContent = second ? (front === 'camp' ? '张南' : '杜路') + '的见闻' : '看图文';
    image.alt = caption;
    $('story-caption').textContent = caption;
    $('story-history').textContent = HISTORY[front];
    $('story-text').textContent = oldSha
        ? '沙摩柯的部众散在东沟和西沟。东沟还有人能走，西沟的伤兵需用担架。沙摩柯仍在等伤兵撤出。'
        : OPENING[front];
    const route = session.fronts[front];
    const groups = route.stages || [];
    const intel = currentIntelligence(front, session);
    $('story-intel').textContent = groups.length && intel === '仍待接应。' ? '' : intel;
    const rows = groups.map(group => {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = batchName(front, group, session.routeInfo?.sha?.searchVerified);
        const state = document.createElement('dd');
        state.textContent = statusText(group.status);
        row.append(name, state);
        return row;
    });
    $('story-groups').replaceChildren(...rows);
    const need = routeNeed(front, session);
    $('story-need').textContent = need;
    const d = route.deployment;
    const strength = $('story-strength');
    strength.replaceChildren();
    if (need && d) {
        for (const value of ['在岗 / 参考兵力', `护送 ${d.escort} / ${d.escortReference}`, `掩护 ${d.cover} / ${d.coverReference}`]) {
            const label = document.createElement('span');
            label.textContent = value;
            strength.append(label);
        }
        const note = document.createElement('small');
        note.textContent = strengthNote;
        strength.append(note);
    }
    $<HTMLDetailsElement>('story-background').open = false;
    $('story-replay').hidden = !film;
    dialog.showModal();
    if (film && firstVisit) playStoryFilm();
    else showReading(false, firstVisit);
}

export function closeFrontStory() {
    if (!dialog.open) return;
    stopFilm();
    stopPages();
    active = null;
    dialog.close();
}

export function storyContact() {
    return dialog.open && !$('story-reading').hidden ? active?.front : undefined;
}

$('story-skip').addEventListener('click', () => showReading(true, true));
$('story-replay').addEventListener('click', playStoryFilm);
$('close-story').addEventListener('click', closeFrontStory);
dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!filmHost.hidden) showReading(true);
    else closeFrontStory();
});
