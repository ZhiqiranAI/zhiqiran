"""Render the three formal RDS approval inputs from the pinned L1 Git objects."""

import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
PRIOR = HERE.parents[1] / "sql-review"
CANDIDATE = "039cd7331af6616e2c1eb9e3745164743489be14"
SOURCE = "zhiqiranxyz/apps/learn/db/initialization"
BOUNDARIES = re.compile(r"^(BEGIN|COMMIT);$\n?", re.MULTILINE)
HOST = "pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com"


def frozen_inputs():
    manifest = [line.split() for line in (PRIOR / "candidate-sql.sha256").read_text().splitlines()]
    if (len(manifest) != 17 or manifest[-1][1] != "permissions.sql"
            or any(not name.startswith(f"{i:03}-") for i, (_, name) in enumerate(manifest[:-1], 1))):
        raise ValueError("Unexpected candidate manifest")
    ddl = []
    for expected, name in manifest:
        data = subprocess.check_output(["git", "-C", str(HERE), "show", f"{CANDIDATE}:{SOURCE}/{name}"])
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f"Candidate digest mismatch: {name}")
        sql = data.decode()
        if BOUNDARIES.findall(sql) != ["BEGIN", "COMMIT"] * (4 if name.startswith("015-") else 1):
            raise ValueError(f"Unexpected transaction structure: {name}")
        sql = f"-- {name}\n{BOUNDARIES.sub('', sql)}"
        if name == "permissions.sql":
            return "\n".join(ddl), sql
        ddl.append(sql)
    raise AssertionError("Permission SQL missing")


def role_matrix():
    sql = (PRIOR / "02-verify-roles.sql").read_text()
    values = sql.split("WITH expected(role_name, signature) AS (", 1)[1].split("), checked_roles AS (", 1)[0]
    pairs = re.findall(r"\('(learn_[a-z]+_runtime)', '(public\.learn_[a-z_]+\([a-z,]*\))'\)", values)
    counts = Counter(role for role, _ in pairs)
    if len(pairs) != 93 or len(set(pairs)) != 93 or len(counts) != 8:
        raise ValueError("Expected eight roles and 93 distinct routine grants")
    return pairs, counts


def wrap(body, who, *, readonly=False):
    access = "READ ONLY" if readonly else "READ WRITE"
    timeout = "15s" if readonly else "120s"
    state = "on" if readonly else "off"
    lock = "" if readonly else """
  IF nullif(btrim(current_setting('l1_i01.cross_db_receipt',true)), '') IS NULL
     OR NOT pg_try_advisory_xact_lock(10901,1)
  THEN RAISE EXCEPTION 'Cross-database receipt missing or initialization lock held'; END IF;
"""
    ending = "ROLLBACK;" if readonly else """DO $deadline$
BEGIN
  IF clock_timestamp() >= current_setting('l1_i01.approved_until')::timestamptz THEN
    RAISE EXCEPTION 'Approval window expired before commit';
  END IF;
END
$deadline$;
COMMIT;"""
    return f"""-- Review input for {CANDIDATE}. Use psql -X -w -v ON_ERROR_STOP=1 and verify-full.
BEGIN ISOLATION LEVEL REPEATABLE READ {access};
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '{timeout}';
DO $guard$
BEGIN
  IF nullif(btrim(current_setting('l1_i01.approval_ref',true)), '') IS NULL
     OR (clock_timestamp() >= nullif(current_setting('l1_i01.approved_from',true),'')::timestamptz
       AND clock_timestamp() < nullif(current_setting('l1_i01.approved_until',true),'')::timestamptz) IS NOT TRUE
  THEN RAISE EXCEPTION 'Approval window or receipt missing'; END IF;
  IF current_database()<>'zhiqiranxyz' OR session_user<>current_user
     OR ({who}) IS NOT TRUE
     OR current_setting('l1_i01.target_host',true) IS DISTINCT FROM '{HOST}'
     OR current_setting('l1_i01.target_port',true) IS DISTINCT FROM '5432'
     OR current_setting('server_version_num')::integer / 10000 <> 18
     OR current_setting('transaction_read_only') <> '{state}' OR pg_is_in_recovery()
     OR NOT EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl
       AND version IN ('TLSv1.2','TLSv1.3'))
  THEN RAISE EXCEPTION 'Formal target, login, TLS, version, or transaction mode mismatch'; END IF;
{lock}END
$guard$;

-- @REVIEWED_BODY_START@
{body.rstrip()}
-- @REVIEWED_BODY_END@

{ending}
"""


def check_roles(role_list):
    return f"""DO $roles$
DECLARE admin oid;
BEGIN
  SELECT oid INTO admin FROM pg_roles
  WHERE rolname=current_setting('l1_i01.role_admin',true) AND rolcanlogin AND rolcreaterole
    AND rolname NOT IN ('zhiqiranxyz','zhiqiranxyztest');
  IF admin IS NULL OR pg_has_role('zhiqiranxyztest',admin,'MEMBER') THEN
    RAISE EXCEPTION 'Independent role administrator missing or reachable by development account';
  END IF;
  IF (SELECT count(*) FROM pg_roles WHERE rolname IN ({role_list})
      AND NOT (rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) <> 8
    OR EXISTS (SELECT FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname IN ({role_list}))
    OR EXISTS (SELECT FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid WHERE r.rolname IN ({role_list})
        AND NOT (m.member=admin AND m.admin_option AND NOT m.inherit_option AND NOT m.set_option))
    OR (SELECT count(*) FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid
        WHERE r.rolname IN ({role_list}) AND m.member=admin) <> 8
  THEN RAISE EXCEPTION 'Unexpected runtime role properties or membership'; END IF;
END
$roles$;"""


