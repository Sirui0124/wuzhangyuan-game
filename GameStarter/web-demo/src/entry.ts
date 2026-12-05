import { initializeFilmFocus } from './film-focus';
import { hasPackagedChapter } from './release-profile';
// Chapter selection keeps the same application shell, fonts and shared UI components.
import { initializeRuntimeMode } from './runtime-mode';
import { observeChoiceLayout } from './game/choice-layout';
import { observeMobileViewport } from './game/mobile-viewport';
import { initializeChapterAccess, chapterAccess, requestedChapter } from './chapters/progression';
initializeFilmFocus();
const stopChoiceLayout = observeChoiceLayout(document.querySelector<HTMLElement>('#game-root')!);
const stopMobileViewport = observeMobileViewport();
window.addEventListener('pagehide', event => { if (!event.persisted) { stopChoiceLayout(); stopMobileViewport(); } });
const query = new URLSearchParams(location.search);
const reportsPlaytest = query.get('chapter') === 'jingzhou' && query.get('playtest') === 'reports';
const finalePlaytest = query.get('chapter') === 'luofengpo' && query.get('playtest') === 'pangtong';
await initializeChapterAccess();
let chapter = requestedChapter(query.get('chapter'));
const retired = ['grain', 'chapter-three'].includes(query.get('chapter') ?? '');
if (retired || !hasPackagedChapter(chapter) || !chapterAccess(localStorage)[chapter].unlocked) {
    history.replaceState(null, '', `/?view=chapters&locked=${retired ? query.get('chapter') : chapter}`);
    chapter = 'wuzhang';
}
if (chapter === 'jieting') {
    const mode = await initializeRuntimeMode();
    if (query.get('scene') === 'camp') {
        const frame = document.createElement('iframe');
        frame.title = '街亭 · 山麓驻营';
        const campQuery = new URLSearchParams({ mode });
        if (query.has('playtest')) campQuery.set('playtest', '1');
        if (query.has('legacy')) campQuery.set('legacy', query.get('legacy') === '4' ? '4' : '1');
        frame.src = '/jieting-camp/index.html?' + campQuery;
        frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
        document.querySelector('#game-root')!.replaceChildren(frame);
    } else await import('./chapter-three');
}
else if (chapter === 'yiling') {
    await import('./chapter-four-rescue');
}
else if (chapter === 'jingzhou') { await initializeRuntimeMode(); await import('./chapter-five'); }
else if (chapter === 'luofengpo') {
    const { collectCampaign } = await import('./campaign/collect');
    const { setCampaignReader } = await import('./campaign/results');
    setCampaignReader(() => collectCampaign());
    await import('./chapter-seven');
}
else await import('./game');
export {};
