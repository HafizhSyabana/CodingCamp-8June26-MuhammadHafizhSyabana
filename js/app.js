// Expense & Budget Visualizer — Main Application
// All modules (Validator, Storage, ChartManager, View, Controller) are
// implemented as namespaces / plain functions within this single file
// per TC-4 (exactly one JS file in js/).

// ---------------------------------------------------------------------------
// Data Model Primitives
// ---------------------------------------------------------------------------

/**
 * Generates a unique ID for a transaction.
 * Uses crypto.randomUUID() where available (modern browsers),
 * falling back to a Date.now() + Math.random() string for Safari 16 compat.
 *
 * @returns {string}
 */
function generateId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  // Fallback: Date.now() + Math.random() string
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

/**
 * Pre-assigned colors for each spending category.
 * Used by the chart renderer to keep colors consistent.
 */
const CATEGORY_COLORS = {
  Food:      '#FF6384',
  Transport: '#36A2EB',
  Fun:       '#FFCE56'
};

/**
 * In-memory transaction store — the single source of truth.
 * Populated from Storage on app load; updated by CRUD helpers.
 *
 * Each entry conforms to the Transaction object shape:
 *   { id: string, itemName: string, amount: number, category: string }
 *
 * @type {Array<{id: string, itemName: string, amount: number, category: string}>}
 */
let transactions = [];

/**
 * Current sort key for the transaction list. Session-only — not persisted.
 * Resets to 'default' (newest-first) on every page load.
 *
 * Valid values: 'default' | 'amount-asc' | 'amount-desc' | 'category-az'
 *
 * Requirements: 7.3, 7.5
 *
 * @type {string}
 */
let currentSort = 'default';

// ---------------------------------------------------------------------------
// Validator Module
// ---------------------------------------------------------------------------

/**
 * Clears a previously injected error span identified by an element's
 * aria-describedby attribute, then optionally injects a new error message.
 *
 * @param {HTMLElement} field  - The input/select element that may be invalid.
 * @param {string|null}  msg   - Error message to inject, or null to only clear.
 */
function _setFieldError(field, msg) {
  if (!field) return;
  const errorId = field.getAttribute('aria-describedby');
  if (!errorId) return;
  const errorSpan = document.getElementById(errorId);
  if (!errorSpan) return;

  if (msg) {
    errorSpan.textContent = msg;
  } else {
    errorSpan.textContent = '';
  }
}

/**
 * Validates the Add-Transaction form values.
 *
 * @param {string} itemName   - Raw value of the #item-name field.
 * @param {string} amountStr  - Raw value of the #amount field (as string).
 * @param {string} category   - Selected value of the #category field.
 * @returns {{ valid: boolean, errors: { itemName?: string, amount?: string } }}
 */
function validate(itemName, amountStr, category) {
  const errors = {};

  // --- Clear previous error messages ---
  const nameField   = document.getElementById('item-name');
  const amountField = document.getElementById('amount');
  _setFieldError(nameField,   null);
  _setFieldError(amountField, null);

  // --- Validate Item Name ---
  if (typeof itemName !== 'string' || itemName.trim() === '') {
    const msg = 'Item name is required.';
    errors.itemName = msg;
    _setFieldError(nameField, msg);
  }

  // --- Validate Amount ---
  const AMOUNT_ERROR_MSG = 'Amount must be a number between 0.01 and 999,999,999.99.';
  const amountNum = parseFloat(amountStr);

  if (
    amountStr === '' ||
    amountStr === null ||
    amountStr === undefined ||
    typeof amountStr === 'string' && amountStr.trim() === '' ||
    isNaN(amountNum) ||
    amountNum < 0.01 ||
    amountNum > 999999999.99
  ) {
    errors.amount = AMOUNT_ERROR_MSG;
    _setFieldError(amountField, AMOUNT_ERROR_MSG);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

// ---------------------------------------------------------------------------
// Storage Module
// ---------------------------------------------------------------------------

/**
 * Handles persistence of transactions to/from localStorage.
 *
 * Requirements: 5.1 – 5.6
 */
const Storage = {
  KEY: 'ebv_transactions',

  /**
   * Loads transactions from localStorage.
   *
   * - Returns `[]` when the key is absent (first visit or cleared storage).
   * - Returns `[]` if the stored value cannot be parsed as JSON (corrupt data),
   *   never throwing — the app degrades gracefully.
   *
   * @returns {Array<{id: string, itemName: string, amount: number, category: string}>}
   */
  load() {
    const raw = localStorage.getItem(this.KEY);
    if (raw === null) {
      return [];
    }
    try {
      return JSON.parse(raw);
    } catch (_e) {
      // Corrupt JSON — treat as empty list (Req 5.4 / 5.5)
      return [];
    }
  },

  /**
   * Persists the transactions array to localStorage.
   *
   * Wraps `setItem` in a try/catch so that a `QuotaExceededError`
   * (thrown when the browser's storage quota is full) propagates to the
   * Controller, which is responsible for displaying the error banner.
   *
   * @param {Array<{id: string, itemName: string, amount: number, category: string}>} transactions
   * @throws {DOMException} Re-throws QuotaExceededError / NS_ERROR_DOM_QUOTA_REACHED
   */
  save(transactions) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(transactions));
    } catch (err) {
      // Re-throw storage quota errors so the Controller can surface them (Req 5.6)
      throw err;
    }
  }
};

