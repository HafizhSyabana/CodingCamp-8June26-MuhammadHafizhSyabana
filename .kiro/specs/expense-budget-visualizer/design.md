# Design Document — Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a pure client-side single-page web application (SPA) that requires no build toolchain, no backend, and no npm dependencies. All logic runs in the browser using HTML5, CSS3, and Vanilla JavaScript (ES6+). Chart.js is loaded from a CDN.

The architecture follows a **Model-View-Controller (MVC)-inspired module pattern** where:
- The **Model** owns transaction data and Local Storage reads/writes.
- The **View** owns DOM rendering for the transaction list, balance, chart, and error messages.
- The **Controller** (`app.js`) wires user events to model operations and view updates.

Key design goals:
- All state lives in memory (`transactions` array) and is mirrored to Local Storage.
- Every user action (add, delete) triggers a full re-render of the three dependent components (list, balance, chart) to keep state consistent.
- No global mutable variables outside the single module scope — all state is encapsulated.

---

## Architecture

```mermaid
flowchart TD
    User -->|submit form / click delete| EventHandlers
    EventHandlers --> Validator
    Validator -->|valid| Model
    Validator -->|invalid| View_Errors
    Model --> Storage["Local Storage (Storage API)"]
    Model --> View_List["Transaction List Renderer"]
    Model --> View_Balance["Balance Renderer"]
    Model --> View_Chart["Chart Renderer (Chart.js)"]
    Storage -->|on load| Model
```

### Module Boundaries

| Module | File | Responsibility |
|--------|------|----------------|
| Entry / Controller | `js/app.js` | Boot, event binding, orchestration |
| Model | `js/app.js` (module scope) | In-memory `transactions[]`, CRUD helpers |
| Storage | `js/app.js` (Storage module) | `loadFromStorage()`, `saveToStorage()` |
| Validator | `js/app.js` (Validator module) | Input validation, error message display |
| View – List | `js/app.js` (View module) | Render `<ul>` transaction items |
| View – Balance | `js/app.js` (View module) | Update balance `<span>` text |
| View – Chart | `js/app.js` (View module) | Create / update Chart.js pie chart |

Since the constraints restrict the project to a single JS file, all modules are implemented as **IIFE-style namespaces or plain functions within `js/app.js`**, grouped by logical responsibility.

---

## Components and Interfaces

### HTML Structure (`index.html`)

```
<body>
  <header>
    <h1>Expense & Budget Visualizer</h1>
    <section aria-label="Total Balance" id="balance-section">
      Total Balance: <span id="balance-display">0.00</span>
    </section>
  </header>
  <main>
    <section aria-label="Add Transaction" id="form-section">
      <form id="transaction-form"> … </form>
    </section>
    <section aria-label="Transaction List" id="list-section">
      <ul id="transaction-list"> … </ul>
    </section>
    <section aria-label="Spending Chart" id="chart-section">
      <canvas id="spending-chart"></canvas>
      <p id="chart-empty-msg" hidden>No data available.</p>
    </section>
  </main>
</body>
```

### Input Form (`#transaction-form`)

| Field | Type | Constraints |
|-------|------|-------------|
| `#item-name` | `<input type="text">` | Required, maxlength=100 |
| `#amount` | `<input type="number">` | Required, min=0.01, max=999999999.99, step=0.01 |
| `#category` | `<select>` | Options: Food, Transport, Fun |
| Submit | `<button type="submit">` | Label: "Add" |

Error messages are injected as `<span class="error-msg">` elements immediately below each invalid field, associated via `aria-describedby`.

### Transaction List (`#transaction-list`)

Each item is an `<li>` rendered as:
```html
<li data-id="{uuid}">
  <span class="item-name">{name}</span>
  <span class="item-amount">{amount}</span>
  <span class="item-category">{category}</span>
  <button class="delete-btn" aria-label="Delete {name}">Delete</button>
</li>
```
The list container has `overflow-y: auto` and a `max-height` so it becomes scrollable when entries overflow.

### Balance Display (`#balance-display`)

A plain `<span>` inside the balance section. Updated via `textContent` on every add/delete.

### Chart (`#spending-chart`)

Rendered using `Chart.js` (CDN). A single `Chart` instance is created on first render and updated via `chart.data.datasets[0].data = …` + `chart.update()` on subsequent re-renders to avoid re-instantiation.

