# AWS Amplify Deployment, Budget & Recovery Runbook

## 1. Toolkit & Amplify CLI Workflow (Page 15)
Confirm AWS account, region, credentials, supported runtime, and Basic plan quotas before deploying:

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
# Restart agent and record redacted session showing skill usage

aws amplifygen3 create --name mirchiiq
aws amplifygen3 local backend add
aws amplifygen3 local run
aws amplifygen3 local migration create --description "core lots"
aws amplifygen3 local migration apply
aws amplifygen3 deploy
aws amplifygen3 deploy --env production
```

## 2. Database Migration
Apply `migrations/20261228010100_core_lots_and_rls.sql` (through `20261228010500_seed_datasets.sql`) to provision all tables, bag-conservation `CHECK` constraints, and Row-Level Security (`RLS`) policies using `public.current_actor_id()`.

## 3. Quotas, Sleep & Daily Checks
- Monitor Amplify Basic allowances (5 vCPU-hours hosting/build, 100 BCU-hours per backend, 1 GB-month per DB branch).
- Track external API/weather/domain expenses separately (confirm Open-Meteo non-commercial eligibility for demo; license commercial tier before paid pilot).
- Check usage and wake paused backends with:
```bash
aws amplifygen3 app get --app mirchiiq
aws amplifygen3 backend resume --app mirchiiq
```

## 4. Recovery Drill
1. Restore a synthetic record into an isolated database branch.
2. Verify row counts, bag conservation (`free + stored_unpledged + pledged + sold + removed = starting + added`), and RLS permissions before promoting approved corrections.
3. Note that reverting frontend code does not undo a SQL migration.
