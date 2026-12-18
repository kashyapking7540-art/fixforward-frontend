# FixForward Customer Portal

Customer-facing React application for FixForward, built using React, TypeScript, Vite and Tailwind CSS.

## Current implementation

- Customer registration and login using Identity Service.
- Customer-only authenticated route guard.
- In-memory access-token handling; tokens are not persisted in browser storage.
- Customer dashboard and navigation for products, documents, repair requests, quotations, lifecycle decisions and AI assistant.
- Product Passport registration and history views.
- Invoice/warranty upload, OCR extraction, customer-confirmed extraction review and private document download.
- Repair request submission, repair attachments, customer request-history detail and AI assessment summaries.
- Quotation comparison, itemised totals, AI analysis and customer acceptance.
- Lifecycle assessment creation and customer-owned AI explanation.
- Typed API client with consistent network and HTTP error handling.
- Responsive customer-facing layout and form validation.
- Vitest component tests, Playwright browser smoke tests, ESLint, TypeScript build and GitHub Actions CI.
- Multi-stage local Docker build using Nginx SPA routing.

Feature sections are being integrated against service and API Gateway contracts. A section must not display fabricated data or claim an operation succeeded without a backend response.

## Prerequisites

- Node.js 22 or a compatible current LTS release.
- npm.
- Docker for local container build and test.

## Local setup

```bash
npm install
cp .env.example .env
npm run dev
```

The development server runs on http://localhost:5173.

For local development, `VITE_API_BASE_URL` defaults to `http://localhost:8086`. In the full Docker Compose profile, it is set to an empty value so the browser uses same-origin API paths; the frontend Nginx server forwards `/api/` and `/oauth2/` to the API Gateway over the Compose network. The Gateway exposes the documented service paths, including customer-authenticated AI conversation routes. Configure `AI_SERVICE_URL=http://ai-service:8084` (or the local AI Service address) on the Gateway. Each downstream service must be running and configured before customer workflows can be considered integrated.

## Provider signup

New providers can create a provider login at `/register/provider` or from the
provider signup link on the login and customer registration pages. After
signing in, they must submit a business profile from the Provider workspace.
The profile starts pending administrator verification. Administrator accounts
are provisioned separately and cannot be self-registered.

## Quality checks

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Local Docker image

```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8086 -t fixforward-customer-portal:local .
docker run --rm -p 8089:80 fixforward-customer-portal:local
```

Open http://localhost:8089. When running this image independently, configure `VITE_API_BASE_URL` at build time with the Docker build argument. Its default is `http://localhost:8086`, matching the API Gateway's default port. The Compose full profile overrides it for the Nginx-to-Gateway reverse proxy.

This is a local development/test image only. Production deployment and hosting are out of scope.

## Security notes

- The browser does not store access tokens in localStorage or sessionStorage.
- Reloading the application clears the in-memory session; sign in again.
- Customer role is checked after login and backend services remain authoritative for every resource authorization decision.
- Never commit real credentials, customer information or production tokens.


## Provider and administrator portal (R9)

The shared frontend also includes role-aware provider and administrator workspaces:
- Provider dashboard and business registration.
- Technician creation, skills, weekly availability and service-area management.
- Itemised quotation submission through Quotation Service.
- Appointment scheduling, technician assignment and inspection records for known booking/job IDs.
- Admin provider dashboard and provider verification decisions.
- Customer complaint submission and an administrator complaints/disputes review workflow.
- Explicit contract-gap screens remain for any provider request and booking/job operations not exposed by their backend contracts.

Portal roles are selected from the Identity login response. Customer, provider and admin route groups are separated by role guards, while each backend service remains responsible for authoritative authorization.

See [R9 Provider/Admin API and acceptance notes](docs/R9_PROVIDER_ADMIN_CONTRACTS.md) for endpoint mappings, security boundaries and the remaining backend contracts needed for full R9 acceptance.
