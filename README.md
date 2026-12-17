# BillBuddy – Financial Management

BillBuddy is a MERN application for tracking personal bills, due dates, payments, and spending. This repository is the Software Developer Intern assessment project for Frigga Cloud Labs.

## A. Project Overview

People lose track of rent, electricity, WiFi, mobile recharges, EMIs, insurance, and subscriptions. Due dates sit in different apps, reminders get buried, and a missed date turns into a late fee.

BillBuddy is one signed-in place to record those bills, see what is pending, overdue, or paid, and review spending by month and category. It is aimed at an individual who wants a clear view of upcoming and past household bills, not at a bank or a multi-company billing platform.

The React app sends each change to the Express API. The API checks the request, stores the bill on that user’s MongoDB account, and returns the updated record. A scheduler on the server also turns due dates into in-app reminders.

## B. Features and Functionality

These features are implemented in this repository:

- Registration, login, and logout. Login accepts an email or a 10-digit Indian mobile number.
- Passwords are hashed with bcrypt (cost 12). The API never returns the hash.
- Login sets an httpOnly JWT cookie named `billbuddy_token` (HS256). “Remember me” lasts 30 days. Otherwise the cookie lasts 12 hours.
- Forgot-password and reset-password. Email is sent only when SMTP is configured. In development, if email is not configured, the API returns a reset link in the JSON response so the reset form can open. Production does not return that link.
- Profile update for name, email, and phone.
- Create, edit, and delete bills. Every bill query is limited to the signed-in user.
- Categories: Rent, Utilities, Internet, Mobile, Subscription, Loan, Insurance, and Other. Settings can also keep extra categories in the browser.
- Recurrence: one-time, weekly, monthly, quarterly, or yearly. Marking a recurring bill paid creates the next cycle as a new pending bill when that due day does not already exist and the series has no other pending cycle.
- Payment tracking: mark paid, mark unpaid, and a payment history stored on the bill.
- Overdue is calculated when a bill is still pending and the due date is before today. It is not stored as its own status, and bills are not auto-marked paid.
- In-app reminders for 7 days, 3 days, 1 day, the due date, and daily while overdue, plus an optional custom reminder time on a bill.
- Notification centre: list, filter, mark read, and clear. The scheduler refreshes reminders about every 5 minutes.
- Email and SMS reminders exist in the code and stay off until SMTP, Twilio, or MSG91 is configured.
- Dashboard totals: monthly expenses for the current calendar month, all-time paid, pending, overdue, and upcoming bills due in the next 7 days.
- Expense analytics for 12 months, 6 months, 3 months, 1 month (the current calendar month), and a custom date range. Charts include monthly expenses, category share, paid versus unpaid, and a spending trend. The default range is 6 months.
- Calendar of due dates.
- Search and filters on All Bills.
- Settings for theme, currency, date format, hidden amounts, reminder preferences, a local app PIN, and an optional platform biometric check stored in this browser.
- Export of the signed-in user’s bills from the browser.
- CSV-style download is generated in the browser from bills already loaded for that user.

The app PIN and biometric check are local to the browser. They are not a second password on the server.

## C. Technology Stack

| Layer | What this project uses |
| --- | --- |
| UI | React 18, Vite 5 |
| HTTP client | Axios, with credentials |
| Charts | Recharts |
| API | Node.js 18+, Express 4 |
| Database | MongoDB through Mongoose 8 |
| Validation | Zod |
| Auth | jsonwebtoken, bcryptjs, cookie-parser |
| Security headers and CORS | helmet, cors |
| Email | nodemailer, used only when SMTP variables are set |
| SMS | Twilio or MSG91 HTTP calls, used only when those variables are set |
| Dev runner | concurrently, from the root `npm run dev` script |
| Optional demo database | mongodb-memory-server when `MONGODB_URI=memory` |

There is no React Router package. Screens are state plus the History API in `client/src/navigation.js`.

## D. Application Architecture

```mermaid
flowchart LR
  React[React frontend] --> API[API requests]
  API --> Routes[Express routes]
  Routes --> Middleware[Middleware]
  Middleware --> Controllers[Controllers]
  Controllers --> Models[Mongoose models]
  Models --> DB[(MongoDB)]
```

### Frontend

The Vite app in `client/` renders one React tree from `client/src/main.jsx`. `App.jsx` holds the signed-in session and the bill list. Axios calls `/api` with `withCredentials: true`. In development, Vite proxies `/api` to `http://127.0.0.1:5000`. Set `VITE_API_URL` only when the API is on another host.

