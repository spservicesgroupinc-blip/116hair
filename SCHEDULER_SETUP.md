# Appointment Scheduler Setup Guide — One Sixteen Hair Salon

This guide connects the booking form on your website to your own Google Calendar
and Google Sheet. It takes about 15 minutes, costs nothing beyond your existing
Google account, and does not require a developer for any later day-to-day change
(hours, services, days off, price labels, etc.).

**How it works**

```
Website booking form (your design)
        │  secure HTTPS request
        ▼
Google Apps Script Web App  ──►  Google Sheet  (hours, services, settings, booking log)
                            ──►  Google Calendar  (checks busy times, creates the event)
                            ──►  Gmail  (confirmation to customer + alert to you)
```

- Your Google Calendar is the source of truth for availability: every existing
  event on the chosen calendar blocks that time.
- The Google Sheet holds your settings, weekly hours, services, blocked dates, and
  a permanent log of every booking.
- Customers never see Google's interface or branding — the form is part of your
  website. There is no subscription, no iframe, and no third-party scheduler.
- The website file `src/components/scheduler/config.ts` holds the single connection setting
  (`SCHEDULER_API_URL`) that links your site to this backend.

---

## Part 1 — Create the backend spreadsheet

1. Go to <https://sheets.new> to create a new Google Sheet. Name it something like
   **One Sixteen Hair Salon — Scheduler** (this Sheet is private to you; customers never
   see it).
2. In the Sheet, click **Extensions → Apps Script**. A new tab opens with a
   default code file containing `function myFunction() {}`.
3. Delete the default code, then paste the entire contents of the scheduler
   backend file from your website project:
   **`google-apps-script/Code.gs`**.
4. Click **Save** (the floppy-disk icon, or `Ctrl+S` / `Cmd+S`) and name the
   project `One Sixteen Hair Salon Scheduler`.
5. In the function dropdown at the top of the editor (next to "Debug"), choose
   **`setupSchedulerSheet`** and click **Run**.
6. Google asks you to authorize the script (it is your own script, so this is
   expected):
   - Click **Review permissions**, choose your Google account.
   - If a warning appears, click **Advanced → Go to {project name} (unsafe)**.
   - Click **Allow** (this grants access to Sheets, Calendar, and Gmail for the
     script so it can manage bookings and send confirmations).
7. Switch back to the Google Sheet tab. You should now see five tabs:
   **Settings**, **Weekly Hours**, **Services**, **Blocked Dates**, and **Bookings**
   (any empty default `Sheet1` is removed automatically). Your business defaults
   and sample services are already filled in.

> **Important:** Always keep these five tab names unchanged. The script reads each
> tab by its exact name. Do not rename them, delete them, or edit the header row
> (row 1) of any tab. You can freely edit the rows below the header.

---

## Part 2 — Review your settings

Everything below is edited directly in the Google Sheet. Changes take effect on
the website's next request — no redeploy is needed.

### Settings tab

| Setting | What to enter |
| --- | --- |
| **Business Name** | Shown on the website's booking form, confirmation screen, and emails. |
| **Owner Email** | Where new-booking alerts are sent. Also used as the "Reply-To" on customer confirmation emails. Leave **blank** to use the Google account that owns this script. |
| **Calendar ID** | `primary` uses this Google account's default Google Calendar. To use a different calendar, open Google Calendar → Settings → select that calendar → under "Integrate calendar" copy the **Calendar ID** and paste it here. The Google account running the script must have permission to edit that calendar. |
| **Timezone** | Your business timezone as an IANA name, e.g. `America/Indiana/Indianapolis`, `America/New_York`, `America/Chicago`, `America/Denver`, `America/Los_Angeles`, `Europe/London`, `Australia/Sydney`. All hours, blocked dates, and booking times are interpreted in this timezone. |
| **Slot Interval Minutes** | Spacing between bookable start times (default `30` means 9:00, 9:30, 10:00…). Allowed range 5–240. |
| **Min Notice Hours** | How far ahead a customer must book (default `2`; `0` allows a start time as soon as it is reached). |
| **Max Days Ahead** | How far into the future the calendar allows booking (default `60`). Range 1–365. |
| **Location/Address** | Shown on the confirmation screen and in emails when the customer does not provide an address (for example a shop address or "We come to you — service area"). |

### Weekly Hours tab

One row per day of the week (`Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`, `Sun`).

| Column | What it means |
| --- | --- |
| **Open** | `TRUE` to take bookings that day, `FALSE` for closed. |
| **Open Time** | Start of the working day, e.g. `09:00` or `9:00 AM`. |
| **Close Time** | End of the working day. An appointment **plus its buffer** must finish by this time. |
| **Optional Break Start / Break End** | Leave both blank for no break. Example: `12:00` and `13:00` blocks lunch — no slot may overlap that window. |

