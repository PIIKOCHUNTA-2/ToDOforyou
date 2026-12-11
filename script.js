// ToDoの追加・完了・削除と、カレンダー表示を管理します。
// データは従来と同じlocalStorageのキーに保存し、既存のToDoも引き継ぎます。
const STORAGE_KEY = 'class-todo-items-v1';
const locale = navigator.languages?.[0] || navigator.language || 'ja-JP';

const form = document.getElementById('todo-form');
const input = document.getElementById('todo-input');
const dateInput = document.getElementById('todo-date');
const list = document.getElementById('todo-list');
const emptyMessage = document.getElementById('empty-message');
const calendarWeekdays = document.getElementById('calendar-weekdays');
const calendarDays = document.getElementById('calendar-days');
const monthLabel = document.getElementById('month-label');
const selectedDateLabel = document.getElementById('selected-date-label');
const selectedDateCount = document.getElementById('selected-date-count');
const headerDate = document.getElementById('header-date');
const totalCount = document.getElementById('total-count');
const remainingCount = document.getElementById('remaining-count');
const completedCount = document.getElementById('completed-count');
const visibleCount = document.getElementById('visible-count');
const todayButton = document.getElementById('today-button');
const previousMonthButton = document.getElementById('prev-month');
const nextMonthButton = document.getElementById('next-month');
const filterAllButton = document.getElementById('filter-all');
const filterDateButton = document.getElementById('filter-date');

const today = startOfDay(new Date());
let selectedDate = toDateKey(today);
let currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let activeFilter = 'all';
let todos = loadTodos();

// 日付・曜日・月名にはブラウザの言語設定を使います。
const monthFormatter = new Intl.DateTimeFormat(locale, {
  year: 'numeric',
  month: 'long'
});
const fullDateFormatter = new Intl.DateTimeFormat(locale, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});
const shortDateFormatter = new Intl.DateTimeFormat(locale, {
  year: 'numeric',
  month: 'short',
  day: 'numeric'
});
const weekdayFormatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });

renderAll();

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }

  const taskDate = isValidDateKey(dateInput.value) ? dateInput.value : '';
  todos.push({
    id: createId(),
    text,
    completed: false,
    date: taskDate
  });

  input.value = '';
  selectedDate = taskDate || selectedDate;
  if (taskDate) {
    currentMonth = monthStart(parseDateKey(taskDate));
  }
  saveAndRender();
  input.focus();
});

previousMonthButton.addEventListener('click', () => {
  currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
  renderCalendar();
});

nextMonthButton.addEventListener('click', () => {
  currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
  renderCalendar();
});

todayButton.addEventListener('click', () => {
  selectedDate = toDateKey(today);
  currentMonth = monthStart(today);
  dateInput.value = selectedDate;
  renderAll();
});

filterAllButton.addEventListener('click', () => {
  activeFilter = 'all';
  renderTasks();
});

filterDateButton.addEventListener('click', () => {
  activeFilter = 'date';
  renderTasks();
});

function loadTodos() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];

    return stored
      .filter((item) => item && typeof item === 'object' && typeof item.text === 'string')
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : createId(),
        text: item.text,
        completed: Boolean(item.completed),
        // 日付のない従来データは、そのまま日付未設定として扱います。
        date: isValidDateKey(item.date) ? item.date : ''
      }));
  } catch (error) {
    console.warn('ToDoデータを読み込めませんでした。', error);
    return [];
  }
}

function saveAndRender() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch (error) {
    console.error('ToDoデータを保存できませんでした。', error);
  }
  renderAll();
}

function renderAll() {
  headerDate.textContent = fullDateFormatter.format(today);
  dateInput.value = selectedDate;
  renderCalendar();
  renderStats();
  renderTasks();
}

function renderStats() {
  const completed = todos.filter((todo) => todo.completed).length;
  totalCount.textContent = String(todos.length);
  remainingCount.textContent = String(todos.length - completed);
  completedCount.textContent = String(completed);
}

