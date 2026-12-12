const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const expensesFile = path.join(__dirname, "expenses.json");
const clientDir = path.join(__dirname, "client");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function readExpenses() {
  if (!fs.existsSync(expensesFile)) return [];
  const raw = fs.readFileSync(expensesFile, "utf8");
  if (!raw.trim()) return [];
  const data = JSON.parse(raw);
  return Array.isArray(data) ? data : [];
}

function writeExpenses(expenses) {
  fs.writeFileSync(expensesFile, JSON.stringify(expenses, null, 2) + "\n");
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function validateExpense(input, { partial = false } = {}) {
  const result = {};

  if (!partial || input.description !== undefined) {
    const description =
      typeof input.description === "string" ? input.description.trim() : "";
    if (!description) return { error: "Description is required" };
    // Same rule as the CLI: a purely numeric description is invalid.
    if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(description)) {
      return { error: "Description cannot be only a number" };
    }
    result.description = description;
  }

  if (!partial || input.amount !== undefined) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { error: "Amount must be a positive number" };
    }
    result.amount = amount;
  }

  if (partial && result.description === undefined && result.amount === undefined) {
    return { error: "Nothing to update: send description and/or amount" };
  }

  return { value: result };
}

function summarize(expenses) {
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  return { total: Math.round(total * 100) / 100, count: expenses.length };
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api","expenses",":id"?]

  // GET /api/summary  and  GET /api/summary?month=1..12
  if (parts[1] === "summary" && parts.length === 2) {
    if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
    const expenses = readExpenses();
    const monthParam = url.searchParams.get("month");
    if (monthParam === null) {
      return sendJson(res, 200, summarize(expenses));
    }
    const month = Number(monthParam);
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return sendJson(res, 400, { error: "Month must be a number between 1 and 12" });
    }
    // Same month filter as the CLI: Number(date.slice(5, 7)) === month
    const byMonth = expenses.filter(
      (e) => Number(String(e.date).slice(5, 7)) === month
    );
    return sendJson(res, 200, { month, ...summarize(byMonth) });
  }

  if (parts[1] !== "expenses" || parts.length > 3) {
    return sendJson(res, 404, { error: "Not found" });
  }

  if (parts.length === 2) {
    if (req.method === "GET") {
      return sendJson(res, 200, readExpenses());
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      const { value, error } = validateExpense(body);
      if (error) return sendJson(res, 400, { error });

      const expenses = readExpenses();
      const id = expenses.reduce((max, e) => Math.max(max, e.id || 0), 0) + 1;
      const dateTime = new Date().toISOString();
      const expense = {
        id,
        description: value.description,
        amount: value.amount,
        date: dateTime.slice(0, 10),
        time: dateTime.slice(11, 19),
      };
      expenses.push(expense);
      writeExpenses(expenses);
      return sendJson(res, 201, expense);
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  // /api/expenses/:id
  const id = Number(parts[2]);
  if (!Number.isInteger(id) || id <= 0) {
    return sendJson(res, 400, { error: "Invalid id" });
  }

  if (req.method === "PATCH" || req.method === "PUT") {
    const body = await readBody(req);
    const { value, error } = validateExpense(body, { partial: true });
    if (error) return sendJson(res, 400, { error });

    const expenses = readExpenses();
    const expense = expenses.find((e) => e.id === id);
    if (!expense) return sendJson(res, 404, { error: "Expense not found" });

    // Update never refreshes date/time: creation moment stays fixed.
    if (value.description !== undefined) expense.description = value.description;
    if (value.amount !== undefined) expense.amount = value.amount;
    writeExpenses(expenses);
    return sendJson(res, 200, expense);
  }

  if (req.method === "DELETE") {
    const expenses = readExpenses();
    const index = expenses.findIndex((e) => e.id === id);
    if (index === -1) return sendJson(res, 404, { error: "Expense not found" });
    const [removed] = expenses.splice(index, 1);
    writeExpenses(expenses);
    return sendJson(res, 200, removed);
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}

function serveStatic(req, res, url) {
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(clientDir, requested));
  if (!filePath.startsWith(clientDir)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
    } else if (req.method === "GET") {
      serveStatic(req, res, url);
    } else {
      sendJson(res, 405, { error: "Method not allowed" });
    }
  } catch (error) {
    sendJson(res, 400, { error: error.message || "Bad request" });
  }
});

server.listen(PORT, () => {
  console.log(`Expense Tracker is running at http://localhost:${PORT}`);
});
