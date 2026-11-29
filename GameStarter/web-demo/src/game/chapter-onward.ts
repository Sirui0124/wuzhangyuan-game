import { frameModal } from '../game-ui-panels';
import { esc } from './view-common';

/** Fixed chapter epilogues. These describe outcomes, never award progress. */
export function chapterOnward(chapter: string, ending: string) {
    if (chapter === 'wuzhang' && ['safe'].includes(ending)) return {
        title: '前往街亭', href: '/?chapter=jieting', label: '前往第二章 · 马谡街亭', paragraphs: [
            '军报送进去了，今夜的灯也保住了。我还想回到街亭，看看马谡扎营的那座山。',
        ],
    };
    if (chapter === 'jieting' && ['hold-both', 'hold-masu-dies', 'great-victory'].includes(ending)) return {
        title: '再往前，去夷陵', href: '/?chapter=yiling', label: '前往第四章 · 夷陵', paragraphs: [
            ending === 'hold-masu-dies'
                ? '街亭守住了，马谡却没能回来。我替这次北伐保住了一处要地，多争了一些胜算，却没能把人也救下。'
                : ending === 'great-victory'
                    ? '街亭这一仗打赢了，马谡也活了下来。我保住了人和这处要地，让这次北伐多了几分胜算。'
                    : '马谡活着回来了，街亭也守住了。我保住了人和这处要地，让这次北伐多了几分胜算。',
            '可一处战场的胜利，还不能保证整场北伐成功。蜀汉能拿出来的兵力、粮食和人才，仍有尽头，我依然没有十足的把握。',
            '我想起更早的夷陵。那场败仗损失了太多人。如果再往前走，即使赶不上阻止败局，能不能多接回一些人，为后来的蜀汉留下一点力量？',
        ],
    };
    return null;
}

export function chapterOnwardHTML(chapter: string, ending: string) {
    const copy = chapterOnward(chapter, ending);
    return copy ? frameModal(copy.title, `<div class="chapter-onward-copy">${copy.paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}</div><a class="folio-button" data-chapter-onward href="${copy.href}">${copy.label}</a><a class="quiet-button" href="/?view=chapters">回到舆图</a>`, 'history') : '';
}
