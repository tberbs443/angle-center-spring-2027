# Angle Center Spring 2027 Plan

The hosted site opens on the animated intro. Open `dashboard.html` to go directly to the plan or preview it locally. The four program pages are separate HTML files and share `styles.css` with the dashboard.

## Updating the plan

1. Pull the latest changes with `git pull --ff-only`.
2. Edit `dashboard.html` or the relevant program page and reopen it to check your changes.
3. Commit your changes and push them to GitHub. If you're both editing at the same time, use a branch and pull request.

You can also edit the HTML with the pencil button on GitHub. When GitHub Pages is enabled, changes merged into the publishing branch update the site automatically.

## Spark Tank response count

The site starts with the last verified count. To enable automatic refreshes, create a standalone Google Apps Script project under an account that can read the response sheet and copy in `integrations/Code.gs` and `integrations/appsscript.json`. The manifest enables the Google Sheets advanced service with read-only access. In Project Settings, set the script property `SPREADSHEET_ID` to the ID of the response spreadsheet. The script reads only the Timestamp column of the Form Responses 1 tab and returns a JSON object with the total.

Deploy it as a web app that executes as the deploying account and allows access to anyone. Verify that the anonymous `/exec` URL returns only `{"count":14}` (or the latest total). Set `interestCountEndpoint` in `interest-count.js` to that URL. The dashboard and Spark Tank page will refresh the count when opened and once a minute while open. Keep the response spreadsheet's own sharing private.

The org chart is in `dashboard.html`. To add or replace a portrait, put a square WebP in `assets/team/` and use it in that person's `.org-portrait` element. Gina's portrait comes from the [Angle Center team page](https://www.theanglecenter.com/team). Marc's comes from the [TEDxEndicott speaker page](https://www.tedxendicottcollege.com/speakers). Teo supplied Quinn's portrait.
