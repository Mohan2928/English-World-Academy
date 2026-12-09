# English World Academy – DigitalOcean VPS Deployment Guide (Ubuntu 24.04 LTS)

This guide covers deploying **English World Academy** on a **DigitalOcean Droplet** running **Ubuntu 24.04 LTS** with **Nginx**, **Gunicorn**, **Django 6 + DRF**, **PostgreSQL 18**, **React (Vite production build)**, and **Let's Encrypt HTTPS**.

---

## 1. Architecture Overview

```
[Client / Browser]
        │ HTTPS (443, Let's Encrypt)
        ▼
[Nginx Reverse Proxy]
   ├── /api/ & /admin/       ──► [Gunicorn (127.0.0.1:8000)] ──► [PostgreSQL 18 (127.0.0.1:5432)]
   ├── /static/              ──► [/var/www/english_world_academy/staticfiles/]
   ├── /media/               ──► [/var/www/english_world_academy/media/] (Public uploads only)
   ├── /protected_media/     ──► [DENIED (404) — Django authenticated APIs only]
   └── /*                    ──► [/var/www/english_world_academy/frontend/dist/] (React SPA)
```

- **Protected Student Resources:** Stored in `protected_media/` outside public web serving and streamed exclusively through authenticated Django endpoints (`/api/materials/<id>/download/` and `/api/learning/listening/<id>/audio/`).
- **Templates Included:**
  - Nginx template: `deploy/nginx/english_world_academy.conf.template`
  - Gunicorn systemd unit: `deploy/systemd/ewa-gunicorn.service`

### Recommended Droplet Sizing
- **OS:** Ubuntu 24.04 LTS (x64)
- **Specs:** 2 vCPUs / 2 GB RAM minimum (4 GB RAM recommended for on-server `vite build`)
- **Storage:** 25+ GB NVMe SSD

---

## 2. Server Hardening & Firewall (UFW)

```bash
sudo apt update && sudo apt upgrade -y
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
sudo ufw status verbose
```

Only ports **22 (SSH)**, **80 (HTTP / ACME challenge)**, and **443 (HTTPS)** should be open publicly. PostgreSQL (`5432`) and Gunicorn (`8000`) remain bound to `127.0.0.1`.

---

## 3. Install System Packages, Node.js 22 & PostgreSQL 18

### Step 1: Base Packages, Python & Nginx
```bash
sudo apt install -y python3 python3-venv python3-pip python3-dev \
  libpq-dev nginx certbot python3-certbot-nginx curl ca-certificates gnupg git
```

### Step 2: Install PostgreSQL 18 (Official PGDG Repository for Ubuntu 24.04)
```bash
sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc --fail \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] \
  https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" | \
  sudo tee /etc/apt/sources.list.d/pgdg.list

sudo apt update
sudo apt install -y postgresql-18 postgresql-client-18
sudo systemctl enable --now postgresql
```

Confirm PostgreSQL 18 listens only on localhost (`listen_addresses = 'localhost'` in `/etc/postgresql/18/main/postgresql.conf`) and uses `scram-sha-256` authentication in `/etc/postgresql/18/main/pg_hba.conf`.

### Step 3: Provision Database & Least-Privilege Role
```bash
sudo -u postgres psql -c "CREATE DATABASE english_world_academy;"
sudo -u postgres psql -c "CREATE USER ewa_prod_user WITH PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET client_encoding TO 'utf8';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET default_transaction_isolation TO 'read committed';"
sudo -u postgres psql -c "ALTER ROLE ewa_prod_user SET timezone TO 'Asia/Kolkata';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE english_world_academy TO ewa_prod_user;"
sudo -u postgres psql -d english_world_academy -c "GRANT ALL ON SCHEMA public TO ewa_prod_user;"
```

### Step 4: Install Node.js 22 LTS (for Frontend Build)
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

---

## 4. Environment Configuration (`.env`)

Clone or deploy the repository into `/var/www/english_world_academy`, then create `/var/www/english_world_academy/.env` (`chmod 600 .env`) based on `.env.example`:

