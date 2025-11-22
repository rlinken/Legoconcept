# BrickTrax - LEGO Investment & Marketplace Platform

## Overview

BrickTrax is a comprehensive LEGO investment and marketplace platform that enables users to track their LEGO collections, buy and sell sets, monitor market trends, and make informed investment decisions. The platform combines marketplace functionality with investment analytics, integrating multiple external LEGO data APIs to provide pricing insights, historical trends, and set information.

**Core Value Proposition:** A specialized platform for LEGO enthusiasts and investors that offers marketplace transactions, collection management, price tracking, and AI-driven investment insights.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- **Framework:** React with TypeScript
- **Build Tool:** Vite for fast development and optimized production builds
- **UI Components:** Radix UI component library for accessible, customizable components
- **Styling:** Tailwind CSS with custom theme configuration supporting light/dark modes
- **State Management:** TanStack Query (React Query) for server state and data fetching
- **Forms:** React Hook Form with Zod resolvers for validation
- **Routing:** Single-page application with client-side routing

**Design Decisions:**
- Shadcn/ui design system via Radix UI provides accessible, professional components
- Tailwind CSS enables rapid styling with consistent design tokens
- React Query handles caching, background updates, and optimistic UI updates for marketplace data
- TypeScript throughout ensures type safety and better developer experience

### Backend Architecture

**Technology Stack:**
- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js for HTTP server and REST API
- **ORM:** Drizzle ORM for type-safe database operations
- **Authentication:** Passport.js with local strategy, JWT tokens for session management
- **Session Storage:** PostgreSQL-backed sessions via connect-pg-simple
- **Password Security:** Scrypt hashing with random salts

**API Design:**
- RESTful endpoints organized by domain (marketplace, collections, pricing, admin)
- Middleware-based authentication and authorization
- Structured error handling with appropriate HTTP status codes
- Request validation using Zod schemas

**Key Design Decisions:**
1. **Monolithic Architecture:** Single Express server handles both API and serves the frontend, simplifying deployment on Replit
2. **JWT + Session Hybrid:** Uses both JWT tokens and session cookies for flexible authentication
3. **Trust Proxy Configuration:** Explicitly configured for Replit's proxy environment to handle cookies and headers correctly
4. **File-based Caching:** Local JSON file cache for external API responses to reduce API calls and costs

### Database Architecture

**Database:** PostgreSQL (Neon serverless)

**Schema Design:**
- **users:** User accounts with authentication, profile data, seller status, privacy settings, and ratings
- **lego_sets:** Catalog of LEGO sets with metadata (set number, name, theme, pricing, piece count, images)
- **user_collections:** User-owned sets with purchase info, condition tracking, and detailed condition metadata
- **market_listings:** Marketplace listings with pricing, condition, seller info, and status
- **market_transactions:** Transaction records with buyer/seller, pricing, fees, and Stripe payment details
- **watchlist_items:** User watchlists for sets with price alerts
- **price_alerts:** Configurable price alerts for sets
- **notifications:** User notification system for marketplace activities
- **collection_shares:** Shareable collection links with expiration
- **seller_verifications:** Seller verification records with identity and inventory verification data
- **admin_logs:** Audit trail for administrative actions

**Data Integrity:**
- Foreign key relationships maintain referential integrity
- Timestamps track creation and updates
- Indexes on frequently queried fields (set numbers, user IDs, tokens)

### Authentication & Authorization

**Authentication Flow:**
1. Users authenticate via username/password
2. Passwords hashed with scrypt and unique salts
3. JWT tokens issued for stateless authentication
4. Session cookies for traditional session management
5. Both mechanisms supported for flexibility

**Authorization Levels:**
- Regular users: Collection management, marketplace browsing/purchasing
- Sellers: Listing creation and management (requires seller verification)
- Admins: User management, content moderation, verification review, platform settings

**Security Measures:**
- CORS configured for Replit environment with credentials support
- Trust proxy settings for correct IP and cookie handling
- Scrypt password hashing (more secure than bcrypt)
- JWT secret from environment variables
- Admin-only routes protected by middleware

### Payment Processing

**Provider:** Stripe

**Integration Approach:**
- **Stripe Connect:** Platform model where sellers have connected Stripe accounts
- **Payment Flow:** Platform charges buyer, automatically splits payment to seller minus platform fee
- **Onboarding:** Sellers complete Stripe Connect onboarding to receive payouts
- **Webhook Handling:** Stripe webhooks update transaction status and handle payment events

**Revenue Model:**
- Platform fee calculated as percentage of transaction (stored in market_transactions)
- Sellers receive payout after platform fee deduction
- Payment intent IDs tracked for reconciliation and refunds

### Marketplace Features

**Listing Management:**
- Sellers create listings from their collection items
- Condition tracking (new sealed, used complete, incomplete, etc.)
- Detailed descriptions and pricing
- Status workflow: active → sold/cancelled

**Transaction Flow:**
1. Buyer initiates purchase
2. Stripe payment processed via payment intents
3. Platform fee calculated and split
4. Transaction record created
5. Listing marked as sold
6. Notification sent to buyer and seller