### Validator

```javascript
// Returns { valid: boolean, errors: { itemName?: string, amount?: string } }
function validate(itemName, amountStr, category) { … }
```

### Storage API

```javascript
const Storage = {
  KEY: 'ebv_transactions',
  load()  { /* returns parsed array or [] */ },
  save(transactions) { /* JSON.stringify, catches QuotaExceededError */ }
};
```

### Chart Manager

```javascript
const ChartManager = {
  instance: null,
  render(transactions) { /* create or update chart */ },
  destroy() { /* used on full reset */ }
};
```

---

## Data Models

### Transaction Object

```javascript
{
  id: string,       // UUID (crypto.randomUUID() or Date.now()-based fallback)
  itemName: string, // 1–100 characters
  amount: number,   // float, 0.01 – 999,999,999.99
  category: string  // 'Food' | 'Transport' | 'Fun'
}
```

### Local Storage Schema

Key: `ebv_transactions`  
Value: JSON-serialized `Transaction[]`

```json
[
  { "id": "abc123", "itemName": "Lunch", "amount": 12.50, "category": "Food" },
  { "id": "def456", "itemName": "Bus", "amount": 3.00, "category": "Transport" }
]
```

### In-Memory State

```javascript
let transactions = []; // Single source of truth; populated from Storage on load
```

### Category Colors (constant)

```javascript
const CATEGORY_COLORS = {
  Food:      '#FF6384',
  Transport: '#36A2EB',
  Fun:       '#FFCE56'
};
```

### Chart Data Shape (derived)

```javascript
// Computed from transactions before every chart render
const totals = { Food: 0, Transport: 0, Fun: 0 };
transactions.forEach(t => { totals[t.category] += t.amount; });
const visible = Object.entries(totals).filter(([, v]) => v > 0);
// { labels: ['Food', 'Transport'], data: [25.50, 3.00], colors: ['#FF6384', '#36A2EB'] }
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction addition grows the list

*For any* transaction list and any valid transaction (non-empty item name, amount in [0.01, 999999999.99], valid category), adding the transaction to the list should result in the list length increasing by exactly one, and the new transaction appearing at the head of the rendered list (most recent first).

**Validates: Requirements 1.3, 2.3**

### Property 2: Empty and whitespace item names are rejected

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines) or the empty string, submitting it as the item name SHALL cause the Validator to reject the submission (returning `valid: false`) and the transaction list SHALL remain unchanged.

**Validates: Requirements 1.5**

### Property 3: Out-of-range and non-numeric amounts are rejected

*For any* numeric value strictly less than 0.01 or strictly greater than 999999999.99, and for any non-numeric string, the Validator SHALL reject the submission (returning `valid: false`) and the transaction list SHALL remain unchanged.

**Validates: Requirements 1.6**

### Property 4: Transaction deletion removes exactly the targeted entry

*For any* non-empty transaction list and any transaction ID present in that list, deleting by that ID SHALL produce a new list whose length is exactly one less than the original, and which contains no entry with that ID.

**Validates: Requirements 2.4**

### Property 5: Balance equals the sum of all transaction amounts

*For any* array of transactions (including the empty array), the calculated balance SHALL equal the arithmetic sum of all `amount` values, rounded to 2 decimal places. When the array is empty the balance SHALL be 0.00.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 6: Local Storage round-trip preserves all transaction data

*For any* array of valid transactions, serializing the array to Local Storage and then deserializing it SHALL produce an array that is deeply equal to the original — every transaction's `id`, `itemName`, `amount`, and `category` fields preserved exactly.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 7: Chart category totals match transaction data

*For any* transaction list, the derived chart data SHALL satisfy: (a) the data value for each category equals the sum of `amount` across all transactions with that category, and (b) only categories whose sum is greater than zero appear as chart slices.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**

### Property 8: Corrupt Local Storage JSON initializes to empty state without throwing

*For any* string that is not valid JSON (arbitrary byte sequences, truncated JSON, HTML strings, etc.), calling `Storage.load()` with that string as the stored value SHALL return an empty array and SHALL NOT throw a runtime error.

**Validates: Requirements 5.5**

---

## Error Handling

| Error Scenario | Detection Point | Response |
|----------------|----------------|----------|
| Empty field on submit | Validator | Inline `<span class="error-msg">` below the offending field; submission blocked |
| Invalid/out-of-range amount | Validator | Inline error on `#amount` field; submission blocked |
| `localStorage.setItem` throws `QuotaExceededError` | `Storage.save()` | Display a visible error banner: "Could not save: storage quota exceeded." |
| Corrupt JSON in Local Storage on load | `Storage.load()` (try/catch around `JSON.parse`) | Initialize with empty state; no runtime error thrown |
| Chart update with zero transactions | `ChartManager.render()` | Hide `<canvas>`, show `#chart-empty-msg` paragraph; no Chart.js instance created |
| `crypto.randomUUID` unavailable (old Safari) | ID generator | Fall back to `Date.now() + Math.random()` string |

