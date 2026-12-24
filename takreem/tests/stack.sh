#!/usr/bin/env bash
# يشغّل خدمات Supabase الرسمية محلياً (Postgres وAuth وREST وStorage) للاختبار فقط. المفاتيح هنا محلية ولا قيمة لها خارج هذا الجهاز.
set -euo pipefail; cd "$(dirname "$0")"
S=local-test-secret-at-least-32-characters-long; P=postgres; N=takreem-test
docker rm -f $N-db $N-auth $N-rest $N-storage >/dev/null 2>&1 || true
[ "${1:-}" = stop ] && exit 0
jwt() { node -e 'const c=require("crypto"),b=x=>Buffer.from(JSON.stringify(x)).toString("base64url"),h=b({alg:"HS256",typ:"JWT"})+"."+b({role:process.argv[2],iss:"supabase",iat:1700000000,exp:2100000000});console.log(h+"."+c.createHmac("sha256",process.argv[1]).update(h).digest("base64url"))' $S $1; }
docker run -d --name $N-db --network host -e POSTGRES_PASSWORD=$P -e PGPORT=55432 -e POSTGRES_PORT=55432 -e JWT_SECRET=$S supabase/postgres:17.4.1.074 postgres -c config_file=/etc/postgresql/postgresql.conf -c port=55432 >/dev/null
sql() { docker exec -i -e PGPASSWORD=$P $N-db psql -v ON_ERROR_STOP=1 -q -h 127.0.0.1 -p 55432 -U "${U:-supabase_admin}" -d postgres "$@"; }
for i in $(seq 60); do sql -c 'select 1' >/dev/null 2>&1 && sleep 2 && sql -c 'select 1 from pg_roles where rolname=$$supabase_storage_admin$$' >/dev/null 2>&1 && break; sleep 1; done
for r in supabase_auth_admin supabase_storage_admin authenticator postgres; do sql -c "alter role $r with password '$P'"; done
DB=127.0.0.1:55432/postgres
docker run -d --name $N-auth --network host -e GOTRUE_API_HOST=127.0.0.1 -e GOTRUE_API_PORT=59999 -e API_EXTERNAL_URL=http://localhost:8130/auth/v1 -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$P@$DB" -e GOTRUE_SITE_URL=http://localhost:8130 -e GOTRUE_URI_ALLOW_LIST='http://localhost:8130/**' -e GOTRUE_JWT_SECRET=$S -e GOTRUE_JWT_EXP=3600 -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false -e GOTRUE_PASSWORD_MIN_LENGTH=8 -e GOTRUE_SMTP_HOST=127.0.0.1 -e GOTRUE_SMTP_PORT=2525 -e GOTRUE_SMTP_ADMIN_EMAIL=test@example.com -e GOTRUE_SMTP_SENDER_NAME=test -e GOTRUE_SMTP_MAX_FREQUENCY=1s -e GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 -e GOTRUE_MAILER_URLPATHS_CONFIRMATION=/auth/v1/verify -e GOTRUE_MAILER_URLPATHS_RECOVERY=/auth/v1/verify -e GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE=/auth/v1/verify supabase/gotrue:v2.180.0 >/dev/null
docker run -d --name $N-storage --network host -e SERVER_HOST=127.0.0.1 -e SERVER_PORT=55000 -e SERVER_ADMIN_PORT=55001 -e ANON_KEY=$(jwt anon) -e SERVICE_KEY=$(jwt service_role) -e AUTH_JWT_SECRET=$S -e DATABASE_URL="postgres://supabase_storage_admin:$P@$DB" -e FILE_SIZE_LIMIT=5242880 -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/tmp/st -e TENANT_ID=stub -e REGION=stub -e GLOBAL_S3_BUCKET=stub -e POSTGREST_URL=http://127.0.0.1:53000 supabase/storage-api:v1.28.0 >/dev/null
for i in $(seq 60); do curl -sf 127.0.0.1:59999/health >/dev/null && curl -sf 127.0.0.1:55000/status >/dev/null && break; sleep 1; done
U=postgres sql < ../supabase/schema.sql; U=postgres sql < ../supabase/schema.sql
docker run -d --name $N-rest --network host -e PGRST_DB_URI="postgres://authenticator:$P@$DB" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$S -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_SERVER_PORT=53000 postgrest/postgrest:v13.0.7 >/dev/null
echo "SUPABASE_PUBLISHABLE_KEY=$(jwt anon)" > .local.env; echo ready
