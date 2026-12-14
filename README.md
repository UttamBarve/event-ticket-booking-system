# Evently - Event Ticket Booking System
Evently is a full-stack event ticket booking system developed as part of the Incubyte Software Craftsperson Apprenticeship TDD Kata.

Users can browse upcoming events, search and filter events, book tickets, view their bookings and cancel them. Administrators can create, update and delete events and manage seat availability.

The main focus of this project is Test-Driven Development (TDD), clean code, maintainability, business logic and automated testing.

## Live links

- Frontend: https://evently-uttambarve.vercel.app/
- Backend: https://event-ticket-booking-system-z2at.onrender.com/
- Repository: https://github.com/UttamBarve/event-ticket-booking-system
- GitHub Actions: https://github.com/UttamBarve/event-ticket-booking-system/actions



The backend is hosted on Render's free tier, so the first request may take some time if the server has been inactive.

## Admin Demo Credentials

To explore and test the admin functionalities, use the following credentials:

- Email: admin@gmail.com
- Password: admin123

Users can create their own accounts using the registration page.

These admin credentials are provided for demonstration and assessment purposes only.



## Features

User:

- Register and login
- JWT-based authentication
- Browse upcoming events
- Search events by name, venue and category
- Filter events by date and price range
- Book multiple tickets
- View booking history
- Cancel eligible bookings
- Responsive UI
- Loading, error, success and empty states

Admin:

- Role-based access control
- Create new events
- Update existing events
- Delete eligible events
- Add seats to existing events
- Manage event inventory


## Tech stack

| Purpose | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| State management | React Context API |
| Routing | React Router DOM |
| Backend testing | Vitest, Supertest |
| Frontend testing | Vitest, React Testing Library |
| Test database | MongoDB Memory Server with Replica Set |
| Code quality | ESLint, Prettier |
| Version control | Git, GitHub |
| CI | GitHub Actions |
| Deployment | Vercel, Render |

## Architecture

The backend follows a layered architecture to keep the business logic separate from HTTP requests and database operations.

```
React Frontend
      |
      | REST API / JSON / JWT
      v
Express Routes
      |
Middleware
      |
Controllers
      |
Services
      |
Mongoose Models
      |
MongoDB Atlas
```

- Routes define the API endpoints.
- Middleware handles authentication, authorization and validation.
- Controllers handle HTTP requests and responses.
- Services contain the main business logic.
- Models define database schemas and handle persistence.
- A centralized error handler manages error responses.

The frontend is divided into components, pages, context, services, types and utility functions.

Application initialization and server startup are kept separate so that the application can be tested without starting the actual server.

## Folder structure

```
event-ticket-booking-system/
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── docs/
│   └── screenshots/
├── prompts/
├── test-reports/
└── README.md
```

## Business rules

### Authentication and authorization

- Passwords are hashed using bcrypt before storing them in the database.
- Protected APIs require a valid JWT.
- Public registration creates a regular user account.
- Admin accounts are created using a seed script.
- Only admins can manage events and seat inventory.
- Users can only access and cancel their own bookings.

### Events

- Every event must have a unique event code.
- Duplicate event codes are not allowed.
- Ticket prices are stored as integer paise to avoid floating-point calculation issues.
- Upcoming events are visible even if they are sold out.
- Events with confirmed bookings cannot be deleted.
- A separate API is provided for adding seats to an event.

### Bookings

- The number of tickets must be a positive integer.
- Users cannot book more tickets than the available seats.
- Users cannot book tickets for past events.
- Booking records store the original ticket price and event information.
- The total booking amount is calculated on the backend.
- Only confirmed bookings for future events can be cancelled.
- Cancelling a booking restores the booked seats.
- A booking cannot be cancelled more than once.

### Database consistency

MongoDB transactions and conditional atomic updates are used for booking and cancellation operations.

When a user books tickets, the booking creation and seat deduction are performed within a transaction. If either operation fails, the entire transaction is rolled back.

Similarly, when a booking is cancelled, the booking status is updated and seats are restored within the same transaction.

This helps prevent overbooking and duplicate seat restoration when multiple requests are made at the same time.

## Local setup

Prerequisites:

- Node.js 22
- npm
- Git
- MongoDB Atlas or a MongoDB replica-set deployment