### Backend

`server/src/index.js` loads environment variables, connects to MongoDB, then mounts helmet, CORS, the cookie parser, JSON parsing (100kb limit), and morgan. Routes live under `/api/auth`, `/api/bills`, and `/api/notifications`. Unknown routes and thrown errors go through `middleware/errorHandler.js`.

### Database

Three Mongoose models:

- `User` — name, email, phone, password hash, reset-token fields, notification preferences.
- `Bill` — title, amount, category, due date, `pending` or `paid`, note, payment history, recurrence, series id. Overdue is computed, not stored.
- `Notification` — reminder and payment notices for one user.

### Request-response workflow

1. The React screen calls a function in `client/src/api/`.
2. Axios sends JSON to `/api/...` and includes the login cookie.
3. Express matches the route.
4. Middleware runs as needed: rate limit, Zod `validateBody`, and `requireAuth`.
5. The controller reads or writes through the Mongoose model.
6. The controller returns `{ success, data }` or `{ success: false, message }`.
7. If the cookie is missing or expired, protected routes return 401 and the client sends the user back to the sign-in screen.

Creating a bill is the same path: `BillForm` builds the payload, `createBill` posts to `/api/bills`, Zod checks it, `createBill` in the bill controller saves a `Bill` owned by `req.user`, and the response is merged into the list on screen.

A separate scheduler calls the notification service on startup and about every 5 minutes. That path does not come from a button click.

## E. Project Folder Structure

The tree matches the code that is actually here. Empty `pages/`, `hooks/`, `context/`, and `services/` folders were not added, because screens live in `App.jsx` and `components/`, and API calls live in `api/`.

```text
BillBuddy/
├── client/
│   ├── public/                     # static files (currently empty)
│   ├── src/
│   │   ├── api/                    # Axios: auth, bills, notifications
│   │   ├── components/             # screens and UI pieces
│   │   ├── styles/                 # CSS, imported from styles/index.css
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── navigation.js
│   │   ├── constants.js
│   │   ├── biometric.js
│   │   ├── exportData.js
│   │   └── profileStore.js
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/                 # env.js, db.js
│   │   ├── controllers/            # auth, bills, notifications
│   │   ├── jobs/                   # notification scheduler
│   │   ├── middleware/             # requireAuth, validate, rateLimit, errors
│   │   ├── models/                 # User, Bill, Notification
│   │   ├── routes/                 # /api/auth, /api/bills, /api/notifications
│   │   ├── scripts/                # seed.js, testRecurrence.js, testAnalytics.js
│   │   ├── services/               # notification sync, optional SMS
│   │   ├── utils/                  # recurrence, analytics, phone
│   │   ├── validators/             # Zod schemas
│   │   └── index.js
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── docs/screenshots/               # UI images used in this README
├── .gitignore
├── .vscode/extensions.json         # recommends the Code0 extension
├── package.json
├── package-lock.json
├── start-billbuddy.bat             # local Windows shortcut; path is fixed to this machine
└── README.md
```

### CSS

`client/src/main.jsx` imports `client/src/styles/index.css`. That file imports the stylesheets below in the same order as the previous single stylesheet, and `shell.css` stays last.

| File | What it styles |
| --- | --- |
| `base.css` | Tokens, light and dark theme variables, reset |
| `dashboard.css` | Summary cards and focus lists |
| `analytics.css` | Expense analytics |
| `calendar.css` | Calendar and bill detail |
| `layout.css` | Shared workspace layout |
| `bills.css` | All Bills page |
| `components.css` | Forms, buttons, reminders, dialogs, toasts |
| `responsive.css` | Shared breakpoints |
| `chrome.css` | Sidebar, top bar, notification panel |
| `settings.css` | Settings |
| `profile.css` | Profile |
| `auth.css` | Sign-in and registration |
| `states.css` | History, empty states, skeletons |
| `theme.css` | Late colour surfaces |
| `shell.css` | Navigation rail. Loaded last so the rail layout wins |

`node_modules/`, `server/.env`, and `client/dist/` stay on disk when you install or build. They are gitignored.

## F. Installation and Setup

### Prerequisites

