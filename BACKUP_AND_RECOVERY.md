# English World Academy – Backup and Disaster Recovery Guide

This guide establishes the standard operating procedures for backing up and restoring the PostgreSQL database and application media files for the **English World Academy** platform.

---

## 1. Backup Strategy Overview

| Asset | Frequency | Storage / Destination | Retention Policy |
| :--- | :--- | :--- | :--- |
| **PostgreSQL Database** | Daily (Automated) + Pre-migration | Encrypted Off-site Object Storage (S3 / B2 / Wasabi) | 30 daily, 12 monthly |
| **Protected Media** (`protected_media/`) | Daily differential | Encrypted Off-site Object Storage | 60 days |
| **Public Media** (`media/`) | Daily differential | Encrypted Off-site Object Storage | 60 days |
| **Environment Config** (`.env`) | On every change | Secure password manager / Key Vault | Versioned |

---

## 2. PostgreSQL Backup Procedures

### A. Manual / Ad-hoc Backup Command
Execute before applying database migrations, server maintenance, or deployment updates:

```bash
# 1. Define timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/var/backups/english_world_academy"
mkdir -p "$BACKUP_DIR"

# 2. Run pg_dump (compressed custom format recommended)
PGPASSWORD="${DB_PASSWORD}" pg_dump \
  -h "${DB_HOST:-127.0.0.1}" \
  -p "${DB_PORT:-5432}" \
  -U "${DB_USER:-postgres}" \
  -d "${DB_NAME:-english_world_academy}" \
  -F c -b -v \
  -f "${BACKUP_DIR}/ewa_db_${TIMESTAMP}.dump"
```

### B. Plain-text SQL Dump (Alternative)
```bash
PGPASSWORD="${DB_PASSWORD}" pg_dump \
  -h "${DB_HOST:-127.0.0.1}" \
  -p "${DB_PORT:-5432}" \
  -U "${DB_USER:-postgres}" \
  -d "${DB_NAME:-english_world_academy}" \
  --clean --if-exists --no-owner --no-privileges \
  | gzip > "${BACKUP_DIR}/ewa_db_${TIMESTAMP}.sql.gz"
```

### C. Automated Cron Job (`/etc/cron.d/ewa-backup`)
```cron
# Run daily at 02:00 AM UTC
0 2 * * * root /usr/local/bin/ewa_backup.sh >> /var/log/ewa_backup.log 2>&1
```

Script template (`/usr/local/bin/ewa_backup.sh`):
```bash
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/english_world_academy"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
mkdir -p "$BACKUP_DIR"

# Source environment
export $(grep -v '^#' /var/www/english_world_academy/.env | xargs)

# Execute dump
PGPASSWORD="$DB_PASSWORD" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -F c -f "$BACKUP_DIR/db_$TIMESTAMP.dump"

# Prune local backups older than 30 days
find "$BACKUP_DIR" -type f -name "db_*.dump" -mtime +30 -delete
```

---

## 3. Media & Storage Backup

The application stores files in two distinct locations:
1. `media/`: Public user-uploaded images (banners, reviews, gallery photos, course thumbnails).
2. `protected_media/`: Confidential course study materials (PDFs, PPTs, audio tracks, exams).

### Media Backup Commands
```bash
# Archive public media
tar -czf "${BACKUP_DIR}/ewa_media_${TIMESTAMP}.tar.gz" -C /var/www/english_world_academy media

# Archive protected learning materials
tar -czf "${BACKUP_DIR}/ewa_protected_media_${TIMESTAMP}.tar.gz" -C /var/www/english_world_academy protected_media
```

---

## 4. Disaster Recovery & Restoration Procedures

> [!CAUTION]
> Restoration overwrites existing database state. Always verify backups on a staging server or isolated test database before restoring to production. Never drop the live database without taking a final emergency snapshot first.

### Step 1: Pre-Restoration Safeguard Snapshot
```bash
# Take emergency snapshot of current state
pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -F c -f "/var/backups/pre_restore_emergency.dump"
```

### Step 2: Stop Application Worker Processes
```bash
# Stop gunicorn to terminate active database connections
sudo systemctl stop ewa-gunicorn
```

### Step 3: Database Restoration Command
```bash
# Terminate open connections and restore from custom-format dump
PGPASSWORD="${DB_PASSWORD}" pg_restore \
  -h "${DB_HOST:-127.0.0.1}" \
  -p "${DB_PORT:-5432}" \
  -U "${DB_USER:-postgres}" \
  -d "${DB_NAME:-english_world_academy}" \
  --clean --if-exists --no-owner --no-privileges -v \
  "${BACKUP_DIR}/ewa_db_<TIMESTAMP>.dump"
```

### Step 4: Media Directory Restoration
```bash
# Restore public media
tar -xzf "${BACKUP_DIR}/ewa_media_<TIMESTAMP>.tar.gz" -C /var/www/english_world_academy/

# Restore protected learning materials
tar -xzf "${BACKUP_DIR}/ewa_protected_media_<TIMESTAMP>.tar.gz" -C /var/www/english_world_academy/
```

### Step 5: Verification & Post-Restoration Check
```bash
# Run Django check to verify database connectivity and schema integrity
cd /var/www/english_world_academy
source venv/bin/activate
python manage.py check

# Run non-destructive verification
python manage.py showmigrations

# Restart application service
sudo systemctl start ewa-gunicorn
```

---

## 5. Migration Backup Precautions

Before applying any migration (`python manage.py migrate`):
1. **Always** take a database dump before executing `python manage.py migrate`.
2. Inspect migration plan with `python manage.py showmigrations` and `python manage.py sqlmigrate website <migration_number>`.
3. If a migration fails or corrupts data, roll back immediately:
   ```bash
   python manage.py migrate website <previous_migration_number>
   ```
   Or restore from the pre-migration dump taken in Step 1.
