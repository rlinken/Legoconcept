# Application Configuration for Subdomain Setup

This document explains how to configure the BrickTrax application to work with the subdomain architecture.

## Environment Configuration

First, update your `.env` file to include domain settings:

```
# Domain Settings
APP_DOMAIN=app.bricktrax.com
MAIN_DOMAIN=bricktrax.com
NODE_ENV=production
```

## Authentication Updates

### Session Configuration

Update `server/auth.ts` to properly handle cookies across subdomains:

```typescript
// server/auth.ts

const sessionSettings: session.SessionOptions = {
  secret: process.env.SESSION_SECRET!,
  resave: false,
  saveUninitialized: false,
  store: storage.sessionStore,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    domain: process.env.NODE_ENV === 'production' ? '.bricktrax.com' : undefined,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  }
};
```

### CORS Configuration

To handle cross-subdomain requests, add CORS configuration in `server/index.ts`:

```typescript
// server/index.ts
import cors from 'cors';

// CORS settings for subdomains
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? [`https://${process.env.MAIN_DOMAIN}`, `https://${process.env.APP_DOMAIN}`]
    : true,
  credentials: true,
};

// Add to Express setup
app.use(cors(corsOptions));
```

## API URL Configuration

### Frontend API URLs

Create a configuration file for API URLs in `client/src/lib/config.ts`:

```typescript
// client/src/lib/config.ts

export const API_URL = process.env.NODE_ENV === 'production' 
  ? `https://${process.env.APP_DOMAIN || 'app.bricktrax.com'}/api`
  : '/api';

export const MAIN_SITE_URL = process.env.NODE_ENV === 'production'
  ? `https://${process.env.MAIN_DOMAIN || 'bricktrax.com'}`
  : 'http://localhost:5000';
```

Then update `client/src/lib/queryClient.ts` to use this configuration:

```typescript
// client/src/lib/queryClient.ts
import { API_URL } from './config';

export async function apiRequest(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  endpoint: string,
  data?: any
) {
  const url = `${API_URL}${endpoint}`;
  // Rest of the function remains the same
}
```

## Referral Tracking

When users navigate from the marketing site to the app, add referral tracking:

### Auth Page Updates

Update `client/src/pages/auth-page.tsx` to detect referrals:

```typescript
// client/src/pages/auth-page.tsx

// Inside the component
useEffect(() => {
  // Get referral source from URL parameters
  const params = new URLSearchParams(window.location.search);
  const referral = params.get('ref');
  
  if (referral === 'marketing') {
    // Track that user came from marketing site
    // Could store in localStorage or send with registration
    localStorage.setItem('referral_source', 'marketing_site');
  }
}, []);
```

## Production Build Configuration

Add a production start script in `package.json`:

```json
"scripts": {
  "start:prod": "NODE_ENV=production node server/index.js"
}
```

## Testing the Subdomain Setup

1. Set up local testing by editing your hosts file:
   
   ```
   127.0.0.1 bricktrax.com
   127.0.0.1 app.bricktrax.com
   ```

2. Run both the marketing site and application locally on different ports
3. Test cross-domain authentication and redirects

## Going Live Checklist

- [ ] Update DNS records for both domains
- [ ] Configure SSL certificates
- [ ] Set up environment variables in production
- [ ] Test authentication flows in production
- [ ] Verify that cookies work properly across subdomains
- [ ] Check all links between marketing site and application