// ---------------------------------------------------------------------------
// Transaction Helpers
// ---------------------------------------------------------------------------

/**
 * Creates a new Transaction, prepends it to the in-memory `transactions`
 * array (most-recent-first order), persists it via Storage.save(), and
 * returns the updated array.
 *
 * Requirements: 1.3 (create transaction on submit), 2.3 (most recent first),
 *               5.1 (persist to localStorage within 100 ms)
 *
 * @param {string} itemName  - The transaction label.
 * @param {number} amount    - Positive numeric amount (already validated).
 * @param {string} category  - One of 'Food', 'Transport', 'Fun'.
 * @returns {Array<{id: string, itemName: string, amount: number, category: string}>}
 */
function addTransaction(itemName, amount, category) {
  const newTransaction = {
    id: generateId(),
    itemName,
    amount,
    category
  };

  // Prepend so the most-recent transaction is always at index 0 (Req 2.3)
  transactions.unshift(newTransaction);

  // Persist immediately (Req 5.1)
  Storage.save(transactions);

  return transactions;
}

/**
 * Removes the transaction with the given `id` from the in-memory `transactions`
 * array, persists the updated list via Storage.save(), and returns the updated
 * array.
 *
 * Requirements: 2.4 (remove from Transaction_List and Storage),
 *               5.2 (persist update within 100 ms)
 *
 * @param {string} id - The unique identifier of the transaction to remove.
 * @returns {Array<{id: string, itemName: string, amount: number, category: string}>}
 */
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);

  // Persist immediately (Req 5.2)
  Storage.save(transactions);

  return transactions;
}

// ---------------------------------------------------------------------------
// Sort Helper
// ---------------------------------------------------------------------------

/**
 * Returns a new sorted copy of the transactions array based on the given sort key.
 *
 * Pure function — never mutates the source array. A spread copy is made first
 * so the caller's array is always left intact (Requirement 7.4).
 *
 * Supported sort keys:
 *   'default'      — preserve insertion order (newest-first as stored)
 *   'amount-asc'   — lowest amount first
 *   'amount-desc'  — highest amount first
 *   'category-az'  — alphabetical by category name (A → Z)
 *
 * Requirements: 7.2, 7.4
 *
 * @param {Array<{id: string, itemName: string, amount: number, category: string}>} transactions
 *   Source array — not mutated.
 * @param {string} sortKey - One of 'default' | 'amount-asc' | 'amount-desc' | 'category-az'.
 * @returns {Array<{id: string, itemName: string, amount: number, category: string}>}
 *   A new array sorted according to the requested key.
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

// ---------------------------------------------------------------------------
// Balance Calculator
// ---------------------------------------------------------------------------

/**
 * Calculates the total balance from an array of transactions.
 *
 * Pure function — no side effects, no DOM access.
 *
 * Uses `Math.round(sum * 100) / 100` to avoid floating-point precision issues
 * that arise from directly summing IEEE 754 doubles (e.g. 0.1 + 0.2 = 0.30000000000000004).
 *
 * Requirements: 3.1, 3.2, 3.3, 3.4
 *
 * @param {Array<{amount: number}>} transactions - Array of transaction objects.
 * @returns {number} The sum of all amount values rounded to 2 decimal places,
 *                   or 0 when the array is empty.
 */
