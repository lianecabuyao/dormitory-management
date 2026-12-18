# DormiSync: Dormitory / Boarding House Management System

A web-based system for running a dormitory or boarding house: rooms, reservations, leases, monthly rent billing, payments and maintenance requests, all in one place.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Project Objectives](#project-objectives)
3. [Student Information](#student-information)
4. [Features](#features)
5. [Technologies Used](#technologies-used)
6. [Software Design](#software-design)
7. [Installation and Setup](#installation-and-setup)
8. [Screenshots](#screenshots)
9. [Known Limitations](#known-limitations)
10. [Future Improvements](#future-improvements)
11. [Project Structure](#project-structure)

---

## Project Overview

### The problem

Many dormitories and boarding houses still manage tenants with notebooks, spreadsheets and chat messages. This makes it hard to know which beds are free, who has paid this month's rent, which leases are about to end, and which repair requests are still open. Tenants also have no single place to reserve a room, pay rent, or follow up on a reported problem.

### Intended users

| User | What they do in the system |
|---|---|
| **Student / Tenant** | Browses available rooms, reserves a room, views their lease and monthly bills, pays rent with proof of payment, and reports maintenance issues. |
| **Landlord** | Manages rooms and room photos, views reservations, creates and renews leases, confirms payments, and handles maintenance requests. |
| **Admin** | Everything a landlord can do, plus managing user accounts and approving or rejecting reservations. |

### Purpose

DormiSync gives the dormitory one central system where the whole tenant journey is recorded, from **reserving a room → lease → monthly rent → move-out**, and where staff can see the current state of every room, bill and request at a glance.

---

## Project Objectives

- Simplify the room reservation and approval process.
- Keep organized records of tenants, rooms and bed availability, including shared rooms.
- Manage leases (move-in, renewal, termination, automatic expiry) efficiently.
- Generate monthly rent bills automatically and track their payment status.
- Give tenants a convenient way to pay rent and report maintenance issues.
- Help administrators and landlords monitor dormitory operations through dashboards.
- Secure the system so each role can only see and do what it is allowed to.
- Apply object-oriented principles and design patterns in the design and implementation.

---

## Student Information

| | |
|---|---|
| **Full Name** | Liane Marie Cabuyao |
| **Course** | CCS670: Object-Oriented Software Development |
| **Year and Section** | MIS-1 |
| **Term** | 1st Semester, A.Y. 2026–2027 |

---

## Features

### Authentication and Security
- Tenant self-registration; staff accounts (Admin, Landlord) are created by an admin.
- Separate sign-in pages for tenants (`/login`) and staff (`/admin`).
- JWT (JSON Web Token) sign-in with passwords hashed using BCrypt.
- Role-based access control: every API endpoint checks the user's role, and tenants can only see their own records.
- Profile editing and password change from **My account**.

### User Management (Admin)
- View all users with filters by role (Tenant, Admin, Landlord) and search by name, email or contact number.
- **Add** users of any role with a temporary password.
- **Edit** a user's name, email, contact number and role, and optionally set a new password (e.g. when they forget theirs).
  - Emails must stay unique.
  - Staff can be switched between Admin and Landlord, but a tenant can't be turned into a staff account (or the reverse), because their reservations, leases and bills belong to a tenant.
  - Admins edit their own account from My account, so they can't accidentally remove their own admin access.
- **Delete** users who have no reservations, leases or payments; admins can't delete their own account.

### Staff Dashboard
- Summary cards: bed occupancy, rooms with free beds, active leases and rent collected this month.
- **Needs attention** list: pending reservations, payments waiting for confirmation, new maintenance requests, overdue bills and leases ready for move-in.
- Room occupancy per room (occupied, held for an approved tenant, free), recent payments and open maintenance requests.

### Tenant Progress Tracker
- On **My reservations** and **My lease**, tenants see each step from reservation to move-in: Reserved → Approved → Lease prepared → First month paid → Moved in.

### Room Management
- Add, edit and delete rooms (room number, type, capacity, monthly rate).
- Upload multiple photos per room and choose a cover photo.
- **Shared rooms:** each room has a bed capacity; the system counts occupied and held beds and sets the room status (Available / Reserved / Occupied / Maintenance) automatically.

### Reservations
- Tenants browse available rooms and reserve one.
- Business rules: one room per tenant, no reserving full rooms or rooms under maintenance.
- Admin approves or rejects; tenants can cancel while the reservation is pending or approved.

### Lease Management
- Create a lease from an approved reservation.
- Move-in is allowed only after the first month's rent is paid and confirmed.
- Renew (extend) an active lease, or terminate it early.
- Leases expire automatically when their end date passes (checked daily and on startup).

### Monthly Billing and Payments
- One bill is generated for every month of a lease, with due dates and Unpaid / Pending / Paid / Cancelled status. Overdue bills are highlighted.
- Tenants pay a bill with GCash, Maya, bank transfer, card or cash.
- Non-cash payments require proof (screenshot, photo or PDF receipt), stored privately.
- Staff confirm a payment or mark it as failed after checking it against their records.

### Maintenance Requests
- Tenants report problems in the room they lease.
- Staff move requests from Pending → In Progress → Resolved, or cancel them.

### User Experience and Validation
- Clear error messages for every rule violation (e.g. "Room is already full").
- Confirmation dialogs before important actions, and toast notifications for results.

---

## Technologies Used

| Layer | Technology |
|---|---|
| **Language (backend)** | Java 17 |
| **Backend framework** | Spring Boot 4.1 (Spring Web MVC, Spring Data JPA, Spring Validation) |
| **Security** | Spring Security, OAuth2 Resource Server (JWT), BCrypt |
| **ORM** | Hibernate 7 / Jakarta Persistence API (JPA) |
| **Database** | MySQL 8.4 |
| **Build tool** | Maven (via the included Maven Wrapper `mvnw`) |
| **Language (frontend)** | TypeScript |
| **Frontend framework** | React 19 with React Router 7 |
| **Frontend build tool** | Vite 8 |
| **API style** | REST API with JSON |
| **API testing** | Postman |
| **Tools** | IntelliJ IDEA, Visual Studio Code, MySQL Workbench, Git, GitHub, GitHub Desktop |

---

## Software Design

### System Architecture

DormiSync is a **client–server web application** made of three parts:

```
┌──────────────────────┐   HTTP + JSON    ┌──────────────────────────┐   JDBC    ┌───────────┐
│  React frontend      │  ─────────────▶  │  Spring Boot backend     │ ───────▶  │  MySQL    │
│  (Vite, port 5173)   │  ◀─────────────  │  REST API (port 8080)    │ ◀───────  │  database │
│  screens / the View  │   JWT in header  │  business rules + data   │    JPA    │           │
└──────────────────────┘                  └──────────────────────────┘           └───────────┘
```

### MVC Architecture

The backend is built with **Spring MVC** and the frontend acts as the View:

| MVC part | In DormiSync |
|---|---|
| **Model** | `Entity` classes (e.g. `Room`, `Lease`, `Bill`), `DTO` classes and `Enums` |
| **View** | The React frontend (`frontend/src/pages`), which displays the data |
| **Controller** | `@RestController` classes (e.g. `ReservationController`) that receive HTTP requests and return JSON |

### Layered Architecture

Inside the backend, every request goes through the same layers. Each layer only talks to the one below it:

```
Controller  ──▶  Service  ──▶  Repository  ──▶  MySQL
(HTTP/JSON)      (business      (Spring Data
                  rules)          JPA)
```

| Layer | Package | Responsibility |
|---|---|---|
| Controller | `Controller` | Receives requests, checks the caller may access the record, returns JSON |
| Service | `Service` | Business rules: e.g. "a tenant can only have one room", bill generation, bed counting |
| Repository | `Repository` | Database access through Spring Data JPA interfaces |
| Entity / Model | `Entity`, `Enums`, `DTO` | The data and its structure |
| Cross-cutting | `Security`, `Config`, `Exception` | JWT sign-in and roles, startup jobs, consistent error responses |

### Class Design

Main entities and their relationships (see also the [Class Diagram](#class-diagram)):

- **User**: has a role: `TENANT`, `ADMIN` or `LANDLORD`.
- **Room**: has many **RoomPhotos**.
- **Reservation**: belongs to one tenant (User) and one Room.
- **Lease**: belongs to one tenant and one Room, and is created from one Reservation.
- **Bill**: belongs to one Lease (one bill per month).
- **Payment**: pays one Bill, and is linked to its Lease and tenant.
- **MaintenanceRequest**: belongs to one tenant and one Room.

Each entity's status is an `enum` (e.g. `LeaseStatus`: PENDING, ACTIVE, EXPIRED, TERMINATED).

### Design Patterns

| Pattern | Type | Where | Why |
|---|---|---|---|
| **Strategy** | Behavioral | `PaymentMethod/PaymentMethodStrategy` with `CashPayment`, `EWalletPayment`, `BankPayment` | Each payment method has its own rule about requiring proof of payment. `PaymentService` calls `method.requiresProof()` instead of `if (method.equals("Cash"))`, so a new method only needs a new class. |
| **Factory** | Creational | `PaymentMethod/PaymentMethodFactory` | Turns the method text sent by the frontend ("GCash", "Cash", …) into the right strategy object, and rejects unknown methods. |
| **State** | Behavioral | `Enums/ReservationStatus`, `Enums/MaintenanceStatus` | Each status knows which statuses it may change to (`canChangeTo`), e.g. a REJECTED reservation can never become APPROVED. Services ask the current status instead of repeating `if` checks. |
| **Repository** | Architectural | `Repository` package | Hides database queries behind interfaces such as `RoomRepository`. |
| **DTO (Data Transfer Object)** | Architectural | `DTO` package | Request/response objects (e.g. `LoginRequest`, `AuthResponse`) keep the API separate from the database entities, so fields like password hashes are never sent out. |
| **Singleton & Dependency Injection** | Creational | All `@Service`, `@RestController` and `@Configuration` classes | Spring creates one instance of each and passes it into constructors, so classes don't create their own dependencies. |

### Object-Oriented Principles Applied

| Principle | How it is applied |
|---|---|
| **Encapsulation** | Entity fields are `private` and accessed through getters/setters. Business rules live inside services, e.g. room status is only changed by `RoomOccupancyService`. |
| **Abstraction** | Controllers call services without knowing how rules are checked; services call repository interfaces without writing SQL; `PaymentService` works with the `PaymentMethodStrategy` interface, not concrete classes. |
| **Inheritance** | Repositories extend `JpaRepository`; payment method classes implement `PaymentMethodStrategy`; startup jobs implement `ApplicationRunner`; configuration classes implement `WebMvcConfigurer`. |
| **Polymorphism** | `requiresProof()` and `missingProofMessage()` behave differently for cash, e-wallet and bank payments; each status constant overrides `canChangeTo()` with its own rules. |

### UML Diagrams

#### Use Case Diagram
Shows the actors (Student/Tenant, Admin, Landlord) and the system functions each one uses.

![Use Case Diagram](docs/uml/use-case-diagram.png)

#### Class Diagram
Shows the main classes, their attributes and methods, and their relationships.

![Class Diagram](docs/uml/class-diagram.png)

#### Sequence Diagram
Shows the room reservation and move-in workflow between the tenant, the system, the administrator, and the room, lease and payment processes.

![Sequence Diagram](docs/uml/sequence-diagram.png)

#### Activity Diagram
Shows the overall workflow: browsing rooms, reservation, approval, payment, move-in and maintenance requests.

![Activity Diagram](docs/uml/activity-diagram.png)

### Database

The database has 8 tables: `users`, `rooms`, `room_photos`, `reservations`, `leases`, `bills`, `payments` and `maintenance_requests`. The full structure is in [`database/schema.sql`](database/schema.sql).

---

## Installation and Setup

### Prerequisites

| Software | Version | Download |
|---|---|---|
| Java JDK | 17 or newer | https://adoptium.net |
| Node.js | 20.19+ or 22.12+ (LTS recommended) | https://nodejs.org |
| MySQL Server | 8.x | https://dev.mysql.com/downloads/ |
| Git | any | https://git-scm.com |

Maven does **not** need to be installed: the backend includes the Maven Wrapper (`mvnw` / `mvnw.cmd`), which downloads it automatically.

### 1. Clone the repository

```bash
git clone https://github.com/lianecabuyao/dormitory-management.git
cd dormitory-management
```

### 2. Configure the database

1. Make sure MySQL Server is running.
2. Create the database. Either run [`database/schema.sql`](database/schema.sql) in MySQL Workbench, or just run:
   ```sql
   CREATE DATABASE dormitory_management;
   ```
   The backend creates and updates the tables automatically on startup.
3. Open `backend/src/main/resources/application.properties` and set your MySQL username and password:
   ```properties
   spring.datasource.url=jdbc:mysql://localhost:3306/dormitory_management
   spring.datasource.username=root
   spring.datasource.password=YOUR_MYSQL_PASSWORD
   ```
   Alternatively, leave the file unchanged and set the environment variable `SPRING_DATASOURCE_PASSWORD`.

### 3. Run the application

#### Option A: One-click launcher (Windows)

Double-click **`start-dormisync.bat`** in the project folder. It:
1. Checks that Java, Node.js and MySQL are available (and tries to start the `MySQL84` service if it is stopped).
2. Installs the frontend packages on the first run.
3. Starts the backend and the frontend in two separate windows.
4. Opens the app in your browser once both are ready.

To stop the app, close the two windows it opened.

#### Option B: Manually (any operating system)

Terminal 1: backend:
```bash
cd backend
./mvnw spring-boot:run        # Windows: mvnw.cmd spring-boot:run
```

Terminal 2: frontend:
```bash
cd frontend
npm install                   # first time only
npm run dev
```

### 4. Open the app

| Page | URL |
|---|---|
| Tenant sign-in / registration | http://localhost:5173/login |
| Staff sign-in (Admin, Landlord) | http://localhost:5173/admin |
| Backend API | http://localhost:8080/api |

### 5. Default account

On its first start, the backend creates an administrator account:

| Email | Password |
|---|---|
| `admin@dormisync.local` | `admin123` |

Sign in at `/admin`, then create landlord accounts from **Users**. Tenants register themselves at `/register`.

> For any shared or deployed server, change the default admin password and the JWT secret using the environment variables `APP_BOOTSTRAP_ADMIN_PASSWORD` and `APP_JWT_SECRET`.

---

## Screenshots

### Tenant Sign-in
![Tenant sign-in](docs/screenshots/tenant-signin.png)

### Staff Dashboard
Occupancy, active leases, rent collected, items that need attention and per-room bed usage.

![Staff dashboard](docs/screenshots/staff-dashboard.png)

### User Management
Admins add, edit and delete users, filter by role and search.

![User management](docs/screenshots/user-management.png)

### Room Management
Rooms with photos, bed occupancy, monthly rate and status.

![Room management](docs/screenshots/room-management.png)

### Reservation Approval
The admin approves or rejects pending reservations.

![Reservation approval](docs/screenshots/reservation-approval.png)

### Lease Management
Creating a lease from an approved reservation; the system previews the monthly bills it will generate.

![Lease management](docs/screenshots/lease-management.png)

### Tenant: Find a Room
Available rooms with photos, rates and free beds. A tenant who already has a room is told they can't reserve another.

![Find a room](docs/screenshots/tenant-browse-rooms.png)

### Tenant: Pay Rent
The progress tracker, the payment schedule and the payment dialog (GCash, Maya, bank transfer, card or cash, with an optional receipt for cash).

![Pay rent](docs/screenshots/tenant-pay-rent.png)

### Tenant: Payment History
Payments with their method, reference number and status after the landlord confirms them.

![Payment history](docs/screenshots/tenant-payment-history.png)

### Tenant: Report a Maintenance Issue
Tenants report problems in the room they lease and follow the request's progress.

![Maintenance request](docs/screenshots/tenant-maintenance-request.png)

---

## Known Limitations

- **No real payment gateway.** Payments are recorded with proof of payment and confirmed manually by staff; no money moves through the system.
- **No email or SMS notifications.** Tenants and staff see updates only when they open the app.
- **Single property.** The system manages one dormitory/boarding house; it does not support multiple branches or landlords with separate properties.
- **Local file storage.** Room photos and payment proofs are saved in the backend's `uploads/` folder, not in cloud storage, so they must be backed up separately.
- **Development configuration.** `application.properties` contains development defaults (database password, default admin password, JWT secret) that must be overridden before any real deployment.
- **Runs locally.** The project has not been deployed to a public server.
- **Limited automated tests.** The backend has a startup test only; features were tested manually and with Postman.
- The one-click launcher is for **Windows** only; other systems use the manual steps.

---

## Future Improvements

- Online payment integration (e.g. GCash or Maya API) so payments are confirmed automatically.
- Email/SMS reminders for upcoming due dates, reservation decisions and maintenance updates.
- Reports and analytics: monthly income, occupancy rate and overdue payments, with PDF/Excel export.
- Support for multiple properties and branches.
- Digital lease contracts with e-signatures.
- Cloud storage for photos and receipts.
- A mobile app for tenants.
- Automated unit and integration tests, and deployment with Docker to a cloud host.

---

## Project Structure

```text
dormitory-management/
│
├── backend/                          Spring Boot REST API
│   ├── pom.xml                       Maven dependencies
│   ├── mvnw, mvnw.cmd                Maven Wrapper
│   └── src/main/
│       ├── java/com/dormisync/dormitory_management/
│       │   ├── Config/               Startup jobs (admin account, lease expiry, bills), CORS, uploads
│       │   ├── Controller/           REST controllers (/api/...)
│       │   ├── DTO/                  Request/response objects
│       │   ├── Entity/               JPA entities (database tables)
│       │   ├── Enums/                Statuses and roles (State pattern)
│       │   ├── Exception/            Error responses
│       │   ├── PaymentMethod/        Payment methods (Strategy + Factory patterns)
│       │   ├── Repository/           Spring Data JPA repositories
│       │   ├── Security/             JWT sign-in and role rules
│       │   ├── Service/              Business logic
│       │   └── DormitoryManagementApplication.java
│       └── resources/
│           └── application.properties
│
├── frontend/                         React + TypeScript + Vite
│   ├── package.json
│   ├── vite.config.ts                Dev server and proxy to the backend
│   └── src/
│       ├── pages/                    Screens (sign-in, dashboard, account)
│       │   ├── manage/               Staff screens (rooms, reservations, leases, billing, payments, maintenance, users)
│       │   └── tenant/               Tenant screens (browse rooms, my reservations, leases, payments, maintenance)
│       ├── components/               Reusable UI components
│       ├── api.ts                    Calls to the backend API
│       └── App.tsx                   Routes
│
├── database/
│   └── schema.sql                    Database structure
│
├── docs/
│   ├── uml/                          UML diagrams
│   └── screenshots/                  Screenshots used in this README
│
├── start-dormisync.bat               One-click launcher (Windows)
└── README.md
```
