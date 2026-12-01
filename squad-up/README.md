# SquadUp

SquadUp is a comprehensive Football/Futsal Community & Tournament Management Platform. It is built as a full-stack monorepo containing a NestJS backend and a React/Vite frontend.

## Prerequisites

Before you begin, ensure you have the following installed on your system:
- **Node.js** (v18 or higher recommended)
- **pnpm** (v9+ recommended, install via `npm install -g pnpm`)

## Project Structure

This project uses Turborepo to manage multiple applications and packages:
- `apps/web`: The frontend web application (React, Vite, Tailwind CSS)
- `apps/api`: The backend REST API (NestJS, Prisma, SQLite)
- `packages/types`: Shared TypeScript definitions across the stack

## Initial Setup

1. **Install Dependencies**  
   From the root of the project, run:
   ```bash
   pnpm install
   ```

2. **Initialize the Database**  
   The project uses a local SQLite database (`apps/api/prisma/dev.db`). To generate the Prisma client and push the schema to the database, run:
   ```bash
   pnpm run db:push
   ```

## Running the Application

You can start both the frontend and backend simultaneously using Turborepo.

From the root directory, run:
```bash
pnpm run dev
```

This command will start:
- **Backend API**: http://localhost:3001
- **Frontend Web App**: http://localhost:5173

*(Note: The frontend is configured to automatically expose itself to your local network, meaning you can also access it on other devices connected to the same Wi-Fi using your computer's local IP address, e.g., `http://192.168.x.x:5173`)*.

## Authentication (Dev Mode)

While running locally in development mode, the app uses a simplified mock authentication system. 
- Log in via the "Login as Admin" button with the email: `fahadworks086@gmail.com` to access full Super Admin privileges (Dashboard, Teams management, Analytics, Fixture Generation, Payments, etc.).
- Log in via the "Login as a Player" button for standard player access.

## Useful Commands

Here are some helpful commands you can run from the root directory:

- `pnpm run dev` - Starts all apps in development mode.
- `pnpm run build` - Builds all apps for production.
- `pnpm run db:studio` - Opens Prisma Studio in your browser to view and edit database records.
- `pnpm run clean` - Cleans build caches.
