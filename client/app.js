const API_BASE =
  window.location.protocol === "http:" || window.location.protocol === "https:"
    ? ""
    : "http://localhost:3000";

const hero = document.getElementById("hero");
const app = document.getElementById("app");
const startBtn = document.getElementById("start-btn");
const nav = document.getElementById("bottom-nav");
const tbody = document.getElementById("expense-body");
const emptyState = document.getElementById("empty-state");
const message = document.getElementById("message");
const totalValue = document.getElementById("total-value");
const totalCount = document.getElementById("total-count");
const monthSelect = document.getElementById("month-select");
const monthValue = document.getElementById("month-value");
const monthCount = document.getElementById("month-count");

let expensesCache = [];

function formatAmount(amount) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Display-only formatting: stored date/time stay YYYY-MM-DD / HH:MM:SS.
function formatDate(date) {
  const [year, month, day] = String(date).split("-").map(Number);
  if (!year || !month || !day) return String(date || "");
  return `${monthNames[month - 1]} ${String(day).padStart(2, "0")}, ${year}`;
}

function formatTime(time) {
  const [hourRaw, minute = "00", second = "00"] = String(time).split(":");
  let hour = Number(hourRaw);
  if (Number.isNaN(hour)) return String(time || "");
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")} ${suffix}`;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
  message.classList.remove("hidden");
}

function hideMessage() {
  message.classList.add("hidden");
}

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

function validate(description, amountRaw) {
  const cleanDescription = String(description || "").trim();
  if (!cleanDescription) return "Description is required.";
  if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleanDescription)) {
    return "Description cannot be only a number.";
  }
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Amount must be a positive number.";
  }
  return null;
}

function renderExpenses(expenses) {
  expensesCache = expenses;
  tbody.replaceChildren();

  for (const expense of expenses) {
    const tr = document.createElement("tr");

    const idCell = document.createElement("td");
    idCell.textContent = expense.id;

    const descriptionCell = document.createElement("td");
    descriptionCell.textContent = expense.description;

    const amountCell = document.createElement("td");
    amountCell.className = "num amount";
    amountCell.textContent = formatAmount(expense.amount);

    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(expense.date);

    const timeCell = document.createElement("td");
    timeCell.textContent = formatTime(expense.time);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      document.getElementById("update-id").value = expense.id;
      document.getElementById("update-description").value = expense.description;
      document.getElementById("update-amount").value = expense.amount;
      showPanel("update-form");
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-row";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      document.getElementById("delete-id").value = expense.id;
      showPanel("delete-form");
    });

    actions.append(editBtn, deleteBtn);
    actionsCell.appendChild(actions);

    tr.append(idCell, descriptionCell, amountCell, dateCell, timeCell, actionsCell);
    tbody.appendChild(tr);
  }

  emptyState.classList.toggle("hidden", expenses.length > 0);
}

async function loadSummary() {
  const summary = await api("/api/summary");
  totalValue.textContent = formatAmount(summary.total);
  totalCount.textContent =
    summary.count === 1 ? "1 expense" : `${summary.count} expenses`;

  if (monthSelect.value) {
    const monthly = await api(`/api/summary?month=${monthSelect.value}`);
    monthValue.textContent = formatAmount(monthly.total);
    monthCount.textContent =
      monthly.count === 1 ? "1 expense this month" : `${monthly.count} expenses this month`;
  }
}

async function loadExpenses() {
  const expenses = await api("/api/expenses");
  renderExpenses(expenses);
  await loadSummary();
}

const panels = ["list-panel", "add-form", "update-form", "delete-form"];

function showPanel(targetId) {
  for (const panelId of panels) {
    document.getElementById(panelId).classList.toggle("hidden", panelId !== targetId);
  }
  nav.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.target === targetId);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

nav.querySelectorAll("button").forEach((button) => {
  button.addEventListener("click", () => {
    hideMessage();
    showPanel(button.dataset.target);
  });
});

startBtn.addEventListener("click", async () => {
  hero.classList.add("hidden");
  app.classList.remove("hidden");
  nav.classList.remove("hidden");
  showPanel("list-panel");
  try {
    await loadExpenses();
  } catch (error) {
    showMessage(`Could not load expenses: ${error.message}`, true);
  }
});

monthSelect.addEventListener("change", async () => {
  if (!monthSelect.value) {
    monthValue.textContent = "—";
    monthCount.textContent = "Pick a month to see its total";
    return;
  }
  try {
    await loadSummary();
  } catch (error) {
    showMessage(error.message, true);
  }
});

document.getElementById("add-expense-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const description = document.getElementById("add-description").value;
  const amount = document.getElementById("add-amount").value;
  const problem = validate(description, amount);
  if (problem) return showMessage(problem, true);

  try {
    const created = await api("/api/expenses", {
      method: "POST",
      body: JSON.stringify({ description: description.trim(), amount: Number(amount) }),
    });
    event.target.reset();
    await loadExpenses();
    showPanel("list-panel");
    showMessage(`Added "${created.description}" (${formatAmount(created.amount)}).`);
  } catch (error) {
    showMessage(error.message, true);
  }
});

document.getElementById("update-expense-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = Number(document.getElementById("update-id").value);
  const description = document.getElementById("update-description").value;
  const amount = document.getElementById("update-amount").value;
  if (!Number.isInteger(id) || id <= 0) return showMessage("Enter a valid expense ID.", true);
  const problem = validate(description, amount);
  if (problem) return showMessage(problem, true);

  try {
    const updated = await api(`/api/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ description: description.trim(), amount: Number(amount) }),
    });
    await loadExpenses();
    showPanel("list-panel");
    showMessage(`Updated expense #${updated.id} to "${updated.description}" (${formatAmount(updated.amount)}).`);
  } catch (error) {
    showMessage(error.message, true);
  }
});

document.getElementById("delete-expense-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = Number(document.getElementById("delete-id").value);
  if (!Number.isInteger(id) || id <= 0) return showMessage("Enter a valid expense ID.", true);

  const target = expensesCache.find((expense) => expense.id === id);
  const label = target ? `"${target.description}" (${formatAmount(target.amount)})` : `expense #${id}`;
  if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

  try {
    const removed = await api(`/api/expenses/${id}`, { method: "DELETE" });
    event.target.reset();
    await loadExpenses();
    showPanel("list-panel");
    showMessage(`Deleted "${removed.description}".`);
  } catch (error) {
    showMessage(error.message, true);
  }
});