```bash
DJANGO_DEBUG=False
DJANGO_SECRET_KEY=REPLACE_WITH_64_CHAR_RANDOM_SECRET
DJANGO_ALLOWED_HOSTS=YOUR_DOMAIN,www.YOUR_DOMAIN
DJANGO_CSRF_TRUSTED_ORIGINS=https://YOUR_DOMAIN,https://www.YOUR_DOMAIN

DB_NAME=english_world_academy
DB_USER=ewa_prod_user
DB_PASSWORD=REPLACE_WITH_STRONG_PASSWORD
DB_HOST=127.0.0.1
DB_PORT=5432
DB_CONN_MAX_AGE=60

# Security & Reverse Proxy
DJANGO_SECURE_SSL_REDIRECT=True
DJANGO_SESSION_COOKIE_SECURE=True
DJANGO_CSRF_COOKIE_SECURE=True
DJANGO_SESSION_COOKIE_AGE=28800
DJANGO_SESSION_COOKIE_SAMESITE=Lax
DJANGO_CSRF_COOKIE_SAMESITE=Lax
DJANGO_SECURE_HSTS_SECONDS=31536000
DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS=False
DJANGO_SECURE_HSTS_PRELOAD=False
DJANGO_CACHE_TABLE=ewa_cache_table
DJANGO_USE_X_FORWARDED_HOST=True
DJANGO_USE_X_FORWARDED_PORT=True
DJANGO_SECURE_PROXY_SSL_HEADER=True
# Required True behind Nginx TLS termination so Django recognizes HTTPS and avoids redirect loops.

# Transactional Email (SMTP)
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.YOUR_PROVIDER.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=REPLACE_WITH_SMTP_USER
EMAIL_HOST_PASSWORD=REPLACE_WITH_SMTP_PASSWORD
DEFAULT_FROM_EMAIL=noreply@YOUR_DOMAIN
ACADEMY_ADMIN_EMAIL=admin@YOUR_DOMAIN
FRONTEND_BASE_URL=https://YOUR_DOMAIN
```

Generate `DJANGO_SECRET_KEY` on the server:
```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

---

## 5. Backend Setup, Migrations & Static Files

```bash
cd /var/www/english_world_academy
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

python manage.py check --deploy
python manage.py showmigrations
python manage.py migrate
python manage.py createcachetable
python manage.py collectstatic --noinput

