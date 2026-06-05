# 🚀 Multi-Tenant NestJS API Starter

A premium, production-ready NestJS starter template featuring dynamic multi-tenancy, Prisma ORM, PostgreSQL database, Redis caching, and BullMQ background task processor—fully containerized with Docker.

---

## 🛠️ Tech Stack & Features

* **Framework:** [NestJS (v11)](https://nestjs.com/) — A progressive Node.js framework for building efficient and scalable server-side applications.
* **ORM:** [Prisma](https://www.prisma.io/) — Next-generation Node.js and TypeScript ORM.
* **Database:** [PostgreSQL (v17)](https://www.postgresql.org/) — Powerful open-source relational database.
* **Caching & Queue DB:** [Redis (v7)](https://redis.io/) — Fast in-memory key-value data store.
* **Queue Management:** [BullMQ](https://bullmq.io/) — Robust message queue system based on Redis.
* **Containers:** [Docker & Docker Compose](https://www.docker.com/) — Simplified orchestrations for local development and production environments.
* **Documentation:** [Swagger/OpenAPI](https://swagger.io/) — Interactive API documentation dashboard.

---

## ⚙️ Dynamic Multi-Tenancy Architecture

This starter implements a dynamic **Single-Database, Multi-Tenant** architecture using Node.js `AsyncLocalStorage`:

1. **Extraction:** The `TenancyMiddleware` automatically extracts the current tenant's ID from incoming requests via the `x-tenant-id` header.
2. **Context Propagation:** The tenant ID is placed into a thread-safe local execution context using the `TenancyContext` store.
3. **Database Isolation:** A Prisma client extension intercepts queries. If the model is tenant-bound (like the `User` model), it automatically appends `where: { tenantId: tenantId }` constraints to prevent cross-tenant data leaks.
4. **Enforcement:** Protect specific endpoints by applying the `@UseGuards(TenantRequiredGuard)` decorator, ensuring requests fail early if the tenant header is missing.

---

## 📂 Project Structure

```text
tenent/
├── prisma/
│   └── schema.prisma         # Database schema models (Tenant, User)
├── src/
│   ├── config/               # Application configuration & env validator
│   ├── core/                 # Shared system components
│   │   ├── database/         # Prisma Module & Prisma Service Proxy
│   │   ├── queue/            # BullMQ Module config
│   │   ├── redis/            # Redis Module config
│   │   ├── swagger/          # OpenAPI configuration
│   │   └── tenancy/          # Multi-tenancy context, middleware & guards
│   ├── app.controller.ts     # Main controller
│   ├── app.module.ts         # App bootstrap entry
│   └── main.ts               # Core app entrypoint
├── Dockerfile                # Production multi-stage Docker build
├── docker-compose.yml        # Orchestration configurations
└── .env                      # Local configuration file
```

---

## 🚀 Getting Started

### 1. Prerequisites
Ensure you have the following installed on your machine:
* [Node.js](https://nodejs.org/) (v22 or later)
* [Docker Desktop](https://www.docker.com/products/docker-desktop/)

---

### 2. Configuration (`.env`)
Create a `.env` file in the root directory by copying the example:
```bash
cp .env.example .env
```

To avoid port conflicts with native services running on macOS (like local Postgres or local Redis), the template configures separate host ports:
* **PostgreSQL Host Port:** `5433` (maps to database container port `5432`)
* **Redis Host Port:** `6380` (maps to redis container port `6379`)

---

### 3. Start Dependencies (Database & Cache) in Docker
To run only the database and redis in Docker (recommended for local development):
```bash
docker compose up postgres redis -d
```

Verify that they are running successfully:
```bash
docker compose ps
```

---

### 4. Setup Database Schema
Synchronize your local Prisma schema models with the database container:
```bash
npx prisma db push
```

---

### 5. Run the NestJS Application
Install dependencies:
```bash
npm install
```

Start the application in development (watch) mode:
```bash
npm run start:dev
```

The application will launch on **http://localhost:3000/api/v1**.

---

## 🔍 Database Inspection & Tools

### Prisma Studio (Visual GUI)
The easiest way to view and edit database entries (such as creating test `Tenant` or `User` records) is by running Prisma Studio:
```bash
npx prisma studio
```
This will open a database viewer dashboard in your browser at **http://localhost:5555**.

### Connecting with External Clients
If you wish to connect to the database via clients like *TablePlus, DBeaver, or pgAdmin*:
* **Host:** `localhost`
* **Port:** `5433` *(Notice: Use port 5433, as 5432 is reserved for local postgres)*
* **User:** `postgres`
* **Password:** `postgres`
* **Database:** `tenent`

---

## 📋 Running in Full Production Mode in Docker
To build and run the entire stack—including the compiled NestJS application—inside Docker:
```bash
docker compose up --build -d
```

* Swagger documentation will be available at **http://localhost:3000/docs**.
* Server logs can be followed with: `docker compose logs -f app`.
