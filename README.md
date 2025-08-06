# Tidal Finance - Frontend

Next.js 15 frontend application for the cross-chain liquid staking optimizer.

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript 5.3+
- **Styling**: Tailwind CSS 3.4+ with shadcn/ui
- **State Management**: Zustand 5.x
- **Web3**: Wagmi + Viem 2.x (Ethereum), Starknet.js 6.x
- **Testing**: Vitest 2.x with Testing Library
- **Build Tool**: Turbopack (Next.js native)

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Backend API server running on port 8000

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Environment setup:**
   ```bash
   cp .env.local.example .env.local
   # Edit .env.local with your configuration
   ```

3. **Start development server:**
   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) to view the application.

## Available Scripts

- `npm run dev` - Start development server with Turbopack
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run test` - Run tests with Vitest
- `npm run test:watch` - Run tests in watch mode
- `npm run type-check` - TypeScript type checking

## Project Structure

- `src/app/` - Next.js 15 App Router pages and layouts
- `src/components/` - Reusable UI components organized by feature
- `src/hooks/` - Custom React hooks
- `src/stores/` - Zustand state management stores
- `src/lib/` - Utility libraries and configurations
- `src/types/` - TypeScript type definitions

## Development Guidelines

- Follow the coding standards in `docs/architecture/coding-standards.md`
- Use absolute imports with `@/` prefix
- Components should be organized by feature, not by type
- All Web3 interactions should use proper error handling
- Follow the established naming conventions