- Node.js 18 or newer, and npm
- A MongoDB database, or the built-in `memory` mode for a temporary database

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd <repository-folder>
```

### 2. Install root tools

```bash
npm install
```

### 3. Install the frontend

```bash
npm install --prefix client
```

### 4. Install the backend

```bash
npm install --prefix server
```

`npm run install:all` runs the client and server installs.

### 5. Configure environment variables

```bash
copy server\.env.example server\.env
```

On macOS or Linux:

```bash
cp server/.env.example server/.env
```

Edit `server/.env` on your computer. Do not commit it.

### 6. Connect MongoDB

- `MONGODB_URI=memory` starts an in-memory database. Data is gone when the API stops.
- For data that survives a restart, set `MONGODB_URI` to your own `mongodb://` or `mongodb+srv://` URI.

The API checks this value at startup in `server/src/config/env.js`.

### 7. Start the backend

```bash
npm run dev:server
```

API: http://localhost:5000

### 8. Start the frontend

In a second terminal:

```bash
npm run dev:client
```

UI: http://localhost:5173

### Both at once

From the repository root:

```bash
npm run dev
```

`start-billbuddy.bat` runs that same command from a fixed folder on this Windows machine. Use `npm run dev` on any other computer.

Production-style commands already in the project:

```bash
npm run build
npm start
```

`npm run build` creates `client/dist`. `npm start` starts only the API (`node server/src/index.js`). This repository does not serve the built React app from Express.

Optional sample data:

```bash
npm run seed
```

## G. Environment Variables

Copy from `server/.env.example`. The values below are placeholders.

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=memory
CLIENT_ORIGIN=http://localhost:5173
APP_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-string
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | API port. Default `5000`. |
| `NODE_ENV` | No | `development`, `test`, or `production`. Default `development`. |
| `MONGODB_URI` | Yes | `memory`, or a `mongodb://` / `mongodb+srv://` URI. |
| `CLIENT_ORIGIN` | No | Browser origin allowed by CORS. Default `http://localhost:5173`. |
| `APP_URL` | No | Origin used in password-reset links. Default `http://localhost:5173`. |
| `JWT_SECRET` | Yes in production | Signs the login cookie. At least 16 characters. If it is omitted in development, the server uses a local development default and refuses to boot in production with that default. |
| `SMTP_HOST` | No | Email host. Reminders and reset email stay off when this is empty. |
| `SMTP_PORT` | No | Usually `587`. Port `465` is treated as TLS. |
| `SMTP_USER` | No | SMTP username. |
| `SMTP_PASS` | No | SMTP password. |
| `SMTP_FROM` | No | From address, for example `BillBuddy <noreply@example.com>`. |
| `TWILIO_ACCOUNT_SID` | No | Twilio SMS. All three Twilio values are required before Twilio is used. |
| `TWILIO_AUTH_TOKEN` | No | Twilio auth token. |
| `TWILIO_FROM` | No | Twilio sender number. |
| `MSG91_AUTH_KEY` | No | MSG91 SMS. All three MSG91 values are required before MSG91 is used. |
| `MSG91_SENDER` | No | DLT sender id. |
| `MSG91_TEMPLATE_ID` | No | DLT template id. |

Optional frontend variable:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Axios base URL. Leave it unset in local development so the app uses `/api` and the Vite proxy. |

Real `.env` files, database URIs, JWT secrets, and provider passwords are listed in `.gitignore`.

## H. API Documentation

JSON bodies. Authenticated routes expect the `billbuddy_token` cookie. A `Bearer` token in the `Authorization` header is also accepted. Another user’s bill or notification returns 404.

### Health

| Method | URL | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | No | `{ success, message, database }` |

### Auth

| Method | URL | Auth | Body |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | No | `fullName`, `email`, `phone`, `password`, `confirmPassword` |
| POST | `/api/auth/login` | No | `identifier` (email or Indian mobile), `password`, optional `rememberMe` |
| POST | `/api/auth/logout` | No | Clears the cookie |
| GET | `/api/auth/me` | Yes | Current user |
| PUT | `/api/auth/me` | Yes | Any of `fullName`, `email`, `phone` |
| POST | `/api/auth/forgot-password` | No | `email` |
| POST | `/api/auth/reset-password` | No | `token`, `password`, `confirmPassword` |

Signup and login are rate-limited (20 requests per 15 minutes). Forgot-password is limited to 5 requests per 15 minutes. Failed logins for the same email or phone are locked for a short window.

The first account created in an empty database is assigned any bills that have no owner. Later accounts are not.

