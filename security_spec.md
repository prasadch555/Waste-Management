# Security Specification — Smart Waste Collection Scheduling and Monitoring System

## Data Invariants
1. **Default Deny**: All unmatched Firestore paths are explicitly denied.
2. **Email Verification Gate**: All mutating client operations require an authenticated Firebase user with `request.auth.token.email_verified == true`.
3. **Role Protection**: Citizens cannot self-assign `role: "admin"` or `role: "worker"`. Admin access is strictly verified via `request.auth.token.email == 'pannidurgach555@gmail.com' && request.auth.token.email_verified == true` or existence in `/admins/{uid}`.
4. **PII Isolation**: User profiles (`/users/{userId}`) containing `email`, `phone`, and `address` are strictly readable only by the profile owner or an admin. Public homepage counts live separately in `/publicStats/summary` with zero PII.
5. **Ownership & Query Enforcement**: `allow list` on `/pickupRequests`, `/workerAssignments`, `/statusHistory`, and `/notifications` validates `resource.data` directly (owner UID, assigned worker UID, or admin).
6. **Terminal State Locking**: Once a `PickupRequest` reaches `Completed` or `Rejected`, non-admin users cannot modify it.
7. **Strict Validation & Size Bounds**: Every `create` and `update` calls a standalone `isValid[Entity]()` helper enforcing allowed/required keys, primitive types, numeric ranges, and string `.size()` limits.
8. **Immutable Audit History**: `statusHistory` entries cannot be modified after creation by non-admins.
9. **Temporal Integrity**: Non-admin creates/updates verify `createdAt == request.time` or `updatedAt == request.time`.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/demo-citizen-1`
2. Unauthenticated write to `/pickupRequests/req-999`
3. Verified citizen creating `/users/{ownUid}` with `role: "admin"`
4. Verified citizen updating `/users/{ownUid}` to escalate `role: "worker"`
5. Verified citizen spoofing `userId` of another user when creating a `PickupRequest`
6. Verified citizen creating a `PickupRequest` with pre-approved `status: "Completed"`
7. Verified citizen injecting a shadow field `isVerified: true` into a `PickupRequest` update
8. Verified citizen reading another citizen's `PickupRequest` via `get` or unfiltered `list`
9. Verified citizen sending a 10KB junk string into `pickupAddress` or document ID
10. Assigned worker modifying `wasteQuantity` or `citizenPhone` on a `PickupRequest`
11. Assigned worker reverting a `Completed` pickup back to `Submitted`
12. Unverified email matching admin string attempting admin write on `/wasteCategories`
