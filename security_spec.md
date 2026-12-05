# Security Specification — Ferretería Hernández POS

## 1. Data Invariants
1. **Store Ownership**: A store document `/stores/{storeId}` can only be read or written when `request.auth != null`, `request.auth.token.email_verified == true`, `storeId == request.auth.uid`, and `ownerId == request.auth.uid`.
2. **Master Gate Hierarchy**: All subcollections (`products`, `clients`, `invoices`, and `invoices/{invoiceId}/items`) verify ownership against `storeId == request.auth.uid`, `resource.data.ownerId == request.auth.uid`, and parent store existence (`exists(/databases/$(database)/documents/stores/$(storeId))`).
3. **Immutable Audit Fields**: `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Invoice Terminal State Locking**: Invoices start with `status == 'pagada'` and may only transition once from `'pagada'` to `'anulada'` (updating only `status` and `updatedAt`). Invoices cannot be deleted.
5. **PII Isolation**: Client records (`email`, `phone`, `address`, `documentId`) are strictly restricted to the owning `storeId == request.auth.uid` on both `get` and `list`.
6. **Zero Shadow Fields & Bounded Strings**: Every entity enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and explicit `.size()` bounds on every string and ID.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read `/stores/uid1/products/p1` with `request.auth == null`.
2. **Cross-Tenant Store Spoofing**: Create `/stores/uid2` while authenticated as `uid1`.
3. **Identity Spoofing on Product**: Create `/stores/uid1/products/p1` with `ownerId: "uid2"`.
4. **Unverified Email Bypass**: Write `/stores/uid1/products/p1` with `email_verified: false`.
5. **Shadow Ghost Field**: Create `/stores/uid1/clients/c1` with extra field `isVipAdmin: true`.
6. **Oversized ID Poisoning**: Create `/stores/uid1/products/${'a'.repeat(200)}` (exceeds 128 chars or invalid regex).
7. **Oversized String Exhaustion**: Create `/stores/uid1/products/p1` with `name` of 500 chars (max 120).
8. **Timestamp Forgery**: Create `/stores/uid1/invoices/inv1` with client-supplied `createdAt` not equal to `request.time`.
9. **Immutable Owner Mutation**: Update `/stores/uid1/products/p1` changing `ownerId`.
10. **Invoice Terminal Bypass**: Update an already `'anulada'` invoice back to `'pagada'`, or modify `total` on a `'pagada'` invoice.
11. **Invoice Deletion**: Attempt `delete` on `/stores/uid1/invoices/inv1`.
12. **Blanket List Query**: Query `/stores/uid2/clients` as `uid1` without owning `storeId`.
