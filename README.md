# KEC CRM

Sales-side application: pipeline, contracts, billing and customer operations.
The identity core (users, roles, approval gate, demo credentials) is kept in
sync with `kec-erp`.

## Demo accounts

Seeded by `npm run seed` in `backend` (`SEED_DEMO_USERS=1`). All passwords are
`Passw0rd!`. Each account exists under both `@kec.local` and `@kec.in`.

| Login                 | Role                     |
| --------------------- | ------------------------ |
| admin                 | CRM Head (Super Admin)   |
| ceo                   | CEO                      |
| director              | PMC Project Director     |
| pm                    | Project Manager          |
| site                  | Site Engineer            |
| procurement           | Procurement              |
| stores                | Store Keeper             |
| finance               | Commercial and Finance   |
| compliance            | Compliance and Docs      |
| hr                    | HR                       |
| backoffice            | General                  |
| developer             | Developer                |
| sales                 | Sales Head (CRM-only)    |

Role catalogue: the 9 native CRM roles plus the 13 ERP-parity roles in
`backend/src/modules/admin/role.seed.ts`. New roles sync on every backend boot
(`seed-sync.ts`); users are seeded only by the seed script.