**Search & Discovery:**
- Set catalog browsing
- Watchlist functionality
- Price alerts for target prices
- Market trends and analytics

### External API Integrations

**Primary Data Sources:**

1. **Rebrickable API**
   - LEGO set catalog and metadata
   - Set images, themes, piece counts
   - Comprehensive LEGO database for set information

2. **BrickEconomy API**
   - Market pricing data (new/used values)
   - Price history and trends
   - Investment forecasts
   - Retirement status and dates
   - Cached responses stored locally to minimize API costs

3. **BrickLink API** (OAuth 1.0a)
   - Price guide data
   - Market comparables
   - Secondary market insights
   - Complex OAuth signature generation required

4. **Brickset API**
   - Additional set metadata
   - Theme and subtheme information
   - Release dates and availability

5. **eBay Market Data** (simulated/cached)
   - Completed sales data
   - Active listing trends
   - Market demand indicators
   - Currently uses cached sample data (not live API)

6. **Retail Pricing APIs**
   - LEGO.com pricing
   - Amazon pricing
   - Target/Walmart availability
   - Used for retail price baselines

**Caching Strategy:**
- File-based JSON cache in `/cache` directory
- Organized by API provider (brick-economy/, etc.)
- Reduces API calls and associated costs
- TTL-based expiration for data freshness

**API Key Management:**
- Environment variables for all API credentials
- Separate controller modules per integration
- Centralized error handling for API failures
- Fallback to cached data when APIs unavailable

### Admin System

**Admin Capabilities:**
- User management (view, edit, ban)
- Seller verification review and approval
- Listing moderation
- Transaction oversight
- Platform settings
- Audit logging

**Audit Trail:**
- admin_logs table tracks all administrative actions
- Records action type, entity affected, admin user, timestamp
- IP address and user agent logging
- JSONB details field for flexible metadata

### Collection Management

**Features:**
- Users add sets to personal collections
- Purchase price and date tracking
- Condition monitoring with detailed metadata (JSONB)
- Value appreciation/depreciation calculation
- Collection sharing via time-limited tokens
- Portfolio analytics and ROI tracking

**Condition Tracking:**
- Overall condition (new sealed, used complete, etc.)
- Detailed condition notes stored in JSONB field
- Missing pieces tracking
- Box condition assessment

### Pricing & Market Intelligence

**Unified Pricing Service:**
- Aggregates data from multiple sources (BrickEconomy, BrickLink, eBay)
- Provides consensus pricing estimates
- Historical price trends
- Investment potential scoring

**Price Alerts:**
- Users set target prices for sets
- Automated notifications when conditions met
- Configurable alert types (price drops, availability changes)

**Market Analytics:**
- Price history visualization
- Appreciation/depreciation trends
- Theme-based performance analysis
- Investment scoring algorithms (planned AI enhancement)

### Deployment Considerations

**Replit Environment:**
- Configured for Replit's proxy and hosting environment
- CORS and cookie settings optimized for Replit domains
- Trust proxy enabled for correct client IP detection
- Environment variables for all secrets and API keys

**Database:**
- Neon serverless PostgreSQL for scalable, serverless database
- Connection pooling via @neondatabase/serverless
- Migration scripts for schema updates

**Build Process:**
- Development: Vite dev server with HMR
- Production: Vite builds frontend, esbuild bundles backend
- Single compiled output for deployment

## External Dependencies

### Third-Party Services

1. **Neon Database**
   - Serverless PostgreSQL hosting
   - Automatic scaling and connection pooling
   - Used for all persistent data storage

2. **Stripe**
   - Payment processing
   - Stripe Connect for marketplace payments
   - Webhook events for payment status updates

3. **Rebrickable API**
   - LEGO set catalog and metadata
   - Requires API key authentication

4. **BrickEconomy API**
   - Market pricing and trends
   - Requires API key (x-apikey header)

5. **BrickLink API**
   - Secondary market data
   - OAuth 1.0a authentication (complex signature generation)
   - Consumer key/secret and token value/secret required

6. **Brickset API**
   - Set information and metadata
   - API key authentication

### NPM Dependencies

**Core Framework:**
- express: Web server
- react, react-dom: Frontend framework
- typescript: Type safety
- vite: Build tool

**Database & ORM:**
- drizzle-orm: Type-safe ORM
- @neondatabase/serverless: Neon database client
- pg: PostgreSQL driver

**Authentication:**
- passport, passport-local: Authentication framework
- jsonwebtoken: JWT token generation
- express-session: Session management
- connect-pg-simple: PostgreSQL session store

**UI & Styling:**
- @radix-ui/*: Component primitives
- tailwindcss: Utility-first CSS
- @tanstack/react-query: Server state management

**Forms & Validation:**
- react-hook-form: Form handling
- zod: Schema validation
- @hookform/resolvers: Form validation integration

**Payments:**
- @stripe/stripe-js: Stripe frontend SDK
- @stripe/react-stripe-js: Stripe React components
- stripe: Stripe backend SDK (likely needed but not visible in package.json excerpt)

**Utilities:**
- axios: HTTP client for external APIs
- cookie-parser: Cookie parsing middleware
- cors: CORS configuration
- dotenv: Environment variable management
- nanoid: Unique ID generation