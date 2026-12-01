# Library Book Management System

A beginner-friendly REST API for managing library users, books, and borrowing records. It uses Express and MongoDB with Mongoose. There is no frontend.

## Features

- Student registration and login with bcryptjs password hashing and expiring JWTs.
- Protected routes, `STUDENT` and `ADMIN` roles, and password-free user responses.
- Admin-managed book catalogue with title/author/category search and pagination.
- Borrow and return tracking, copy counts, duplicate-borrow prevention, and personal/admin history.
- Input validation, centralized JSON errors, duplicate ISBN handling, and invalid MongoDB ID handling.

## Technology

Node.js 18+, Express 4, MongoDB Atlas, Mongoose, JWT (`jsonwebtoken`), bcryptjs, dotenv, CORS, and Nodemon.

## Requirements and installation

Install Node.js 18 or newer and npm. In the project folder run:

```powershell
npm install
Copy-Item .env.example .env
```

Edit `.env` with your own MongoDB Atlas connection string and a random JWT secret of at least 32 characters. Do not commit `.env`; it is ignored by Git.

For Atlas, create a database user, allow your development/deployment IP in Network Access, and use the driver's connection string as `MONGODB_URI`. Replace its username, password, cluster and database placeholders. URL-encode special characters in the database password.

Create or promote an administrator account using the `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` values in `.env`, then run:

```powershell
npm run seed:admin
```

This command creates the admin account if it does not exist, or updates its name/password/role if it does. Admin accounts cannot be created through public registration; public registrations always receive the `STUDENT` role.

Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:5000` by default (or the configured `PORT`). For production, run `npm start`. The process connects to MongoDB before it starts listening; connection or configuration failures are reported in the console.

The development command watches `.env` and restarts the server when it changes. If you run `npm start`, restart the server manually after changing environment variables so it reconnects using the current configuration.

## Environment configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP port; defaults to `5000`. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection URI. |
| `JWT_SECRET` | Yes | Signing secret, at least 32 characters. Keep private. |
| `JWT_EXPIRES_IN` | No | JWT lifetime accepted by jsonwebtoken, defaults to `1d`. |
| `ADMIN_NAME` | For admin setup | Name used by `npm run seed:admin`. |
| `ADMIN_EMAIL` | For admin setup | Email used by `npm run seed:admin`. |
| `ADMIN_PASSWORD` | For admin setup | Password used by `npm run seed:admin` (8–72 characters). |

Never put real credentials in source control, README examples, screenshots, or shared Postman environments.

## Folder structure

```text
.
├── scripts/
│   └── createAdmin.js
├── src/
│   ├── config/db.js
│   ├── controllers/         # Request handling and application rules
│   ├── middleware/          # JWT/role checks and centralized errors
│   ├── models/              # User, Book, and BorrowRecord schemas
│   ├── routes/              # Express route definitions
│   ├── utils/               # Validation, errors, and async handler
│   ├── app.js
│   └── server.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## API conventions

Base URL: `http://localhost:5000`. All request and response bodies use JSON. For protected endpoints, set:

```http
Authorization: Bearer <token>
Content-Type: application/json
```

The `token` is returned by registration and login. A successful response uses `success: true`; errors use `success: false` and a human-readable `message`. Passwords are never returned.

### Health check

| Method | Endpoint | Auth | Success |
| --- | --- | --- | --- |
| GET | `/api/health` | None | `200` |

Example response: `{"success":true,"message":"Library API is running."}`

### Authentication

| Method | Endpoint | Auth | Success |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | None | `201` |
| POST | `/api/auth/login` | None | `200` |
| POST | `/api/auth/logout` | Bearer token | `200` |
| GET | `/api/auth/profile` | Bearer token | `200` |

Register with `POST /api/auth/register`:

```json
{ "name": "Asha Kumar", "email": "asha@example.com", "password": "studentPass123" }
```

Login with `POST /api/auth/login`:

```json
{ "email": "asha@example.com", "password": "studentPass123" }
```

Registration and login return `{"success":true,"message":"...","data":{"user":{"_id":"...","name":"Asha Kumar","email":"asha@example.com","role":"STUDENT"},"token":"<jwt>"}}` with the statuses above. Registration accepts only `name`, `email`, and `password`; passwords must be 8–72 characters. Public registration cannot select a role.

`GET /api/auth/profile` requires a Bearer token and returns `200`, for example `{"success":true,"data":{"user":{"_id":"...","name":"Asha Kumar","email":"asha@example.com","role":"STUDENT"}}}`.

`POST /api/auth/logout` requires a Bearer token and returns `200` with `{"success":true,"message":"Logged out. Discard the Bearer token on the client; it remains valid until it expires."}`. JWTs are stateless, so this endpoint cannot revoke a copied token; logout means deleting the token from the client. Use a short expiry and protect the token.

### Books

| Method | Endpoint | Auth | Success |
| --- | --- | --- | --- |
| GET | `/api/books` | None | `200` |
| GET | `/api/books/:id` | None | `200` |
| POST | `/api/books` | Admin | `201` |
| PUT | `/api/books/:id` | Admin | `200` |
| DELETE | `/api/books/:id` | Admin | `200` |

Optional list query parameters are `page` (default `1`), `limit` (default `10`, maximum `100`), and `search` (case-insensitive match against title, author, or category). Example: `GET /api/books?search=history&page=1&limit=10`. The response contains `data.books` and `data.pagination` (`page`, `limit`, `total`, `pages`).

Add a book with `POST /api/books`:

```json
{
  "title": "The Hobbit",
  "author": "J. R. R. Tolkien",
  "isbn": "9780547928227",
  "category": "Fantasy",
  "description": "A fantasy adventure.",
  "totalCopies": 4
}
```