> **Good to know:** Times can be typed as `09:00` or `9:00 AM`. The close time is
> the true end of the day — for example with a 9:00–17:00 day, a 60-minute service
> with a 15-minute buffer cannot start after 3:45 PM (it would run until 4:45 plus
> 15 minutes of buffer = 5:00 PM).

### Services tab

| Column | What it means |
| --- | --- |
| **Service ID** | Short, unique, lowercase-with-hyphens identifier (e.g. `consultation`). Used internally by the website; keep it stable once published. |
| **Name** | Shown on the website and in emails (e.g. `Free Consultation`). |
| **Duration Minutes** | How long the appointment itself lasts (from 1 to 720). |
| **Buffer Minutes** | Extra time reserved on your calendar **after** the appointment so bookings are not back-to-back (e.g. `10` or `15`; `0` for none). The buffer is invisible to customers and included in the calendar event's length, which is how it blocks the following slot. |
| **Price Label** | Optional text shown beside the service, e.g. `$75`, `From $99`, `Free`. Leave blank to show nothing. This is display text only; payments are not collected. |
| **Description** | One-line description shown under the service name. |
| **Active** | `TRUE` shows the service on the website; `FALSE` hides it (existing bookings in `Bookings` are kept). |

### Blocked Dates tab

- **Date (YYYY-MM-DD)** — any date you add here is unavailable for the entire day
  (holidays, vacation, etc.). You can type `2027-01-01` or pick a date with the
  cell's date picker; forced as plain text is safest.
- **Reason** — an internal note for you only; never shown to customers.

### Bookings tab

A permanent log written by the script. Do not edit or insert columns. Each row
contains: timestamp, booking ID, service, date, start/end time, customer name,
email, phone, address (if any), notes, status (`Confirmed`), and the Google
Calendar event ID. You may update the **Status** column as your own note (for
example `Cancelled`); it does not change the calendar.

---

## Part 3 — Deploy the Web App

1. In the Apps Script editor, click **Deploy → New deployment** (top right).
2. Click the **gear icon** next to "Select type" and choose **Web app**.
3. Fill in:
   - **Description:** `Scheduler v1` (any label you recognize later).
   - **Execute as:** **Me** (your Google account — this is the calendar and Gmail
     that will be used).
   - **Who has access:** **Anyone**.
4. Click **Deploy**. If prompted, click **Authorize access** and allow the
   permissions (same flow as in Part 1).
5. Copy the **Web app URL**. It ends with **`/exec`**, for example
   `https://script.google.com/macros/s/AKfycb…/exec`.
   - Use the `/exec` URL, **not** the `/dev` testing URL.
   - "Anyone" access is required so visitors to your public website can check
     availability without signing in. The URL only exposes the scheduler's
     availability and booking endpoints; it does not expose your spreadsheet,
     your bookings list, or any customer data.

> If you ever change the code later, do **not** create a new deployment each
> time — see "Changing the code later" in Part 6.

---

## Part 4 — Connect your website

1. Open the website project file **`src/components/scheduler/config.ts`**.
2. Find the single configuration constant:
   ```js
   export const SCHEDULER_API_URL = 'YOUR_APPS_SCRIPT_WEB_APP_URL';
   ```
   (The exact syntax may be `const`, `export const`, or a TypeScript-typed
   constant — replace only the placeholder string.)
3. Replace `YOUR_APPS_SCRIPT_WEB_APP_URL` with the Web App URL you copied in
   Part 3, keeping the quotes:
   ```js
   export const SCHEDULER_API_URL = 'https://script.google.com/macros/s/AKfycb…/exec';
   ```
4. Save the file, then rebuild and republish your website (or refresh the page if
   it is a static site).
5. Until this URL is replaced, the scheduler shows **demo mode** — sample
   availability with a visible "Demo mode" note and no real bookings. As soon as a
   valid `https://…/exec` URL is saved, the site switches to your live calendar.

---

## Part 5 — Test it end to end

1. Open your website, scroll to the booking section (or click any "Book" button),
   and make sure real services appear (no "Demo mode" note).
2. Pick a service, choose a date and a time in the future, fill in your details,
   and confirm.
3. Verify each result:

