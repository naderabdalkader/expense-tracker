# Expense Tracker

A simple expense tracker with a command line interface and a web UI.
Built with raw Node.js (HTML/CSS/JavaScript on the front end), no external
libraries. Expenses are saved in a local `expenses.json` file, shared by
both the CLI and the web server.

Each expense has: `id`, `description`, `amount`, `date` (`YYYY-MM-DD`),
and `time` (`HH:MM:SS`, 24-hour). Updating an expense never changes its
original date/time.

## Requirements

- Node.js

## Web UI

From the project folder:

```bash
npm start
```

Then open http://localhost:3000 and click **Your Expenses**.

The web UI lets you view expenses in a table, see the total and a monthly
summary, and add, update, or delete expenses. No `npm install` is needed —
there are no dependencies.

### API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/expenses` | List all expenses |
| `POST` | `/api/expenses` | Add an expense (`{"description": "Coffee", "amount": 45}`) |
| `PATCH` | `/api/expenses/:id` | Update description and/or amount |
| `DELETE` | `/api/expenses/:id` | Delete an expense |
| `GET` | `/api/summary` | Total of all expenses |
| `GET` | `/api/summary?month=12` | Total for one month (1–12) |

## CLI

Run all commands from the project folder.

### Add an expense

```bash
node index.js add Coffee 45
```

### List expenses

```bash
node index.js list
```

### Update an expense

```bash
node index.js update 1 Coffee 50
```

### Delete an expense

```bash
node index.js delete 1
```

### Summary

```bash
node index.js summry
node index.js summry 12
```

The first form prints the total of all expenses; the second prints the
total for the given month (1–12).

## What I learned

Reading and writing files with `fs`, working with arrays (`find`, `filter`),
reading command line arguments with `process.argv`, handling errors, and
building a small HTTP server and web UI with raw Node.js.
