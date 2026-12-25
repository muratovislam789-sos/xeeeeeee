$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$postgresBin = "C:\Program Files\PostgreSQL\18\bin"
$dataDirectory = Join-Path $env:USERPROFILE "Documents\Codex\postgres_data\Ecommerce_store"
$logPath = Join-Path (Split-Path -Parent $dataDirectory) "Ecommerce_store-postgres.log"
$adminPasswordPath = Join-Path $projectRoot ".postgres_admin_password"
$adminPassword = (Get-Content -LiteralPath $adminPasswordPath -Raw).Trim()
$passwordLine = Get-Content -LiteralPath (Join-Path $projectRoot ".env") | Where-Object { $_ -match '^DB_PASSWORD=' } | Select-Object -First 1
$appPassword = $passwordLine.Substring($passwordLine.IndexOf("=") + 1).Trim().Trim('"')
$pgPassPath = Join-Path $env:TEMP "ecommerce-store-pgpass.conf"
$sqlPath = Join-Path $env:TEMP "ecommerce-store-create-db.sql"
$python = Join-Path $projectRoot ".venv\Scripts\python.exe"

if (-not (Test-Path -LiteralPath $dataDirectory)) { throw "PostgreSQL data directory not found: $dataDirectory" }
if (-not $appPassword) { throw "DB_PASSWORD is empty in $projectRoot\.env" }

& (Join-Path $postgresBin "pg_isready.exe") -h 127.0.0.1 -p 5432 *> $null
if ($LASTEXITCODE -ne 0) {
    & (Join-Path $postgresBin "pg_ctl.exe") -D $dataDirectory -l $logPath -w start
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL could not start. See $logPath" }
}

@"
127.0.0.1:5432:*:postgres:$adminPassword
"@ | Set-Content -LiteralPath $pgPassPath -Encoding ascii
@"
SELECT format('CREATE ROLE shop_user WITH LOGIN PASSWORD %L', '$appPassword')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'shop_user')
\gexec
ALTER ROLE shop_user WITH LOGIN PASSWORD '$appPassword';
SELECT 'CREATE DATABASE shop_db OWNER shop_user'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'shop_db')
\gexec
ALTER DATABASE shop_db OWNER TO shop_user;
"@ | Set-Content -LiteralPath $sqlPath -Encoding ascii

try {
    $env:PGPASSFILE = $pgPassPath
    & (Join-Path $postgresBin "psql.exe") --no-psqlrc -h 127.0.0.1 -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -f $sqlPath
    if ($LASTEXITCODE -ne 0) { throw "Could not create shop_user and shop_db" }

    & $python (Join-Path $projectRoot "manage.py") migrate
    if ($LASTEXITCODE -ne 0) { throw "Django migrations failed" }

    $hasProducts = & $python (Join-Path $projectRoot "manage.py") shell -c "from main.models import Product; print(Product.objects.exists())" 2>$null | Select-Object -Last 1
    if ($hasProducts.Trim() -eq "False") {
        & $python (Join-Path $projectRoot "manage.py") loaddata (Join-Path $projectRoot "data.json")
        if ($LASTEXITCODE -ne 0) { throw "Could not import data.json" }
    }

    & $python (Join-Path $projectRoot "verify_postgres_lab.py")
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL verification failed" }

    Add-Content -LiteralPath (Join-Path $projectRoot "lab_notes.txt") -Value "`r`nPostgreSQL setup and data verification completed: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')."
    Write-Host "PostgreSQL is ready. Start the shop with: .\.venv\Scripts\python.exe manage.py runserver"
}
finally {
    Remove-Item -LiteralPath $pgPassPath,$sqlPath -Force -ErrorAction SilentlyContinue
    Remove-Item Env:PGPASSFILE -ErrorAction SilentlyContinue
}

