# English World Academy – Production Deployment Guide

This guide describes the platform-neutral deployment procedure for the **English World Academy** application, comprising the Django 6 REST API backend, React 19 single-page application (SPA), and PostgreSQL 18 database.

---

## 1. System Requirements & Architecture Overview

### Architecture
```
[Client / Browser]
        │ HTTPS (443)
        ▼
[Reverse Proxy: Nginx / Caddy / Cloudflare]
   ├── /api/ & /admin/  ──► [Gunicorn WSGI: 127.0.0.1:8000] ──► [PostgreSQL Database]
   ├── /static/         ──► [/var/www/.../staticfiles/]
   ├── /media/          ──► [/var/www/.../media/]  (Public uploads only)
   └── /*               ──► [/var/www/.../frontend/dist/] (React SPA: index.html fallback)
```
*Note: `protected_media/` is never served directly by the reverse proxy. It is accessed strictly via Django authenticated streaming endpoints.*

### Minimum Server Requirements
- **OS**: Linux (Ubuntu 22.04/24.04 LTS, Debian 12, Rocky Linux 9) or managed container runtime
- **CPU / RAM**: 2 vCPUs, 2 GB RAM minimum (4 GB recommended for building frontend assets on-box)
- **Disk**: 25 GB SSD storage
- **Python**: 3.12 or 3.13
- **Node.js**: 20 LTS or 22 LTS
- **Database**: PostgreSQL 16, 17, or 18

---

## 2. Environment Variables Reference (`.env`)

Place these variables in `/var/www/english_world_academy/.env` with strict permissions (`chmod 600 .env`):

```bash
# =============================================================================
# Django Core Settings
# =============================================================================
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=generate-a-strong-random-key-with-high-entropy-64-characters-long
DJANGO_ALLOWED_HOSTS=englishworldacademy.com,www.englishworldacademy.com,api.englishworldacademy.com
DJANGO_CSRF_TRUSTED_ORIGINS=https://englishworldacademy.com,https://www.englishworldacademy.com

# =============================================================================
# PostgreSQL Database Settings
# =============================================================================
# Option A: Database connection URL (standard on cloud providers)
# DATABASE_URL=postgresql://ewa_user:secret_password@db-host:5432/ewa_prod?sslmode=require

# Option B: Individual connection parameters
DB_NAME=english_world_academy
DB_USER=ewa_prod_user
DB_PASSWORD=YourStrongDatabasePassword123!
DB_HOST=127.0.0.1
DB_PORT=5432
DB_SSLMODE=prefer
DB_CONN_MAX_AGE=60

# =============================================================================
# Security & HTTPS Hardening (Enabled by default when DJANGO_DEBUG=False)
# =============================================================================
DJANGO_SECURE_SSL_REDIRECT=True
DJANGO_SESSION_COOKIE_SECURE=True
DJANGO_CSRF_COOKIE_SECURE=True
DJANGO_SESSION_COOKIE_SAMESITE=Lax
DJANGO_CSRF_COOKIE_SAMESITE=Lax
DJANGO_SECURE_HSTS_SECONDS=31536000
DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS=False
DJANGO_SECURE_HSTS_PRELOAD=False

# Reverse proxy SSL header (set to True when behind Nginx, Caddy, or Cloudflare terminating SSL)
DJANGO_SECURE_PROXY_SSL_HEADER=True
DJANGO_USE_X_FORWARDED_HOST=True

# =============================================================================
# Rate Limiting (DRF Throttles)
# =============================================================================
DRF_THROTTLE_ANON=120/hour
DRF_THROTTLE_USER=600/hour
DRF_THROTTLE_STUDENT_LOGIN=20/hour
DRF_THROTTLE_ADMIN_LOGIN=20/hour
DRF_THROTTLE_CONTACT=10/hour
DRF_THROTTLE_REVIEW=10/hour

# =============================================================================
# Optional Monitoring
# =============================================================================
# SENTRY_DSN=https://your-key@o0.ingest.sentry.io/0
# SENTRY_ENVIRONMENT=production
```

---

## 3. Server Setup & Backend Installation

### Step 1: Install System Packages
```bash
sudo apt update && sudo apt install -y python3 python3-venv python3-pip python3-dev \
  postgresql postgresql-contrib libpq-dev nginx curl git
```

