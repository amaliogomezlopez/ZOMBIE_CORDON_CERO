// Compact pictograms. They inherit the keyboard shortcut's colour.
const paths = {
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
export function outfitDock(dock) {
  for (const button of dock.querySelectorAll('.tool-btn')) {
    const key = button.dataset.tool || button.id.split('-').pop();
    if (!paths[key]) continue;
    button.insertAdjacentHTML('afterbegin',
      `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`);
  }
}
