# Video Streaming Platform

## Overview

A full-stack video streaming platform built with React, Express, and PostgreSQL. The application provides a content-first video browsing experience with user authentication, admin management capabilities, and analytics tracking. Designed with a mobile-first approach, the platform draws inspiration from major streaming services to deliver efficient content discovery through thumbnail-focused layouts.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Tooling**
- React with TypeScript for type safety
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- TanStack Query (React Query) for server state management and caching

**UI Component System**
- Shadcn UI components built on Radix UI primitives
- Tailwind CSS for styling with custom design tokens
- Component configuration follows "new-york" style variant
- Mobile-first responsive grid system (2-column mobile, 3-4 tablet, 5-6 desktop)

**State Management Strategy**
- Authentication state managed through React Context (AuthProvider)
- Theme state managed through React Context (ThemeProvider) with light/dark mode support
- Server state handled by TanStack Query with automatic caching and refetching
- Form state managed by React Hook Form with Zod schema validation
- Local storage used for JWT token persistence and theme preference

**Key Design Decisions**
- Content-first approach prioritizing video thumbnails over metadata
- Toast notifications for user feedback instead of modal alerts
- Protected routes using a PrivateRoute wrapper component
- Token-based authentication with Bearer tokens in request headers
- Configurable site title with automatic font size and letter spacing adaptation (1-4 chars: 18-20px, 5-7 chars: 16-18px, 8-10 chars: 14-16px, 11+ chars: 12-14px)
- Banner carousel system that automatically rotates multiple banners in a single position with configurable interval (default 10 seconds)
- Manual video playback with thumbnail preview:
  - Videos with thumbnails display thumbnail overlay with play button
  - Users must click play button to load and start video playback
  - Videos without thumbnails load immediately but don't auto-play
  - Saves bandwidth and gives users control over playback initiation

**Pagination & Performance Optimization**
- Smart pagination system: 20 videos per page for optimal loading speed
- "Load More" button for progressive content loading
- First-load optimization: Only loads first page (20 videos) regardless of login status
- Category switching resets pagination to ensure fresh content display
- Video accumulation strategy: Previously loaded videos remain visible when loading more
- Performance metrics: First load reduced from 7-8s to <1s

**Intelligent Prefetching Strategy**
- Automatic next-page prefetching after 1-second idle time
- Prefetch only when more content is available (hasMore check)
- Image lazy loading with native `loading="lazy"` attribute
- Deferred prefetching to avoid bandwidth competition with current page
- Cache-aware prefetching using React Query's built-in cache

### Backend Architecture

**Server Framework**
- Express.js with TypeScript
- RESTful API design pattern
- Custom middleware for logging, analytics tracking, and authentication

**Authentication & Authorization**
- JWT (JSON Web Tokens) for stateless authentication
- Bcrypt for password hashing
- Role-based access control with isAdmin flag
- Bearer token authentication in Authorization headers

**API Structure**
- `/api/auth/*` - Authentication endpoints (login, register)
- `/api/videos/*` - Video CRUD operations with pagination support
  - GET `/api/videos/:categoryId?page=1&limit=20` - Get paginated videos
  - Returns: `{ videos: Video[], hasMore: boolean, total: number, currentPage: number }`
  - Default: 20 videos per page
  - Supports filtering by main category or subcategory
- `/api/categories/*` - Category management
- `/api/banners/*` - Banner management and click tracking
- `/api/analytics/*` - Analytics data retrieval
- `/api/settings/*` - Site settings (public read, admin-only write)
  - GET `/api/settings/:key` - Get a specific setting by key
  - GET `/api/settings` - Get all settings
  - PUT `/api/admin/settings` - Update a setting (admin only)

**Middleware Pipeline**
- Request logging with response time tracking
- IP-based analytics tracking on all requests
- JWT verification for protected endpoints
- JSON body parsing with raw body capture for webhooks

