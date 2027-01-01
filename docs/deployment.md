# راهنمای انتشار بیمه‌یار

این راهنما سایت را روی یک سرور Ubuntu 24.04 نصب می‌کند. همهٔ فایل‌های لازم در پوشهٔ `deploy/` هستند.

در همهٔ دستورها `example.com` را با دامنهٔ خودتان عوض کنید. دستورها برای کاربری هستند که `sudo` دارد.

## ۱. پیش از شروع

این موارد را فقط صاحب سایت می‌تواند آماده کند:

- [ ] دامنه‌ای که رکورد `A` آن به IP سرور اشاره می‌کند
- [ ] سرور با دست‌کم ۲ گیگابایت RAM
- [ ] سرویس ایمیل (SMTP)؛ بدون آن کد تأیید ارسال نمی‌شود و **هیچ‌کس نمی‌تواند ثبت‌نام کند**
- [ ] تصمیم دربارهٔ مدت نگه‌داری مدارک و گفت‌وگوها (مورد O6 در `architecture.md`)
- [ ] مخزن GitHub خصوصی شده و شاخهٔ `main` محافظت می‌شود
- [ ] کد نهایی با Pull Request به `main` رسیده است

## ۲. نصب برنامه‌های لازم

```bash
sudo apt update
```

```bash
sudo apt install -y git nginx postgresql redis-server python3-venv certbot python3-certbot-nginx
```