function renderCalendar() {
  monthLabel.textContent = monthFormatter.format(currentMonth);
  selectedDateLabel.textContent = fullDateFormatter.format(parseDateKey(selectedDate));

  renderWeekdayHeadings();
  calendarDays.replaceChildren();

  const firstDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const firstWeekday = getFirstDayOfWeek();
  const offset = (firstDay.getDay() - firstWeekday + 7) % 7;
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - offset);
  const taskCounts = countTasksByDate();

  // 6週分を表示し、月末・月初も前後の月の日付として確認できるようにします。
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    const dateKey = toDateKey(date);
    const count = taskCounts.get(dateKey) || 0;
    const dayButton = document.createElement('button');
    dayButton.type = 'button';
    dayButton.className = 'calendar-day';
    dayButton.setAttribute('aria-label', `${fullDateFormatter.format(date)}、予定${count}件`);
    dayButton.setAttribute('aria-pressed', String(dateKey === selectedDate));

    if (date.getMonth() !== currentMonth.getMonth()) {
      dayButton.classList.add('is-outside');
    }
    if (dateKey === toDateKey(today)) {
      dayButton.classList.add('is-today');
    }
    if (dateKey === selectedDate) {
      dayButton.classList.add('is-selected');
    }

    const dayNumber = document.createElement('span');
    dayNumber.className = 'calendar-day-number';
    dayNumber.textContent = new Intl.NumberFormat(locale, { useGrouping: false }).format(date.getDate());
    dayButton.append(dayNumber);

    if (count > 0) {
      const indicator = document.createElement('span');
      indicator.className = 'day-task-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      dayButton.append(indicator);
    }

    dayButton.addEventListener('click', () => {
      selectedDate = dateKey;
      dateInput.value = selectedDate;
      activeFilter = 'date';
      renderAll();
    });

    calendarDays.append(dayButton);
  }

  const selectedCount = taskCounts.get(selectedDate) || 0;
  selectedDateCount.textContent = `${selectedCount}件の予定があります`;
}

function renderWeekdayHeadings() {
  calendarWeekdays.replaceChildren();
  const firstDay = getFirstDayOfWeek();

  for (let offset = 0; offset < 7; offset += 1) {
    const weekdayDate = new Date(2024, 0, 7 + ((firstDay - 0 + offset) % 7));
    const heading = document.createElement('span');
    heading.className = 'calendar-weekday';
    heading.textContent = weekdayFormatter.format(weekdayDate);
    calendarWeekdays.append(heading);
  }
}

function renderTasks() {
  list.replaceChildren();

  const visibleTodos = activeFilter === 'date'
    ? todos.filter((todo) => todo.date === selectedDate)
    : todos;

  visibleCount.textContent = `${visibleTodos.length}${getTaskCountLabel(visibleTodos.length)}`;
  filterAllButton.classList.toggle('is-active', activeFilter === 'all');
  filterDateButton.classList.toggle('is-active', activeFilter === 'date');
  filterAllButton.setAttribute('aria-pressed', String(activeFilter === 'all'));
  filterDateButton.setAttribute('aria-pressed', String(activeFilter === 'date'));

  for (const todo of visibleTodos) {
    const item = document.createElement('li');
    item.className = `todo-item${todo.completed ? ' completed' : ''}`;

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'todo-check';
    check.checked = Boolean(todo.completed);
    check.setAttribute('aria-label', `${todo.text}を完了にする`);
    check.addEventListener('change', () => {
      todo.completed = check.checked;
      saveAndRender();
    });

    const content = document.createElement('div');
    content.className = 'todo-content';

    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = todo.text;
    content.append(text);

    const dateLabel = document.createElement('span');
    dateLabel.className = 'todo-date-label';
    dateLabel.textContent = todo.date
      ? shortDateFormatter.format(parseDateKey(todo.date))
      : '日付未設定';
    content.append(dateLabel);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-button';
    deleteButton.textContent = '削除';
    deleteButton.setAttribute('aria-label', `${todo.text}を削除`);
    deleteButton.addEventListener('click', () => {
      todos = todos.filter((itemToKeep) => itemToKeep.id !== todo.id);
      saveAndRender();
    });

    item.append(check, content, deleteButton);
    list.append(item);
  }

  emptyMessage.hidden = visibleTodos.length > 0;
  if (activeFilter === 'date') {
    emptyMessage.querySelector('.empty-description').textContent = 'この日付の予定はありません。上のフォームから追加できます。';
  } else {
    emptyMessage.querySelector('.empty-description').textContent = '上のフォームから予定を追加できます。';
  }
}

function countTasksByDate() {
  const counts = new Map();
  for (const todo of todos) {
    if (!todo.date) continue;
    counts.set(todo.date, (counts.get(todo.date) || 0) + 1);
  }
  return counts;
}

function getFirstDayOfWeek() {
  // Intl.Localeの週情報が使えるブラウザでは、地域ごとの週の始まりを採用します。
  try {
    const localeInfo = new Intl.Locale(locale);
    if (typeof localeInfo.getWeekInfo === 'function') {
      return localeInfo.getWeekInfo().firstDay % 7;
    }
    if (localeInfo.weekInfo && Number.isInteger(localeInfo.weekInfo.firstDay)) {
      return localeInfo.weekInfo.firstDay % 7;
    }
  } catch (error) {
    // 古いブラウザでは下の既定値を使用します。
  }
  return 1; // 週情報を取得できない場合は月曜日始まり
}

function getTaskCountLabel() {
  return '件';
}

function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `todo-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseDateKey(value);
  return Number.isFinite(date.getTime()) && toDateKey(date) === value;
}
