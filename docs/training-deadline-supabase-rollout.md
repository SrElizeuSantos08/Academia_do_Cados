# Controlled Supabase training-deadline rollout

Default: disabled on Supabase. D1 behavior is unchanged. The server configuration `ACADEMY_SUPABASE_TRAINING_DEADLINES=on` enables the new routes only after the migration `20261223112527_training_deadline_gateway.sql` is applied and verified in the target environment. Every authorized request probes a newly registered read query with LIMIT 0; failure prevents deadline writes. The probe is not a substitute for verifying the complete migration and permissions before enabling the flag.

Deployment order: verify migration in staging; apply the reviewed migration through the approved deployment process; verify gateway catalogue and permissions; enable flag in staging; run authenticated smoke tests; only then approve production rollout. Rollback: disable the flag. Do not revert the shared gateway or switch database providers without reconciliation.

No browser configuration, secret, public grant or client request parameter enables this flag.
