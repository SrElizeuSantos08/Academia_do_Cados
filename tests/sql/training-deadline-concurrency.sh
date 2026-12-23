#!/usr/bin/env bash
set -euo pipefail
: "${PG_CONTAINER:?Disposable PostgreSQL container required}"
psql_test() { docker exec -i "$PG_CONTAINER" psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d academy_test "$@"; }
[[ "$(psql_test -c 'SELECT current_database()')" == academy_test ]]
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
psql_test <<'SQL'
INSERT INTO academia.people(id,login_email,email,name,ra,role,created) VALUES
 ('race-a','race-a@example.invalid','race-a@example.invalid','A','RACE0001','admin','2026-12-23'),
 ('race-b','race-b@example.invalid','race-b@example.invalid','B','RACE0002','admin','2026-12-23'),
 ('race-student','race-s@example.invalid','race-s@example.invalid','S','RACE0003','student','2026-12-23');
INSERT INTO academia.courses(id,title,updated) VALUES ('race-course','Race fixture','2026-12-23');
INSERT INTO academia.enrollments("user",course,created) VALUES ('race-student','race-course','g1');
INSERT INTO academia.settings(key,value) VALUES ('course:race-course:mandatory_due_date','"2027-01-01"');
SQL
course_batch() {
  printf "SELECT public.academia_backend_batch(jsonb_build_array(jsonb_build_object('query','b93b82cdbc9943d9836ac756dbaa74c064e4c9aa201987b24c8d3e842256e5e9','params',jsonb_build_array('course:race-course:mandatory_due_date','\"%s\"')),jsonb_build_object('query','24ab09e84f10b2b88ae62a2118ae33e75ae13d2b52179c4789e8ab62ce5bb17b','params',jsonb_build_array('%s','%s','course-deadline-save','race-course','2026-12-23'))));\n" "$1" "$2" "$3"
}
wait_lock() {
  local name="$1"
  for ((i=0;i<100;i++)); do
    if [[ "$(psql_test -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='$name' AND wait_event_type='Lock' AND wait_event='advisory'")" == 1 ]]; then return; fi
    sleep 0.1
  done
  echo "Expected advisory-lock wait not observed for $name" >&2; return 1
}
wait_holder() {
  local name="$1"
  for ((i=0;i<100;i++)); do
    if [[ "$(psql_test -c "SELECT count(*) FROM pg_locks l JOIN pg_stat_activity a USING(pid) WHERE a.application_name='$name' AND l.locktype='advisory' AND l.granted")" == 1 ]]; then return; fi
    sleep 0.1
  done
  echo "Expected holder lock not observed for $name" >&2; return 1
}
assert_sql() { [[ "$(psql_test -c "$1")" == t ]] || { echo "Assertion failed: $1" >&2; exit 1; }; }
# A holds the gateway transaction lock; B must wait, then commit independently.
{ echo "SET application_name='deadline-race-a'; BEGIN; SET LOCAL ROLE service_role;"; course_batch 2027-02-01 race-audit-a race-a; echo "SELECT pg_sleep(5); COMMIT;"; } | psql_test >"$tmp/a" 2>&1 &
a=$!
wait_holder deadline-race-a
{ echo "SET application_name='deadline-race-b'; SET ROLE service_role;"; course_batch 2027-03-01 race-audit-b race-b; } | psql_test >"$tmp/b" 2>&1 &
b=$!
wait_lock deadline-race-b
assert_sql "SELECT value='\"2027-01-01\"' FROM academia.settings WHERE key='course:race-course:mandatory_due_date'"
wait "$a" || { cat "$tmp/a"; exit 1; }
wait "$b" || { cat "$tmp/b"; exit 1; }
assert_sql "SELECT value='\"2027-03-01\"' FROM academia.settings WHERE key='course:race-course:mandatory_due_date'"
assert_sql "SELECT count(*)=2 FROM academia.audit WHERE id IN ('race-audit-a','race-audit-b')"
# A succeeds; B fails on duplicate audit ID. B must not undo A's committed value.
{ echo "SET application_name='deadline-race-c'; BEGIN; SET LOCAL ROLE service_role;"; course_batch 2027-04-01 race-audit-c race-a; echo "SELECT pg_sleep(5); COMMIT;"; } | psql_test >"$tmp/c" 2>&1 &
c=$!
wait_holder deadline-race-c
{ echo "SET application_name='deadline-race-d'; SET ROLE service_role;"; course_batch 2027-05-01 race-audit-b race-b; } | psql_test >"$tmp/d" 2>&1 &
d=$!
wait_lock deadline-race-d
wait "$c" || { cat "$tmp/c"; exit 1; }
if wait "$d"; then echo "Duplicate audit unexpectedly succeeded"; exit 1; fi
grep -qi 'duplicate key' "$tmp/d"
assert_sql "SELECT value='\"2027-04-01\"' FROM academia.settings WHERE key='course:race-course:mandatory_due_date'"
assert_sql "SELECT count(*)=3 FROM academia.audit WHERE id IN ('race-audit-a','race-audit-b','race-audit-c')"
# Removal wins the serialized gateway lock; a stale deadline update must do nothing.
psql_test >"$tmp/e" 2>&1 <<'SQL' &
SET application_name='deadline-race-e';
BEGIN;
SET LOCAL ROLE service_role;
SELECT public.academia_backend_batch(jsonb_build_array(jsonb_build_object('query','ea178ed4eb91ad14bd88dcd5173bec119ca109f14303d0d311d9e779dd901211','params',jsonb_build_array('race-student','race-course'))));
SELECT pg_sleep(5);
COMMIT;
SQL
e=$!
wait_holder deadline-race-e
psql_test >"$tmp/f" 2>&1 <<'SQL' &
SET application_name='deadline-race-f';
SET ROLE service_role;
DO $test$
DECLARE r jsonb;
BEGIN
r:=public.academia_backend_batch(jsonb_build_array(
jsonb_build_object('query','5bff2e4aef020fd3907fc55fd8a45aba954b7afb2ea82681151da50b39a969f1','params',jsonb_build_array('training:enrollment:["race-student","race-course","g1"]','"2027-06-01"','race-student','race-course','g1')),
jsonb_build_object('query','30f9bb0f3fa9f4a55ec4f6e7a07c3db9b5b2fbd2bfc02e808bee85cdc0a892d7','params',jsonb_build_array('race-audit-stale','race-b','enrollment-deadline-save','race-course','2026-12-23','race-student','race-course','g1'))));
IF (r->0->'meta'->>'changes')::int <> 0 OR (r->1->'meta'->>'changes')::int <> 0 THEN RAISE EXCEPTION 'Stale write succeeded'; END IF;
END $test$;
SQL
f=$!
wait_lock deadline-race-f
wait "$e" || { cat "$tmp/e"; exit 1; }
wait "$f" || { cat "$tmp/f"; exit 1; }
assert_sql "SELECT NOT EXISTS(SELECT 1 FROM academia.settings WHERE key LIKE 'training:enrollment:%race-student%') AND NOT EXISTS(SELECT 1 FROM academia.audit WHERE id='race-audit-stale')"
psql_test <<'SQL'
DELETE FROM academia.audit WHERE id IN ('race-audit-a','race-audit-b','race-audit-c');
DELETE FROM academia.settings WHERE key='course:race-course:mandatory_due_date';
DELETE FROM academia.courses WHERE id='race-course';
DELETE FROM academia.people WHERE id IN ('race-a','race-b','race-student');
SQL
echo 'PASS: concurrent gateway serialization, read isolation, independent rollback and stale enrollment after concurrent removal'
