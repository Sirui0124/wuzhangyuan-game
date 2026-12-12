import { narrativeChoiceHTML } from '../../game/narrative-choice';
import { portraitStage } from '../../game/portrait-stage';
import type { JietingSession } from './session';
import { esc, btn, personName, type Media } from '../../game/view-common';
import { jietingExpression } from './expression-view';

import { sceneNames, speakerPortrait, sceneImage } from './presentation';
import { deploymentAxisHTML } from './deployment-view';
import { aiGuidanceHTML } from '../../game/ai-guidance';

export type JietingViewState = { busy: boolean; error: string; online: boolean; changedScene: boolean; readingText?: string; polishing?: boolean; questioning?: boolean; canUndoPolish?: boolean; retryAction?: 'polish' | 'speak' | 'question'; picker?: 'notes' | 'items'; detail?: string; previousBelow?: number };
export function jietingView(s: JietingSession, media: Media, v: JietingViewState) {
    const n = s.current, feedback = s.feedback;
    const expression = n.kind === 'open' && !feedback;
    const background = sceneImage(media, n.scene);
    const situationLabel = n.id === 'JT-ROUTE-CHOICE'
        ? `军情 · 山下 ${s.below.toLocaleString('zh-CN')} 人 / 山上 ${s.above.toLocaleString('zh-CN')} 人`
        : '军情';
    const campLabel = n.act > 1 || n.kind === 'ending' ? '回看驻营往事' : '山麓驻营';
    const hud = `<header class="game-hud dialogue-hud"><div class="dialogue-place"><span>街亭 · ${esc(sceneNames[n.scene])}</span></div><nav>${btn('camp', campLabel)}${n.act > 1 ? btn('situation', situationLabel) : ''}${btn('records', '记录')}${btn('save', '存档')}${btn('pause', '菜单')}</nav></header>`;
    const speaker = feedback?.speaker ?? n.speaker;
    const portrait = speakerPortrait[speaker] ?? (n.scene === 'jieting_masu_tent' && n.kind !== 'ending' ? 'masu' : n.scene === 'jieting_wangping_camp' && n.kind !== 'ending' ? 'wangping' : '');
    const pair = n.scene === 'jieting_camp' && ['马谡', '王平'].includes(speaker);
    if (portrait && typeof window !== 'undefined' && !customElements.get('jieting-portrait')) {
        const renderer = '/jieting-camp/art/viewer/dialogue-portrait.js';
        void import(renderer).catch(() => document.documentElement.classList.add('jieting-portrait-fallback'));
    }
    const art = (id: string, active = true) => media.characters[id] ? `<jieting-portrait data-model="${esc(id)}" class="character-art ${active ? 'is-speaking' : 'is-listening'}"><img data-character="${esc(id)}" src="${esc(media.characters[id])}" alt="${id === 'masu' ? '马谡' : id === 'wangping' ? '王平' : esc(speaker)}" draggable="false"></jieting-portrait>` : '';
    const portraits = pair ? `<div class="jieting-pair">${art('wangping', speaker === '王平')}${art('masu', speaker === '马谡')}</div>` : portrait ? portraitStage(art(portrait)) : '';
    const base = `<div class="scene-image" style="background-image:url('${esc(background)}')"></div><div class="scene-shade"></div>`;
    if (n.kind === 'ending') {
        const ending = s.story.endings.find(e => e.id === n.ending)!;
        return `<main class="chapter-ending jieting-ending ${ending.success ? 'jieting-success' : 'death-ending'}"><div class="ending-background" style="background-image:url('${esc(background)}')"></div>${hud}<section class="ending-copy"><span class="ending-kicker">第二章 · ${ending.success ? '成功结局' : '失败结局'}</span><h1>${esc(ending.title)}</h1><p>${esc(ending.description)}</p><div>${ending.success ? btn('onward', '继续前行 →', 'ending-primary') : btn('retry', '回到这次抉择前 ↶', 'ending-primary')}${s.state.checkpoints.act2 ? btn('retry-deployment', '重新向马谡进言') : ''}${btn('records', '回看这一程')}</div></section><footer>${btn('menu', '返回开始页')}${btn('restart', '重玩第二章')}</footer></main>`;
    }
    if (expression && v.online) return jietingExpression(s, v, hud, background);
    const choice = !feedback && (n.kind === 'choice' || expression);
    const body = choice ? narrativeChoiceHTML(s.decision!, 'data-option') : `<section class="dialogue-box dialogue-advance" tabindex="0" data-action="next"><span class="dialogue-speaker">${esc(personName(speaker))}</span><span class="dialogue-reading"><span class="dialogue-text" id="spoken-line">${esc(feedback?.text ?? v.readingText ?? n.text)}</span></span></section><p class="dialogue-key-hint">${feedback?.followup ? '继续回答 · 空格' : '点击继续 · 空格'}</p>`;
    const axis = deploymentAxisHTML(s, v.previousBelow);
    const guidance = !v.online && (/^JT-R[1-5]-FIXED$/.test(n.id) || expression) ? aiGuidanceHTML('jieting', false) : '';
    const setback = choice && s.decisionSetback;
    const help = setback ? `<aside class="jieting-setback"><span>${esc(setback)}</span>${btn('retry-visits','回到本章开始')}</aside>` : '';
    const content = guidance || help ? body.replace('</section>', guidance + help + '</section>') : body;
    return `<main class="game-scene jieting-scene ${axis ? 'has-deployment ' : ''}${v.changedScene ? 'jieting-scene-enter' : ''}" data-phase="${choice ? 'choice' : 'dialogue'}" data-scene="${n.scene}">${base}${hud}${portraits}${axis}${content}${v.error ? `<p class="jieting-status" role="status">${esc(v.error)}</p>` : ''}</main>`;
}