MongoDB replica-set support is required because booking and cancellation operations use database transactions.

### Clone the repository

```bash
git clone https://github.com/UttamBarve/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### Backend setup

```bash
cd backend
npm ci
```

Create a `.env` file inside the backend directory using `.env.example` as a reference.

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_jwt_secret
CLIENT_ORIGIN=http://localhost:5173

ADMIN_NAME=your_admin_name
ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_secure_admin_password
```

Replace the values with your own credentials.

To generate a secure JWT secret, run:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create an admin account using the seed script.

```bash
npm run seed:admin
```

Start the backend.

```bash
npm run dev
```

Backend URL: http://localhost:5000

API base URL: http://localhost:5000/api

### Frontend setup

Open another terminal from the root directory.

```bash
cd frontend
npm ci
```

Create a `.env` file inside the frontend directory.

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend.

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

Make sure not to commit actual `.env` files or credentials to the repository.

## API endpoints

### Authentication

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |

### Events

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT | `/api/events/:id` | Admin |
| DELETE | `/api/events/:id` | Admin |

### Bookings and inventory

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/events/:id/book` | Authenticated |
| POST | `/api/events/:id/add-seats` | Admin |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/:id/cancel` | Booking owner |

Protected APIs require a JWT in the authorization header.

```http
Authorization: Bearer <JWT_TOKEN>
```

Example request for booking tickets:

```json
{
  "tickets": 2
}
```

Example request for adding seats:

```json
{
  "seats": 50
}
```

## Test-Driven Development

For this project, I followed the Red-Green-Refactor approach with AI assistance and developed the application feature by feature.

The development workflow was:

1. Understand the requirement and expected behavior.
2. Write test cases for that behavior.
3. Run the tests and observe the expected failures.
4. Implement the functionality.
5. Run the tests again and verify the results.
6. Refactor the code wherever required.
7. Run regression tests and other quality checks.

Tests and implementations were committed incrementally to maintain the development history.

The Git history includes examples of test-first development for authentication, authorization, booking validation, cancellation and admin functionality.

## Testing

The automated tests cover the following scenarios:

- User registration and login
- Authentication and authorization
- Input validation
- Event creation and management
- Duplicate event codes
- Event searching and filtering
- Invalid ticket quantities
- Insufficient seat availability
- Booking persistence
- Booking ownership
- Booking cancellation restrictions
- Transactional inventory updates
- Concurrent booking and cancellation requests
- Frontend authentication and protected routes
- User and admin interactions
- Loading and error states

Backend database tests use isolated MongoDB replica-set instances instead of connecting to the production database.

### Running tests

Run the following commands separately inside the backend and frontend directories.

Run all tests:

```bash
npm test
```

Generate coverage reports:

```bash
npm run test:coverage
```

Run other quality checks:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

### Test results

The following results were obtained after running the automated tests locally.

| Metric | Backend | Frontend |
| --- | --- | --- |
| Test files | 9 | 10 |
| Tests passed | 184/184 | 73/73 |
| Statement coverage | 93.14% | 92.54% |
| Branch coverage | 93.60% | 84.12% |
| Function coverage | 97.95% | 90.27% |
| Line coverage | 93.14% | 92.54% |
| Type checking | Passed | Passed |
| Linting | Passed | Passed |
| Production build | Passed | Passed |

Total tests passed: 257 across 19 test files.

Coverage artifacts generated by CI are available in the GitHub Actions workflow runs.

The `test-reports/` directory is used for keeping test-related evidence.

## CI/CD and deployment

GitHub Actions is used for continuous integration. The workflow runs automatically whenever changes are pushed to the main branch or a pull request is raised against it.

The backend and frontend have separate CI jobs.

Each job performs the following steps:

1. Checkout the repository.
2. Set up Node.js.
3. Install dependencies using `npm ci`.
4. Check code formatting.
5. Run TypeScript type checking.
6. Run ESLint.
7. Run automated tests and generate coverage.
8. Generate the production build.
9. Upload coverage artifacts.

Both frontend and backend CI jobs have passed successfully.

GitHub Actions: https://github.com/UttamBarve/event-ticket-booking-system/actions

For deployment, the frontend is hosted on Vercel, the backend on Render and the database on MongoDB Atlas.