| Check | Expected |
| --- | --- |
| Confirmation screen | Shows your booking reference, service, date, time range, location, and business name. |
| "Add to calendar (.ics)" | Downloads an `.ics` file that imports the appointment at the correct local time. |
| Google Calendar | A new event exists on the calendar from the sheet's Calendar ID, titled `{Service} - {Customer Name}`, starting at the booked time. Its end time is the appointment duration **plus buffer** (for example a 30-minute consultation with a 10-minute buffer shows 9:00–9:40). |
| Google Sheet → Bookings | A new row appears with the customer details and `Confirmed` status. |
| Customer email | A confirmation email arrives at the customer address, sent from your Google account, with a booking reference and the appointment details. |
| Owner email | New-booking alert arrives at the Owner Email (or the script account if blank). |
| Availability | Reload the booking page: the booked time (and any slot that overlaps the buffer) is no longer offered. |

4. **Clean up your test booking:**
   - Delete the test event in Google Calendar (open the event → Delete). The
     calendar is what controls availability, so deleting the event reopens the
     time slot.
   - In the **Bookings** tab, change the test row's **Status** to `Cancelled` (or
     delete the row if you prefer). This only cleans up your log.

---

## Part 6 — Making changes later

### Routine changes (no code, no redeploy)

Edit the Sheet tabs directly — business name, owner email, calendar, timezone,
slot interval, notice period, booking window, weekly hours, breaks, services,
prices, buffers, blocked dates. The website reads these live on the next request.
Just reload the page to see the result.

### Changing the code later

If you receive an updated `Code.gs` (or edit the script yourself in **Extensions
→ Apps Script**):

1. Paste the updated code into the editor and click **Save**.
2. Click **Deploy → Manage deployments**.
3. Hover the existing deployment and click the **pencil (Edit)** icon.
4. Set **Version** to **New version**, leave the other fields as they are, and
   click **Deploy**.
5. The Web app URL stays exactly the same, so nothing on the website needs to
   change.

Avoid using "New deployment" for updates — it creates a new URL that you would
have to paste into `src/components/scheduler/config.ts` again.

> Re-running `setupSchedulerSheet()` never overwrites existing tab contents. To
> change the *initial* values for a brand-new sheet, edit the `DEFAULT_*` constants
> at the top of `Code.gs`; for your already-created sheet, edit the Sheet tabs
> directly.

---

## Part 7 — Day-to-day management

| I want to… | Do this |
| --- | --- |
| Take a full day off | Add the date to **Blocked Dates**. All slots for that day disappear immediately. |
| Block part of a day (open late / close early once) | Create an event on the booking Google Calendar covering the blocked hours (e.g. 9:00 AM–12:00 PM). An all-day event blocks the entire day. For a permanent schedule change, edit **Weekly Hours**. |
| Change regular weekly hours | Edit **Weekly Hours** (Open, Open Time, Close Time, break). Affects every week. |
| Add or remove a service | Add a new row in **Services** (unique Service ID, name, duration, buffer, optional price label, description, `TRUE`), or set an existing row's **Active** to `FALSE` to hide it. |
| Change a service's length or price | Edit its row in **Services**. Existing bookings already made are not moved. |
| Pause online booking temporarily | Set **Open** to `FALSE` for every day in **Weekly Hours**, or set every service's **Active** to `FALSE`. |
| See today's bookings | Open the **Bookings** tab, or check Google Calendar. |
| Cancel or reschedule a booking | Delete or move the event in Google Calendar (this frees or moves the slot for new bookings), then update **Status** in **Bookings** for your records and contact the customer by email or phone. |
| Email a customer | Reply to their booking confirmation email (the Reply-To is set to your Owner Email), or use the email address in the **Bookings** tab. |
| Check that emails are being sent | Open the Apps Script editor → **Executions** (left sidebar) to see recent runs and any errors. |

**Email sending limits:** Apps Script sends mail through your Google account.
A free personal Gmail account can send to about 100 recipients per day; a Google
Workspace account can send to about 1,500 per day. Each booking sends up to two
emails (customer + owner alert). If you expect high volume, use a Workspace
account or clear **Owner Email** and monitor the Bookings tab instead.

---

