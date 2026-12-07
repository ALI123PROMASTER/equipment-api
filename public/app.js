const state = {
  token: localStorage.getItem('accessToken') ?? '',
  user: null,
  equipment: [],
  locations: [],
  movements: [],
  users: [],
  editingEquipmentId: '',
  editingLocationId: '',
};

const $ = (id) => document.getElementById(id);

const typeLabels = {
  LAPTOP: 'Ноутбук',
  MONITOR: 'Монитор',
  PRINTER: 'Принтер',
  NETWORK: 'Сетевое',
  OTHER: 'Другое',
};

const statusLabels = {
  IN_STOCK: 'На складе',
  IN_USE: 'Используется',
  UNDER_REPAIR: 'В ремонте',
  WRITTEN_OFF: 'Списано',
};

async function api(method, path, body) {
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(payload?.error?.message ?? `Ошибка ${response.status}`);
  }

  return payload;
}

function notify(message) {
  const notice = $('notice');
  notice.textContent = message;
  notice.hidden = false;
}

async function withNotice(action, successMessage) {
  try {
    await action();
    if (successMessage) {
      notify(successMessage);
    }
  } catch (error) {
    notify(error.message);
  }
}

function isAdmin() {
  return state.user?.role === 'ADMIN';
}

function logout() {
  state.token = '';
  state.user = null;
  state.equipment = [];
  state.locations = [];
  state.movements = [];
  state.users = [];
  localStorage.removeItem('accessToken');
  $('notice').hidden = true;
  render();
}

function renderSession() {
  const box = $('session');
  box.innerHTML = '';

  if (!state.user) {
    return;
  }

  const label = document.createElement('span');
  label.textContent = `${state.user.fullName} (${state.user.role})`;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Выйти';
  button.addEventListener('click', logout);

  box.append(label, button);
}

function render() {
  const loggedIn = Boolean(state.user);

  $('login-view').hidden = loggedIn;
  $('app-view').hidden = !loggedIn;

  document.querySelectorAll('.admin-only').forEach((element) => {
    if (element.tagName === 'FORM') {
      if (!isAdmin()) {
        element.hidden = true;
      }
      return;
    }
    element.hidden = !isAdmin();
  });

  renderSession();

  if (!loggedIn) {
    return;
  }

  fillLocationOptions();
  renderEquipment();
  renderLocations();
  renderMovements();
  renderUsers();
}

function fillLocationOptions() {
  const selects = [
    $('equipment-locationId'),
    $('movement-fromLocationId'),
    $('movement-toLocationId'),
  ];

  for (const select of selects) {
    const previous = select.value;
    select.innerHTML = '';

    const emptyLabels = {
      'equipment-locationId': 'Без локации',
      'movement-fromLocationId': 'Текущая локация',
      'movement-toLocationId': 'Выберите локацию',
    };
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = emptyLabels[select.id] ?? 'Не указана';
    select.append(empty);

    for (const location of state.locations) {
      const option = document.createElement('option');
      option.value = location.id;
      option.textContent = location.name;
      select.append(option);
    }

    if ([...select.options].some((option) => option.value === previous)) {
      select.value = previous;
    }
  }

  const equipmentSelect = $('movement-equipmentId');
  const previous = equipmentSelect.value;
  equipmentSelect.innerHTML = '';

  const empty = document.createElement('option');
  empty.value = '';
  empty.textContent = 'Выберите оборудование';
  equipmentSelect.append(empty);

  for (const equipment of state.equipment) {
    const option = document.createElement('option');
    option.value = equipment.id;
    option.textContent = `${equipment.inventoryNumber} — ${equipment.name}`;
    equipmentSelect.append(option);
  }

  if ([...equipmentSelect.options].some((option) => option.value === previous)) {
    equipmentSelect.value = previous;
  }
}

function cell(value) {
  const td = document.createElement('td');
  td.textContent = value ?? '—';
  return td;
}

function actionButton(label, handler, className = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (className) {
    button.className = className;
  }
  button.addEventListener('click', handler);
  return button;
}

