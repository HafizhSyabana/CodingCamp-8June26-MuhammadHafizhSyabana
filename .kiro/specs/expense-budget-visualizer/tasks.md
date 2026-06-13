# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a pure client-side SPA using HTML5, CSS3, and Vanilla JavaScript (ES6+) following the MVC-inspired module pattern defined in the design. All modules live in a single `js/app.js` file, the chart is loaded from CDN, and data is persisted to Local Storage. Jest + fast-check are used for testing.

## Tasks

- [x] 1. Set up project file structure and HTML skeleton
  - Create `index.html` with the full semantic structure: `<header>`, `<main>`, and the four `<section>` elements (`#balance-section`, `#form-section`, `#list-section`, `#chart-section`)
  - Add ARIA labels/landmark roles to all four sections
  - Include the `<canvas id="spending-chart">` and `<p id="chart-empty-msg" hidden>` elements
  - Add the Chart.js CDN `<script>` tag and the `<script src="js/app.js">` tag
  - Create `css/style.css` with baseline reset, layout, and responsive styles (no horizontal scrollbar at 320 px+)
  - Create the empty `js/app.js` file
  - _Requirements: 6.1, 6.2, 6.3, 6.4, TC-1, TC-3, TC-4_

- [x] 2. Implement the Input Form and Validator
  - [x] 2.1 Build the Input Form fields and submit button in `index.html`
    - `#item-name` (text, maxlength=100), `#amount` (number, min=0.01, max=999999999.99, step=0.01), `#category` (select: Food/Transport/Fun), and a submit button labeled "Add"
    - Wire up `aria-describedby` anchors for error `<span>` elements
    - _Requirements: 1.1, 1.2_

  - [x] 2.2 Implement `validate(itemName, amountStr, category)` in `js/app.js`
    - Returns `{ valid: boolean, errors: { itemName?, amount? } }`
    - Rejects empty/whitespace-only names; rejects amounts outside [0.01, 999999999.99] and non-numeric strings
    - Injects inline `<span class="error-msg">` messages below each invalid field, associated via `aria-describedby`
    - Clears previous error messages before each validation run
    - _Requirements: 1.5, 1.6_


- [x] 3. Implement the Data Model and Storage module
  - [x] 3.1 Define the `Transaction` object shape and in-memory `transactions[]` array in `js/app.js`
    - Fields: `id` (UUID via `crypto.randomUUID()` with `Date.now()+Math.random()` fallback), `itemName`, `amount`, `category`
    - Define `CATEGORY_COLORS` constant
    - _Requirements: TC-1_

  - [x] 3.2 Implement the `Storage` module (`load()` / `save(transactions)`) in `js/app.js`
    - `load()`: reads `ebv_transactions` from Local Storage, parses JSON, returns `[]` on missing key or parse error (try/catch around `JSON.parse`)
    - `save(transactions)`: stringifies and writes; catches `QuotaExceededError` and re-throws or signals the error
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 4. Checkpoint — Validate core model and storage
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement CRUD operations on the transactions array
  - [x] 5.1 Implement `addTransaction(itemName, amount, category)` helper in `js/app.js`
    - Creates a new `Transaction`, prepends it to `transactions[]` (most recent first), calls `Storage.save()`
    - Returns the updated array
    - _Requirements: 1.3, 2.3, 5.1_

  - [x] 5.2 Implement `deleteTransaction(id)` helper in `js/app.js`
    - Filters out the transaction with matching `id`, updates `transactions[]`, calls `Storage.save()`
    - Returns the updated array
    - _Requirements: 2.4, 5.2_



- [x] 6. Implement the View — Balance Display
  - [x] 6.1 Implement `calculateBalance(transactions)` pure function in `js/app.js`
    - Returns the sum of all `amount` values rounded to 2 decimal places; returns `0.00` for an empty array
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 6.2 Implement `renderBalance(transactions)` in the View module in `js/app.js`
    - Updates `#balance-display` `textContent` with the formatted balance
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  
- [x] 7. Implement the View — Transaction List Renderer
  - [x] 7.1 Implement `renderTransactionList(transactions)` in the View module in `js/app.js`
    - Clears `#transaction-list` and re-renders all `<li>` items with `data-id`, item name, formatted amount, category, and a delete button with `aria-label="Delete {name}"`
    - Shows `"No transactions yet."` placeholder when the list is empty
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_


- [x] 8. Implement the View — Chart Renderer
  - [x] 8.1 Implement `deriveChartData(transactions)` pure function in `js/app.js`
    - Computes per-category totals from `transactions`; filters out zero-total categories
    - Returns `{ labels, data, colors }` derived from `CATEGORY_COLORS`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 8.2 Implement `ChartManager` (`render(transactions)` / `destroy()`) in `js/app.js`
    - Creates a Chart.js pie chart instance on first call; updates `chart.data` + calls `chart.update()` on subsequent calls
    - When all transactions are deleted (no chart data), hides `<canvas>` and shows `#chart-empty-msg`; when data exists, shows `<canvas>` and hides the message
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_



