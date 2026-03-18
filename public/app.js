const statusPill = document.getElementById('statusPill');
const eventCount = document.getElementById('eventCount');
const lastInfo = document.getElementById('lastInfo');
const actionsHint = document.getElementById('actionsHint');

const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resumeBtn = document.getElementById('resumeBtn');
const stopBtn = document.getElementById('stopBtn');
const exportBtn = document.getElementById('exportBtn');
const closeBtn = document.getElementById('closeBtn');
const replayLastBtn = document.getElementById('replayLastBtn');
const runQueueBtn = document.getElementById('runQueueBtn');
const saveScenarioBtn = document.getElementById('saveScenarioBtn');
const openUrlBtn = document.getElementById('openUrlBtn');
const replayUrlInput = document.getElementById('replayUrl');

const urlInput = document.getElementById('urlInput');
const scenarioNameInput = document.getElementById('scenarioName');
const eventsList = document.getElementById('eventsList');
const scenariosList = document.getElementById('scenariosList');

const state = {
  status: 'Idle',
  eventCount: 0,
  events: [],
  scenarios: [],
  lastRecording: null,
};

const formatDuration = (ms) => {
  if (!ms || Number.isNaN(ms)) return '0s';
  const seconds = Math.max(0, Math.round(ms / 100) / 10);
  return `${seconds}s`;
};

const formatEvent = (event) => {
  const title = `${event.type}`;
  const detail = event.selector ? `· ${event.selector}` : '';
  const value = typeof event.value === 'string' && event.value.length
    ? `Valor: ${event.value.slice(0, 40)}`
    : '';
  const time = typeof event.t === 'number' ? `${(event.t / 1000).toFixed(2)}s` : '';
  return { title, detail, value, time };
};

const updateStatus = () => {
  statusPill.textContent = state.status;
  statusPill.classList.remove('recording', 'paused', 'replaying');

  if (state.status === 'Recording') statusPill.classList.add('recording');
  if (state.status === 'Paused') statusPill.classList.add('paused');
  if (state.status === 'Replaying') statusPill.classList.add('replaying');

  eventCount.textContent = state.eventCount ?? 0;
  actionsHint.textContent = state.status === 'Recording' ? 'Live' : 'Histórico';

  const last = state.lastRecording;
  if (!last) {
    lastInfo.querySelector('.value').textContent = '—';
  } else {
    lastInfo.querySelector('.value').textContent = `${last.eventCount} eventos · ${formatDuration(last.duration)}`;
  }
};

const updateButtons = () => {
  const isRecording = state.status === 'Recording';
  const isPaused = state.status === 'Paused';
  const isReplaying = state.status === 'Replaying';

  startBtn.disabled = isRecording || isPaused || isReplaying;
  pauseBtn.disabled = !isRecording;
  resumeBtn.disabled = !isPaused;
  stopBtn.disabled = !(isRecording || isPaused);

  exportBtn.disabled = !state.lastRecording;
  replayLastBtn.disabled = !state.lastRecording || isRecording || isPaused || isReplaying;
  runQueueBtn.disabled = state.scenarios.length === 0 || isRecording || isPaused || isReplaying;
  saveScenarioBtn.disabled = !state.lastRecording;
};

const renderEvents = () => {
  eventsList.innerHTML = '';
  if (!state.events.length) {
    const empty = document.createElement('div');
    empty.className = 'list-item';
    empty.textContent = 'Nenhuma ação capturada ainda.';
    eventsList.appendChild(empty);
    return;
  }

  [...state.events].reverse().forEach((event) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    const { title, detail, value, time } = formatEvent(event);
    item.innerHTML = `
      <div class="title">${title} <span class="meta">${detail}</span></div>
      <div class="meta">${[value, time].filter(Boolean).join(' · ')}</div>
    `;
    eventsList.appendChild(item);
  });
};