function renderEquipment() {
  const search = $('equipment-search').value.trim().toLowerCase();
  const status = $('equipment-status-filter').value;
  const rows = $('equipment-rows');
  rows.innerHTML = '';

  const visible = state.equipment.filter((equipment) => {
    const haystack = [
      equipment.name,
      equipment.inventoryNumber,
      equipment.serialNumber,
      equipment.model,
      equipment.manufacturer,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return (!status || equipment.status === status) && (!search || haystack.includes(search));
  });

  if (visible.length === 0) {
    const tr = document.createElement('tr');
    const td = cell('Оборудование не найдено');
    td.className = 'empty';
    td.colSpan = 7;
    tr.append(td);
    rows.append(tr);
    return;
  }

  for (const equipment of visible) {
    const tr = document.createElement('tr');
    tr.append(
      cell(equipment.inventoryNumber),
      cell(equipment.name),
      cell(typeLabels[equipment.type] ?? equipment.type),
      cell(statusLabels[equipment.status] ?? equipment.status),
      cell(equipment.location?.name),
      cell(equipment.price),
    );

    const actions = document.createElement('td');
    if (isAdmin()) {
      actions.append(
        actionButton('Изменить', () => openEquipmentForm(equipment)),
        actionButton('Удалить', () => removeEquipment(equipment), 'danger'),
      );
    } else {
      actions.textContent = '—';
    }
    tr.append(actions);
    rows.append(tr);
  }
}

function openEquipmentForm(equipment = null) {
  state.editingEquipmentId = equipment?.id ?? '';
  $('equipment-id').value = equipment?.id ?? '';
  $('equipment-inventoryNumber').value = equipment?.inventoryNumber ?? '';
  $('equipment-name').value = equipment?.name ?? '';
  $('equipment-type').value = equipment?.type ?? 'OTHER';
  $('equipment-status').value = equipment?.status ?? 'IN_STOCK';
  $('equipment-serialNumber').value = equipment?.serialNumber ?? '';
  $('equipment-model').value = equipment?.model ?? '';
  $('equipment-manufacturer').value = equipment?.manufacturer ?? '';
  $('equipment-price').value = equipment?.price ?? '';
  $('equipment-locationId').value = equipment?.locationId ?? '';
  $('equipment-form').hidden = false;
  $('equipment-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeEquipmentForm() {
  state.editingEquipmentId = '';
  $('equipment-form').reset();
  $('equipment-id').value = '';
  $('equipment-form').hidden = true;
}

async function submitEquipment(event) {
  event.preventDefault();

  const body = {
    inventoryNumber: $('equipment-inventoryNumber').value.trim(),
    name: $('equipment-name').value.trim(),
    type: $('equipment-type').value,
    status: $('equipment-status').value,
    serialNumber: $('equipment-serialNumber').value.trim(),
    model: $('equipment-model').value.trim(),
    manufacturer: $('equipment-manufacturer').value.trim(),
    price: $('equipment-price').value.trim(),
    locationId: $('equipment-locationId').value,
  };
  const editingId = state.editingEquipmentId;

  await withNotice(
    async () => {
      if (editingId) {
        await api('PATCH', `/equipment/${editingId}`, body);
      } else {
        await api('POST', '/equipment', body);
      }
      closeEquipmentForm();
      await loadEquipment();
      await loadLocations();
      fillLocationOptions();
      renderEquipment();
      renderLocations();
    },
    editingId ? 'Оборудование обновлено' : 'Оборудование добавлено',
  );
}

async function removeEquipment(equipment) {
  if (!window.confirm(`Удалить ${equipment.inventoryNumber}?`)) {
    return;
  }

  await withNotice(async () => {
    await api('DELETE', `/equipment/${equipment.id}`);
    await loadEquipment();
    await loadLocations();
    fillLocationOptions();
    renderEquipment();
    renderLocations();
  }, 'Оборудование удалено');
}

function renderLocations() {
  const rows = $('location-rows');
  rows.innerHTML = '';

  if (state.locations.length === 0) {
    const tr = document.createElement('tr');
    const td = cell('Локации не найдены');
    td.className = 'empty';
    td.colSpan = 5;
    tr.append(td);
    rows.append(tr);
    return;
  }

  for (const location of state.locations) {
    const tr = document.createElement('tr');
    tr.append(
      cell(location.name),
      cell(location.building),
      cell(location.room),
      cell(location._count?.equipment ?? 0),
    );

    const actions = document.createElement('td');
    if (isAdmin()) {
      actions.append(
        actionButton('Изменить', () => openLocationForm(location)),
        actionButton('Удалить', () => removeLocation(location), 'danger'),
      );
    } else {
      actions.textContent = '—';
    }
    tr.append(actions);
    rows.append(tr);
  }
}

function openLocationForm(location = null) {
  state.editingLocationId = location?.id ?? '';
  $('location-id').value = location?.id ?? '';
  $('location-name').value = location?.name ?? '';
  $('location-description').value = location?.description ?? '';
  $('location-building').value = location?.building ?? '';
  $('location-room').value = location?.room ?? '';
  $('location-form').hidden = false;
  $('location-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeLocationForm() {
  state.editingLocationId = '';
  $('location-form').reset();
  $('location-id').value = '';
  $('location-form').hidden = true;
}

async function submitLocation(event) {
  event.preventDefault();

  const body = {
    name: $('location-name').value.trim(),
    description: $('location-description').value.trim(),
    building: $('location-building').value.trim(),
    room: $('location-room').value.trim(),
  };
  const editingId = state.editingLocationId;

  await withNotice(
    async () => {
      if (editingId) {
        await api('PATCH', `/locations/${editingId}`, body);
      } else {
        await api('POST', '/locations', body);
      }
      closeLocationForm();
      await loadLocations();
      await loadEquipment();
      fillLocationOptions();
      renderLocations();
      renderEquipment();
    },
    editingId ? 'Локация обновлена' : 'Локация добавлена',
  );
}

async function removeLocation(location) {
  if (!window.confirm(`Удалить локацию ${location.name}?`)) {
    return;
  }

  await withNotice(async () => {
    await api('DELETE', `/locations/${location.id}`);
    await loadLocations();
    await loadEquipment();
    fillLocationOptions();
    renderLocations();
    renderEquipment();
  }, 'Локация удалена');
}

function renderMovements() {
  const rows = $('movement-rows');
  rows.innerHTML = '';

  if (state.movements.length === 0) {
    const tr = document.createElement('tr');
    const td = cell('Перемещений нет');
    td.className = 'empty';
    td.colSpan = 6;
    tr.append(td);
    rows.append(tr);
    return;
  }

  for (const movement of state.movements) {
    const tr = document.createElement('tr');
    tr.append(
      cell(movement.movedAt ? new Date(movement.movedAt).toLocaleString('ru-RU') : ''),
      cell(movement.equipment?.name),
      cell(movement.fromLocation?.name),
      cell(movement.toLocation?.name),
      cell(movement.movedBy?.email),
      cell(movement.note),
    );
    rows.append(tr);
  }
}

async function submitMovement(event) {
  event.preventDefault();

  const body = {
    equipmentId: $('movement-equipmentId').value,
    toLocationId: $('movement-toLocationId').value,
    note: $('movement-note').value.trim(),
  };
  const fromLocationId = $('movement-fromLocationId').value;

  if (fromLocationId) {
    body.fromLocationId = fromLocationId;
  }

  await withNotice(async () => {
    await api('POST', '/movements', body);
    $('movement-form').reset();
    await loadMovements();
    await loadEquipment();
    fillLocationOptions();
    renderMovements();
    renderEquipment();
  }, 'Перемещение создано');
}

function renderUsers() {
  const rows = $('user-rows');
  rows.innerHTML = '';

  if (!isAdmin()) {
    return;
  }

  if (state.users.length === 0) {
    const tr = document.createElement('tr');
    const td = cell('Пользователи не найдены');
    td.className = 'empty';
    td.colSpan = 4;
    tr.append(td);
    rows.append(tr);
    return;
  }

  for (const user of state.users) {
    const tr = document.createElement('tr');
    tr.append(
      cell(user.email),
      cell(user.fullName),
      cell(user.role),
      cell(user.createdAt ? new Date(user.createdAt).toLocaleDateString('ru-RU') : ''),
    );
    rows.append(tr);
  }
}

async function loadEquipment() {
  const payload = await api('GET', '/equipment?limit=100&include=location');
  state.equipment = payload.data;
}

async function loadLocations() {
  const payload = await api('GET', '/locations?limit=100');
  state.locations = payload.data;
}

async function loadMovements() {
  const payload = await api(
    'GET',
    '/movements?limit=100&include=equipment,fromLocation,toLocation,movedBy',
  );
  state.movements = payload.data;
}

async function loadUsers() {
  if (!isAdmin()) {
    state.users = [];
    return;
  }

  const payload = await api('GET', '/users?limit=100');
  state.users = payload.data;
}

async function refreshAll() {
  await Promise.all([loadLocations(), loadEquipment(), loadMovements(), loadUsers()]);
  fillLocationOptions();
  renderEquipment();
  renderLocations();
  renderMovements();
  renderUsers();
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((element) => {
    element.hidden = element.id !== `tab-${name}`;
  });
  document.querySelectorAll('.tabs button').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === name);
  });
}

