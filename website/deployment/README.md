# BrickTrax Domain Structure Setup

This document outlines how to set up the domain structure for BrickTrax with a main domain for the marketing site and a subdomain for the application.

## Domain Structure

- **Main Domain (bricktrax.com)**: Marketing/sales website
- **App Subdomain (app.bricktrax.com)**: LEGO Investment Platform application

## DNS Configuration

### 1. Domain Provider Setup

First, you'll need to configure your DNS records with your domain provider (e.g., GoDaddy, Namecheap, Route53):

```
# For the main website (root domain)
bricktrax.com.         IN   A      <MARKETING_SITE_IP>

# For the application subdomain
app.bricktrax.com.     IN   A      <APPLICATION_IP>

# If using a CDN or cloud provider
bricktrax.com.         IN   CNAME  your-site.vercel.app.
app.bricktrax.com.     IN   CNAME  your-app.replit.app.
```

### 2. SSL Certificates

Set up SSL certificates for both domains (typically using Let's Encrypt):

```bash
# For the main domain
certbot certonly --webroot -w /path/to/website/root -d bricktrax.com -d www.bricktrax.com

# For the application subdomain
certbot certonly --webroot -w /path/to/app/root -d app.bricktrax.com
```

## Application Configuration

### 1. Server Configuration

If running on the same server, you'll need to configure your web server (e.g., Nginx) to handle both domains:

```nginx
# Main website server block
server {
    listen 80;
    server_name bricktrax.com www.bricktrax.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name bricktrax.com www.bricktrax.com;
    
    ssl_certificate /etc/letsencrypt/live/bricktrax.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bricktrax.com/privkey.pem;
    
    root /var/www/bricktrax/website;
    index index.html;
    
    # Static website configuration
    location / {
        try_files $uri $uri/ =404;
    }
}

# App subdomain server block
server {
    listen 80;
    server_name app.bricktrax.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name app.bricktrax.com;
    
    ssl_certificate /etc/letsencrypt/live/app.bricktrax.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.bricktrax.com/privkey.pem;
    
    # Node.js application proxy
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 2. Application Code Updates

You'll need to update authentication cookies and URLs in the application code:

1. **Cookie Settings**: Ensure cookies are set with the correct domain:

```javascript
// In the server/auth.ts file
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

2. **URLs in Frontend**: Update any hardcoded URLs to use the subdomain:

```javascript
// Example of how to reference the app URL
const APP_URL = process.env.NODE_ENV === 'production' 
  ? 'https://app.bricktrax.com' 
  : 'http://localhost:5000';

// For API endpoints
const API_URL = `${APP_URL}/api`;
```

## Deployment Strategy

### For the Marketing Website

1. **Static Site Hosting**:
   - Use a static site hosting service like Netlify, Vercel, or GitHub Pages
   - Set up your custom domain (bricktrax.com) with the hosting provider

2. **Deployment Commands**:
```bash
# Build the static site
cd website
npm run build

# Deploy to hosting provider
netlify deploy --prod
# or
vercel --prod
```

### For the Application

1. **Node.js Application Hosting**:
   - Use Replit for deployment
   - Configure your subdomain (app.bricktrax.com) in Replit's domain settings

2. **Environment Configuration**:
```
# In .env file or environment variables
NODE_ENV=production
SESSION_SECRET=your_secret_key
APP_DOMAIN=app.bricktrax.com
```

## Testing Before Go-Live

Before making the domain switch public:

1. Add entries to your local hosts file for testing:
```
127.0.0.1 bricktrax.com
127.0.0.1 app.bricktrax.com
```

2. Test the full user journey, especially focusing on:
   - Cross-domain redirects
   - Authentication flows
   - Cookie behavior
   - API calls between domains (if any)

## Going Live Checklist

- [ ] SSL certificates installed and working
- [ ] DNS records properly configured and propagated
- [ ] Application settings updated for production domain
- [ ] Session/cookie settings properly configured
- [ ] Marketing site deployed to main domain
- [ ] Application deployed to subdomain
- [ ] Test all login, signup, and authentication flows
- [ ] Test payment integrations if applicable
- [ ] Test redirects from old URLs to new structure