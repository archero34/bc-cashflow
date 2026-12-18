# Sales-Only Rollout Plan

Second customer for BC Cash Flow. They want a sales order forecasting tool:
when will we bill it, and when will we collect it. No cost, PO, change order
or Combined pieces.

**Status:** waiting on the target account and auth ID. Nothing deployed.

## Scope

| Piece | This customer | How |
|---|---|---|
| Sales order schedule (Cash Flow and Accrual tabs) | On | Deploy `customscript_bc_rev_timing_ue`, place `custbody_bc_rev_timing_html` on the SO form |
| Revenue report on the project | On | Create only `custrecord_bc_cf_revenue_html` on BC Project |
| Portfolio | On after step 3 | Needs a revenue-only layout first |
| Both data endpoints | On | `bc_timing_data_sl` saves schedules, `bc_cf_data_sl` feeds reports |
| Cost and Combined reports | Off | Leave their scripts and project fields out |
| PO schedule | Off | Leave its script and body field out |
| Change order schedule | Off | Leave its script out, do not create its field |

All four record types and the lists still deploy. Portfolio queries the cost
table even when it is empty, so leaving that record out would break the page.

## Steps

### 1. Sales-only deploy list

Customer branch with a `deploy.xml` that lists the wanted objects by name and
leaves out these five:

- `customscript_bc_cf_combined_sl`
- `customscript_bc_cf_cost_report_sl`
- `customscript_bc_cost_timing_ue`
- `customscript_bc_co_timing_ue`
- `custbody_bc_cost_timing_html`

Do not deploy everything and untick Deployed in NetSuite. The XML says
`isdeployed` T, so the next deploy would switch those scripts back on.

**Check:** the dry run lists none of the five.

### 2. Billed and collected in one revenue view

Today every report query reads one timing type, and the toggle swaps between
them. Nothing shows both together. Add a **Both** option to the Revenue report:

- Paired bars per month: billed (Accrual) and collected (Cash Flow)
- A line for billed but not yet collected, cumulative
- Table rows per sales order with billed and collected lines
- Never add the two together: they are the same dollars at two dates

The Combined report already draws paired bars with a cumulative line, so this
reuses that layout.

Consider relabelling the tabs **Billing** and **Collections** for this
customer. Display text only, the stored values stay the same.

**Check:** tests for the new query and response, plus one sales order where
both views total the same contract amount.

### 3. Revenue-only Portfolio

With no cost data the Portfolio still loads, but it reads wrong: a $0 Total
Cost card, Net Cash Flow equal to revenue, a 100% margin, empty cost bars, and
a "Portfolio Net" row. For this customer:

- Cards: Total Billed, Total Collected, Uncollected, Peak Month
- Chart: the paired billed and collected view from step 2
- Table: one row per project, footer reads "Portfolio Total"

Also hide the Change Orders card on the Revenue report.

Control both with one settings module, default on, so Data Airflow's version
does not change.

**Check:** no cost, net or margin text on either page; existing tests still
pass with the defaults.

### 4. Deploy to their sandbox

1. `npx suitecloud account:setup`, confirm the auth ID
2. `npm test`, `npm run validate`, `npm run deploy:dryrun`, then deploy
3. Runbook (`docs/post-deploy-fixes.md`): one project field, SO form subtab,
   role permission, Portfolio link. Skip the cost, PO and change order items.
4. Smoke test as a sales role, not Administrator: save a schedule, reopen it,
   confirm the Revenue report and Portfolio match it

## Confirm with the customer

1. **Is BlueCollar Projects installed?** The deploy fails without it. The
   schedule also only appears on sales orders marked as a BlueCollar contract
   with a project assigned. Plain sales orders would need a code change.
2. **Do they use BlueCollar change requests?** The sales order schedule
   subtracts change request billing linked to the order, expecting it to be
   scheduled on the change order. With that piece off, those dollars appear
   nowhere. If they do, schedule the full order total instead.
3. **Which roles edit, and which only view?** Needed for the permission step.

## Known issue, not fixed

The `delete` action on `bc_timing_data_sl` removes every line on a transaction,
change order lines included. No screen calls it today. Remove or scope it
before anything does.