function calculateBalance(transactions) {
  if (!transactions || transactions.length === 0) {
    return 0.00;
  }
  const sum = transactions.reduce((acc, t) => acc + t.amount, 0);
  return Math.round(sum * 100) / 100;
}

// ---------------------------------------------------------------------------
// View Module
// ---------------------------------------------------------------------------

/**
 * Renders the #transaction-list `<ul>` element.
 *
 * Clears the list and re-renders one `<li>` per transaction.  When the array
 * is empty a placeholder paragraph is shown instead.
 *
 * Each `<li>` structure:
 *   <li data-id="{uuid}">
 *     <span class="item-name">{name}</span>
 *     <span class="item-amount">{amount formatted to 2 dp}</span>
 *     <span class="item-category">{category}</span>
 *     <button class="delete-btn" aria-label="Delete {name}">Delete</button>
 *   </li>
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5
 *
 * @param {Array<{id: string, itemName: string, amount: number, category: string}>} transactions
 */
function renderTransactionList(transactions) {
  const list = document.getElementById('transaction-list');
  if (!list) return;

  // Clear existing content (Req 2.1 — always re-render from current state)
  list.innerHTML = '';

  // Empty-state placeholder (Req 2.5)
  if (!transactions || transactions.length === 0) {
    const placeholder = document.createElement('li');
    placeholder.className = 'placeholder';
    placeholder.textContent = 'No transactions yet.';
    list.appendChild(placeholder);
    return;
  }

  // Render one <li> per transaction (Req 2.1, 2.3 — order is callers' responsibility)
  for (const tx of transactions) {
    const li = document.createElement('li');
    li.setAttribute('data-id', tx.id);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'item-name';
    nameSpan.textContent = tx.itemName;

    const amountSpan = document.createElement('span');
    amountSpan.className = 'item-amount';
    // Format to exactly 2 decimal places (Req 2.1)
    amountSpan.textContent = tx.amount.toFixed(2);

    const categorySpan = document.createElement('span');
    categorySpan.className = 'item-category';
    categorySpan.textContent = tx.category;

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.setAttribute('aria-label', `Delete ${tx.itemName}`);
    deleteBtn.textContent = 'Delete';

    li.appendChild(nameSpan);
    li.appendChild(amountSpan);
    li.appendChild(categorySpan);
    li.appendChild(deleteBtn);

    list.appendChild(li);
  }
}

/**
 * Derives the chart data object from an array of transactions.
 *
 * Pure function — no side effects, no DOM access.
 *
 * Computes per-category totals using CATEGORY_COLORS as the canonical source
 * of truth for which categories exist.  Categories whose total is exactly 0
 * are excluded from the result (Requirement 4.4).
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
 *
 * @param {Array<{category: string, amount: number}>} transactions - Current transactions.
 * @returns {{ labels: string[], data: number[], colors: string[] }}
 *   - labels: category names that have a non-zero total
 *   - data:   corresponding total amounts (same order as labels)
 *   - colors: corresponding hex color strings from CATEGORY_COLORS
 */
function deriveChartData(transactions) {
  // Initialise every known category to 0
  const totals = {};
  Object.keys(CATEGORY_COLORS).forEach(cat => { totals[cat] = 0; });

  // Accumulate amounts per category
  if (transactions && transactions.length > 0) {
    transactions.forEach(t => {
      if (Object.prototype.hasOwnProperty.call(totals, t.category)) {
        totals[t.category] += t.amount;
      }
    });
  }

  // Keep only categories with a positive total
  const visible = Object.entries(totals).filter(([, v]) => v > 0);

  return {
    labels: visible.map(([cat])    => cat),
    data:   visible.map(([, amt]) => amt),
    colors: visible.map(([cat])    => CATEGORY_COLORS[cat])
  };
}

// ---------------------------------------------------------------------------
// Chart Manager
// ---------------------------------------------------------------------------

/**
 * Manages the Chart.js pie chart lifecycle:
 * - Creates the chart on first call to render().
 * - Updates existing chart data on subsequent render() calls.
 * - Hides the canvas and shows #chart-empty-msg when there is no data.
 * - Shows the canvas and hides #chart-empty-msg when data exists.
 * - destroy() tears down the Chart.js instance (used on full reset).
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
 */