- [x] 9. Checkpoint — Validate all view layers
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Wire the Controller — Event Handling and App Bootstrap
  - [x] 10.1 Implement the form `submit` event handler in `js/app.js`
    - Reads form fields, calls `validate()`, shows errors on failure, calls `addTransaction()` on success, resets the form, triggers `renderTransactionList()`, `renderBalance()`, and `ChartManager.render()`
    - On `Storage.save()` failure, displays the quota-exceeded error banner
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 3.2, 4.2, 5.1, 5.6_

  - [x] 10.2 Implement the delete button event handler (event delegation on `#transaction-list`) in `js/app.js`
    - Identifies the clicked `<li>`'s `data-id`, calls `deleteTransaction(id)`, triggers re-render of list, balance, and chart
    - _Requirements: 2.4, 3.3, 4.3, 5.2_

  - [x] 10.3 Implement `initApp()` bootstrap function in `js/app.js`
    - Calls `Storage.load()` to populate `transactions[]`, then calls all three render functions
    - Binds form submit and list click event listeners
    - Invoked on `DOMContentLoaded`
    - _Requirements: 5.3, 5.4, 5.5_

  

- [x] 11. Apply Responsive and Accessible CSS Styles
  - [x] 11.1 Implement layout and responsive styles in `css/style.css`
    - Flexbox/Grid layout that prevents horizontal scrollbars at 320 px viewport widths and above
    - `max-height` + `overflow-y: auto` on `#transaction-list` to enable scrolling when entries overflow
    - Visible focus indicators on all interactive controls (form fields, submit button, delete buttons)
    - Category-color legend styling for the chart section
    - _Requirements: 6.1, 6.4, 6.6_

 
- [x] 12. Final Checkpoint — Full test suite and integration smoke
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Implement Sort Transactions
  - [x] 13.1 Add `<select id="sort-control">` to `#list-section` header in `index.html`
    - Place inside a `.list-header` wrapper `<div>` before `<ul id="transaction-list">`
    - Options: `default` → "Default (Newest First)", `amount-asc` → "Amount: Low to High", `amount-desc` → "Amount: High to Low", `category-az` → "Category: A-Z"
    - Add `aria-label="Sort transactions"` to the `<select>`
    - _Requirements: 7.1_

  - [x] 13.2 Implement `sortTransactions(transactions, sortKey)` pure function in `js/app.js`
    - Returns a **new** sorted array via `[...transactions].sort(…)` — never mutates source
    - Supported keys: `'default'` (insertion order), `'amount-asc'`, `'amount-desc'`, `'category-az'`
    - _Requirements: 7.2, 7.4_

  - [ ] 13.3 Add `currentSort = 'default'` state variable; update all `renderTransactionList()` call sites to `renderTransactionList(sortTransactions(transactions, currentSort))`
    - Update the three existing call sites: initial load, add transaction, delete transaction
    - _Requirements: 7.3, 7.5_

  - [ ] 13.4 Bind `change` event on `#sort-control` to update `currentSort` and re-render list
    - Handler: `currentSort = e.target.value; renderTransactionList(sortTransactions(transactions, currentSort));`
    - _Requirements: 7.2, 7.5_

  

- [ ] 14. Implement Spending Limit Highlight
  - [ ] 14.1 Add spending limit controls to `#balance-section` in `index.html`
    - Wrap existing balance row in `<div class="balance-row">`
    - Add `<div class="limit-row">` containing: `<label for="limit-input">`, `<input id="limit-input" type="number" min="0.01" step="0.01">`, `<button id="limit-set-btn">Set</button>`, `<button id="limit-clear-btn">Clear</button>`, `<span id="limit-error" class="error-msg" role="alert" hidden></span>`
    - _Requirements: 8.1, 8.6, 8.7_

  - [ ] 14.2 Extend `Storage` module with `loadLimit()`, `saveLimit(value)`, `clearLimit()` in `js/app.js`
    - `LIMIT_KEY: 'ebv_limit'`; `loadLimit()` returns parsed positive float or `null`; `saveLimit(value)` writes `String(value)`; `clearLimit()` calls `removeItem`
    - _Requirements: 8.2, 8.6_

  - [ ] 14.3 Add `spendingLimit = null` state variable; populate from `Storage.loadLimit()` in `initApp()`
    - _Requirements: 8.5_

  - [ ] 14.4 Implement `validateLimit(rawValue)` in `js/app.js`
    - Returns `{ valid: boolean, error?: string }`
    - Rejects non-numeric strings and values `<= 0` with descriptive error messages
    - Show/hide error text in `#limit-error` via `errorEl.textContent` and `errorEl.hidden`
    - _Requirements: 8.7_

  - [ ] 14.5 Update `renderBalance()` to toggle CSS class `balance--over-limit` on `#balance-display`
    - Add class when `spendingLimit !== null && balance > spendingLimit`; remove class otherwise
    - _Requirements: 8.3, 8.4, 8.5_

  - [ ] 14.6 Bind `#limit-set-btn` click and `#limit-clear-btn` click event handlers in `js/app.js`
    - Set: validate → update `spendingLimit` + `Storage.saveLimit()` + `renderBalance()`
    - Clear: `spendingLimit = null` + `Storage.clearLimit()` + clear input + hide error + `renderBalance()`
    - _Requirements: 8.1, 8.2, 8.6_

  - [ ] 14.7 Add `.balance--over-limit` CSS rule in `css/style.css`
    - `color: #d32f2f; font-weight: bold; border: 2px solid #d32f2f; border-radius: 4px; padding: 2px 6px;`
    - _Requirements: 8.3_