---

## Testing Strategy

### Approach

Because this is a pure client-side Vanilla JS application with no build toolchain, testing is performed using **Jest** (with `jsdom`) for unit and property-based tests, loaded directly without a bundler via the `--experimental-vm-modules` flag or a minimal Jest config with `transform: {}`.

For property-based testing the project will use **[fast-check](https://github.com/dubzzz/fast-check)** — a mature, zero-dependency-compatible PBT library for JavaScript.

### Unit Tests

Unit tests cover specific scenarios, edge cases, and error conditions:

- Validator: empty name, whitespace-only name, valid input, boundary amounts (0.01, 999999999.99, 0.00, -1, 1e10), non-numeric string
- Storage: `load()` with no key returns `[]`; `load()` with valid JSON returns parsed array; `load()` with invalid JSON returns `[]` and does not throw; `save()` propagates `QuotaExceededError` to caller
- Balance calculation: empty list returns 0; single item; floating-point precision (rounded to 2 dp)
- Chart data derivation: all-zero categories → empty labels/data; single category; all three categories
- DOM rendering: empty list shows placeholder; list renders correct number of `<li>` items

### Property-Based Tests (fast-check, minimum 100 iterations each)

Each property-based test is annotated with a comment referencing the design property it validates. Tag format: **Feature: expense-budget-visualizer, Property {N}: {description}**

**Property 1 — Transaction addition grows the list**
Generate: arbitrary valid transaction lists + one valid transaction to add.
Assert: `addTransaction(list, tx).length === list.length + 1`.
*Feature: expense-budget-visualizer, Property 1: Transaction addition grows the list*

**Property 2 — Whitespace item names are rejected**
Generate: strings composed only of whitespace (`fc.stringOf(fc.constantFrom(' ', '\t', '\n'))`).
Assert: `validate(whitespace, '10.00', 'Food').valid === false`.
*Feature: expense-budget-visualizer, Property 2: Empty and whitespace item names are rejected*

**Property 3 — Out-of-range amounts are rejected**
Generate: numbers < 0.01 or > 999999999.99 (via `fc.double` filtered), plus arbitrary non-numeric strings.
Assert: `validate('Item', badAmount, 'Food').valid === false`.
*Feature: expense-budget-visualizer, Property 3: Out-of-range amounts are rejected*

**Property 4 — Transaction deletion shrinks the list**
Generate: non-empty transaction lists; pick a random index to delete.
Assert: result list length is `original.length - 1` and the deleted ID is absent.
*Feature: expense-budget-visualizer, Property 4: Transaction deletion shrinks the list*

**Property 5 — Balance equals sum of all amounts**
Generate: arbitrary arrays of valid transactions.
Assert: `calculateBalance(txs) === txs.reduce((s, t) => s + t.amount, 0)` (to 2 dp).
*Feature: expense-budget-visualizer, Property 5: Balance equals sum of all amounts*

**Property 6 — Local Storage round-trip**
Generate: arbitrary arrays of valid transactions.
Assert: `deserialize(serialize(txs))` deep-equals the original array.
*Feature: expense-budget-visualizer, Property 6: Local Storage round-trip preserves all transactions*

**Property 7 — Chart totals match transaction data**
Generate: arbitrary arrays of valid transactions with mixed categories.
Assert: for each category, `chartData[category] === txs.filter(t => t.category === c).reduce((s, t) => s + t.amount, 0)`, and zero-total categories are absent from labels/data arrays.
*Feature: expense-budget-visualizer, Property 7: Chart category totals match transaction data*

**Property 8 — Corrupt JSON initializes empty state without throwing**
Generate: arbitrary strings that are not valid JSON (`fc.string()` filtered to exclude valid JSON, or `fc.oneof(fc.string(), fc.constant('<html>'), fc.constant('{bad}'))`).
Assert: `Storage.load(corruptString)` returns `[]` and does not throw.
*Feature: expense-budget-visualizer, Property 8: Corrupt Local Storage JSON initializes to empty state without throwing*

### Integration / Smoke Tests

- App initializes with empty state when Local Storage is empty (smoke).
- App loads persisted data correctly on simulated page reload (integration, 2–3 examples).
- Chart renders without errors when all transactions are deleted (smoke, verifies Requirement 4.6).
- `localStorage.setItem` throws `QuotaExceededError` → error banner is shown (integration, 1 example, verifies Requirement 5.6).
- All four main sections have non-empty unique ARIA labels in the DOM (example, verifies Requirement 6.4).


---

## Requirements 7–10 — Extended Design

> The following sections extend the existing design to cover Requirements 7 (Sort Transactions), 8 (Spending Limit Highlight), 9 (Dark/Light Mode Toggle), and 10 (Vertical Layout). All existing design decisions are preserved; only additive changes are described here.

---

### Requirement 7: Sort Transactions

#### HTML Change — Sort Control

A `<select>` element is added inside the `#list-section` header, before the `<ul>`:

```html
<section aria-label="Transaction List" id="list-section">
  <div class="list-header">
    <h2>Transactions</h2>
    <select id="sort-control" aria-label="Sort transactions">
      <option value="default">Default (Newest First)</option>
      <option value="amount-asc">Amount: Low to High</option>
      <option value="amount-desc">Amount: High to Low</option>
      <option value="category-az">Category: A-Z</option>
    </select>
  </div>
  <ul id="transaction-list"> … </ul>
</section>
```

#### New State Variable

```javascript
let currentSort = 'default'; // string; NOT persisted to Local Storage
```

`currentSort` resets to `'default'` on page load (it is intentionally ephemeral — the user's sort preference is session-only).

#### New Pure Function — `sortTransactions`

```javascript
/**
 * Returns a new sorted array. Never mutates the source array.
 * @param {Transaction[]} transactions - Source array (not mutated)
 * @param {string} sortKey - 'default' | 'amount-asc' | 'amount-desc' | 'category-az'
 * @returns {Transaction[]} New sorted array
 */
function sortTransactions(transactions, sortKey) {
  const copy = [...transactions];
  switch (sortKey) {
    case 'amount-asc':
      return copy.sort((a, b) => a.amount - b.amount);
    case 'amount-desc':
      return copy.sort((a, b) => b.amount - a.amount);
    case 'category-az':
      return copy.sort((a, b) => a.category.localeCompare(b.category));
    case 'default':
    default:
      // Insertion order is already newest-first in the transactions array.
      return copy;
  }
}
```

Design decision: `sortTransactions` is a **pure function** (no side effects, no mutation). This makes it trivially testable as a property-based test target.

#### Render Integration

Every call to `renderTransactionList` is replaced with:

```javascript
renderTransactionList(sortTransactions(transactions, currentSort));
```

This covers all three trigger points: initial load, add transaction, delete transaction.

#### Event Binding

```javascript
document.getElementById('sort-control').addEventListener('change', (e) => {
  currentSort = e.target.value;
  renderTransactionList(sortTransactions(transactions, currentSort));
});
```

#### Storage Impact

None. `sortTransactions` operates on the in-memory `transactions` array. `Storage.save()` always receives the unsorted `transactions` array directly — insertion order is always preserved in Local Storage.

---

### Requirement 8: Highlight Spending Over a Set Limit

#### HTML Change — Spending Limit Controls

Added to the `#balance-section` in `<header>`:

```html
<section aria-label="Total Balance" id="balance-section">
  <div class="balance-row">
    Total Balance: <span id="balance-display">0.00</span>
  </div>
  <div class="limit-row">
    <label for="limit-input">Spending Limit:</label>
    <input id="limit-input" type="number" min="0.01" step="0.01"
           placeholder="e.g. 500" aria-describedby="limit-error">
    <button id="limit-set-btn">Set</button>
    <button id="limit-clear-btn">Clear</button>
    <span id="limit-error" class="error-msg" role="alert" hidden></span>
  </div>
</section>
```

#### New State Variable

```javascript
let spendingLimit = null; // number | null; persisted to Local Storage key 'ebv_limit'
```

#### Storage Module — New Methods

```javascript
const Storage = {
  KEY:        'ebv_transactions',
  LIMIT_KEY:  'ebv_limit',
  THEME_KEY:  'ebv_theme',          // see Requirement 9

  load()  { /* existing */ },
  save(transactions) { /* existing */ },

  loadLimit() {
    const raw = localStorage.getItem(this.LIMIT_KEY);
    if (raw === null) return null;
    const parsed = parseFloat(raw);
    return isFinite(parsed) && parsed > 0 ? parsed : null;
  },
  saveLimit(value) {
    localStorage.setItem(this.LIMIT_KEY, String(value));
  },
  clearLimit() {
    localStorage.removeItem(this.LIMIT_KEY);
  }
};
```

#### Updated `renderBalance()`

```javascript
function renderBalance() {
  const balance = calculateBalance(transactions);
  const el = document.getElementById('balance-display');
  el.textContent = balance.toFixed(2);

  // Spending limit highlight
  if (spendingLimit !== null && balance > spendingLimit) {
    el.classList.add('balance--over-limit');
  } else {
    el.classList.remove('balance--over-limit');
  }
}
```

The CSS class `balance--over-limit` is defined in `css/style.css`:

```css
.balance--over-limit {
  color: #d32f2f;
  font-weight: bold;
  border: 2px solid #d32f2f;
  border-radius: 4px;
  padding: 2px 6px;
}
```

#### Validator Extension — Limit Input

```javascript
// Returns { valid: boolean, error?: string }
function validateLimit(rawValue) {
  const trimmed = String(rawValue).trim();
  if (trimmed === '' || isNaN(Number(trimmed))) {
    return { valid: false, error: 'Please enter a numeric value.' };
  }
  const num = Number(trimmed);
  if (num <= 0) {
    return { valid: false, error: 'Spending limit must be greater than 0.' };
  }
  return { valid: true };
}
```

Inline error is shown in `#limit-error`; the `hidden` attribute is toggled programmatically.

#### Event Binding

```javascript
document.getElementById('limit-set-btn').addEventListener('click', () => {
  const raw = document.getElementById('limit-input').value;
  const result = validateLimit(raw);
  const errorEl = document.getElementById('limit-error');
  if (!result.valid) {
    errorEl.textContent = result.error;
    errorEl.hidden = false;
    return;
  }
  errorEl.hidden = true;
  spendingLimit = parseFloat(raw);
  Storage.saveLimit(spendingLimit);
  renderBalance();
});

document.getElementById('limit-clear-btn').addEventListener('click', () => {
  spendingLimit = null;
  Storage.clearLimit();
  document.getElementById('limit-input').value = '';
  document.getElementById('limit-error').hidden = true;
  renderBalance();
});
```

#### `initApp()` Change

```javascript
spendingLimit = Storage.loadLimit(); // null if not set
```

---

### Requirement 9: Dark/Light Mode Toggle

#### HTML Change — Theme Toggle Button

Added to `<header>` alongside the `<h1>`:

```html
<header>
  <div class="header-row">
    <h1>Expense & Budget Visualizer</h1>
    <button id="theme-toggle" aria-label="Switch to dark mode">🌙 Dark</button>
  </div>
  …
</header>
```

Button label and `aria-label` switch dynamically:
- Light mode active → label `"🌙 Dark"`, `aria-label="Switch to dark mode"`
- Dark mode active → label `"☀️ Light"`, `aria-label="Switch to light mode"`

#### Theme Attribute Convention

Theme is controlled by toggling `data-theme="dark"` on the `<html>` element:

```javascript
// Apply dark theme
document.documentElement.setAttribute('data-theme', 'dark');

// Apply light theme (remove attribute)
document.documentElement.removeAttribute('data-theme');
```

#### Storage Module — New Methods

```javascript
// (added to the Storage object defined in Requirement 8)
loadTheme() {
  const stored = localStorage.getItem(this.THEME_KEY);
  return stored === 'dark' ? 'dark' : 'light'; // default: 'light'
},
saveTheme(theme) {
  localStorage.setItem(this.THEME_KEY, theme); // 'light' | 'dark'
}
```

#### CSS — Custom Properties Approach

All colors are defined as CSS custom properties so a single attribute selector overrides every color token at once:

```css
/* css/style.css */

/* ── Light mode defaults (also :root fallback) ── */
:root {
  --color-bg:           #f9f9f9;
  --color-surface:      #ffffff;
  --color-text:         #212121;
  --color-text-muted:   #757575;
  --color-border:       #e0e0e0;
  --color-primary:      #1976d2;
  --color-primary-text: #ffffff;
  --color-danger:       #d32f2f;
  --color-over-limit:   #d32f2f;
}

/* ── Dark mode overrides ── */
[data-theme="dark"] {
  --color-bg:           #121212;
  --color-surface:      #1e1e1e;
  --color-text:         #e0e0e0;
  --color-text-muted:   #9e9e9e;
  --color-border:       #333333;
  --color-primary:      #90caf9;
  --color-primary-text: #000000;
  --color-danger:       #ef9a9a;
  --color-over-limit:   #ef9a9a;
}

/* All component styles use var(--color-*) tokens only */
body { background-color: var(--color-bg); color: var(--color-text); }
```

Design decision: Using `data-theme` on `<html>` (not `<body>`) ensures the attribute is in scope for every CSS selector including `:root` overrides, and is the most widely supported pattern for JS-driven theming.

#### Helper Function — `applyTheme`

```javascript
function applyTheme(theme) {
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  const btn = document.getElementById('theme-toggle');
  if (theme === 'dark') {
    btn.textContent = '☀️ Light';
    btn.setAttribute('aria-label', 'Switch to light mode');
  } else {
    btn.textContent = '🌙 Dark';
    btn.setAttribute('aria-label', 'Switch to dark mode');
  }
}
```

#### Event Binding

```javascript
document.getElementById('theme-toggle').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  Storage.saveTheme(next);
});
```

#### `initApp()` Change

Theme is applied **before** any DOM render to avoid flash of unstyled content (FOUC):

```javascript
function initApp() {
  const theme = Storage.loadTheme(); // 'light' | 'dark'
  applyTheme(theme);                 // ← first, before any render

  transactions   = Storage.load();
  spendingLimit  = Storage.loadLimit();
  // … rest of init (renderAll, event bindings)
}
```

---

### Requirement 10: Vertical Layout

#### CSS Rules — Single-Column Layout

`<main>` uses a vertical flex column. No media queries introduce side-by-side columns at any viewport width.

```css
/* css/style.css */

main {
  display: flex;
  flex-direction: column;  /* single column, always */
  align-items: center;     /* horizontally center the sections */
  gap: 1.5rem;
  padding: 1rem;
  box-sizing: border-box;
  width: 100%;
}

main > section {
  width: 100%;
  max-width: 640px;        /* readable centered column on wide screens */
  margin: 0 auto;
  box-sizing: border-box;
}
```

#### Explicit Design Constraints

The following layout techniques are **intentionally excluded**:

| Excluded Technique | Reason |
|---|---|
| `display: grid` with `grid-template-columns` defining multiple columns | Would place sections side-by-side |
| `flex-direction: row` on `<main>` | Would place sections side-by-side |
| `float: left / float: right` | Legacy multi-column approach |
| Any `@media` breakpoint that switches to a multi-column layout | Requirement 10 mandates single-column at all widths ≥ 320px |

The `max-width: 640px` + `margin: 0 auto` pattern provides comfortable readability on wide screens while keeping all sections in the same vertical column.

#### No Horizontal Scrollbars

Each section is `width: 100%; max-width: 640px; box-sizing: border-box`. No child element has a fixed pixel width wider than its parent. This, combined with `overflow-x: hidden` on `body` as a safety net, ensures no horizontal scrollbar appears at ≥ 320px.

---

## Additional Correctness Properties (Requirements 7–10)

### Property 9: Sort produces correct order and does not mutate source

*For any* non-empty array of transactions and any sort key in `{'amount-asc', 'amount-desc', 'category-az'}`, calling `sortTransactions(transactions, sortKey)` SHALL:

1. Return a **new array** (referential inequality: `result !== transactions`),
2. Return an array of the **same length** as the input,
3. Return an array where **every pair of adjacent elements** satisfies the ordering invariant for that sort key:
   - `'amount-asc'`: `result[i].amount <= result[i+1].amount` for all `i`,
   - `'amount-desc'`: `result[i].amount >= result[i+1].amount` for all `i`,
   - `'category-az'`: `result[i].category.localeCompare(result[i+1].category) <= 0` for all `i`,
4. Leave the **source array unmodified** (every element at every index matches the original).

**Validates: Requirements 7.2, 7.4**

### Property 10: Spending limit highlight state matches balance vs limit comparison

*For any* numeric balance value and any spending limit value (either a positive number or `null`), the `balance--over-limit` CSS class SHALL be present on `#balance-display` **if and only if** `spendingLimit !== null && balance > spendingLimit`. Specifically:

- When `spendingLimit` is `null`: class is **absent** regardless of balance.
- When `spendingLimit` is a positive number and `balance > spendingLimit`: class is **present**.
- When `spendingLimit` is a positive number and `balance <= spendingLimit`: class is **absent**.

**Validates: Requirements 8.3, 8.4, 8.5**

---

## Additional Testing Coverage (Requirements 7–10)

### Property-Based Tests (fast-check, minimum 100 iterations each)

**Property 9 — Sort correctness and immutability**
Generate: non-empty arrays of valid transactions (`fc.array(transactionArb, { minLength: 1 })`); sort key from `fc.constantFrom('amount-asc', 'amount-desc', 'category-az', 'default')`.
Assert: result is a new array of equal length; adjacent elements satisfy the ordering invariant for the chosen key; source array is unchanged.
*Feature: expense-budget-visualizer, Property 9: Sort produces correct order and does not mutate source*

**Property 10 — Spending limit highlight state**
Generate: arbitrary balance values (`fc.float({ min: 0 })`); arbitrary spending limit (`fc.oneof(fc.constant(null), fc.float({ min: 0.01 }))`).
Assert: after calling `renderBalance()` with those values, `#balance-display` has class `balance--over-limit` if and only if `limit !== null && balance > limit`.
*Feature: expense-budget-visualizer, Property 10: Spending limit highlight state matches balance vs limit comparison*

### Unit / Example Tests

**Requirement 7 — Sort**
- `sortTransactions([], 'amount-asc')` returns `[]`.
- `sortTransactions(list, 'default')` returns a new array with the same element order as `list`.
- Sorting a list with ties in amount preserves relative order (stable sort check, 2–3 examples).

**Requirement 8 — Spending Limit**
- `validateLimit('')` returns `valid: false`.
- `validateLimit('0')` returns `valid: false` (non-positive).
- `validateLimit('-5')` returns `valid: false` (non-positive).
- `validateLimit('abc')` returns `valid: false` (non-numeric).
- `validateLimit('100')` returns `valid: true`.
- `Storage.loadLimit()` returns `null` when key is absent.
- `Storage.saveLimit(200); Storage.loadLimit()` returns `200`.
- `Storage.saveLimit(200); Storage.clearLimit(); Storage.loadLimit()` returns `null`.

**Requirement 9 — Dark/Light Mode**
- `Storage.loadTheme()` returns `'light'` when key is absent (default).
- `Storage.saveTheme('dark'); Storage.loadTheme()` returns `'dark'`.
- `applyTheme('dark')` sets `data-theme="dark"` on `<html>` and sets button label to `"☀️ Light"`.
- `applyTheme('light')` removes `data-theme` from `<html>` and sets button label to `"🌙 Dark"`.

**Requirement 10 — Layout (CSS structural inspection)**
- `css/style.css` contains `flex-direction: column` for `main`.
- `css/style.css` does NOT contain `flex-direction: row` applied to `main`.
- `css/style.css` does NOT contain `grid-template-columns` applied to `main`.
- `css/style.css` contains `max-width: 640px` for `main > section`.

### Integration / Smoke Tests

- On page load with `ebv_limit` set to `300` in Local Storage, `spendingLimit` is initialized to `300` and highlight reflects balance vs. `300`.
- On page load with `ebv_theme` set to `'dark'` in Local Storage, `data-theme="dark"` is applied to `<html>` before first render (no FOUC).
- Setting a valid limit, adding transactions until balance exceeds it, verifying class toggles correctly (1 integration example).
- Clearing the limit removes the `balance--over-limit` class regardless of current balance (1 example).
