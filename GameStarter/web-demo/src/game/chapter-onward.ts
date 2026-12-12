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
                ? '我跑了一天，一心盼着能给丞相报个好消息。街亭守住了，可王平让军吏把马谡的死讯也写在了同一封军报里。'
                : ending === 'great-victory'
                    ? '马谡打赢了他盼的那一仗。可我在锅边坐下时，心里最踏实的，还是王平那句话。出去接人的弟兄，一个也没落下。'
                    : '马谡说，往后的军报还叫我送。下回进帐，他大概又要问我看清了没有。想到还能听他这么问，我竟有些高兴。',
            '街亭的路还在，后面的兵马就过得来。可丞相再往前走，蜀中还有多少人、多少粮能送上来？这次北伐能走多远，我心里还是没底。',
            '我想起更早的夷陵。那场大火过后，好些人再没回过蜀中。要是能赶上败军撤下来的那一夜，我想去路上接他们。',
        ],
    };
    return null;
}

export function chapterOnwardHTML(chapter: string, ending: string) {
    const copy = chapterOnward(chapter, ending);
    return copy ? frameModal(copy.title, `<div class="chapter-onward-copy">${copy.paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}</div><a class="folio-button" data-chapter-onward href="${copy.href}">${copy.label}</a><a class="quiet-button" href="/?view=chapters">回到舆图</a>`, 'history') : '';
}