const ChartManager = {
  /** @type {Chart|null} */
  instance: null,

  /**
   * Creates or updates the pie chart based on the current transactions.
   *
   * @param {Array<{category: string, amount: number}>} transactions
   */
  render(transactions) {
    const canvas = document.getElementById('spending-chart');
    const emptyMsg = document.getElementById('chart-empty-msg');

    const { labels, data, colors } = deriveChartData(transactions);

    // No data — hide canvas, show empty message, destroy any existing instance
    if (labels.length === 0) {
      if (canvas)    canvas.hidden = true;
      if (emptyMsg)  emptyMsg.hidden = false;
      if (this.instance) {
        this.instance.destroy();
        this.instance = null;
      }
      return;
    }

    // Data exists — show canvas, hide empty message
    if (canvas)    canvas.hidden = false;
    if (emptyMsg)  emptyMsg.hidden = true;

    if (this.instance === null) {
      // First render — create a new Chart.js instance
      /* global Chart */
      this.instance = new Chart(canvas, {
        type: 'pie',
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: colors
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              display: true,
              position: 'bottom'
            },
            tooltip: {
              callbacks: {
                label(ctx) {
                  const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
                  const pct   = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : '0.0';
                  return `${ctx.label}: ${pct}%`;
                }
              }
            },
            datalabels: {
              // If chartjs-plugin-datalabels is loaded it will show slice labels;
              // it is optional — the tooltip already satisfies the requirement.
              formatter(value, ctx) {
                const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
                const pct   = total > 0 ? ((value / total) * 100).toFixed(1) : '0.0';
                return `${ctx.chart.data.labels[ctx.dataIndex]}: ${pct}%`;
              }
            }
          }
        }
      });
    } else {
      // Subsequent render — update data in-place and call chart.update()
      this.instance.data.labels                      = labels;
      this.instance.data.datasets[0].data            = data;
      this.instance.data.datasets[0].backgroundColor = colors;
      this.instance.update();
    }
  },

  /**
   * Destroys the Chart.js instance and resets the reference to null.
   * Called when all transactions are cleared (full reset).
   */
  destroy() {
    if (this.instance) {
      this.instance.destroy();
      this.instance = null;
    }
  }
};

// ---------------------------------------------------------------------------
// Balance / Balance Renderer
// ---------------------------------------------------------------------------

/**
 * Updates the #balance-display element to show the current total balance.
 *
 * Calls calculateBalance() to derive the sum, then formats it to exactly
 * 2 decimal places via toFixed(2) before writing to the DOM.
 *
 * Requirements: 3.1, 3.2, 3.3, 3.4
 *
 * @param {Array<{amount: number}>} transactions - The current transaction list.
 */
function renderBalance(transactions) {
  const balanceDisplay = document.getElementById('balance-display');
  if (!balanceDisplay) return;
  const balance = calculateBalance(transactions);
  balanceDisplay.textContent = balance.toFixed(2);
}

// ---------------------------------------------------------------------------
// Controller — Form Submit Handler
// ---------------------------------------------------------------------------

/**
 * Shows the storage-quota error banner.
 *
 * @param {string} [msg] - Optional override message; defaults to quota-exceeded copy.
 */
function _showErrorBanner(msg) {
  const banner = document.getElementById('error-banner');
  if (!banner) return;
  banner.textContent = msg || 'Could not save: storage quota exceeded.';
  banner.hidden = false;
}

/**
 * Hides the storage-quota error banner.
 */
function _hideErrorBanner() {
  const banner = document.getElementById('error-banner');
  if (!banner) return;
  banner.hidden = true;
}

/**
 * Handles the Add-Transaction form's `submit` event.
 *
 * Steps (per design doc):
 *  1. Prevent default browser form submission.
 *  2. Hide any previously visible error banner (Req 5.6).
 *  3. Read #item-name, #amount, #category field values.
 *  4. Call validate() — it also injects inline DOM errors on failure.
 *  5. If invalid: return early (inline errors already displayed).
 *  6. If valid: call addTransaction() wrapped in try/catch for Storage errors.
 *  7. If Storage throws (quota exceeded): show error banner and return.
 *  8. Reset the form (Req 1.4).
 *  9. Re-render transaction list, balance display, and chart (Req 3.2, 4.2).
 *
 * Requirements: 1.3, 1.4, 1.5, 1.6, 3.2, 4.2, 5.1, 5.6
 *
 * @param {Event} event - The DOM submit event.
 */