- [ ] 15. Implement Dark/Light Mode Toggle
  - [ ] 15.1 Add `<button id="theme-toggle">🌙 Dark</button>` to `<header>` in `index.html`
    - Wrap `<h1>` and button in `<div class="header-row">`
    - Initial `aria-label="Switch to dark mode"`
    - _Requirements: 9.1_

  - [ ] 15.2 Extend `Storage` module with `loadTheme()` and `saveTheme(theme)` in `js/app.js`
    - `THEME_KEY: 'ebv_theme'`; `loadTheme()` returns `'dark'` or `'light'` (default `'light'`); `saveTheme(theme)` writes `'light'` or `'dark'`
    - _Requirements: 9.3, 9.4, 9.5_

  - [ ] 15.3 Define all colors as CSS custom properties in `css/style.css`
    - `:root` block with `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-primary`, `--color-primary-text`, `--color-danger`, `--color-over-limit` (light values)
    - `[data-theme="dark"]` block overriding all tokens with dark values
    - Replace all hard-coded color values in existing rules with `var(--color-*)` references
    - _Requirements: 9.6, 9.7_

  - [ ] 15.4 Implement `applyTheme(theme)` in `js/app.js`
    - Toggles `data-theme="dark"` on `document.documentElement` (set or remove)
    - Updates `#theme-toggle` `textContent` and `aria-label`: dark active → `"☀️ Light"` / `"Switch to light mode"`; light active → `"🌙 Dark"` / `"Switch to dark mode"`
    - _Requirements: 9.1, 9.2_

  - [ ] 15.5 Call `applyTheme(Storage.loadTheme())` at the very start of `initApp()` before any render (FOUC prevention)
    - _Requirements: 9.4, 9.5_

  - [ ] 15.6 Bind `#theme-toggle` click event handler in `js/app.js`
    - Read current `data-theme` attribute; toggle to opposite; call `applyTheme(next)` then `Storage.saveTheme(next)`
    - _Requirements: 9.2, 9.3_


- [ ] 16. Apply Vertical Layout
  - [ ] 16.1 Update `main` and `main > section` rules in `css/style.css`
    - `main { display: flex; flex-direction: column; align-items: center; gap: 1.5rem; padding: 1rem; box-sizing: border-box; width: 100%; }`
    - `main > section { width: 100%; max-width: 640px; margin: 0 auto; box-sizing: border-box; }`
    - _Requirements: 10.1, 10.2_

  - [ ] 16.2 Verify no conflicting layout rules exist in `css/style.css`
    - Confirm `<main>` has no `flex-direction: row`, `grid-template-columns`, or `float` rules
    - Confirm no `@media` breakpoint switches `<main>` to a multi-column layout
    - _Requirements: 10.2, 10.3_

- [ ] 17. Final Checkpoint — Optional Features Full Test Suite
  - Run all tests; verify all 10 correctness properties pass; verify UI renders correctly in both light and dark mode
  - _Requirements: 7.1–7.5, 8.1–8.7, 9.1–9.7, 10.1–10.3_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- All modules (Validator, Storage, ChartManager, View, Controller) are implemented as namespaces or plain functions within the single `js/app.js` file per TC-4
- Property tests use **fast-check** with a minimum of 100 iterations each; unit tests use **Jest** with `jsdom`
- Each property test task explicitly references the design property number and the requirements it validates
- Checkpoints ensure incremental validation after each major layer is complete
- The `crypto.randomUUID()` fallback (`Date.now() + Math.random()`) must be implemented for Safari 16 compatibility

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1", "3.1"] },
    { "id": 1, "tasks": ["2.2", "3.2"] },
    { "id": 2, "tasks": ["2.3", "2.4", "2.5", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["5.1", "5.2", "6.1", "7.1", "8.1"] },
    { "id": 4, "tasks": ["5.3", "5.4", "6.2", "8.2"] },
    { "id": 5, "tasks": ["6.3", "6.4", "7.2", "8.3", "8.4"] },
    { "id": 6, "tasks": ["10.1", "10.2", "10.3", "11.1"] },
    { "id": 7, "tasks": ["10.4", "11.2"] },
    { "id": 8, "tasks": ["13.1", "13.2", "14.1", "14.2", "15.1", "15.2", "16.1"] },
    { "id": 9, "tasks": ["13.3", "13.4", "14.3", "14.4", "14.7", "15.3", "15.4", "16.2"] },
    { "id": 10, "tasks": ["13.5", "13.6", "14.5", "14.6", "15.5", "15.6"] },
    { "id": 11, "tasks": ["14.8", "14.9", "15.7"] }
  ]
}
```
