// Compact pictograms. They inherit the keyboard shortcut's colour.
const paths = {
  gear: 'M10 2h4l.6 2.8 2.2 1.3 2.8-.9 2 3.5-2.1 2v2.6l2.1 2-2 3.5-2.8-.9-2.2 1.3L14 22h-4l-.6-2.8-2.2-1.3-2.8.9-2-3.5 2.1-2v-2.6l-2.1-2 2-3.5 2.8.9 2.2-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  close:'M5 5l14 14m0-14L5 19',
  archive:'M3 20V4h7l3 3h8v13zM7 12h10M7 16h6',
  skip:'M3 5l8 7-8 7zM12 5l8 7-8 7zM21 5v14',
  horde:'M5 15C0 12 2 2 12 2s12 10 7 13l-2 1v5H7v-5zM7 10l2 1-1 1H7zM17 10l-2 1 1 1h1zM10 21v-3m4 3v-3',
  bridge:'M2 14h20M6 4v16M18 4v16M2 9l4-4q6 10 12 0l4 4M10 10v4m4-4v4M3 20h6m6 0h6',
  crate:'M3 8h18v13H3zM2 8V4h20v4M7 9v12m10-12v12M10 12h4',
  people:'M11 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M1 20q0-6 6.5-6t6.5 6M15 5a3.5 3.5 0 0 1 0 7m2 2q6 0 6 6',
  power:'M14 2 4 14h7l-1 8 10-13h-7z',
  map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  orbit:'M12 3a9 9 0 1 0 9 9M12 3q5 0 8 5m0-5v5h-5M8 12h8m-4-4v8',
  ground:'M2 19h20M4 16l2-9h12l2 9M12 8v2m0 3v3',
  eye:'M2 12Q12-4 22 12 12 28 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  radar:'M21 10a9 9 0 1 1-7-7m3 9a5 5 0 1 1-5-5m0 5 9-9M8 16h.1',
  book:'M12 6Q8 3 2 4v15q5-1 10 2 5-3 10-2V4q-6-1-10 2v15M5 9l4 1M5 13l4 1m6-4 4-1m-4 5 4-1',
  radio:'M12 14v7m-2-10a2 2 0 1 1 4 0 2 2 0 0 1-4 0M7 6q-5 5 0 10m10-10q5 5 0 10M4 3q-7 8 0 16M20 3q7 8 0 16',
  alert:'M12 3 1 21h22zM12 9v5m0 3v.1',
  focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6m13-3a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  play:'M6 4l13 8-13 8z',
  select: 'M4 3l16 9-7 1 4 7-3 1-4-7-5 5Z',
  barricade: 'M2 7h20v7H2zM5 7V4m14 3V4M5 14v6m14-6v6M3 13l5-6m1 7 6-7m0 7 6-7',
  turret: 'M3 5h11v7H3zM14 7h7v3h-7M6 9l2-2m1 3 2-2M9 12v3m-6 6 6-6 6 6m-6-6v5',
  flare: 'M5 18l8-8 3 3-8 8zM15 8v-5m3 6 4-4m-3 7h3m-9-5-3-3M8 16l2 2',
  weld: 'M14 4a5 5 0 0 0-3 6l-8 8a2 2 0 1 0 3 3l8-8a5 5 0 0 0 6-6l-4 3-3-3 3-4z',
  supply: 'M2 6h12v10H8m-4 0H2zm12 3h4l4 4v3h-2m-4 0h-2M4 17a2.2 2.2 0 1 0 4.4 0A2.2 2.2 0 0 0 4 17m12 0a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 0 0-4.4 0',
  airstrike: 'M10 9l1-6 1-1 1 1 1 6 8 6v2l-8-3v4l2 3h-8l2-3v-4l-8 3v-2z',
  recruitSniper: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 2v5m0 10v5M2 12h5m10 0h5m-10 0h.01',
  recruitRifle: 'M3 12V9a6 6 0 0 1 12 0v3H2m3 0v2a4 4 0 0 0 8 0v-2M9 4v3M2 21l4-2m6 0 4 2m3-10v6m-3-3h6',
  grenade: 'M9 8V5h6v3m-6-3V3h8l4 4M5 14a7 7 0 1 0 14 0 7 7 0 0 0-14 0m3-3h8m-10 5h12m-8-8-1 6 1 6m4-12 1 6-1 6',
  auto: 'M4 9l4-5h9l4 5m-6-1 6 1V3M20 15l-4 5H7l-4-5m6 1-6-1v6',
  hold: 'M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10zM10 8v7m4-7v7',
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}

export function outfitDock(dock) {
  for (const button of document.querySelectorAll('[data-icon]')) {
    button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon));
    if (button.title && !button.hasAttribute('aria-label')) button.setAttribute('aria-label',button.title);
  }
  for (const button of dock.querySelectorAll('.tool-btn')) {
    const key = button.dataset.tool || button.id.split('-').pop();
    if (paths[key]) button.insertAdjacentHTML('afterbegin',icon(key));
  }
}
