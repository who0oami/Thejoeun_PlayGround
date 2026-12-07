# V4 authentication foundation (local demo)

This branch is an incremental backend implementation, not a production payment service. UI, payments and PQC are not connected yet. Existing demo mode is retained when CUP_AUTH_KEY is absent; account IDs are blocked in that mode. With the key present, orders and admin routes require real account sessions. Do not start this branch with real customer data. Keep the key stable, outside Git. Back up the local SQLite DB before migration.

Set CUP_AUTH_KEY to a persistent random 32-byte hex key, CUP_ADMIN_EMAIL and CUP_ADMIN_PASSWORD (12+ characters) in a private local environment. Admin is created only at first startup; changing env password does not reset it. Use localhost only. No real card data. HTTP is only for local testing; deployed service requires HTTPS and hardened auth.

Endpoints: POST /auth/register {name,email,password}; POST /auth/login and /admin/login {email,password}; GET /auth/me; POST /auth/logout; GET /admin/customers. Bearer tokens expire in eight hours; database stores SHA-256 token digests. scrypt N=32768,r=8,p=3 with random per-user salt. AES-256-GCM encrypts name/email, with separated HMAC lookup key. Legacy orders remain separate.

Next: integrate RN login and secure token storage, admin login form, account-scoped cart, tests, mock payment state machine, signed receipt ML-DSA, authenticated hybrid PQC TLS experiment. Never describe password hashing as PQC or use a homegrown payment channel.

## UI integration
The RN login gate, registration, profile, logout and account-scoped cart are now wired. Sessions are memory-only deliberately: closing the app requires login again. Native cart uses a separate SQLite file per account; web cart and pending checkout keys are account-specific. Admin web signs in with email/password and displays masked customer emails and order totals. Existing guest cart is not migrated. Start the auth-enabled server with a stable key. Bind to loopback by default; use only synthetic accounts. Test on the Mac before merging. Payment and PQC remain separate work.
