#!/bin/bash

# This script sets up SSL certificates for BrickTrax domains
# Prerequisites: certbot installed, nginx running

# Set variables
MAIN_DOMAIN="bricktrax.com"
APP_DOMAIN="app.bricktrax.com"
EMAIL="admin@bricktrax.com"  # Replace with your email
WEBROOT="/var/www/certbot"

# Create webroot directory if it doesn't exist
mkdir -p $WEBROOT

echo "Setting up SSL certificates for BrickTrax domains..."

# Obtain certificate for main domain
echo "Obtaining certificate for $MAIN_DOMAIN..."
certbot certonly --webroot \
  --webroot-path=$WEBROOT \
  -d $MAIN_DOMAIN \
  -d www.$MAIN_DOMAIN \
  --email $EMAIL \
  --agree-tos \
  --non-interactive

# Obtain certificate for app subdomain
echo "Obtaining certificate for $APP_DOMAIN..."
certbot certonly --webroot \
  --webroot-path=$WEBROOT \
  -d $APP_DOMAIN \
  --email $EMAIL \
  --agree-tos \
  --non-interactive

# Create directories for nginx config
mkdir -p /etc/nginx/ssl/$MAIN_DOMAIN
mkdir -p /etc/nginx/ssl/$APP_DOMAIN

# Copy certificates to nginx ssl directory
echo "Copying certificates to nginx ssl directory..."
cp /etc/letsencrypt/live/$MAIN_DOMAIN/fullchain.pem /etc/nginx/ssl/$MAIN_DOMAIN/
cp /etc/letsencrypt/live/$MAIN_DOMAIN/privkey.pem /etc/nginx/ssl/$MAIN_DOMAIN/
cp /etc/letsencrypt/live/$APP_DOMAIN/fullchain.pem /etc/nginx/ssl/$APP_DOMAIN/
cp /etc/letsencrypt/live/$APP_DOMAIN/privkey.pem /etc/nginx/ssl/$APP_DOMAIN/

# Set up auto-renewal cron job
echo "Setting up certificate auto-renewal..."
echo "0 0 1 * * certbot renew --quiet && cp /etc/letsencrypt/live/$MAIN_DOMAIN/fullchain.pem /etc/nginx/ssl/$MAIN_DOMAIN/ && cp /etc/letsencrypt/live/$MAIN_DOMAIN/privkey.pem /etc/nginx/ssl/$MAIN_DOMAIN/ && cp /etc/letsencrypt/live/$APP_DOMAIN/fullchain.pem /etc/nginx/ssl/$APP_DOMAIN/ && cp /etc/letsencrypt/live/$APP_DOMAIN/privkey.pem /etc/nginx/ssl/$APP_DOMAIN/ && nginx -s reload" | crontab -

echo "SSL certificate setup complete!"
echo "Certificates will auto-renew monthly."