**Server-Side Caching Strategy**
- **Three-tier caching system**:
  - Browser cache (React Query): 24-hour local storage with `staleTime: Infinity`
  - Server cache (node-cache): 3-hour in-memory cache for all read operations
  - Database: PostgreSQL as the source of truth
- **Cache invalidation**: Automatic cache clearing on all create/update/delete operations
  - Category mutations: Clear `categories:*` and related `videos:*` caches
  - Video mutations: Clear `videos:*` caches
  - Banner mutations: Clear `banners:*` caches
  - Popup ad mutations: Clear `popup-ads:*` caches
  - Settings mutations: Clear `settings:*` caches
- **Pagination cache keys**: Each page is cached independently
  - Format: `videos:category:{categoryId}:page:{page}:limit:{limit}`
  - Allows efficient page-by-page retrieval without re-fetching entire dataset
  - Supports concurrent caching of different pages and categories
- **Performance optimizations**:
  - View/click counters only invalidate individual item caches, not list caches
  - Pattern-based cache clearing using wildcards (e.g., `categories:*`)
  - Zero-cost cache hits (no database queries for cached data)
  - Paginated queries reduce database load and response times
- **Deployment compatibility**: Optimized for Reserved VM single-instance deployments
- **Cache service**: Centralized `CacheService` in `server/cache.ts` with typed cache keys

### Data Storage

**Database**
- PostgreSQL via Neon serverless with WebSocket connections
- Drizzle ORM for type-safe database operations
- Schema-first approach with automatic TypeScript type inference

**Schema Design**
- Users table with username-based authentication and admin flags
- Categories with two-level hierarchy (main categories and subcategories):
  - Main categories: `parentId` is NULL
  - Subcategories: `parentId` references a main category
  - Support for rename functionality with backend name validation (trims whitespace, rejects empty names)
  - Intelligent deletion with two options:
    - Delete all videos: Cascades deletion to all videos in the category
    - Preserve videos: Redistributes videos evenly to sibling categories or other categories
    - Throws error if preserve option is selected but no target categories exist
- Videos with foreign key relationships to categories
- Banners with active status and click tracking
- Analytics table for IP-based usage tracking with timestamps
- Site settings table (key-value storage) for configurable site features:
  - `site_title`: Website title with adaptive typography (default: "战神捶我捶我捶死我")
  - `banner_interval`: Banner carousel rotation interval in seconds (default: "10")

**Admin Credentials**
- Admin account must be created manually with username and password
- Username field minimum 3 characters, unique constraint enforced

**Data Access Layer**
- Storage abstraction (IStorage interface) for clean separation
- Repository pattern implementation in storage.ts
- Drizzle queries with built-in SQL injection protection
- Cascade deletion for maintaining referential integrity

### External Dependencies

**Database**
- Neon Serverless PostgreSQL for cloud-hosted database
- WebSocket support via ws library for Neon connections
- Drizzle Kit for schema migrations and database push operations

**UI Component Libraries**
- Radix UI primitives for accessible, unstyled components
- Lucide React for consistent iconography
- CMDK for command palette functionality
- Embla Carousel for carousel implementations

**Form Handling**
- React Hook Form for performant form state management
- Zod for runtime schema validation
- @hookform/resolvers for integrating Zod with React Hook Form

**Caching & Performance**
- node-cache for high-performance in-memory server-side caching
- 3-hour TTL for all cached data with automatic expiration
- Intelligent cache invalidation on data mutations

**Development Tools**
- Replit-specific plugins for dev banner and error overlay
- TSX for running TypeScript files directly in development
- ESBuild for production builds

**Video Embedding**
- Support for YouTube, Vimeo, and Bilibili embed URLs
- Direct video URL support via iframe

**Styling & Theming**
- Inter and Roboto font families from Google Fonts
- Custom CSS variables for light/dark theme support in :root and .dark classes
- ThemeProvider component for theme state management with toggleTheme functionality
- ThemeToggle button component with Moon/Sun icons for switching themes
- Theme preference persisted in localStorage
- Tailwind CSS with custom border radius and color configurations
- Dynamic theme switching via document.documentElement class manipulation