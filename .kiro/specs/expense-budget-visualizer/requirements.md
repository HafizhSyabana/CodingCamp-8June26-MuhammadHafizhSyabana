# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses by category, view a running total balance, and visualize spending distribution through a pie chart. The app runs entirely in the browser using HTML, CSS, and Vanilla JavaScript, with all data persisted in the browser's Local Storage. No backend server or build toolchain is required.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of an item name, a numeric amount, and a category.
- **Category**: One of the predefined groupings for a transaction — Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Balance_Display**: The UI component at the top of the page that shows the total of all transaction amounts.
- **Chart**: The pie chart that visualizes spending distribution by category.
- **Input_Form**: The HTML form used to enter new transaction data.
- **Validator**: The client-side logic that checks Input_Form fields before a transaction is accepted.
- **Storage**: The browser's Local Storage API used to persist transaction data.
- **Item_Name**: The text label describing what was purchased.
- **Amount**: A positive numeric value representing the cost of a transaction in the user's local currency.

---

## Requirements

### Requirement 1: Add a Transaction via the Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, and category so that I can record a new expense.

#### Acceptance Criteria

1. THE Input_Form SHALL contain the following fields: Item_Name (text, maximum 100 characters), Amount (numeric), and Category (select with options Food, Transport, Fun).
2. THE Input_Form SHALL contain a submit button labeled "Add".
3. WHEN the user submits the Input_Form with all fields filled and an Amount in the range 0.01 to 999,999,999.99 inclusive, THE App SHALL create a new Transaction and add it to the Transaction_List.
4. WHEN a Transaction is successfully added, THE Input_Form SHALL reset Item_Name and Amount to empty and Category to its first option (Food).
5. IF the user submits the Input_Form with one or more empty fields, THEN THE Validator SHALL display an inline error message identifying which fields are missing.
6. IF the user enters a value outside the range 0.01 to 999,999,999.99 or a non-numeric value in the Amount field, THEN THE Validator SHALL display an error message stating that the amount must be a number between 0.01 and 999,999,999.99.

---

### Requirement 2: View and Manage the Transaction List

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list so that I can review and remove individual entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, each showing Item_Name, Amount (formatted to 2 decimal places), and Category.
2. WHILE the number of transactions exceeds the visible area of the Transaction_List, THE Transaction_List SHALL be scrollable.
3. THE Transaction_List SHALL display transactions in the order they were added, with the most recent at the top.
4. WHEN a user clicks the delete button (labeled "Delete") on a Transaction entry, THE App SHALL remove that Transaction from the Transaction_List and from Storage.
5. WHEN the Transaction_List contains no transactions, THE App SHALL display the placeholder message "No transactions yet."

---

### Requirement 3: Display and Update the Total Balance

**User Story:** As a user, I want to see the total of all my expenses at the top of the page so that I always know how much I have spent.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of the Amount values of all transactions currently in Storage, formatted to 2 decimal places.
2. WHEN a Transaction is added, THE Balance_Display SHALL update to display the correct sum of all transaction amounts without requiring a page reload.
3. WHEN a Transaction is deleted, THE Balance_Display SHALL update to display the correct sum of the remaining transaction amounts without requiring a page reload.
4. WHEN the Transaction_List is empty, THE Balance_Display SHALL show a value of 0.00.

---

### Requirement 4: Visualize Spending by Category with a Pie Chart

**User Story:** As a user, I want a pie chart that shows how my spending is distributed across categories so that I can identify where most of my money goes.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart where each slice is proportional to its Category's share of the total Amount, and each slice SHALL display the category name and its percentage of the total.
2. WHEN a Transaction is added, THE Chart SHALL update automatically to reflect the new category distribution.
3. WHEN a Transaction is deleted, THE Chart SHALL update automatically to reflect the updated category distribution.
4. THE Chart SHALL display a pre-assigned, visually distinguishable color for each Category (Food, Transport, Fun); categories with zero spend SHALL be excluded from the chart.
5. THE Chart SHALL display a color-coded legend entry AND a slice label for each visible Category, each showing the category name and its percentage.
6. WHEN all transactions are deleted, THE Chart SHALL display a text message indicating no data is available, with no slices rendered, and without throwing a runtime error.

---

### Requirement 5: Persist Data Across Sessions

**User Story:** As a user, I want my transaction data to be saved automatically so that my records are still available when I reopen the browser or refresh the page.

#### Acceptance Criteria

1. WHEN a Transaction is added, THE Storage SHALL persist the updated transaction list to Local Storage within 100ms.
2. WHEN a Transaction is deleted, THE Storage SHALL update Local Storage to remove the deleted entry within 100ms.
3. WHEN the App loads, THE App SHALL read all transactions from Local Storage and populate the Transaction_List, Balance_Display, and Chart with the stored data.
4. IF Local Storage contains no data on load, THEN THE App SHALL initialize with an empty Transaction_List, a Balance_Display value of 0.00, and an empty Chart state.
5. IF Local Storage contains data that cannot be parsed as valid JSON on load, THEN THE App SHALL initialize with an empty state (as in criterion 4) and SHALL NOT throw a runtime error.
6. IF a Storage write operation fails (e.g., quota exceeded), THEN THE App SHALL display a visible error message notifying the user that the transaction could not be saved.

---

