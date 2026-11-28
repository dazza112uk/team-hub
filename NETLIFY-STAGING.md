# Team HUB Staging on Netlify

Use a separate Netlify project, a fresh Turso database and fictional records for the pilot. The public address leads to the Team HUB sign-in page. The server verifies the Netlify Identity account and applies Team HUB's own HR, manager and staff permissions. A signed-in account also needs a matching active staff profile.

## 1. Prepare the test database

Create an empty Turso database for staging, preferably in a European region, and generate a database-specific read/write token. The app uses SQLite-compatible SQL via Turso so the existing leave, absence and timesheet rules can carry across.

From a local checkout with Node.js 22.12 or newer, run `npm ci`. Create a local file named `.env.staging` with these two entries and the values from Turso:

```dotenv
TURSO_DATABASE_URL=libsql://your-staging-database.turso.io
TURSO_AUTH_TOKEN=your-database-token
```

Initialise the empty database from the repository root:

```sh
node --env-file=.env.staging scripts/migrate-netlify.mjs
```

The migration command records each applied schema change and can be run again. The local environment file is excluded from Git. The migration creates tables, views and triggers without importing records from other environments.

## 2. Import the private repository into Netlify

1. In your Coalesce Netlify team, select **Add new project**, then **Import an existing project** and **GitHub**.
2. Grant Netlify access to the private `team-hub` repository and select it. Use `main` when it contains this build. Name the new project `team-hub-staging` if available and use its assigned `.netlify.app` address.
3. Keep the settings in `netlify.toml`. They define the build command, publish directory and Functions folder.
4. Set these values in the staging project's environment variables. If your plan supports scopes, include the **Functions** scope. Use the **Production** deploy context for the staging project's own primary `.netlify.app` URL.
   - `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from step 1.
   - `PEOPLE_HUB_ADMIN_EMAIL` set to the first HR administrator's exact work email. This account must be the first administrator you invite.
5. Deploy or redeploy the staging project after saving the settings. Files and profile photos use a separate Netlify Blobs store belonging to the staging site, in the EU Central region. Upload access stays behind the Team HUB API. The staging document limit is 4 MB per file.

## 3. Enable and test sign-in

Enable Netlify Identity, choose **Invite only** under **Identity → Registration → Registration preferences**, and keep its built-in invite and recovery templates. In the Identity dashboard, invite the bootstrap administrator's work email when ready. The invitation opens Team HUB's **Set Your Password** page. Sign in with the same email. The application creates the initial HR administrator profile on first verified access.

Before inviting any pilot staff, create their fictional or approved test profiles from the HR account. Set the role and line manager in Team HUB. Then test the invitations, sign-in, sign-out and password recovery for the designated test accounts. Confirm that staff see their own HR data, line managers have the expected scope, and HR can view and manage all records. Check document access with a dummy file and exercise both a half-day leave request and a full timesheet cycle.

The live URL, real BrightHR records and DNS cutover are separate steps after testing. Staging uses its own database, file store and Identity accounts.