Required fields: `title`, `author`, `isbn`, `category`, and positive integer `totalCopies`. `description` is optional. `availableCopies` is set to `totalCopies` automatically and is maintained by borrowing/returning; clients cannot set it.

Update with `PUT /api/books/:id`, using any non-empty subset of the fields above. For example:

```json
{ "description": "A revised description.", "totalCopies": 5 }
```

Reducing total copies below the number currently borrowed is rejected. Delete has no request body and is rejected with `409` while there is an active borrowing record.

`GET /api/books/:id` returns `200` with `{"success":true,"data":{"book":{"_id":"...","title":"The Hobbit","author":"J. R. R. Tolkien","isbn":"9780547928227","category":"Fantasy","description":"A fantasy adventure.","totalCopies":4,"availableCopies":4}}}`. Create/update return `data.book` in the same shape. Delete returns `{"success":true,"message":"Book deleted."}`.

### Borrowing

| Method | Endpoint | Auth | Success |
| --- | --- | --- | --- |
| POST | `/api/borrow/:bookId` | Student or admin | `201` |
| PUT | `/api/borrow/return/:recordId` | Owner or admin | `200` |
| GET | `/api/borrow/my-history` | Student or admin | `200` |
| GET | `/api/borrow/all` | Admin | `200` |

Borrow a book using `POST /api/borrow/:bookId`. No request body is required. The server rejects unavailable books (`409`) and a second active borrowing of the same book by the same user (`409`). The response returns a `data.record` with populated `book` and safe `user` fields, `borrowDate`, `returnDate: null`, and `status: "BORROWED"`.

Return with `PUT /api/borrow/return/:recordId`; no body is required. Students can return only their own active records; admins may return any active record. A successful response returns the updated `data.record`, with `status: "RETURNED"` and its `returnDate`. Repeated or unauthorized returns receive `404`.

`GET /api/borrow/my-history` returns the signed-in user's `data.records`. `GET /api/borrow/all` returns all records (including populated book and safe user details) and is admin-only. Both return `200`.

### Common errors

| Status | Example condition |
| --- | --- |
| `400` | Invalid/malformed JSON, missing or invalid fields, invalid MongoDB ID, or invalid pagination. |
| `401` | Missing, invalid, or expired Bearer token; invalid credentials. Expired tokens ask the client to log in again; invalid tokens ask it to log in and use the latest token. |
| `403` | Authenticated user lacks the required role. |
| `404` | Unknown route/book or unavailable borrowing record. |
| `409` | Duplicate email/ISBN, unavailable book, duplicate active borrow, or book deletion blocked by an active loan. |
| `500` | Unexpected server error; details are logged by the server, not returned to the client. |

## Postman testing

1. Start the server and create the admin with `npm run seed:admin`.
2. Create a Postman environment with `baseUrl` = `http://localhost:5000`. Add `token` and `bookId` variables as needed.
3. Call `POST {{baseUrl}}/api/auth/register` with the registration JSON above. Copy `data.token` into a separate student token variable.
4. Call `POST {{baseUrl}}/api/auth/login` with the admin email/password from your private `.env`; copy its token into an admin token variable.
5. Add `Authorization: Bearer <token>` to protected requests. Add `Content-Type: application/json` to requests with bodies.
6. As admin, create a book and copy `data.book._id` as `bookId`; list/search and fetch it.
7. As a student, borrow with `POST {{baseUrl}}/api/borrow/{{bookId}}`; copy `data.record._id` as `recordId`. Check the book's available count and the student's history.
8. Return it with `PUT {{baseUrl}}/api/borrow/return/{{recordId}}`; check the available count and returned history. Test the duplicate/unavailable, wrong-role, invalid-ID, and missing-token responses too.

All routes and methods are listed above. GET/DELETE and borrowing/return requests have no JSON body unless specified.

## GitHub collaboration

No repository is created or pushed by this project setup. To collaborate:

1. One group member creates a shared **private or public** repository on GitHub and adds collaborators.
2. In a terminal, clone it with `git clone <repository-url>`, copy/add the project files, then use `git add .`, `git commit -m "Add library API"`, and `git push -u origin main`.
3. Each member updates their local `main` (`git pull`), creates a task branch (`git switch -c feature/book-search`), works on a separate task, and commits focused changes.
4. Push the branch (`git push -u origin feature/book-search`) and open a Pull Request on GitHub.
5. Review and test the PR, resolve conflicts on the feature branch if required, then merge through GitHub. Members update local `main` after merging.

Never commit `.env`, Atlas credentials, or real JWT secrets. Share secrets through a secure channel and configure separate environment variables for each deployment.

## Render deployment

1. Push the project to a GitHub repository yourself, then sign in to Render and create a **Web Service** connected to that repository.
2. Select the repository/branch, set the runtime to Node, build command to `npm install`, and start command to `npm start`.
3. In the Render service's Environment settings, configure `MONGODB_URI`, `JWT_SECRET` (at least 32 random characters), and optionally `JWT_EXPIRES_IN`. Render supplies `PORT`; do not commit a `.env` file.
4. In MongoDB Atlas, allow network access for the Render service as appropriate for your Atlas plan and security requirements, and use a database user with a strong password in `MONGODB_URI`.
5. Deploy and wait for the logs to confirm MongoDB connected and the API is listening. Create the first admin securely by setting `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` temporarily in Render and running `npm run seed:admin` in a one-off shell/job, then remove the setup password variables. Alternatively, provision the admin before deployment using the same protected database and the local seed command.
6. Test `GET https://<your-service>.onrender.com/api/health`, then use that URL as Postman's `baseUrl` and test the endpoints above.

Do not deploy or publish secrets as part of this source project; deployment and repository creation are manual actions.
