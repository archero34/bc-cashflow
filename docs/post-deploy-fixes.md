# BC Cash Flow: Post-Deploy Fix-Up Runbook

Manual NetSuite UI steps after a fresh `npm run deploy` to a new account
(sandbox or production). SDF ships everything it can; the steps below are the
parts it cannot: adding fields to BlueCollar-owned records, form layout, and
menu placement.

**Target account:** `project.json` is not in git, so a fresh clone has no
default account and `npm run deploy` stops. Run
`npx suitecloud account:setup` and confirm the auth ID before every deploy.

**Prerequisite:** the BlueCollar Projects SuiteApp is installed in the target
account. The manifest declares a dependency on it; the deploy fails without it.

Work top to bottom. Each item: **what** + **why** + checkbox.

### What SDF handles (no manual step)

References to BlueCollar records use the app-scoped form
`[appid=com.bluecollar.projects, scriptid=...]` with the app declared in
`manifest.xml`, the same pattern as `~/Developer/bc-phase-gates-core`. A plain
`[scriptid=...]` reference fails validation on a SuiteApp record, which is why
earlier versions of this runbook did these steps by hand.

| Setting | How | Since |
|---|---|---|
| 7 timing-line fields as List/Record (Project, Cost Code, Change Order, Source Template) | `<selectrecordtype>` with app-scoped refs; Source Template points at our own `customrecord_bc_cost_timing_template` | 2026-10-24 |
| UE scripts on BC Project and BC Change Request (`customscript_bc_cf_project_ue`, `customscript_bc_co_timing_ue`) | `<recordtype>` with app-scoped refs | 2026-10-24 |
| Suitelet audience (all internal roles) | `<allroles>T</allroles>` on the 6 Suitelet deployments | 2026-10-24 |
| User event audience (all internal roles) | `<allroles>T</allroles>` on the 4 UE deployments. A UE only fires for roles in its audience; with none it never runs, even for Administrator, and the record shows no Cash Flow UI | 2026-10-24 |
| Cost / Revenue timing fields applied to PO / SO | `<bodypurchase>T</bodypurchase>` / `<bodysale>T</bodysale>` (the earlier `appliesto*` tags were invalid and silently ignored) | 2026-10-24 |
| Available Without Login = OFF | `<isonline>F</isonline>` | original |
| Deployment status Released | `<status>RELEASED</status>` | original |

These are verified in Section 4, not configured.

> The two BlueCollar UEs are live as soon as the deploy lands, before the
> Section 1 fields exist. That is safe: both skip a missing field and catch
> their own errors, so BC Project and Change Request records load normally
> until Section 1 is done.

---

## 1. Inline HTML Mount Fields on BlueCollar Records

**Why:** the Cash Flow iframes are stamped into Inline HTML fields on two
BlueCollar-owned records. SDF cannot add fields to a record another app owns,
so create them by hand. Without them the UEs have nowhere to render.

**Customization > Lists, Records & Fields > Record Types > [record] > New Field.**
Type the ID without the `custrecord` prefix (NetSuite adds it). Type = **Inline
HTML**, Store Value off.

### BC Project (`customrecord_cseg_bc_project`)

- [ ] ID `_bc_cf_combined_html`, label **Cash Flow Combined**
- [ ] ID `_bc_cf_cost_html`, label **Cash Flow Cost**
- [ ] ID `_bc_cf_revenue_html`, label **Cash Flow Revenue**

### BC Change Request (`customrecord_bc_change_req`)

- [ ] ID `_bc_co_timing_html`, label **Cash Flow Schedule**

The IDs must match exactly; the scripts write to
`custrecord_bc_cf_combined_html`, `custrecord_bc_cf_cost_html`,
`custrecord_bc_cf_revenue_html` and `custrecord_bc_co_timing_html`.

---

## 2. Form Layout: Cash Flow Subtabs