mkdir -p media protected_media
sudo chown -R www-data:www-data /var/www/english_world_academy/media /var/www/english_world_academy/protected_media
sudo chmod 750 /var/www/english_world_academy/media /var/www/english_world_academy/protected_media
```

Create the initial superuser if not already present:
```bash
python manage.py createsuperuser
```

---

## 6. Frontend Production Build

```bash
cd /var/www/english_world_academy/frontend
npm ci
npm run build
```

Optimized assets are written to `/var/www/english_world_academy/frontend/dist/` and served directly by Nginx.

---

## 7. Gunicorn Systemd Service

Create the Gunicorn log directory and assign `www-data:www-data` ownership **before** starting the service (otherwise `ewa-gunicorn.service` will fail to open `/var/log/gunicorn/ewa_access.log` and `ewa_error.log`):

```bash
sudo mkdir -p /var/log/gunicorn
sudo chown -R www-data:www-data /var/log/gunicorn
sudo cp /var/www/english_world_academy/deploy/systemd/ewa-gunicorn.service /etc/systemd/system/ewa-gunicorn.service
sudo systemctl daemon-reload
sudo systemctl enable --now ewa-gunicorn
sudo systemctl status ewa-gunicorn
```

---

## 8. Nginx & Let's Encrypt HTTPS

1. Create `/var/www/certbot` and copy the Nginx template, replacing `YOUR_DOMAIN`:
   ```bash
   sudo mkdir -p /var/www/certbot
   sudo sed 's/YOUR_DOMAIN/example.com/g' \
     /var/www/english_world_academy/deploy/nginx/english_world_academy.conf.template | \
     sudo tee /etc/nginx/sites-available/english_world_academy.conf > /dev/null
   sudo ln -sf /etc/nginx/sites-available/english_world_academy.conf /etc/nginx/sites-enabled/
   sudo rm -f /etc/nginx/sites-enabled/default
   ```
2. Issue the initial Let's Encrypt certificate (temporarily stop Nginx or use `--nginx` once DNS A records point to the Droplet IP):
   ```bash
   sudo certbot certonly --webroot -w /var/www/certbot -d example.com -d www.example.com
   sudo nginx -t
   sudo systemctl reload nginx
   ```
3. Confirm automatic renewal timer is active:
   ```bash
   sudo systemctl status certbot.timer
   sudo certbot renew --dry-run
   ```

---

## 9. Backup & Recovery Summary

Full backup and disaster recovery procedures are documented in [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).

- **Quick Database Backup (`pg_dump`):**
  ```bash
  PGPASSWORD="${DB_PASSWORD}" pg_dump -h 127.0.0.1 -p 5432 -U ewa_prod_user \
    -d english_world_academy -F c -f "/var/backups/english_world_academy/ewa_db_$(date +%Y%m%d_%H%M%S).dump"
  ```
- **Quick Database Restore (`pg_restore`):**
  ```bash
  sudo systemctl stop ewa-gunicorn
  PGPASSWORD="${DB_PASSWORD}" pg_restore -h 127.0.0.1 -p 5432 -U ewa_prod_user \
    -d english_world_academy --clean --if-exists --no-owner --no-privileges \
    "/var/backups/english_world_academy/ewa_db_<TIMESTAMP>.dump"
  sudo systemctl start ewa-gunicorn
  ```
- **Daily Automated Cron Backup:** Run `crontab -e` (with `/var/backups/english_world_academy` owned by the backup user and `~/.pgpass` or root-protected env file) to schedule a daily 02:00 AM dump:
  ```cron
  0 2 * * * /usr/bin/pg_dump -h 127.0.0.1 -p 5432 -U ewa_prod_user -d english_world_academy -F c -f "/var/backups/english_world_academy/ewa_db_$(date +\%Y\%m\%d_\%H\%M\%S).dump"
  ```
- Always archive `media/` and `protected_media/` alongside database dumps, and always take a `pg_dump` snapshot before running `python manage.py migrate`.

---

## 10. Post-Deploy Verification Checklist

1. `curl -fsS https://YOUR_DOMAIN/api/health/` returns `{"status":"ok"}` (HTTP `200`).
2. `https://YOUR_DOMAIN/protected_media/` returns HTTP `404` (blocked by Nginx).
3. `python manage.py check --deploy` reports `0` critical issues.
4. `https://YOUR_DOMAIN/` loads the React SPA over HTTPS with valid Let's Encrypt certificate.
5. Admin Portal (`/admin-portal/login`) and Student Portal (`/login`) authenticate with secure cookies (`HttpOnly`, `Secure`, `SameSite=Lax`).
6. Protected course materials download only for authorized/enrolled users.
7. Daily `pg_dump` cron job and `certbot.timer` are active.

---

## 11. Optional AI Academy Assistant & Ollama

The Academy Visitor Assistant (`/api/assistant/chat/`) is **optional and disabled by default** (`AI_ASSISTANT_ENABLED=False`). All core public website, Student Portal, and Admin Portal features operate normally when AI is disabled.

### Environment Variables
```bash
AI_ASSISTANT_ENABLED=False
AI_OLLAMA_ENABLED=False
AI_PROVIDER_URL=http://127.0.0.1:11434
AI_MODEL_NAME=llama3.2:3b
AI_REQUEST_TIMEOUT_SECONDS=8
DRF_THROTTLE_ASSISTANT=20/hour
```

### Deployment Guidelines
- **Verify Information Before Enabling:** Keep `AI_ASSISTANT_ENABLED=False` until official academy contact details, timings, course durations, and initial FAQs are verified and published in the Admin Portal.
- **Zero-LLM Deterministic Mode:** With `AI_ASSISTANT_ENABLED=True` and `AI_OLLAMA_ENABLED=False`, the assistant uses the Phase A deterministic responder backed by public courses, published FAQs, and published announcements without needing Ollama.
- **Separate Ollama Process:** If enabling `AI_OLLAMA_ENABLED=True`, Ollama must be installed and running as a separate service, and `AI_PROVIDER_URL` (`http://127.0.0.1:11434`) must be reachable from the Django/Gunicorn server.
- **VPS Memory Sizing (Estimates Only):** A 2 GB RAM Droplet should **not** run a 3B model (`llama3.2:3b`) alongside Django, Gunicorn, Nginx, and PostgreSQL 18; use deterministic mode on 2 GB servers. Larger RAM figures (e.g., 4–8 GB+ RAM for 3B models) are estimates only, not guarantees—benchmark under expected load before enabling.
- **Network Isolation:** Bind Ollama strictly to `127.0.0.1` and **never expose Ollama (port `11434`) directly to the public internet** via Nginx or UFW firewall rules.