const renderScenarios = () => {
  scenariosList.innerHTML = '';
  if (!state.scenarios.length) {
    const empty = document.createElement('div');
    empty.className = 'list-item';
    empty.textContent = 'Fila vazia. Salve cenários para encadear a execução.';
    scenariosList.appendChild(empty);
    return;
  }

  state.scenarios.forEach((scenario, index) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <div class="title">${index + 1}. ${scenario.name}</div>
      <div class="meta">${scenario.eventCount} eventos · ${formatDuration(scenario.duration)}</div>
      <div class="scenario-actions">
        <button data-action="up" data-id="${scenario.id}">Subir</button>
        <button data-action="down" data-id="${scenario.id}">Descer</button>
        <button data-action="run" data-id="${scenario.id}">Executar</button>
        <button data-action="delete" data-id="${scenario.id}">Remover</button>
      </div>
    `;
    scenariosList.appendChild(item);
  });
};

const render = () => {
  updateStatus();
  updateButtons();
  renderEvents();
  renderScenarios();
};

const apiRequest = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Erro na operação');
  }
  return response;
};

const downloadRecording = async () => {
  const response = await apiRequest('/api/export/last');
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const fileName = match ? match[1] : 'recording.json';

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

const normalizeUrl = (value) => {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
};

const getReplayUrlOverride = () => {
  const value = replayUrlInput ? replayUrlInput.value.trim() : '';
  return value ? normalizeUrl(value) : '';
};

startBtn.addEventListener('click', async () => {
  await apiRequest('/api/recording/start', { method: 'POST' });
});

pauseBtn.addEventListener('click', async () => {
  await apiRequest('/api/recording/pause', { method: 'POST' });
});

resumeBtn.addEventListener('click', async () => {
  await apiRequest('/api/recording/resume', { method: 'POST' });
});

stopBtn.addEventListener('click', async () => {
  await apiRequest('/api/recording/stop', { method: 'POST' });
});

exportBtn.addEventListener('click', async () => {
  await downloadRecording();
});

closeBtn.addEventListener('click', async () => {
  await apiRequest('/api/session/close', { method: 'POST' });
});

replayLastBtn.addEventListener('click', async () => {
  const overrideUrl = getReplayUrlOverride();
  await apiRequest('/api/replay/last', {
    method: 'POST',
    body: JSON.stringify({ overrideUrl }),
  });
});

runQueueBtn.addEventListener('click', async () => {
  const overrideUrl = getReplayUrlOverride();
  await apiRequest('/api/queue/run', {
    method: 'POST',
    body: JSON.stringify({ overrideUrl }),
  });
});

saveScenarioBtn.addEventListener('click', async () => {
  const name = scenarioNameInput.value.trim();
  await apiRequest('/api/scenarios/save', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  scenarioNameInput.value = '';
});

openUrlBtn.addEventListener('click', async () => {
  const url = normalizeUrl(urlInput.value.trim());
  if (!url) return;
  await apiRequest('/api/navigate', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
});

scenariosList.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const id = button.dataset.id;
  const action = button.dataset.action;
  if (!id || !action) return;

  if (action === 'up' || action === 'down') {
    await apiRequest(`/api/scenarios/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction: action }),
    });
  }

  if (action === 'run') {
    const overrideUrl = getReplayUrlOverride();
    await apiRequest(`/api/scenarios/${id}/run`, {
      method: 'POST',
      body: JSON.stringify({ overrideUrl }),
    });
  }

  if (action === 'delete') {
    await apiRequest(`/api/scenarios/${id}`, { method: 'DELETE' });
  }
});

const ws = new WebSocket(`ws://${window.location.host}`);
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'state') {
    Object.assign(state, message.state);
    render();
    return;
  }

  if (message.type === 'event') {
    state.events = [...(state.events || []), message.event].slice(-200);
    state.eventCount = message.count;
    renderEvents();
    updateStatus();
    updateButtons();
  }
});