### Requirement 6: Responsive and Accessible UI

**User Story:** As a user, I want the interface to be clean, readable, and usable on different screen sizes so that I can use the app comfortably on desktop or mobile.

#### Acceptance Criteria

1. THE App SHALL render without horizontal scrollbars on viewport widths of 320px and above.
2. THE App SHALL be structured using exactly one CSS file and exactly one JavaScript file, each in their respective subdirectory.
3. THE App SHALL load and be interactive in Chrome 109+, Firefox 109+, Edge 109+, and Safari 16+.
4. THE Input_Form, Transaction_List, Balance_Display, and Chart SHALL each have a non-empty, unique ARIA label or landmark role that a screen reader announces as a distinct name per component.
5. WHEN the user interacts with the Input_Form or deletes a transaction, THE App SHALL respond within 100ms in Chrome 109+, Firefox 109+, Edge 109+, and Safari 16+.
6. ALL interactive controls (form fields, submit button, delete buttons) SHALL be reachable and activatable via keyboard alone, and SHALL display a visible focus indicator when focused.

---

## Technical Constraints

- **TC-1 — Technology Stack**: THE App SHALL be built using only HTML, CSS, and Vanilla JavaScript. No frontend frameworks (React, Vue, Angular, etc.) are permitted.
- **TC-2 — Data Storage**: THE App SHALL use the browser Local Storage API as its sole persistence mechanism. No server-side storage is required.
- **TC-3 — Chart Library**: WHERE a chart library is used, THE App SHALL load it via a CDN `<script>` tag (e.g., Chart.js). No npm install or build step is required.
- **TC-4 — File Structure**: THE App SHALL contain exactly one CSS file inside the `css/` directory and exactly one JavaScript file inside the `js/` directory.

---

### Requirement 7: Sort Transactions

**User Story:** As a user, I want to sort my transaction list by amount or category so that I can quickly find and review entries in a meaningful order.

#### Acceptance Criteria

1. THE Transaction_List SHALL provide a sort control (e.g., a `<select>` or toggle buttons) with the following options: Amount Ascending, Amount Descending, and Category A-Z.
2. WHEN the user selects a sort option, THE Transaction_List SHALL re-render immediately to display transactions in the chosen order without requiring a page reload.
3. WHEN no sort option has been selected, THE Transaction_List SHALL display transactions in insertion order with the most recent entry at the top.
4. THE App SHALL apply sorting in-memory only; THE Storage SHALL preserve the original insertion order of transactions regardless of the sort control state.
5. WHEN a new Transaction is added or deleted while a sort option is active, THE Transaction_List SHALL re-render in the currently selected sort order after the add or delete operation.

---

### Requirement 8: Highlight Spending Over a Set Limit

**User Story:** As a user, I want to set a spending limit so that I receive a visual warning when my total balance exceeds it.

#### Acceptance Criteria

1. THE App SHALL provide an input control that accepts a positive numeric spending limit (value strictly greater than 0).
2. WHEN the user sets a valid spending limit, THE App SHALL persist the limit value to Local Storage within 100ms.
3. WHILE a spending limit is set and the value shown in Balance_Display exceeds the limit, THE Balance_Display SHALL apply a distinct visual highlight style (e.g., red color or warning border).
4. WHILE a spending limit is set and the value shown in Balance_Display is less than or equal to the limit, THE Balance_Display SHALL display without any highlight style.
5. WHEN no spending limit has been set, THE Balance_Display SHALL display without any highlight style.
6. THE App SHALL provide a clear or reset control for the spending limit; WHEN the user activates this control, THE App SHALL remove the stored limit and THE Balance_Display SHALL revert to its default style.
7. IF the user enters a non-positive value or a non-numeric value as the spending limit, THEN THE Validator SHALL display an inline error message and THE App SHALL not update the stored limit.

---

### Requirement 9: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between dark and light color schemes so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE App SHALL provide a toggle control (e.g., a button or checkbox) that switches the color scheme between light mode and dark mode.
2. WHEN the user activates the toggle control, THE App SHALL switch the active color scheme immediately without requiring a page reload.
3. WHEN a color scheme is selected, THE App SHALL persist the selected mode to Local Storage within 100ms.
4. WHEN the App loads, THE App SHALL read the stored color scheme preference from Local Storage and apply it before rendering content.
5. IF no color scheme preference is stored in Local Storage, THEN THE App SHALL default to light mode.
6. WHILE dark mode is active, THE Input_Form, Transaction_List, Balance_Display, and Chart section SHALL each remain readable, with sufficient color contrast between text and background.
7. WHILE light mode is active, THE Input_Form, Transaction_List, Balance_Display, and Chart section SHALL each remain readable, with sufficient color contrast between text and background.

---

### Requirement 10: Vertical UI Layout

**User Story:** As a user, I want all main sections stacked in a single column so that the layout is consistent and readable on any screen width.

#### Acceptance Criteria

1. THE App SHALL arrange the Balance_Display, Input_Form, Transaction_List, and Chart sections in a single vertical column layout on all viewport widths of 320px and above.
2. THE App SHALL render each of the four main sections at full container width, with no two sections placed side-by-side or in a multi-column grid arrangement.
3. THE App SHALL render without horizontal scrollbars at any viewport width of 320px and above when all four main sections are present.