def role_body(roles, role_list):
    create = "\n".join(f"CREATE ROLE {role} NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;"
                       for role in roles)
    return f"""SET LOCAL createrole_self_grant = '';
DO $unoccupied$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname IN ({role_list}))
  THEN RAISE EXCEPTION 'Runtime role name already occupied'; END IF;
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database()
     AND pg_get_userbyid(datdba)='zhiqiranxyz' AND datacl IS NULL)
  THEN RAISE EXCEPTION 'Formal database owner or ACL changed before role provisioning'; END IF;
END
$unoccupied$;

{create}

{check_roles(role_list)}"""


def verify_acl(pairs, role_list):
    expected = ",\n      ".join(f"('{role}', '{signature}')" for role, signature in pairs)
    return f"""DO $acl$
BEGIN
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relrowsecurity AND left(c.relname,6)='learn_'
        AND c.relowner=(SELECT oid FROM pg_roles WHERE rolname=current_user)) <> 84
     OR (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND left(p.proname,6)='learn_'
        AND p.proowner=(SELECT oid FROM pg_roles WHERE rolname=current_user)) <> 168
  THEN RAISE EXCEPTION 'Learn object count or ownership differs from the reviewed baseline'; END IF;

  IF EXISTS (SELECT FROM pg_roles r WHERE r.rolname IN ({role_list})
      AND (NOT has_database_privilege(r.oid,current_database(),'CONNECT')
           OR has_database_privilege(r.oid,current_database(),'CREATE,TEMPORARY,CONNECT WITH GRANT OPTION')
           OR NOT has_schema_privilege(r.oid,'public','USAGE')
           OR has_schema_privilege(r.oid,'public','CREATE,USAGE WITH GRANT OPTION')))
  THEN RAISE EXCEPTION 'Runtime database or schema privileges differ from the review'; END IF;

  IF EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     CROSS JOIN LATERAL aclexplode(c.relacl) a
     WHERE n.nspname='public' AND left(c.relname,6)='learn_' AND a.grantee<>c.relowner)
     OR EXISTS (SELECT FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
        JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL aclexplode(a.attacl) x
        WHERE n.nspname='public' AND left(c.relname,6)='learn_' AND x.grantee<>c.relowner)
  THEN RAISE EXCEPTION 'Unexpected direct Learn data or column grant'; END IF;

  IF EXISTS (
    WITH expected(role_name,signature) AS (VALUES
      {expected}
    ), expected_acl AS (
      SELECT to_regprocedure(e.signature)::oid AS routine, r.oid AS grantee, false AS is_grantable
      FROM expected e JOIN pg_roles r ON r.rolname=e.role_name
    ), actual_acl AS (
      SELECT p.oid AS routine, a.grantee, a.is_grantable
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE n.nspname='public' AND left(p.proname,6)='learn_' AND a.grantee<>p.proowner
        AND a.privilege_type='EXECUTE'
    )
    (SELECT * FROM expected_acl EXCEPT SELECT * FROM actual_acl)
    UNION ALL
    (SELECT * FROM actual_acl EXCEPT SELECT * FROM expected_acl)
  ) THEN RAISE EXCEPTION 'Routine ACL differs from 93 pinned grants, including PUBLIC or grant option'; END IF;
END
$acl$;"""


def render(output):
    ddl, grants = frozen_inputs()
    pairs, roles = role_matrix()
    role_list = ", ".join(f"'{r}'" for r in sorted(roles))
    grant_connect = "GRANT CONNECT ON DATABASE zhiqiranxyz TO " + ", ".join(sorted(roles)) + ";"
    replacements = {
        "CHECK_ROLE_ATTRIBUTES_AND_MEMBERSHIPS": check_roles(role_list), "PINNED_DDL": ddl,
        "PINNED_GRANTS": grant_connect + "\n" + grants, "VERIFY_ACL": verify_acl(pairs, role_list),
    }
    owner = (HERE / "owner.sql").read_text()
    for tag, value in replacements.items():
        marker = f"-- @{tag}@"
        if owner.count(marker) != 1:
            raise ValueError(f"Unexpected marker: {tag}")
        owner = owner.replace(marker, value)
    cross_db = (HERE / "cross-db.sql").read_text()
    # Run the same dev-to-formal check and the same ACL assertions in a fresh read-only session.
    cross_check = owner.split("DO $cross_database$", 1)[1].split("$cross_database$;", 1)[0]
    verify = "\n".join((check_roles(role_list), "DO $cross_database$" + cross_check + "$cross_database$;",
        verify_acl(pairs, role_list), cross_db))
    files = {
        "E0-cross-db-readonly.sql": wrap(cross_db,
            "session_user IN ('zhiqiranxyz','zhiqiranxyztest') AND session_user=current_setting('l1_i01.expected_login',true)",
            readonly=True),
        "E1-create-nologin-roles.sql": wrap(role_body(sorted(roles), role_list),
            "session_user=current_setting('l1_i01.role_admin',true) AND session_user NOT IN ('zhiqiranxyz','zhiqiranxyztest')"),
        "E2-initialize-and-grant.sql": wrap(owner, "session_user='zhiqiranxyz'"),
        "E3-verify-readonly.sql": wrap(verify, "session_user='zhiqiranxyz'", readonly=True),
        "runtime-role-matrix.json": json.dumps({"candidate": CANDIDATE, "roles": dict(sorted(roles.items())),
            "grants": [{"role": r, "signature": f} for r, f in pairs]}, indent=2) + "\n",
    }
    output.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        payload = data.encode()
        (output / name).write_bytes(payload)
        print(f"{hashlib.sha256(payload).hexdigest()}  {name}")


if __name__ == "__main__":
    render(Path(sys.argv[1]))
