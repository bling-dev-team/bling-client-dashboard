# Bling Client Dashboard

One Google Sheet that shows your whole business: every sales call, if it closed, each client's start and end date, cash collected, and what was said on every call. Fathom fills it in for you. No more copy and paste into Google Docs.

**Time to set up:** about 20 minutes. **Cost:** free (Google Sheets + the Fathom plan you already have).

## What you get

| Tab | What it holds | Who fills it |
|---|---|---|
| **Calls** | Every recorded call: date, who, type, summary, action items, Fathom link, outcome | Fathom, on its own |
| **Clients** | One row per client: start date, end date, offer, contract value, cash collected, status | You, when someone buys |
| **Payments** | One row per payment received | You (or Stripe/Whop export) |
| **Dashboard** | Calls this month, show rate, close rate, cash this month, active clients, churn | Formulas, on its own |

## Step by step

### 1. Make the sheet (2 min)
1. Go to [sheets.new](https://sheets.new) and name it `Client Dashboard`.
2. Click **Extensions > Apps Script**.
3. Delete what is there. Paste in everything from [`apps-script/Code.gs`](apps-script/Code.gs). Click **Save**.
4. In the function menu at the top pick `setup` and click **Run**. Allow the permissions it asks for (it is your own script on your own sheet).
5. Go back to the sheet. You now have the four tabs with headers and dashboard formulas.

### 2. Connect Fathom (5 min)
1. In Apps Script click **Deploy > New deployment**. Type: **Web app**. Execute as: **Me**. Who has access: **Anyone**. Click **Deploy** and copy the **Web app URL**.
2. In Apps Script open **Project Settings > Script properties**, add `WEBHOOK_SECRET` with any long random word. Then add `?key=THAT_WORD` to the end of your URL.
3. In Fathom go to **Settings > API Access / Webhooks > Add webhook**. Paste the URL (with `?key=`). Turn on summary, action items and transcript. Pick "My recordings".
4. Record a quick test call. Within a few minutes it shows up on the **Calls** tab.

> Only want to test without a call? In Apps Script run `testInsert`. It adds a fake call row so you can see it work.

### 3. Tag each call (10 seconds per call)
Fathom does not know if a call was sales or fulfilment, or if it closed. On the Calls tab pick from the dropdowns:
- **Type:** Sales, Onboarding, Coaching, Check-in, Other
- **Outcome:** Closed, Not closed, Follow up, No show, n/a

Calls with an external guest whose title has "sales", "discovery", "strategy" or "intro" are tagged **Sales** for you. Change it if it is wrong.

### 4. Add a client when someone buys (1 min)
Add a row on **Clients**: name, email, offer, start date, end date (or months), contract value. Use the same email as on the call so the sheet can match the person's calls to them. The **Calls** column counts their calls for you.

### 5. Log payments
One row per payment on **Payments** (date, email, amount). Cash collected per client and per month adds up on its own. If you use Stripe or Whop, export payments as CSV once a week and paste them in.

### 6. Read your Dashboard
Open the **Dashboard** tab. Pick the month in cell B1. It shows:
- Sales calls booked, shows, show rate
- Closes and close rate
- Cash collected this month and all time
- Active clients, clients ending in the next 30 days, churned

## Finding what was said on a call
Use **Ctrl/Cmd + F** on the Calls tab, or filter the **Client email** column. Every row has the Fathom summary, the action items and a link to the full recording and transcript.

## Want more later?
- Ask Claude in the sheet's Gemini/Claude sidebar: "which clients mentioned refunds this month?"
- Move to Airtable or Notion when you pass ~5,000 calls. The columns here map 1:1.

## Troubleshooting
| Problem | Fix |
|---|---|
| Calls not showing up | Re-deploy as a **new version** after any script change. Check the URL has `?key=`. In Apps Script open **Executions** to see errors. |
| `Unauthorized` in Executions | The `?key=` in Fathom does not match `WEBHOOK_SECRET`. |
| Same call twice | Fathom retried. The script skips a recording ID it already saved. |