### Bills

All of these require auth.

| Method | URL | Purpose |
| --- | --- | --- |
| GET | `/api/bills` | List. Optional `category` and `status` (`pending`, `paid`, or `overdue`). |
| GET | `/api/bills/summary` | Dashboard totals |
| GET | `/api/bills/analytics` | Analytics. `range` is `1m`, `3m`, `6m`, `12m`, or `custom`. Custom also needs `from` and `to` as `YYYY-MM-DD`. |
| GET | `/api/bills/reminders` | Upcoming and overdue bill reminders |
| GET | `/api/bills/:id` | One bill |
| POST | `/api/bills` | Create |
| PUT | `/api/bills/:id` | Partial update |
| PATCH | `/api/bills/:id/pay` | Mark paid. A recurring bill can insert the next cycle. |
| PATCH | `/api/bills/:id/unpay` | Mark unpaid and drop the latest payment record |
| DELETE | `/api/bills/:id` | Delete |

Create body:

```json
{
  "title": "Electricity",
  "amount": 1850,
  "category": "Utilities",
  "dueDate": "2026-12-18",
  "note": "",
  "status": "pending",
  "recurrence": "monthly",
  "customReminderAt": null
}
```

`status` is `pending` or `paid`. `recurrence` is `none`, `weekly`, `monthly`, `quarterly`, or `yearly`. A custom range longer than 10 years returns 400.

### Notifications

All of these require auth.

| Method | URL | Purpose |
| --- | --- | --- |
| GET | `/api/notifications` | List. `filter` can be `all`, `unread`, `payments`, `upcoming`, `overdue`, `system`, or `history`. |
| GET | `/api/notifications/prefs` | Reminder preferences, plus whether email and SMS are configured |
| PUT | `/api/notifications/prefs` | Update preferences (`enabled`, reminder flags, `emailEnabled`, `smsEnabled`, `reminderTime` as `HH:MM`, `timezone`) |
| POST | `/api/notifications/read-all` | Mark all read |
| PATCH | `/api/notifications/:id/read` | Mark one read |
| DELETE | `/api/notifications/:id` | Clear one |
| DELETE | `/api/notifications` | Clear all |

## I. Testing

### Automated tests

`npm test` from the repository root runs:

- `server/src/scripts/testRecurrence.js` — month-end recurrence, weekly, quarterly, yearly, one-time, and reminder labels. No database.
- `server/src/scripts/testAnalytics.js` — paid spend, outstanding, category, paid versus unpaid, month-over-month, and the 1, 3, 6, 12, and custom ranges. No database.

Executed from this repository on 18 December 2026:

```text
All recurrence / reminder scenario checks passed.
All analytics checks passed.
```

Exit code 0. Both scripts print an `OK:` line per check before that summary.

`npm run build` was also executed on 18 December 2026. Vite finished with exit code 0 and emitted the CSS and JS bundles. The generated `client/dist/` folder was removed afterward because it is a build output. There is no ESLint script and no frontend test script in `package.json`.

### Manual checks in this cleanup

With the app already running at http://127.0.0.1:5173 and the API health endpoint reporting `database: connected`:

- Dashboard loaded with the existing dark theme, summary cards, reminder list, and sidebar.
- Analytics opened on the 6-month charts, including the 12, 6, 3, 1, and Custom controls.
- All Bills opened with the summary cards, category filter, status filter, and bill rows.
- Calendar opened on December 2026 with paid, pending, and overdue markers.
- The tab was returned to the dashboard. No bill was created, edited, paid, or deleted during this check.

### Not performed in this cleanup

- A new-account signup through the browser.
- Forgot-password and reset-password.
- Add, edit, pay, unpay, and delete through the browser.
- Notification bell actions, settings saves, export, app PIN, and biometric prompt.
- Email or SMS delivery. SMTP, Twilio, and MSG91 are not treated as configured unless those variables are filled in `server/.env`.
- A second automated run of the API against a throwaway user.

Earlier Cursor sessions in this project did exercise add, pay, delete, filters, and the custom analytics range. Those results are not repeated here as a fresh pass.

## Deploy online

People open one website. The API address is a setting inside that website, not a second page to share.

The public link will be the Vercel URL, after the steps below. This repository does not have that URL yet.

