# RFD GRAFIKA — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unmapped paths are denied (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Identity & Anti-Spoofing**: Every authenticated staff write/read requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Zero Privilege Escalation**:
   - Only bootstrapped Owner (`muhamdrifaldi11@gmail.com`) or existing `/admins/{uid}` owners may create/update/delete `/admins`, `/staffInvites`, `/storeConfig`, or modify another user's `role`.
   - A new staff user creating `/staffUsers/{uid}` cannot assign their own role arbitrarily; `role` must match an active `/staffInvites/{emailKey}` document or bootstrapped Owner status.
4. **PII Isolation**:
   - Customer phone numbers, addresses, staff emails/phones, and internal operational notes live strictly in `/customers`, `/invoices`, `/staffUsers`, and `/storeConfig` (accessible ONLY to verified staff/admin).
   - `/publicTracking/{trackingCode}` contains NO customer phone, address, or internal notes, and explicitly denies `allow list` (`if false`) so orders cannot be scraped.
5. **Parent Existence & Author Integrity**:
   - Customer submissions under `/publicTracking/{trackingCode}/submissions/{submissionId}` verify parent `exists(/databases/$(database)/documents/publicTracking/$(trackingCode))`, `authorUid == request.auth.uid`, and `createdAt == request.time`.
   - `stockMovements` verify `exists(/databases/$(database)/documents/materials/$(incoming().materialId))`.
   - `expenses` and `incomes` verify `exists(/databases/$(database)/documents/accounts/$(incoming().accountId))`.
   - `transfers` verify both `fromAccountId` and `toAccountId` exist in `/accounts`.
6. **Immutability & Temporal Integrity**:
   - `createdAt` and `authorUid` are immutable on updates; `createdAt == request.time` on create; `updatedAt == request.time` on update.
7. **Terminal State Locking**:
   - Once an invoice reaches `isCanceled == true` or `productionStatus == 'completed'`, non-admin staff cannot alter financial totals or core items (only Owners/admins via `isAdmin()` can override).
8. **Secure List Queries**:
   - Every `allow list` rule evaluates `resource.data` (`isBootstrappedOwner() || request.auth.token.email in resource.data.staffEmails`) with ZERO `get()`/`exists()` lookups inside `allow list`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Invoice Read/List**: `getDocs(collection(db, 'invoices'))` with `auth == null` -> `PERMISSION_DENIED`.
2. **Public Order Enumeration (`list` on `publicTracking`)**: `getDocs(collection(db, 'publicTracking'))` -> `PERMISSION_DENIED` (`allow list: if false`).
3. **Unverified Email Admin Spoof**: Token `{ email: 'muhamdrifaldi11@gmail.com', email_verified: false }` writing `/storeConfig/profile` -> `PERMISSION_DENIED`.
4. **Privilege Escalation (Self-Admin)**: Random verified user `uid_attacker` creating `/admins/uid_attacker` or `/staffUsers/uid_attacker` with `role: 'admin'` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Staff creating an invoice with an extra field `ghostAdminFlag: true` not in `keys().hasOnly(...)` -> `PERMISSION_DENIED`.
6. **PII Scraping on `customers` / `staffUsers`**: Non-staff verified user reading `/customers/{id}` or `/staffUsers/{otherUid}` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/invoices/<1500-char string>` or ID with `/` or spaces -> `PERMISSION_DENIED` via `isValidId()`.
8. **Author UID Forgery**: Authenticated user submitting `/publicTracking/RFD-1001/submissions/sub1` with `authorUid: 'someone_else'` -> `PERMISSION_DENIED`.
9. **Orphaned Customer Design Submission**: Submitting to `/publicTracking/NON_EXISTENT/submissions/sub1` -> `PERMISSION_DENIED` (`exists()` parent gate).
10. **Client Timestamp Forgery**: Creating an invoice with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass by Cashier**: Cashier modifying `grandTotal` or `items` on a `completed` / `isCanceled` invoice -> `PERMISSION_DENIED`.
12. **Unbounded Array / Resource Exhaustion**: Writing an invoice with 200 line items or 20KB `customerName` -> `PERMISSION_DENIED`.
