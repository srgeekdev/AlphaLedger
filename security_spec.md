# Security Specification for Alpha Ledger

## 1. Data Invariants
1. A user can only read, write, update, or delete their own user profile document.
2. A user can only write, read, update, or delete their own cached calculator inputs.
3. A user can only read, write, update, or delete sandbox stock items that they own (`ownerId == request.auth.uid`).
4. Sandbox stock ids and ticker values must be alphanumeric string types with strict character limits to prevent Denial of Wallet resource exhausting attacks.
5. Critical timestamps like `createdAt` and `updatedAt` must be set via server timestamps `request.time`.

## 2. The "Dirty Dozen" Payloads (Malicious Attacks)

### Attack 1: Rogue Profile Creation
*   **Target**: `/users/attacker_uid`
*   **Payload**: `{"uid": "victim_uid", "email": "victim@gmail.com"}`
*   **Objective**: Impersonate another user by writing their UID into the attacker's path.
*   **Expectation**: `PERMISSION_DENIED` since `request.auth.uid` must match the document ID.

### Attack 2: Rogue Profile Read
*   **Target**: Get `/users/victim_uid`
*   **Objective**: Read another user's PII profile information.
*   **Expectation**: `PERMISSION_DENIED` since read is restricted to owner only.

### Attack 3: High-Jack Calculator Inputs
*   **Target**: `/users/victim_uid/calculator/inputs`
*   **Payload**: `{"ticker": "SBIN", "currentQuantity": "100"}`
*   **Objective**: Spoof or alter another user's calculator inputs.
*   **Expectation**: `PERMISSION_DENIED` because the request must be authenticated and matching the user's ID.

### Attack 4: Shadow Fields in Calculator Inputs
*   **Target**: `/users/attacker_uid/calculator/inputs`
*   **Payload**: `{"ticker": "SBIN", "currentQuantity": "100", "isAdmin": true, "ghostKey": "malicious"}`
*   **Objective**: Inject undocumented properties to bloated memory size or escalate privileges.
*   **Expectation**: `PERMISSION_DENIED` due to strict key size checking.

### Attack 5: Poison Sandbox Stock ID
*   **Target**: `/users/attacker_uid/sandboxStocks/SOME_HUGE_1MB_GARBAGE_ID_...`
*   **Payload**: `{"id": "some_id", "ticker": "S", "currentQuantity": "10"}`
*   **Objective**: Poison document IDs with enormous size to inflate database storage charges.
*   **Expectation**: `PERMISSION_DENIED` (due to `isValidId()` check restricting document length and format).

### Attack 6: Unauthenticated Sandbox Stock Read
*   **Target**: `/users/victim_uid/sandboxStocks/stock1`
*   **Objective**: Fetch other users' portfolio assets with no login.
*   **Expectation**: `PERMISSION_DENIED`.

### Attack 7: Sandbox Stock Owner Spoofing
*   **Target**: `/users/attacker_uid/sandboxStocks/stock1`
*   **Payload**: `{"id": "stock1", "ticker": "TCS", "currentQuantity": "10", "currentAveragePrice": "3000", "ownerId": "victim_uid"}`
*   **Objective**: Bind the stock to a victim's user ID.
*   **Expectation**: `PERMISSION_DENIED` since `ownerId` must strictly match the authenticated user's ID.

### Attack 8: Overriding Sandbox Stock Owner in Update
*   **Target**: Update `/users/attacker_uid/sandboxStocks/stock1`
*   **Payload**: `{"ownerId": "victim_uid"}`
*   **Objective**: Attempt to reassign ownership of a portfolio stock.
*   **Expectation**: `PERMISSION_DENIED` since `ownerId` must remain immutable.

### Attack 9: Temporal Integrity Tampering (Client Timestamp)
*   **Target**: `/users/attacker_uid/sandboxStocks/stock1`
*   **Payload**: `{"id": "stock1", "ticker": "TCS", "currentQuantity": "10", "currentAveragePrice": "3000", "ownerId": "attacker_uid", "createdAt": "1999-01-01T00:00:00Z"}`
*   **Objective**: Backdate the timestamp to bypass sync rules or audit trails.
*   **Expectation**: `PERMISSION_DENIED` because `createdAt` must strictly match the server-generated `request.time`.

### Attack 10: Value Poisoning (Enormous Quantity or Name)
*   **Target**: `/users/attacker_uid/sandboxStocks/stock1`
*   **Payload**: `{"id": "stock1", "ticker": "TCS", "name": "A".repeat(5000), "currentQuantity": "10", "currentAveragePrice": "3000", "ownerId": "attacker_uid"}`
*   **Objective**: Cause UI truncation or DB memory overflow with huge text payloads.
*   **Expectation**: `PERMISSION_DENIED` due to size check validators.

### Attack 11: Wildcard Client Listing
*   **Target**: Collection list `/users/victim_uid/sandboxStocks` without restricting query filter
*   **Objective**: Attempt to scrape portfolio datasets.
*   **Expectation**: `PERMISSION_DENIED` if the client does not query matching the exact owner.

### Attack 12: Invalid Ticker Format Hijack
*   **Target**: `/users/attacker_uid/sandboxStocks/stock1`
*   **Payload**: `{"id": "stock1", "ticker": "INVALID-SYMBOL-!@#$%", "currentQuantity": "10", "currentAveragePrice": "3000", "ownerId": "attacker_uid"}`
*   **Objective**: Break UI layout and external API routers with illegal ticker symbols.
*   **Expectation**: `PERMISSION_DENIED` due to format match validating in `isValidId`.

---

## 3. Conceptual Test Runner Definitions

Conceptual checks used to run and block standard inputs in our `firestore.rules`:
*   All operations requiring auth must reject callers with `request.auth == null`.
*   All create schema operations must enforce key counts and mandatory properties.
*   Updating a user profile, inputs, or stock forces immutability rules.
