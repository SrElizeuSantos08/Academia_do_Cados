-- Run only against the disposable academy_test PostgreSQL database.
\set ON_ERROR_STOP on
BEGIN;
DO $guard$
BEGIN
 IF current_database() <> 'academy_test' THEN RAISE EXCEPTION 'Disposable database required'; END IF;
 IF has_function_privilege('anon','public.academia_backend_batch(jsonb)','EXECUTE')
 OR has_function_privilege('authenticated','public.academia_backend_batch(jsonb)','EXECUTE')
 OR NOT has_function_privilege('service_role','public.academia_backend_batch(jsonb)','EXECUTE')
 THEN RAISE EXCEPTION 'Unexpected gateway privileges'; END IF;
 IF (SELECT prosecdef FROM pg_proc WHERE oid='public.academia_backend_batch(jsonb)'::regprocedure)
 THEN RAISE EXCEPTION 'Gateway must be SECURITY INVOKER'; END IF;
END $guard$;
INSERT INTO academia.people(id,login_email,email,name,ra,role,created) VALUES
 ('test-admin','admin@example.invalid','admin@example.invalid','Admin','TEST0001','admin','2026-12-23'),
 ('test-student','student@example.invalid','student@example.invalid','Student','TEST0002','student','2026-12-23');
INSERT INTO academia.courses(id,title,updated) VALUES ('test-course','Test','2026-12-23');
INSERT INTO academia.enrollments("user",course,created) VALUES ('test-student','test-course','generation-1');
SET LOCAL ROLE service_role;
DO $tests$
DECLARE
 setting_id constant text := 'b93b82cdbc9943d9836ac756dbaa74c064e4c9aa201987b24c8d3e842256e5e9';
 audit_id constant text := '24ab09e84f10b2b88ae62a2118ae33e75ae13d2b52179c4789e8ab62ce5bb17b';
 enrollment_id constant text := '5bff2e4aef020fd3907fc55fd8a45aba954b7afb2ea82681151da50b39a969f1';
 enrollment_audit_id constant text := '30f9bb0f3fa9f4a55ec4f6e7a07c3db9b5b2fbd2bfc02e808bee85cdc0a892d7';
 course_key constant text := 'course:test-course:mandatory_due_date';
 enrollment_key constant text := 'training:enrollment:["test-student","test-course","generation-1"]';
 result jsonb;
BEGIN
 result := public.academia_backend_batch(jsonb_build_array(
  jsonb_build_object('query',setting_id,'params',jsonb_build_array(course_key,'"2027-01-01"')),
  jsonb_build_object('query',audit_id,'params',jsonb_build_array('audit-course','test-admin','course-deadline-save','test-course','2026-12-23'))));
 IF (result->0->'meta'->>'changes')::int <> 1 OR (result->1->'meta'->>'changes')::int <> 1 THEN RAISE EXCEPTION 'Course batch did not write both records'; END IF;
 IF (SELECT value FROM academia.settings WHERE key=course_key) IS DISTINCT FROM '"2027-01-01"' OR NOT EXISTS(SELECT 1 FROM academia.audit WHERE id='audit-course') THEN RAISE EXCEPTION 'Course persistence mismatch'; END IF;
 BEGIN
  PERFORM public.academia_backend_batch(jsonb_build_array(
   jsonb_build_object('query',setting_id,'params',jsonb_build_array(course_key,'"2027-02-01"')),
   jsonb_build_object('query',audit_id,'params',jsonb_build_array('audit-course','test-admin','course-deadline-save','test-course','2026-12-23'))));
  RAISE EXCEPTION 'Expected duplicate audit error';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 IF (SELECT value FROM academia.settings WHERE key=course_key) IS DISTINCT FROM '"2027-01-01"' THEN RAISE EXCEPTION 'Course rollback failed'; END IF;
 result := public.academia_backend_batch(jsonb_build_array(
  jsonb_build_object('query',enrollment_id,'params',jsonb_build_array(enrollment_key,'"2027-03-01"','test-student','test-course','generation-1')),
  jsonb_build_object('query',enrollment_audit_id,'params',jsonb_build_array('audit-enrollment','test-admin','enrollment-deadline-save','test-course','2026-12-23','test-student','test-course','generation-1'))));
 IF (result->0->'meta'->>'changes')::int <> 1 OR (result->1->'meta'->>'changes')::int <> 1 THEN RAISE EXCEPTION 'Enrollment batch did not write both records'; END IF;
 IF (SELECT value FROM academia.settings WHERE key=enrollment_key) IS DISTINCT FROM '"2027-03-01"' OR NOT EXISTS(SELECT 1 FROM academia.audit WHERE id='audit-enrollment') THEN RAISE EXCEPTION 'Enrollment persistence mismatch'; END IF;
 BEGIN
  PERFORM public.academia_backend_batch(jsonb_build_array(
   jsonb_build_object('query',enrollment_id,'params',jsonb_build_array(enrollment_key,'"2027-04-01"','test-student','test-course','generation-1')),
   jsonb_build_object('query',enrollment_audit_id,'params',jsonb_build_array('audit-enrollment','test-admin','enrollment-deadline-save','test-course','2026-12-23','test-student','test-course','generation-1'))));
  RAISE EXCEPTION 'Expected duplicate enrollment audit error';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 IF (SELECT value FROM academia.settings WHERE key=enrollment_key) IS DISTINCT FROM '"2027-03-01"' THEN RAISE EXCEPTION 'Enrollment rollback failed'; END IF;
 result := public.academia_backend_batch(jsonb_build_array(
  jsonb_build_object('query',enrollment_id,'params',jsonb_build_array(enrollment_key,'"2027-05-01"','test-student','test-course','stale-generation')),
  jsonb_build_object('query',enrollment_audit_id,'params',jsonb_build_array('audit-stale','test-admin','enrollment-deadline-save','test-course','2026-12-23','test-student','test-course','stale-generation'))));
 IF (result->0->'meta'->>'changes')::int <> 0 OR (result->1->'meta'->>'changes')::int <> 0 OR EXISTS(SELECT 1 FROM academia.audit WHERE id='audit-stale') OR (SELECT value FROM academia.settings WHERE key=enrollment_key) IS DISTINCT FROM '"2027-03-01"' THEN RAISE EXCEPTION 'Stale enrollment modified data'; END IF;
 RAISE NOTICE 'PASS: gateway permissions, course/enrollment atomic writes, duplicate-audit rollback, stale enrollment rejection';
END $tests$;
RESET ROLE;
ROLLBACK;
DO $cleanup$
BEGIN
 IF EXISTS(SELECT 1 FROM academia.settings WHERE key LIKE 'course:test-course:%' OR key LIKE 'training:enrollment:%') OR EXISTS(SELECT 1 FROM academia.people WHERE id IN ('test-admin','test-student')) OR EXISTS(SELECT 1 FROM academia.audit WHERE id LIKE 'audit-%') THEN RAISE EXCEPTION 'Test fixture cleanup failed'; END IF;
END $cleanup$;