**Why:** without a home on the form, the Inline HTML fields pile up on the main
header.

### BC Project entry form

**Customization > Forms > Entry Forms > [BC Project form] > Subtabs.**

- [ ] Parent subtab: **Cash Flow**
- [ ] Child subtabs under it: **Combined**, **Cost**, **Revenue**

**Screen Fields > Custom tab**, move each field to its child subtab:

- [ ] `custrecord_bc_cf_combined_html` > **Combined**
- [ ] `custrecord_bc_cf_cost_html` > **Cost**
- [ ] `custrecord_bc_cf_revenue_html` > **Revenue**

### Purchase Order, Sales Order and BC Change Request forms

On each form in use, add (or rename an existing "Schedule" subtab to) a
**Cash Flow** subtab and place the mount field on it:

- [ ] Purchase Order form: `custbody_bc_cost_timing_html`
- [ ] Sales Order form: `custbody_bc_rev_timing_html`
- [ ] BC Change Request form: `custrecord_bc_co_timing_html`

---

## 3. Portfolio Menu Entry

**Why:** SDF deploys the Portfolio Suitelet but not its navigation link.

Copy the URL from the `customdeploy_bc_cf_portfolio_sl` deployment record, then
add it under **BlueCollar > Project Control Center** with the label
**Cash Flow Portfolio** (Setup > Customization > Center Tabs / Center Links).

- [ ] Link added
- [ ] Entry visible for an admin and for each BlueCollar role that should see it

---

## 3a. Role Access to Forecast Records

**Why:** the four forecast record types require the **Custom Record Entries**
permission. A role without it cannot load or save a schedule, and reports show
"Forecast data could not be loaded."

**Setup > Users/Roles > Manage Roles > [role] > Permissions > Lists.**

- [ ] Roles that edit schedules: **Custom Record Entries**, level **Full**
      (saving a schedule deletes removed rows)
- [ ] Roles that only view reports: **Custom Record Entries**, level **View**

This permission covers every custom record type that uses the same access
setting, so agree the role list with the customer first.

---

## 4. Verify What SDF Set

- [ ] Each of the 6 Suitelet deployments (`customdeploy_bc_cf_data_sl`,
      `customdeploy_bc_cf_combined_sl`, `customdeploy_bc_cf_cost_report_sl`,
      `customdeploy_bc_cf_rev_report_sl`, `customdeploy_bc_cf_portfolio_sl`,
      `customdeploy_bc_timing_data_sl`): Status **Released**, Available Without
      Login **off**, Audience tab shows **All Roles**
- [ ] `customdeploy_bc_cf_project_ue` applies to **BC Project** and
      `customdeploy_bc_co_timing_ue` to **BC Change Request**, both Released
- [ ] All 4 UE deployments (the two above plus `customdeploy_bc_cost_timing_ue`
      on PO and `customdeploy_bc_rev_timing_ue` on SO): Audience tab shows
      **All Roles**
- [ ] On both timing-line record types, Project / Cost Code / Change Order /
      Source Template show as **List/Record** with the right source list
- [ ] `custbody_bc_cost_timing_html` Applies To shows **Purchase**;
      `custbody_bc_rev_timing_html` shows **Sale**
- [ ] On `customrecord_bc_cost_timing_line`: `custrecord_bc_ctl_cost_code` label
      reads **Related Cost Code** and `custrecord_bc_ctl_change_order` reads
      **Related Change Order** (avoids colliding with the BlueCollar segment labels)

---

## Smoke Test

Run as a **non-admin** BlueCollar role, not only as Administrator.

- [ ] BC Project: Cash Flow subtab with Combined, Cost and Revenue populated
- [ ] Purchase Order: Cash Flow subtab loads, template picker works
- [ ] BC Change Request: Cash Flow schedule loads
- [ ] Cash Flow Portfolio opens from the menu
- [ ] Data Suitelet URL while logged out gives a login prompt, not JSON
