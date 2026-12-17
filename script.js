const API_URL = "https://jsonplaceholder.typicode.com/todos";
const STORAGE_KEY = "figma_todo_tasks_v1";

const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const list = document.getElementById("todo-list");

const dateKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const today = new Date();
let selectedDate = dateKey(today);
let currentFilter = "all";

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.map((t) => ({ ...t, date: t.date || selectedDate }));
  } catch {
    return [];
  }
}

const isFirstVisit = localStorage.getItem(STORAGE_KEY) === null;
let tasks = loadTasks();

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

async function api(path, method = "GET", body) {
  try {
    const response = await fetch(API_URL + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (err) {
    console.warn("API недоступен, данные сохранены локально:", err);
    return null;
  }
}

// PATCH и DELETE работают только для задач, существующих на сервере (id 1–200)
function syncTask(task, method) {
  if (!task.apiId) return;
  const body = method === "PATCH" ? { title: task.text, completed: task.completed, favorite: task.favorite } : undefined;
  api(`/${task.apiId}`, method, body);
}

async function loadFromAPI() {
  const data = await api("?_limit=3");
  if (!data) return;
  tasks.push(...data.map((t) => ({
    id: `api-${t.id}`, apiId: t.id, text: t.title,
    completed: t.completed, favorite: false, date: dateKey(today),
  })));
  saveTasks();
  render();
}

function addTask(text) {
  const clean = text.trim();
  if (!clean) return;
  const task = { id: Date.now(), text: clean, completed: false, favorite: false, date: selectedDate };
  tasks.push(task);
  saveTasks();
  render();
  api("", "POST", { title: clean, completed: false, userId: 1 });
}

function toggle(task, field) {
  task[field] = !task[field];
  saveTasks();
  render();
  syncTask(task, "PATCH");
}

function deleteTask(task) {
  tasks = tasks.filter((t) => t.id !== task.id);
  saveTasks();
  render();
  syncTask(task, "DELETE");
}

function createButton(text, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.title = label;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

function updateProgress(dayTasks) {
  const done = dayTasks.filter((t) => t.completed).length;
  const percent = dayTasks.length ? Math.round((done / dayTasks.length) * 100) : 0;
  document.getElementById("task-counter").textContent = `${dayTasks.length} Tasks`;
  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.querySelector(".progress-title").textContent =
    !dayTasks.length ? "No tasks yet. Add one!" :
    percent === 100 ? "All tasks are done!" :
    percent >= 50 ? "Your tasks are almost done!" : "Keep going!";
  const ring = document.querySelector(".progress-ring");
  ring.style.border = "none";
  ring.style.background = `radial-gradient(closest-side, #5f33e1 80%, transparent 82%), conic-gradient(#fff ${percent}%, rgba(255,255,255,.25) 0)`;
}

function render() {
  const dayTasks = tasks.filter((t) => t.date === selectedDate);
  const visible = dayTasks.filter((t) => {
    if (currentFilter === "active") return !t.completed;
    if (currentFilter === "completed") return t.completed;
    if (currentFilter === "favorites") return t.favorite;
    return true;
  });

  list.innerHTML = "";
  visible.forEach((task) => {
    const item = document.createElement("li");
    item.classList.toggle("completed", task.completed);

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.addEventListener("change", () => toggle(task, "completed"));

    const text = document.createElement("span");
    text.textContent = task.text;
    text.addEventListener("click", () => toggle(task, "completed"));

    const fav = createButton(task.favorite ? "★" : "☆", "Избранное", () => toggle(task, "favorite"));
    fav.style.background = task.favorite ? "#5f33e1" : "#ede8ff";
    fav.style.color = task.favorite ? "#fff" : "#5f33e1";

    item.append(checkbox, text, fav, createButton("×", "Удалить", () => deleteTask(task)));
    list.appendChild(item);
  });

  updateProgress(dayTasks);
}

function setupCalendar() {
  const format = (d, options) => d.toLocaleDateString("en-US", options);
  document.getElementById("date-display").textContent = format(today, { month: "short", day: "numeric" });
  const pills = document.querySelectorAll(".day-pill");
  pills.forEach((pill, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i - 2);
    pill.querySelector(".month").textContent = format(date, { month: "short" });
    pill.querySelector(".day-num").textContent = date.getDate();
    pill.querySelector(".weekday").textContent = format(date, { weekday: "short" });
    pill.classList.toggle("active", i === 2);
    pill.addEventListener("click", () => {
      pills.forEach((p) => p.classList.toggle("active", p === pill));
      selectedDate = dateKey(date);
      render();
    });
  });
}

function setupFilters() {
  const tabs = document.querySelector(".filter-tabs");
  const favTab = createButton("★ Favorites", "Избранное", () => {});
  favTab.className = "filter-btn";
  favTab.dataset.filter = "favorites";
  tabs.appendChild(favTab);

  tabs.addEventListener("click", (e) => {
    const button = e.target.closest(".filter-btn");
    if (!button) return;
    currentFilter = button.dataset.filter;
    tabs.querySelectorAll(".filter-btn").forEach((b) => b.classList.toggle("active", b === button));
    render();
  });
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  addTask(input.value);
  form.reset();
  input.focus();
});

setupCalendar();
setupFilters();
render();
if (isFirstVisit) loadFromAPI();