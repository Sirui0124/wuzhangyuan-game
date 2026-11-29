/** Player preference shared by chapters; independent of story progress/content versions. */
export const playbackRates = [1, 1.25, 1.5, 2] as const;
const films = { rates: playbackRates as readonly number[], key: 'wuzhang-playback-rate-v1', initial: 1.25, selected: undefined as number | undefined };
const prologue = { ...films, key: 'wuzhang-prologue-rate-v1' };

export function playbackPreference(filmKey?: string) {
    return filmKey === 'chapter-preview:prologue' ? prologue : films;
}

export function savePlaybackRate(rate: number, filmKey?: string): void {
    const pref = playbackPreference(filmKey);
    if (!pref.rates.includes(rate)) return;
    pref.selected = rate;
    try { localStorage.setItem(pref.key, String(rate)); } catch { /* Retain this session's choice. */ }
}

export function preferredPlaybackRate(legacyRate?: unknown, filmKey?: string): number {
    const pref = playbackPreference(filmKey);
    try {
        const saved = localStorage.getItem(pref.key);
        if (saved !== null && pref.rates.includes(Number(saved))) { pref.selected = Number(saved); return pref.selected; }
    } catch { /* Playback remains available without persistent storage. */ }
    // Old shared playback records predate the independent prologue setting.
    if (pref === films && pref.selected === undefined && typeof legacyRate === 'number') savePlaybackRate(legacyRate, filmKey);
    return pref.selected ?? pref.initial;
}