| Piece | Where it goes | Setting for this project |
| --- | --- | --- |
| Source code | GitHub, public repo `BillBuddy-Financial-Management` | `client/`, `server/`, `README.md`, `.gitignore`, `server/.env.example` |
| Database | MongoDB Atlas | Connection string stored only on Render |
| API | Render Web Service | Root directory `server`, build `npm install`, start `npm start` |
| Website | Vercel | Root directory `client`, framework Vite, build `npm run build`, output `dist` |

Do not upload `server/.env`, `node_modules/`, or `client/dist/`.

### Render environment variables

Leave `PORT` unset. Render sets it.

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | The Atlas string, with your database user and password filled in. Add `/billbuddy` before the `?` if the path is empty. |
| `JWT_SECRET` | A long random string, different from the example |
| `CLIENT_ORIGIN` | The Vercel website URL, with `https://` and no slash at the end |
| `APP_URL` | The same Vercel URL |

Deploy the API first. Atlas Network Access must allow the connection (`0.0.0.0/0` is the beginner option; use a strong database password). After Vercel shows the website URL, put that URL in `CLIENT_ORIGIN` and `APP_URL`, then redeploy the Render service.

### Vercel environment variable

| Name | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com` |

The app adds `/api` itself. Vite reads this while it builds, so change it and deploy again if the API URL changes.

### After both are online

On the Vercel website, register, log in, add a bill, edit it, mark it paid, open payment history and analytics, then log out and back in. The first open can be slow because a free Render service wakes up after inactivity.

## J. Screenshots and Demonstration

These screens are from the running BillBuddy app. They show the interface only. They do not include `server/.env`, a database URI, or a password.

There is no hosted demonstration URL yet. Open the app locally at http://localhost:5173

### Dashboard

![BillBuddy dashboard with monthly expenses, paid, pending, and overdue totals](docs/screenshots/dashboard.png)

### All Bills

![All Bills page with summary counts, filters, and a bill row](docs/screenshots/bills.png)

### Analytics

![Expense analytics for 6 months, with range controls and category totals](docs/screenshots/analytics.png)

### Calendar

![December 2026 calendar with paid, pending, and overdue due dates](docs/screenshots/calendar.png)

### Payment history

![Payment history ledger of recorded bill payments](docs/screenshots/history.png)

## K. Known Limitations and Future Improvements

- Email and SMS are implemented and do nothing until the provider variables are set. Settings controls for those channels stay unavailable without a provider.
- `MONGODB_URI=memory` drops all data when the API process stops.
- Bill lists load the signed-in user’s full set. There is no pagination.
- Marking a recurring bill paid adds the next cycle as another bill, so Total Bills counts every saved cycle, not only the rows typed in by hand.
- Analytics charts show at most the latest 36 months of a selected window. A custom range cannot exceed 10 years.
- “Spent this month” uses the current calendar month even when another analytics range is selected.
- The app PIN and WebAuthn check live in browser storage. Clearing site data removes them. They do not replace the server password.
- The first user in an empty database receives bills that have no owner. That path does not run once any user exists.
- There is no React component test suite and no lint script.
- The production build is not served by Express.
- Possible later work: pagination, a series view that separates “one subscription” from its monthly cycles, a hosted demo, and browser end-to-end tests.

## L. AI Development Experience – Code0

These five reviews were done in Code0 (`frigga.code0` in VS Code) on this repository. The provider was Copilot, signed in as GitHub user `Yeshitha09`. Code0 was asked not to edit the application, and these turns did not change the source files. The notes below are from those Code0 replies, then checked against the files named in each activity.

An earlier architecture prompt failed because GitHub Copilot CLI was not installed. After Copilot CLI 1.0.128 was installed and signed in, the same question was asked again and Code0 answered it.

### 1. Understanding the existing MERN architecture

1. Development task: explain the existing BillBuddy architecture without editing files.
2. What I asked Code0: name the React client, Express server, and MongoDB models, the main folders, how the client calls the API, and where bills are stored, and cite the files it read.
3. How Code0 assisted: it described `billbuddy-client` (Vite, React 18, Axios, Recharts), `billbuddy-server` (Express, routes, controllers, middleware, Mongoose), and the `User`, `Bill`, and `Notification` models. It said the client calls `/api` through `client/src/api/client.js`, with Vite proxying port 5173 to port 5000, and that bills are `Bill` documents with an `owner` and an embedded `paymentHistory`.
4. What I independently reviewed: `client/package.json`, `client/src/api/client.js`, `client/vite.config.js`, `server/src/index.js`, and `server/src/models/Bill.js` match that description.
5. Final outcome: the architecture in section D matches the Code0 answer and the source. No files were edited.

### 2. Tracing bill creation from frontend to MongoDB

1. Development task: follow one new bill from the form into MongoDB.
2. What I asked Code0: “trace a bills creation fro front end to Mongodb”.
3. How Code0 assisted: it traced `BillForm.jsx` to `createBill` in `App.jsx`, `api.post('/bills')` in `billsApi.js`, the Vite proxy, `POST /api/bills`, `requireAuth`, Zod `createBillSchema`, `billController.createBill`, and `Bill.create()`. It said the controller sets `owner` to the signed-in user and returns `{ success: true, message: "Bill created", data }`.
4. What I independently reviewed: `server/src/routes/bills.js` mounts `POST /` behind `requireAuth` and `validateBody(createBillSchema)`. `createBill` in `server/src/controllers/billController.js` returns status 201 with the message `Bill created`.
5. Final outcome: the path Code0 described is the path in the source. No files were edited.

### 3. Planning improvements to recurring bill calculations

1. Development task: explain why the total bill count grew after a bill was marked paid.
2. What I asked Code0: “explain why total bills grew even after a bill was marked as paid”.
3. How Code0 assisted: it said `markBillPaid` marks the current bill paid and `createNextCycleFromPaid()` inserts another pending `Bill` for the next due date. One-time bills do not add a cycle. It pointed at `server/src/controllers/billController.js`.
4. What I independently reviewed: `markBillPaid` saves the paid bill and then calls `createNextCycleFromPaid`. That function returns without creating a document when `recurrence` is `none`. `markBillUnpaid` changes only the selected bill and does not remove the next cycle.
5. Final outcome: the count grows because a recurring payment stores both the paid cycle and the next pending cycle. That behaviour was left as it is. A later improvement would be a series view, and marking unpaid would need a decision about the cycle that was already created.

### 4. Reviewing authentication and security

1. Development task: review login, cookies, and per-user data.
2. What I asked Code0: “review how login, cookies and per-user data actually work”.
3. How Code0 assisted: it said passwords are bcrypt hashes, the JWT `sub` is the user id, the cookie `billbuddy_token` is httpOnly (12 hours, or 30 days with Remember me), development uses SameSite lax, and production uses SameSite none with Secure. It said `requireAuth` loads `req.user`, bills are filtered by `owner`, and notifications are filtered by `user`. It also said logout clears the cookie but does not revoke the JWT, and the first signup can claim bills that have no owner.
4. What I independently reviewed: `cookieBase()` and `signToken()` in `server/src/controllers/authController.js`, `requireAuth`, and the `owner` checks in `billController.js` match that account. `server/.env` is still gitignored. Code0 did not print a secret.
5. Final outcome: the review matches the code. No authentication change was made. Logout still does not keep a server-side list of revoked tokens.

### 5. Identifying bugs and generating tests

1. Development task: find real bugs and propose tests, without changing the app.
2. What I asked Code0: “identify bugs and generate test cases”.
3. How Code0 assisted: it reported five issues and a test table. The issues were: marking a recurring bill unpaid leaves the next cycle in place; editing an already-paid one-time bill to recurring does not create the next cycle; changing recurrence does not update sibling cycles; an invalid `customReminderAt` becomes `null`; failed-login throttling is an in-memory `Map`. Its test-writer helper said the current tests are `assert()` scripts, not Jest, and that no files were changed. A second helper said logout does not clear the app-lock flag, and `seriesId + dueDate` is indexed but not unique.
4. What I independently reviewed: `markBillUnpaid` only updates that bill. `updateBill` calls `createNextCycleFromPaid` only when status changes to paid. `loginFailures` is a `Map` in `authController.js`. `billSchema.index({ seriesId: 1, dueDate: 1 })` has no `unique: true`. `confirmLogout` in `App.jsx` does not call `clearSessionUnlock()`. `customReminderAt` in `billValidators.js` turns an invalid date into `null`. The existing tests are still `server/src/scripts/testRecurrence.js` and `server/src/scripts/testAnalytics.js`.
5. Final outcome: those findings match the source. Code0 did not add the new test file. The proposed login, cross-user, and recurring-cycle cases have not been executed as an automated suite. `npm test` still runs only the two existing scripts. See section I.

## Author

Yeshitha P