### Step 2: Provision PostgreSQL Database
```bash
sudo -u postgres psql -c "CREATE DATABASE english_world_academy;"
sudo -u postgres psql -c "CREATE USER ewa_prod_user WITH PASSWORD 'YourStrongDatabasePassword123!';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET client_encoding TO 'utf8';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET default_transaction_isolation TO 'read committed';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET timezone TO 'Asia/Kolkata';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE english_world_academy TO ewa_prod_user;"
sudo -u postgres psql -d english_world_academy -c "GRANT ALL ON SCHEMA public TO ewa_prod_user;"
```

### Step 3: Setup Application Directory and Python Virtual Environment
```bash
# Clone or copy application code to /var/www/english_world_academy
cd /var/www/english_world_academy

# Create isolated Python virtual environment
python3 -m venv venv
source venv/bin/activate

# Upgrade pip and install production dependencies
pip install --upgrade pip
pip install -r requirements.txt
```

### Step 4: Run Database Migrations
```bash
# Verify migrations status
python manage.py showmigrations

# Apply all migrations safely
python manage.py migrate
```

### Step 5: Collect Static Files
```bash
# Gathers admin and app static assets into STATIC_ROOT (/var/www/.../staticfiles)
python manage.py collectstatic --noinput
```

### Step 6: Create Protected Media Directories
```bash
mkdir -p media protected_media
chmod 750 media protected_media
```

---

## 4. Frontend Production Build

```bash
cd /var/www/english_world_academy/frontend

# Install dependencies
npm ci

# Build production bundle
npm run build
```
This outputs optimized, tree-shaken static assets into `/var/www/english_world_academy/frontend/dist/`.

---

## 5. Process Management (Gunicorn + Systemd)

Create systemd service file `/etc/systemd/system/ewa-gunicorn.service`:

```ini
[Unit]
Description=English World Academy Gunicorn Daemon
After=network.target postgresql.service

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/english_world_academy
EnvironmentFile=/var/www/english_world_academy/.env
ExecStart=/var/www/english_world_academy/venv/bin/gunicorn \
          --workers 4 \
          --threads 2 \
          --worker-class gthread \
          --bind 127.0.0.1:8000 \
          --access-logfile /var/log/gunicorn/ewa_access.log \
          --error-logfile /var/log/gunicorn/ewa_error.log \
          --capture-output \
          academy.wsgi:application

Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo mkdir -p /var/log/gunicorn
sudo chown -R www-data:www-data /var/log/gunicorn /var/www/english_world_academy/media /var/www/english_world_academy/protected_media
sudo systemctl daemon-reload
sudo systemctl enable ewa-gunicorn
sudo systemctl start ewa-gunicorn
sudo systemctl status ewa-gunicorn
```

---

## 6. Reverse Proxy Configuration (Nginx)

Create `/etc/nginx/sites-available/english_world_academy.conf`:

```nginx
server {
    listen 80;
    server_name englishworldacademy.com www.englishworldacademy.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name englishworldacademy.com www.englishworldacademy.com;

    # SSL Certificates (managed via Certbot or custom provider)
    ssl_certificate /etc/letsencrypt/live/englishworldacademy.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/englishworldacademy.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    client_max_body_size 30M;

    # Gzip Compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;

    # 1. Django Static Files
    location /static/ {
        alias /var/www/english_world_academy/staticfiles/;
        expires 30d;
        add_header Cache-Control "public, max-age=2592000, immutable";
    }

    # 2. Public Media Files (Banners, Photos, Course Thumbnails)
    location /media/ {
        alias /var/www/english_world_academy/media/;
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
    }

    # IMPORTANT: Never expose /protected_media/ in Nginx config!
    # Protected media is served strictly via authenticated Django endpoints.

    # 3. Backend REST APIs and Admin
    location ~ ^/(api|admin)/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_redirect off;
    }

    # 4. React Single Page Application (Frontend)
    location / {
        root /var/www/english_world_academy/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }
}
```

Enable site and restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/english_world_academy.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. Pre-Deployment Verification Checklist

Before opening public access:
1. [ ] `python manage.py check --deploy` reports 0 critical errors.
2. [ ] `python manage.py showmigrations` shows all migrations applied.
3. [ ] `DJANGO_SECRET_KEY` is a 64+ char random string with no default/placeholder values.
4. [ ] `DJANGO_DEBUG` is set to `False`.
5. [ ] Initial superuser account created: `python manage.py createsuperuser`.
6. [ ] Rate limiting tested and working (5 failed logins -> 1 hr lockout).
7. [ ] Protected media access cannot be bypassed without student enrollment or admin session.
8. [ ] Initial database backup executed and verified per `BACKUP_AND_RECOVERY.md`.