async function handleLogin(event) {
  event.preventDefault();
  const error = $('login-error');
  error.hidden = true;

  try {
    const payload = await api('POST', '/auth/login', {
      email: $('login-email').value.trim(),
      password: $('login-password').value,
    });
    state.token = payload.data.accessToken;
    state.user = payload.data.user;
    localStorage.setItem('accessToken', state.token);
    $('login-form').reset();
    render();
    await refreshAll();
  } catch (loginError) {
    error.textContent = loginError.message;
    error.hidden = false;
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const error = $('register-error');
  error.hidden = true;

  try {
    const payload = await api('POST', '/auth/register', {
      email: $('register-email').value.trim(),
      fullName: $('register-name').value.trim(),
      password: $('register-password').value,
    });
    state.token = payload.data.accessToken;
    state.user = payload.data.user;
    localStorage.setItem('accessToken', state.token);
    $('register-form').reset();
    render();
    await refreshAll();
  } catch (registerError) {
    error.textContent = registerError.message;
    error.hidden = false;
  }
}

$('login-form').addEventListener('submit', handleLogin);
$('register-form').addEventListener('submit', handleRegister);

document.querySelectorAll('.tabs button').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.tab));
});

$('equipment-refresh').addEventListener('click', () => withNotice(refreshAll));
$('equipment-new').addEventListener('click', () => openEquipmentForm());
$('equipment-cancel').addEventListener('click', closeEquipmentForm);
$('equipment-form').addEventListener('submit', submitEquipment);
$('equipment-search').addEventListener('input', renderEquipment);
$('equipment-status-filter').addEventListener('change', renderEquipment);

$('locations-refresh').addEventListener('click', () => withNotice(refreshAll));
$('locations-new').addEventListener('click', () => openLocationForm());
$('location-cancel').addEventListener('click', closeLocationForm);
$('location-form').addEventListener('submit', submitLocation);

$('movements-refresh').addEventListener('click', () => withNotice(refreshAll));
$('movement-form').addEventListener('submit', submitMovement);

$('users-refresh').addEventListener('click', () => withNotice(refreshAll));

async function boot() {
  if (state.token) {
    try {
      const payload = await api('GET', '/auth/me');
      state.user = payload.data;
    } catch {
      state.token = '';
      localStorage.removeItem('accessToken');
    }
  }

  render();

  if (state.user) {
    await withNotice(refreshAll);
  }
}

boot();