## Part 8 — Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| Website still shows "Demo mode" or sample services after saving | `SCHEDULER_API_URL` in `src/components/scheduler/config.ts` is still the placeholder, empty, not an `https://` URL, or the site was not rebuilt/redeployed. Paste the full `/exec` URL, rebuild, hard-refresh the page, and check the browser console for the demo-mode warning. |
| "We couldn't load booking options right now." | Open `<your Web App URL>?action=config` in a browser tab. If you see JSON with `"ok":true`, the backend is fine — check the site was rebuilt with the correct URL. If you see an error or a Google sign-in page, redeploy with **Execute as: Me** and **Who has access: Anyone**, and confirm the authorization step completed. |
| Error mentions "The booking calendar could not be opened" | The **Calendar ID** in Settings is wrong or not accessible by this Google account. Use `primary`, or copy the exact Calendar ID from Google Calendar → Settings → Integrate calendar for a calendar this account can edit. |
| A day you expect to be open shows "No open times" | Check: that day's **Open** is `TRUE` and times are valid; the date is not in **Blocked Dates**; it is within **Max Days Ahead** and beyond **Min Notice Hours**; the service's duration + buffer fits inside the hours (around any break); the Google Calendar has no event (or all-day event) covering those hours. |
| Some start times are missing | Each slot must fit the appointment **plus buffer** before close time / break, must not overlap any calendar event, and must start at least **Min Notice Hours** from now. |
| "That time was just booked. Please pick another slot." | Normal if two people pick the same slot at the same moment (or the slot was blocked on the calendar just before). The form refreshes availability so the customer can choose another time. |
| Confirmation emails not arriving | Check spam/junk. Confirm **Owner Email** is correct (blank uses the script owner's address). Check the Apps Script **Executions** log for mail errors. Note the booking itself is still confirmed on the calendar and in **Bookings** even if an email fails. |
| A booking is confirmed but no calendar event appears | You are probably looking at a different calendar than the one configured. Check the **Calendar ID** setting — `primary` means the default calendar of the Google account that deployed the script. The event is also listed in **Bookings** with its Calendar Event ID. |
| Sheet changes are not reflected | Make sure the tab names are exactly `Settings`, `Weekly Hours`, `Services`, `Blocked Dates`, `Bookings`, header row intact, and values are spelled like the examples (`TRUE`, `09:00`, `2027-01-01`). Reload the website page after editing. |
| Code changes are not reflected | Deploy the new version: **Deploy → Manage deployments → pencil → Version: New version → Deploy**. Saving in the editor alone does not update the live Web App. |
| Times are off by an hour or on the wrong day | Set **Timezone** in Settings to the correct IANA zone (e.g. `America/New_York`). Also set the spreadsheet's own timezone to match via **File → Settings → Time zone** so dates typed in **Blocked Dates** are read consistently. |
| Google Calendar events appear at the wrong time | Check the timezone of the Google Calendar you are viewing (Google Calendar → Settings → General → Time zone). The event itself is created at the correct instant for the configured business timezone. |

---

## Part 9 — Security, privacy, and limits

- **Your data stays yours.** The spreadsheet belongs to your Google account and
  remains private. The public Web App only returns business hours/services and
  available time slots, and accepts booking requests. It never returns the
  customer list or the bookings log.
- **The Web App URL is not a secret**, but there is no need to advertise it either.
  Keep it only in `SCHEDULER_API_URL` on your site.
- **Customer details** entered into the form (name, email, phone, optional address
  and notes) are stored in the **Bookings** tab and emailed to you and the customer.
  Customer-entered text that begins with `=`, `+`, `-`, or `@` is stored with a
  leading space in the Bookings sheet to prevent spreadsheet formula injection.
- **Double-booking protection:** bookings are processed one at a time under a
  script lock and the chosen slot is re-checked against the live calendar before
  the event is created, so two visitors cannot take the same slot.
- **Free-tier limits:** the backend uses Google Apps Script, Calendar, Sheets, and
  Gmail quotas included with your Google account. For a typical small-business
  booking volume this is well within the free limits; high-volume email sending
  may require Google Workspace.

---

## Part 10 — Handoff checklist

- [ ] Five tabs exist with original names and headers (`Settings`, `Weekly Hours`,
      `Services`, `Blocked Dates`, `Bookings`).
- [ ] `Settings` values are correct for One Sixteen Hair Salon (name, owner email,
      calendar ID, timezone, slot interval, notice hours, booking window, location).
- [ ] `Weekly Hours` and `Services` reflect the real schedule, durations, buffers,
      and (optional) price labels.
- [ ] Web App deployed with **Execute as: Me** and **Who has access: Anyone**; the
      `/exec` URL is saved somewhere safe.
- [ ] The `/exec` URL is pasted into `SCHEDULER_API_URL` in `src/components/scheduler/config.ts`
      and the website has been rebuilt/redeployed.
- [ ] A real test booking was verified end to end (website confirmation, `.ics`
      download, Google Calendar event, Bookings row, both emails, slot disappears).
- [ ] The test booking was cleaned up (calendar event deleted, Bookings status
      updated).
- [ ] One Sixteen Hair Salon knows how to add blocked dates, edit services/hours, and
      find bookings in the Sheet.
