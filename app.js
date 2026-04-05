// ---------- 定数 ----------
const STORAGE_KEY = 'todo-tasks';

const PRIORITY_CYCLE  = [null, 'high', 'medium', 'low'];
const PRIORITY_LABELS = { high: '高', medium: '中', low: '低' };

const SORT_DEFAULTS = { registration: 'desc', status: 'asc', deadline: 'asc' };
const SORT_LABELS   = {
  none:         'ソート無し',
  registration: '登録順',
  status:       '状態順',
  deadline:     '締切日順',
};

// ---------- 状態 ----------
let tasks            = [];
let sortMode         = 'registration';
let sortDir          = 'desc';
let hideDone         = false;
let selectedPriority = null;

// ---------- DOM ----------
const input           = document.getElementById('task-input');
const deadlineInput   = document.getElementById('deadline-input');
const addBtn          = document.getElementById('add-btn');
const taskList        = document.getElementById('task-list');
const statTotal       = document.getElementById('stat-total');
const statDone        = document.getElementById('stat-done');
const statUndone      = document.getElementById('stat-undone');
const toggleDoneBtn   = document.getElementById('toggle-done-btn');
const sortBtnEls      = document.querySelectorAll('.sort-btn');
const priSelBtns      = document.querySelectorAll('.pri-sel-btn');

// ---------- localStorage ----------
function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
function loadTasks() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