Node.js 22 هم لازم است. آن را از [nodejs.org](https://nodejs.org/) نصب کنید تا `node --version` نسخهٔ 22 را نشان دهد. `node` باید در `/usr/bin` یا `/usr/local/bin` باشد؛ نسخه‌ای که با nvm نصب شود برای سرویس‌ها دیده نمی‌شود.

فقط سه درگاه باز بماند:

```bash
sudo ufw allow OpenSSH
```

```bash
sudo ufw allow 'Nginx Full'
```

```bash
sudo ufw enable
```

## ۳. کاربر، پوشه‌ها و دیتابیس

```bash
sudo useradd --system --create-home --home-dir /var/lib/bimeyar --shell /bin/bash bimeyar
```

```bash
sudo install -d -o bimeyar -g bimeyar -m 700 /var/lib/bimeyar /var/lib/bimeyar/files /var/backups/bimeyar
```

```bash
sudo install -d -o bimeyar -g bimeyar -m 755 /srv/bimeyar
```

```bash
sudo -u postgres createuser bimeyar
```

```bash
sudo -u postgres createdb --owner=bimeyar --encoding=UTF8 --template=template0 bimeyar
```

دیتابیس رمز نمی‌خواهد: PostgreSQL فقط از داخل همین سرور و فقط کاربر سیستمی `bimeyar` را می‌پذیرد.

## ۴. کد و تنظیمات

از اینجا به بعد دستورها با کاربر `bimeyar` اجرا می‌شوند:

```bash
sudo -iu bimeyar
```

```bash
git clone https://github.com/mohammadkhorasanii/bimeyar.git /srv/bimeyar
```

برای مخزن خصوصی از [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) فقط‌خواندنی استفاده کنید.

```bash
cd /srv/bimeyar/backend && python3 -m venv .venv && .venv/bin/pip install -r requirements/production.txt
```

دو کلید بسازید. خروجی هر دستور را در فایل مرحلهٔ بعد می‌گذارید. برای سرور کلید تازه بسازید و کلید کامپیوتر خودتان را استفاده نکنید.

```bash
.venv/bin/python -c "import secrets; print(secrets.token_urlsafe(64))"
```

```bash
.venv/bin/python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

فایل تنظیمات را باز کنید:

```bash
(umask 077; touch .env) && nano .env
```

و این متن را با مقدارهای خودتان در آن بگذارید:

```ini
DJANGO_SECRET_KEY=خروجی دستور اول
DATA_ENCRYPTION_KEYS=خروجی دستور دوم
DATABASE_URL=postgres:///bimeyar
DJANGO_ALLOWED_HOSTS=example.com,127.0.0.1
CSRF_TRUSTED_ORIGINS=https://example.com
SITE_URL=https://example.com
PRIVATE_FILES_ROOT=/var/lib/bimeyar/files
CACHE_URL=redis://127.0.0.1:6379/0
CHANNEL_LAYER_URL=redis://127.0.0.1:6379/1
EMAIL_URL=smtp+tls://USER:PASSWORD@HOST:587
DEFAULT_FROM_EMAIL=نام سایت <no-reply@example.com>
```

- `127.0.0.1` در `DJANGO_ALLOWED_HOSTS` لازم است، چون Next.js محتوای سایت را از داخل سرور می‌خواند.
- نویسه‌های خاص در رمز ایمیل باید کدگذاری شوند؛ مثلاً `@` می‌شود `%40`.

> **از `DATA_ENCRYPTION_KEYS` یک نسخه بیرون از سرور نگه دارید**، جدا از پشتیبان‌ها. اگر گم شود، شماره‌حساب‌های بازپرداخت دیگر خوانده نمی‌شوند.

دیتابیس را بسازید و تنظیمات را بررسی کنید:

```bash
/srv/bimeyar/deploy/manage migrate
```

```bash
/srv/bimeyar/deploy/manage check --deploy
```

هشدارهای `drf_spectacular`، `security.W005` و `security.W021` طبیعی‌اند. در سرور همیشه از `deploy/manage` استفاده کنید، نه `python manage.py`؛ دستور دوم با تنظیمات توسعه اجرا می‌شود.

ارسال ایمیل را امتحان کنید:

```bash
/srv/bimeyar/deploy/manage sendtestemail you@example.com
```

سایت را بسازید. نام سایت هنگام ساخت خوانده می‌شود:

```bash
cd /srv/bimeyar && cp .env.example .env.local && nano .env.local
```

```bash
npm ci && npm run build
```

```bash
exit
```

## ۵. سرویس‌ها

```bash
sudo cp /srv/bimeyar/deploy/systemd/* /etc/systemd/system/
```

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl enable --now bimeyar-api bimeyar-web bimeyar-holds.timer bimeyar-daily.timer
```

```bash
systemctl status bimeyar-api bimeyar-web
```

هر دو باید `active (running)` باشند.

| سرویس | کار |
|---|---|
| `bimeyar-api` | API و گفت‌وگو |
| `bimeyar-web` | صفحه‌های سایت |
| `bimeyar-holds.timer` | هر ۵ دقیقه: خبر پایان مهلت پرداخت |
| `bimeyar-daily.timer` | هر شب: پشتیبان، و حذف نشست‌ها و فایل‌های بی‌استفاده |

## ۶. دامنه و HTTPS

گواهی را پیش از فعال‌کردن سایت بگیرید:

```bash
sudo certbot certonly --nginx -d example.com
```

```bash
sed 's/example\.com/دامنهٔ-شما/g' /srv/bimeyar/deploy/nginx.conf | sudo tee /etc/nginx/sites-available/bimeyar > /dev/null
```

```bash
sudo ln -s /etc/nginx/sites-available/bimeyar /etc/nginx/sites-enabled/
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

برای اینکه تمدید خودکار گواهی کار کند، یک بار آن را امتحان کنید:

```bash
sudo certbot renew --dry-run
```

## ۷. نخستین مدیر

1. در خود سایت با ایمیل مدیر ثبت‌نام کنید.
2. نقش‌ها را بدهید:

```bash
sudo -u bimeyar /srv/bimeyar/deploy/manage set_roles you@example.com admin consultant
```

3. دوباره وارد شوید. بقیهٔ نقش‌ها از پنل، بخش «کاربران»، داده می‌شوند.
4. در پنل، شمارهٔ کارت مقصد، اطلاعات تماس و تقویم کاری را وارد کنید.

`/django-admin/` عمداً از اینترنت در دسترس نیست.

## ۸. بررسی پس از انتشار

- [ ] `https://example.com` باز می‌شود و `http://` به آن هدایت می‌شود
- [ ] `https://example.com/api/v1/health/` پاسخ `{"status":"ok"}` می‌دهد
- [ ] `https://example.com/django-admin/` صفحهٔ «پیدا نشد» سایت را نشان می‌دهد
- [ ] کد ثبت‌نام به ایمیل می‌رسد و در پوشهٔ هرزنامه نیست
- [ ] یک درخواست آزمایشی تا گفت‌وگو جلو می‌رود و پیام‌ها بدون تازه‌کردن صفحه می‌رسند

## ۹. پشتیبان و بازیابی

پشتیبان هر شب در `/var/backups/bimeyar` ساخته و ۱۴ روز نگه داشته می‌شود. ساخت دستی:

```bash
sudo systemctl start bimeyar-daily
```

پشتیبانی که روی همان سرور بماند با خرابی سرور از بین می‌رود. هر روز نسخه‌ای را **رمزنگاری‌شده** به جای دیگری ببرید، چون مدارک و گفت‌وگوهای مردم در آن است:

```bash
gpg --symmetric FILE.dump
```

پیش از انتشار یک بار بازیابی را روی دیتابیس جدا امتحان کنید:

```bash
sudo -u postgres createdb --owner=bimeyar --template=template0 bimeyar_restore
```

```bash
sudo -u bimeyar pg_restore --no-owner --exit-on-error --dbname=bimeyar_restore /var/backups/bimeyar/NAME.dump
```

فایل‌ها با `tar --extract --file=NAME.files.tar.gz --directory=...` برمی‌گردند. در بازیابی واقعی، دیتابیس و فایل‌های یک شب را با هم برگردانید.

## ۱۰. به‌روزرسانی

پیش از هر به‌روزرسانی پشتیبان بگیرید (بخش ۹). سپس:

```bash
sudo -iu bimeyar
```

```bash
cd /srv/bimeyar && git pull --ff-only
```

```bash
backend/.venv/bin/pip install -r backend/requirements/production.txt && npm ci && npm run build && deploy/manage migrate
```

```bash
exit
```

```bash
sudo systemctl restart bimeyar-api bimeyar-web
```

سایت چند ثانیه قطع می‌شود و گفت‌وگوهای باز خودشان دوباره وصل می‌شوند. به‌روزرسانی امنیتی خود سرور هم لازم است: `sudo apt update && sudo apt upgrade`.

## ۱۱. عیب‌یابی

| نشانه | کار |
|---|---|
| خطای 502 | `systemctl status bimeyar-api bimeyar-web` |
| خطای 400 در همهٔ صفحه‌ها یا «این بخش فعلاً در دسترس نیست» | `DJANGO_ALLOWED_HOSTS` باید دامنه و `127.0.0.1` را داشته باشد |
| «نشست مرورگر معتبر نیست» | `CSRF_TRUSTED_ORIGINS` باید دقیقاً `https://` و دامنه باشد |
| گفت‌وگو روی «در حال اتصال…» می‌ماند | همان `CSRF_TRUSTED_ORIGINS`، سپس `systemctl status redis-server` |
| `nginx -t` خطای `[::]:80` می‌دهد | سرور IPv6 ندارد؛ دو خط `listen [::]` را از فایل سایت حذف کنید |
| ایمیل نمی‌رسد | `deploy/manage sendtestemail` و گزارش سرویس ایمیل |

گزارش خطاها:

```bash
sudo journalctl -u bimeyar-api -n 100
```

هر پاسخ خطا یک `request_id` دارد که همان خطا را در این گزارش پیدا می‌کند.
