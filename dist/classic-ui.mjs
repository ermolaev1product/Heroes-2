// Drawn from scratch: a single engraved icon language for map commands and resources.
const paths={
 compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z M9 15l2-5 5-2-2 5-5 2Z M12 3v2m9 7h-2m-7 9v-2m-9-7h2',
 hero:'M5 21h15M7 18l2-4-3-1 1-4 4-5 5-1 3 4v9l-3 2H7Zm4-10h.01m2 6 3-3',
 keep:'M3 20h18M5 19V7l2 2h2V5h6v4h2l2-2v12M9 19v-5h6v5M8 11h1m6 0h1',
 path:'M4 18c4 0 4-5 7-5h6M13 8l5 5-5 5M4 21h.01M6 8l3-5 3 5',
 scroll:'M6 5c1-2 4-2 5 0h7v13h-7m2-9h3m-3 3h3M6 5v12c0 3 4 4 6 2 1-1 1-2 0-3H6',
 maps:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
 tools:'M12 3v3m8 2-2 1m2 7-2-1m-6 6v-3m-8-2 2-1M4 8l2 1m6-4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
 day:'M6 3h12M6 21h12M8 3v3c0 3 2 4 4 6-2 2-4 3-4 6v3m8-18v3c0 3-2 4-4 6 2 2 4 3 4 6v3m-6-4 2-2 2 2',
 gold:'M12 4c5 0 8 2 8 4s-3 4-8 4-8-2-8-4 3-4 8-4Zm8 4v8c0 2-3 4-8 4s-8-2-8-4V8m0 4c0 2 3 4 8 4s8-2 8-4',
 wood:'M4 12l10-6 6 4v6l-10 6-6-4v-6Zm0 0 6 4 10-6m-10 6v6m3-11 4-2',
 ore:'M3 18l3-7 5-6 7 2 3 11-4 3H7l-4-3Zm3-7 8 4 4-8m-4 8-3 6',
 crystal:'M12 2l7 7-2 10-5 3-5-3L5 9l7-7Zm0 0v20M5 9h14',
 shield:'M12 3 20 6v6c0 5-4 7-8 9-4-2-8-4-8-9V6l8-3Zm0 5v8m-4-4h8',
 wand:'M4 21 17 8m-2-2 3-3 3 3-3 3-3-3ZM7 3v4m-2-2h4m10 7v4m-2-2h4',
};
export const uiGlyph=k=>'<svg class="hudGlyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