// Keep a live WebGL canvas attached while the dialogue or an overlay changes.
export function paintJietingView(root: HTMLElement, html: string) {
    const template = document.createElement('template');
    template.innerHTML = html;
    const next = template.content.firstElementChild as HTMLElement;
    const scene = root.firstElementChild as HTMLElement | null;
    if (!scene?.matches('.jieting-scene') || !next.matches('.jieting-scene') || scene.dataset.scene !== next.dataset.scene) {
        root.replaceChildren(next);
        return;
    }
    const stageSelector = '.portrait-stage,.jieting-pair';
    const stage = scene.querySelector(stageSelector);
    const nextStage = next.querySelector(stageSelector);
    const actors = Array.from(stage?.querySelectorAll<HTMLElement>('jieting-portrait') ?? []);
    const nextActors = Array.from(nextStage?.querySelectorAll<HTMLElement>('jieting-portrait') ?? []);
    const reuse = stage && nextStage && stage.className === nextStage.className &&
        actors.length === nextActors.length && actors.every((actor,i) => actor.dataset.model === nextActors[i].dataset.model);
    if (reuse) actors.forEach((actor,i) => {
        for (const role of ['is-speaking','is-listening']) actor.classList.toggle(role,nextActors[i].classList.contains(role));
    });
    // The background and matching stage stay in place. Rebuild the controls around them.
    for (const child of Array.from(root.children)) if (child !== scene && !child.matches('.character-identity')) child.remove();
    for (const child of Array.from(scene.children)) {
        if (!child.matches('.scene-image,.scene-shade') && !(reuse && child === stage)) child.remove();
    }
    scene.classList.toggle('has-deployment',next.classList.contains('has-deployment'));
    scene.dataset.phase = next.dataset.phase;
    let anchor = reuse ? stage : null;
    for (const child of Array.from(next.children)) {
        if (child.matches('.scene-image,.scene-shade')) continue;
        if (reuse && child === nextStage) { anchor = null; continue; }
        scene.insertBefore(child,anchor);
    }
}