function handleFormSubmit(event) {
  event.preventDefault();

  // Hide any previously displayed error banner
  _hideErrorBanner();

  // Read field values
  const itemNameField = document.getElementById('item-name');
  const amountField   = document.getElementById('amount');
  const categoryField = document.getElementById('category');

  const itemName  = itemNameField  ? itemNameField.value  : '';
  const amountStr = amountField    ? amountField.value    : '';
  const category  = categoryField  ? categoryField.value  : '';

  // Validate — also injects inline error messages into the DOM (Req 1.5, 1.6)
  const { valid } = validate(itemName, amountStr, category);
  if (!valid) {
    return; // Inline errors already rendered by validate()
  }

  // Attempt to persist via addTransaction (which calls Storage.save internally)
  try {
    addTransaction(itemName, parseFloat(amountStr), category);
  } catch (_err) {
    // Storage quota exceeded (Req 5.6)
    _showErrorBanner('Could not save: storage quota exceeded.');
    return;
  }

  // Reset the form (Req 1.4)
  const form = document.getElementById('transaction-form');
  if (form) {
    form.reset();
  }

  // Re-render the three dependent components (Req 3.2, 4.2)
  renderTransactionList(sortTransactions(transactions, currentSort));
  renderBalance(transactions);
  ChartManager.render(transactions);
}

// ---------------------------------------------------------------------------
// Controller — Delete Button Handler (event delegation on #transaction-list)
// ---------------------------------------------------------------------------

/**
 * Handles click events on the #transaction-list via event delegation.
 *
 * Because delete buttons are dynamically inserted on every render, a single
 * listener on the stable container is used instead of per-button listeners.
 *
 * Steps:
 *  1. Check if the clicked element has class `delete-btn`; ignore all others.
 *  2. Find the closest <li> ancestor and read its `data-id` attribute.
 *  3. Call deleteTransaction(id) — removes from in-memory array and Storage (Req 2.4, 5.2).
 *  4. Re-render the transaction list, balance display, and chart (Req 3.3, 4.3).
 *
 * Requirements: 2.4, 3.3, 4.3, 5.2
 *
 * @param {MouseEvent} event - The click event bubbled up to the list container.
 */
function handleListClick(event) {
  // Only act when a delete button was clicked (event delegation guard)
  if (!event.target.classList.contains('delete-btn')) {
    return;
  }

  // Walk up to the <li> that owns this delete button and read its data-id
  const li = event.target.closest('li');
  if (!li) return;

  const id = li.dataset.id;
  if (!id) return;

  // Remove from in-memory array and persist to Storage (Req 2.4, 5.2)
  deleteTransaction(id);

  // Re-render all three dependent components (Req 3.3, 4.3)
  renderTransactionList(sortTransactions(transactions, currentSort));
  renderBalance(transactions);
  ChartManager.render(transactions);
}

// ---------------------------------------------------------------------------
// Controller — App Initializer
// ---------------------------------------------------------------------------

/**
 * Bootstraps the application:
 *  1. Loads persisted transactions from Local Storage (Req 5.3).
 *  2. Performs the initial render of list, balance, and chart.
 *  3. Attaches the form submit handler (Req 1.3).
 *  4. Attaches the list click handler for delete delegation (Req 2.4).
 *
 * Called once via DOMContentLoaded.
 *
 * Requirements: 5.3, 5.4
 */
function initApp() {
  // Load persisted state (Req 5.3 — populate on load; 5.4 — empty when no data)
  transactions = Storage.load();

  // Initial render
  renderTransactionList(sortTransactions(transactions, currentSort));
  renderBalance(transactions);
  ChartManager.render(transactions);

  // Wire form submit handler (Req 1.3)
  const form = document.getElementById('transaction-form');
  if (form) {
    form.addEventListener('submit', handleFormSubmit);
  }

  // Wire delete handler via event delegation on the list container (Req 2.4)
  const list = document.getElementById('transaction-list');
  if (list) {
    list.addEventListener('click', handleListClick);
  }
}

// Boot when the DOM is ready
document.addEventListener('DOMContentLoaded', initApp);

// ---------------------------------------------------------------------------
// Test / Node.js export (browser ignores this block)
// ---------------------------------------------------------------------------
/* istanbul ignore next */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { generateId, CATEGORY_COLORS, transactions, currentSort, validate, _setFieldError, Storage, addTransaction, deleteTransaction, sortTransactions, calculateBalance, deriveChartData, renderBalance, renderTransactionList, ChartManager, handleFormSubmit, handleListClick, initApp, _showErrorBanner, _hideErrorBanner };
}
