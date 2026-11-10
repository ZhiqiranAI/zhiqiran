"""Check the formal RDS inputs offline, or run the exact approved read-only SQL."""

import argparse
import hashlib
import json
import os
import shutil
import stat
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit


HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[3]
HOST = "pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com"
PORT = 5432
DATABASE = LOGIN = "zhiqiranxyz"
SQL_SHA256 = "259de218f46a5e79f495a1e2ca4689f6be3781ff495b04a90deab049b8409a55"
CA_SHA256 = "2dc6de20eab8451cc779001466f42b5ed05e554bbf479de6f194c35a1bfbc436"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def local_inputs():
    env_file = PROJECT / ".env.i01.local"
    mode = env_file.lstat().st_mode
    require(stat.S_ISREG(mode) and stat.S_IMODE(mode) == 0o600, ".env.i01.local must be a regular mode-0600 file")
    keys = {"DATABASE_URL", "DB_SSL_MODE", "DB_SSL_CA_FILE", "RDS_PREFLIGHT_PASSWORD"}
    values = {}
    for line in env_file.read_text(encoding="utf-8").splitlines():
        key, sep, value = line.partition("=")
        if sep and key in keys:
            require(key not in values, "Duplicate formal configuration field")
            values[key] = value

    try:
        url = urlsplit(values.get("DATABASE_URL", "").strip().strip("\"'"))
        target = (url.scheme, url.hostname, url.port, url.path, url.username)
    except ValueError:
        raise ValueError("Malformed formal DATABASE_URL") from None
    require(target == ("postgresql", HOST, PORT, "/" + DATABASE, LOGIN)
            and not (url.password or url.query or url.fragment), "Unexpected formal DATABASE_URL")
    require(values.get("DB_SSL_MODE", "").strip().strip("\"'") == "verify-full", "Expected verify-full TLS mode")
    ca = Path(values.get("DB_SSL_CA_FILE", "").strip().strip("\"'"))
    require(ca.is_absolute(), "Expected an absolute CA path")
    ca_bytes = ca.read_bytes()
    sql = (HERE / "formal-rds-preflight.sql").read_bytes()
    require(hashlib.sha256(ca_bytes).hexdigest() == CA_SHA256, "CA digest differs from the review")
    require(hashlib.sha256(sql).hexdigest() == SQL_SHA256, "SQL digest differs from the review")
    password = values.get("RDS_PREFLIGHT_PASSWORD", "")
    require("\x00" not in password, "Invalid preflight password field")
    return ca_bytes, sql, password


def psql_client():
    homebrew = Path("/opt/homebrew/opt/libpq/bin/psql")
    psql = str(homebrew) if homebrew.is_file() else shutil.which("psql")
    require(psql is not None, "PostgreSQL psql client not found")
    version = subprocess.check_output([psql, "--version"], text=True, timeout=5).strip()
    require(version.startswith("psql (PostgreSQL) 18."), "Expected the PostgreSQL 18 psql client")
    return psql, version


def seconds_remaining(deadline):
    return (deadline - datetime.now(timezone.utc)).total_seconds()


def execute(psql, ca_bytes, sql, password, deadline):
    with TemporaryDirectory(prefix="learn-i01-rds-") as folder:
        ca = Path(folder) / "root.pem"
        ca.write_bytes(ca_bytes)
        passfile = Path(folder) / "pgpass"
        escaped = password.replace("\\", "\\\\").replace(":", "\\:")
        fd = os.open(passfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(f"{HOST}:{PORT}:{DATABASE}:{LOGIN}:{escaped}\n")
        env = {
            "LC_ALL": "C", "PGCLIENTENCODING": "UTF8", "PGPASSFILE": str(passfile),
            "PGSSLMODE": "verify-full", "PGSSLROOTCERT": str(ca),
            "PGSSLMINPROTOCOLVERSION": "TLSv1.2", "PGSSLCERTMODE": "disable",
            "PGGSSENCMODE": "disable", "PGCONNECT_TIMEOUT": "8", "PGAPPNAME": "learn-i01-formal-preflight",
            "PGOPTIONS": "-c default_transaction_read_only=on -c statement_timeout=15000 -c lock_timeout=3000",
        }
        remaining = seconds_remaining(deadline)
        require(remaining >= 10, "Insufficient time in the approved window")
        command = [psql, "-X", "-w", "-v", "ON_ERROR_STOP=1", "-P", "pager=off",
                   "-h", HOST, "-p", str(PORT), "-U", LOGIN, "-d", DATABASE, "-f", "-"]
        return subprocess.run(command, input=sql, env=env, timeout=min(remaining, 45)).returncode


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", help="Requires separate user approval")
    parser.add_argument("--approved-until", help="Approved ISO 8601 deadline with offset")
    parser.add_argument("--approved-sql-sha256")
    args = parser.parse_args()
    try:
        ca, sql, password = local_inputs()
        psql, version = psql_client()
        if not args.execute:
            require(not (args.approved_until or args.approved_sql_sha256), "Use --execute only after approval")
            print(json.dumps({"result": "PASS_LOCAL_INPUT_CHECK_ONLY", "host": HOST, "port": PORT,
                              "database": DATABASE, "login": LOGIN, "sslMode": "verify-full",
                              "client": version, "passwordPresent": bool(password),
                              "caSha256": CA_SHA256, "sqlSha256": SQL_SHA256,
                              "databaseConnection": "NOT_RUN"}))
            return 0
        require(args.approved_sql_sha256 == SQL_SHA256, "Exact SQL approval digest is required")
        require(bool(args.approved_until), "Approval deadline is required")
        try:
            deadline = datetime.fromisoformat(args.approved_until)
        except ValueError:
            raise ValueError("Use an ISO 8601 deadline with an explicit offset") from None
        require(deadline.tzinfo is not None and 10 <= seconds_remaining(deadline) <= 1800,
                "Approval deadline must be within the next 30 minutes")
        require(bool(password), "RDS_PREFLIGHT_PASSWORD is empty")
        return execute(psql, ca, sql, password, deadline)
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Preflight stopped: {error}\n")


if __name__ == "__main__":
    raise SystemExit(main())