## Screenshots

### Login

![Login](docs/screenshots/login.png)

### Registration

![Registration](docs/screenshots/register.png)

### Events dashboard

![Events Dashboard](docs/screenshots/events-dashboard.png)

### Search and filtering

![Search and Filtering](docs/screenshots/search-filter.png)

### Ticket booking

![Ticket Booking](docs/screenshots/ticket-booking.png)

### My bookings

![My Bookings](docs/screenshots/my-bookings.png)

### Admin dashboard

![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Event management

![Event Management](docs/screenshots/event-management.png)

### GitHub Actions

![CI Pipeline](docs/screenshots/ci-pipeline.png)

## My AI usage

### AI tool used

I used ChatGPT throughout this assessment as a development and learning assistant. ChatGPT was the only AI tool I used for this project.

### Why I used AI

Before this assessment, I had experience in full-stack development, but I was not familiar with the practical implementation of Test-Driven Development. Also, I had limited time to complete the assessment.

Because of these reasons, I used ChatGPT extensively to generate test cases and implementation code. I followed a manual copy-paste approach where I integrated the generated code into my project, feature by feature.

Instead of generating the entire application at once, I divided the project into smaller parts and worked on them one by one. This helped me understand how the TDD workflow works, why tests are written before implementation and how failing tests are converted into passing tests.

My intention behind following this approach was to complete the assessment within the given time while also learning a development practice that was new to me.

### Where I used AI

- Understanding the assessment requirements and identifying edge cases.
- Planning the project structure and layered architecture.
- Generating test cases and implementation code following the TDD workflow.
- Generating substantial portions of the backend and frontend code.
- Understanding authentication, authorization, MongoDB transactions, atomic operations and concurrency handling.
- Debugging test failures, dependency conflicts and deployment issues.
- Setting up GitHub Actions and deploying the application.
- Writing and organizing project documentation.

### How I worked

I divided the development process into smaller milestones. For each feature, I first discussed the requirement and possible edge cases with ChatGPT.

I then generated the test cases, integrated them into the project and ran them to observe the expected failures. After that, I integrated the implementation code and ran the tests again.

Once the tests passed, I performed the required refactoring, ran regression tests and committed the changes.

I manually copied and integrated the code, executed commands, checked terminal outputs and verified application workflows with AI assistance.

One example was a frontend dependency conflict that occurred during the GitHub Actions workflow. I used ChatGPT to understand the error, installed a compatible version of the dependency and verified all 73 frontend tests and the production build before pushing the changes. Both CI jobs passed after the fix.

### Impact of AI on my workflow

Using AI helped me complete the project within the available time and explore development practices that I had not worked with before.

During this assessment, I gained practical exposure to:

- Test-first development
- Red-Green-Refactor workflow
- Regression testing
- MongoDB transactions
- Handling concurrent requests
- Incremental Git commits
- Automated code quality checks
- Continuous integration
- Full-stack application deployment

The project resulted in 257 passing automated tests, more than 92% statement coverage on both the frontend and backend, a successful CI pipeline and a live deployment.

### What I learned

Before this assessment, my usual approach was to implement a feature first and then test whether it worked correctly. This assessment introduced me to a different approach where the expected behavior is defined and tested before writing the implementation.

I also learned that getting code from AI does not guarantee that it will work correctly. There were situations where tests failed, dependencies conflicted or deployment issues occurred. These situations helped me understand the importance of running tests and validating AI-generated code.

I understand that copying and integrating AI-generated code is not the same as being able to write everything independently. Going forward, I want to improve my ability to write test cases and implementation code on my own, make architectural decisions and evaluate AI-generated solutions more effectively.

This assessment was not only about building an application for me but also about learning how software can be developed in a more structured, reliable and maintainable way.

### AI conversation history

The `prompts/` directory is intended to contain the assessment-related ChatGPT conversation histories or complete conversation copies and public share links, as required by the assessment instructions.

## Known limitations

- Payment processing is not implemented.
- The backend may experience cold-start delays because it is hosted on Render's free tier.
- The application currently supports a basic user and admin role system.
- Dependency security audit findings require further review.

These limitations reflect the current scope and priorities of the assessment.

## Author

Uttam Barve

GitHub: https://github.com/UttamBarve