// ---------- フォーマット ----------
function formatDateTime(ts) {
  const d = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${pad(d.getMinutes())}`;
}

function getDeadlineClass(str) {
  if (!str) return '';
  const today = new Date(); today.setHours(0,0,0,0);
  const dl    = new Date(str + 'T00:00:00');
  const diff  = (dl - today) / 86400000;
  if (diff < 0)   return 'deadline-past';
  if (diff === 0) return 'deadline-today';
  if (diff <= 3)  return 'deadline-soon';
  return '';
}

// ---------- 件数 ----------
function updateStats() {
  const total  = tasks.length;
  const done   = tasks.filter(t => t.done).length;
  statTotal.textContent  = `全 ${total}件`;
  statDone.textContent   = `完了 ${done}件`;
  statUndone.textContent = `未完了 ${total - done}件`;
}

// ---------- ソート ----------
function getSortedTasks() {
  if (sortMode === 'none') return [...tasks];
  const copy = [...tasks];
  const mul  = sortDir === 'asc' ? 1 : -1;
  copy.sort((a, b) => {
    switch (sortMode) {
      case 'registration':
        return mul * (a.createdAt - b.createdAt);
      case 'status': {
        const diff = (a.done ? 1 : 0) - (b.done ? 1 : 0);
        return mul * diff || b.createdAt - a.createdAt;
      }
      case 'deadline': {
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;   // 締切なしは末尾
        if (!b.deadline) return -1;
        return mul * a.deadline.localeCompare(b.deadline);
      }
      default: return 0;
    }
  });
  return copy;
}

function updateSortButtons() {
  sortBtnEls.forEach(btn => {
    const mode     = btn.dataset.mode;
    const isActive = sortMode === mode;
    btn.classList.toggle('active', isActive);
    const arrow = (isActive && mode !== 'none')
      ? (sortDir === 'asc' ? ' ↑' : ' ↓')
      : '';
    btn.textContent = SORT_LABELS[mode] + arrow;
  });
}

function handleSortClick(mode) {
  if (mode === 'none') {
    sortMode = 'none';
    sortDir  = null;
  } else if (sortMode === mode) {
    sortDir = sortDir === 'asc' ? 'desc' : 'asc'; // 同じボタン→昇降切替
  } else {
    sortMode = mode;
    sortDir  = SORT_DEFAULTS[mode];
  }
  updateSortButtons();
  render();
}

sortBtnEls.forEach(btn =>
  btn.addEventListener('click', () => handleSortClick(btn.dataset.mode))
);

// ---------- 優先度セレクター（入力欄） ----------
function setSelectedPriority(p) {
  selectedPriority = p;
  priSelBtns.forEach(btn => {
    btn.className = 'pri-sel-btn';
    if (btn.dataset.priority === p) btn.classList.add(`active-${p}`);
  });
}

priSelBtns.forEach(btn =>
  btn.addEventListener('click', () => {
    const p = btn.dataset.priority;
    setSelectedPriority(selectedPriority === p ? null : p);
  })
);

// ---------- レンダリング ----------
function render() {
  taskList.innerHTML = '';
  getSortedTasks().forEach(task => taskList.appendChild(createItem(task)));
  updateStats();
}

// ---------- 優先度バッジ（タスク内） ----------
function createPriorityBadge(task) {
  const badge = document.createElement('button');
  badge.title = '優先度（クリックで変更）';

  const refresh = () => {
    badge.className = `priority-badge priority-${task.priority || 'none'}`;
    badge.textContent = task.priority ? PRIORITY_LABELS[task.priority] : '－';
  };
  refresh();

  badge.addEventListener('click', e => {
    e.stopPropagation();
    const idx = PRIORITY_CYCLE.indexOf(task.priority);
    task.priority = PRIORITY_CYCLE[(idx + 1) % PRIORITY_CYCLE.length];
    refresh();
    saveTasks();
  });

  return badge;
}

// ---------- タスク完了切替（共通処理） ----------
function applyToggle(task, li, checkbox) {
  task.done = checkbox.checked;
  li.classList.toggle('done', task.done);
  saveTasks();
  updateStats();
  if (sortMode === 'status') render();
}

// ---------- タスク DOM生成 ----------
function createItem(task) {
  const li = document.createElement('li');
  li.className = 'task-item' + (task.done ? ' done' : '');

  // ── メイン行 ──
  const mainRow = document.createElement('div');
  mainRow.className = 'task-main';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.done;
  checkbox.addEventListener('change', () => applyToggle(task, li, checkbox));

  const priorityBadge = createPriorityBadge(task);

  const label = document.createElement('span');
  label.className = 'task-label';
  label.textContent = task.text;

  const editBtn = document.createElement('button');
  editBtn.className = 'edit-btn';
  editBtn.title = '編集';
  editBtn.textContent = '✏';
  editBtn.onclick = () => startEdit(li, task, label, editBtn);

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  deleteBtn.title = '削除';
  deleteBtn.textContent = '×';
  deleteBtn.addEventListener('click', e => {
    e.stopPropagation();
    tasks = tasks.filter(t => t.id !== task.id);
    saveTasks();
    render();
  });

  mainRow.append(checkbox, priorityBadge, label, editBtn, deleteBtn);


  // ── メタ行（登録日時・締切日） ──
  const metaRow = document.createElement('div');
  metaRow.className = 'task-meta';

  const createdSpan = document.createElement('span');
  createdSpan.className = 'meta-created';
  createdSpan.textContent = `登録: ${formatDateTime(task.createdAt)}`;

  const deadlineWrap = document.createElement('span');
  deadlineWrap.className = ['meta-deadline', getDeadlineClass(task.deadline)].filter(Boolean).join(' ');

  const deadlineField = document.createElement('input');
  deadlineField.type = 'date';
  deadlineField.className = 'deadline-field';
  deadlineField.value = task.deadline || '';
  deadlineField.addEventListener('click', e => e.stopPropagation());
  deadlineField.addEventListener('change', () => {
    task.deadline = deadlineField.value || null;
    deadlineWrap.className = ['meta-deadline', getDeadlineClass(task.deadline)].filter(Boolean).join(' ');
    saveTasks();
    if (sortMode === 'deadline') render();
  });

  deadlineWrap.append(document.createTextNode('締切: '), deadlineField);
  metaRow.append(createdSpan, deadlineWrap);

  li.append(mainRow, metaRow);
  return li;
}

// ---------- インライン編集 ----------
function startEdit(li, task, label, editBtn) {
  if (li.classList.contains('editing')) return;
  li.classList.add('editing');

  const editInput = document.createElement('input');
  editInput.type = 'text';
  editInput.className = 'edit-input';
  editInput.value = task.text;
  label.replaceWith(editInput);
  editInput.focus();
  editInput.select();
  editBtn.textContent = '✓';
  editBtn.title = '保存 (Enter)';

  function save() {
    const newText = editInput.value.trim();
    if (newText) task.text = newText;
    label.textContent = task.text;
    editInput.replaceWith(label);
    editBtn.textContent = '✏';
    editBtn.title = '編集';
    li.classList.remove('editing');
    editBtn.onclick = () => startEdit(li, task, label, editBtn);
    saveTasks();
  }

  function cancel() {
    editInput.replaceWith(label);
    editBtn.textContent = '✏';
    editBtn.title = '編集';
    li.classList.remove('editing');
    editBtn.onclick = () => startEdit(li, task, label, editBtn);
  }

  editBtn.onclick = save;
  editInput.addEventListener('click',  e => e.stopPropagation());
  editInput.addEventListener('keydown', e => {
    if (e.key === 'Enter')  save();
    if (e.key === 'Escape') cancel();
  });
}

// ---------- タスク追加 ----------
function addTask() {
  const text = input.value.trim();
  if (!text) return;

  tasks.push({
    id:        Date.now(),
    text,
    done:      false,
    createdAt: Date.now(),
    deadline:  deadlineInput.value || null,
    priority:  selectedPriority,
  });

  saveTasks();
  render();

  input.value = '';
  deadlineInput.value = '';
  setSelectedPriority(null);
  input.focus();
}

// ---------- 完了タスク表示切替 ----------
toggleDoneBtn.addEventListener('click', () => {
  hideDone = !hideDone;
  taskList.classList.toggle('hide-done', hideDone);
  toggleDoneBtn.textContent = hideDone ? '完了を表示' : '完了を非表示';
});

// ---------- 入力イベント ----------
addBtn.addEventListener('click', addTask);
input.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });

// ---------- 初期化 ----------
tasks = loadTasks();
updateSortButtons();
render();
