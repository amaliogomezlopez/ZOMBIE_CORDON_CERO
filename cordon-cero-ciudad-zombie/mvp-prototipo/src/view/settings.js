import { DIFFICULTIES, difficultyId } from '../sim/difficulty.js';

const byId = id => document.getElementById(id);
const preferences = {
  'show-labels': false,
  'show-radio': false,
  'show-tags': false,
};

function read(key) {
  try { return localStorage.getItem('cordon_cero_' + key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem('cordon_cero_' + key, value); } catch { /* Archivo local sin almacenamiento. */ }
}

export function initialDifficulty() {
  return difficultyId(read('difficulty'));
}

export function rememberDifficulty(id){
  save('difficulty',difficultyId(id));
}

function modes(container, onSelect) {
  for (const [id, mode] of Object.entries(DIFFICULTIES)) {
    const button = document.createElement('button');
    button.dataset.mode = id;
    button.title = mode.hint;
    button.innerHTML = '<i aria-hidden="true"></i>' + mode.name;
    button.onclick = () => onSelect(id);
    container.append(button);
  }
  return id => {
    for (const b of container.children) b.setAttribute('aria-pressed',String(b.dataset.mode === id));
  };
}

export function bindSettings(current, actions) {
  const panel = byId('settings');
  const apply = byId('apply-settings');
  const maps = panel.querySelectorAll('[data-map]');
  let draft, newMap;
  const showHome = modes(byId('home-modes'), select);
  const showDraft = modes(byId('settings-modes'), id => { draft = id; refresh(); });

  function select(id) {
    rememberDifficulty(id);
    actions.difficulty(id);
    showHome(id);
    byId('mode-hint').textContent = DIFFICULTIES[id].hint;
  }

  function refresh() {
    showDraft(draft);
    byId('settings-hint').textContent = DIFFICULTIES[draft].hint;
    const restart = current().phase !== 'prep' && draft !== current().difficulty;
    for (const b of maps) b.setAttribute('aria-pressed',String(newMap === b.dataset.map));
    byId('settings-warning').textContent = newMap ? 'Se perderá el progreso de esta partida.' :
      restart ? 'El cambio de dificultad reinicia la oleada actual.' : '';
    apply.textContent = newMap ? 'Iniciar nueva partida' : restart ? 'Reiniciar oleada' : 'Guardar ajustes';
  }

  function open() {
    draft = current().difficulty;
    newMap = null;
    byId('settings-map').hidden = !current().started || !!current().op;
    const leave=byId('back-home');
    leave.hidden=!current().started;
    leave.textContent='Abandonar partida';
    leave.onclick=()=>{
      if(leave.textContent==='Volver al menú y perder esta partida')window.location.reload();
      else leave.textContent='Volver al menú y perder esta partida';
    };
    for (const key of Object.keys(preferences)) byId(key).checked = preferences[key];
    refresh();
    actions.pause(panel);
    panel.showModal();
  }

  function display() {
    for (const [key,value] of Object.entries(preferences)) document.body.classList.toggle(key,value);
    byId('radio-toggle').setAttribute('aria-expanded',String(preferences['show-radio']));
  }
  for (const key of Object.keys(preferences)) preferences[key] = read(key) === 'true';
  display();
  showHome(current().difficulty);
  byId('mode-hint').textContent = DIFFICULTIES[current().difficulty].hint;
  byId('radio-toggle').onclick = () => {
    preferences['show-radio'] = !preferences['show-radio'];
    display();
  };
  byId('btn-settings').onclick = byId('btn-settings-home').onclick = open;
  byId('close-settings').onclick = () => panel.close();
  for (const b of maps) b.onclick = () => {
    newMap = newMap === b.dataset.map ? null : b.dataset.map;
    refresh();
  };
  apply.onclick = () => {
    for (const key of Object.keys(preferences)) {
      preferences[key] = byId(key).checked;
      save(key,preferences[key]);
    }
    display();
    panel.close();
    if (newMap) {
      rememberDifficulty(draft);
      actions.map(newMap,draft);
    } else select(draft);
  };
}
