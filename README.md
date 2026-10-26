# Gridiron Pulse

Gridiron Pulse is a web-based sports application featuring a virtual-token economy, historical fantasy rosters, and prediction challenges utilizing real NFL data.

[Architecture](https://github.com/SCCapstone/Sports490/wiki/Architecture) and
[Requirements](https://github.com/SCCapstone/Sports490/wiki/Requirements) wiki pages.

**Live Site:** https://sports490-deploy.onrender.com

## Source Control Milestone Note:

The repository is private inside the SCCapstone organization. Render needs the organization to approve its GitHub access, and the request has been submitted.
Until it is approved, the Render site is deployed from a private mirror copy of this repository's 'main' branch. Once approved, it will be switched to deploy directly from this repository. 

The Neon database already contains the NFL data (a 'cards' table of player-season statistics) and a 'messages' table used by the page.
The site is deployed and viewable via the render link above, and local deployment is used for testing and development by our team. Running locally requires the database connection string,
which will not be public in this README. A team member can provide the string if requested to view and test local deployment.

## External Requirements

To build and run this project, you will need to install the following on your local machine:

- [Node.js 22](https://nodejs.org/en/download) (includes `npm`)
- [Git](https://git-scm.com/downloads)
- A Neon Postgres database (hosted at [Neon](https://neon.tech)). You do not need to install PostgreSQL locally.

## Setup

1. Clone the repository:

    ```bash
    git clone https://github.com/SCCapstone/Sports490.git
    cd Sports490
    ```

2. Install the server packages:

    ```bash
    cd server
    npm install
    ```

3. Install the client packages:

    ```bash
    cd ../client
    npm install
    ```

4. Create the file `server/.env` with exactly one line, using the connection string provided by the
    team lead:

    ```
    DATABASE_URL=postgresql://...
    ```

    `server/.env` is listed in `.gitignore`. Never commit it or share the connection string publicly.

5. The database schema is in `server/migrations/001_init.sql`. It was already run once on the shared Neon database, so you do not need to run it again.

# Running

## Run backend server

```bash
cd server
npm run server
```

## Run frontend client

```bash
cd client
npm run dev
```

## Deployment

The app is deployed on [Render](https://render.com) as a single free web service. Express serves
the built React client, so there is no separate frontend deployment. The database is hosted on
[Neon](https://neon.tech).

| Setting        | Value                                                                      |
| -------------- | -------------------------------------------------------------------------- |
| Language       | Node                                                                       |
| Branch         | `main`                                                                     |
| Root Directory | (empty)                                                                    |
| Build Command  | `cd client && npm install && npm run build && cd ../server && npm install` |
| Start Command  | `cd server && npm start`                                                   |
| Instance type  | Free                                                                       |

Environment variables set on Render: `DATABASE_URL` (the Neon connection string) and
`NODE_VERSION` = `22`. Render redeploys automatically when `main` is updated. The free tier may take
30 to 60 seconds to wake up after a period of inactivity.

## Testing Technology

Ensure all testing runner packages and project dependencies are fully installed via npm.
Will be implemented at a later date.

## Authors & Team Members

* Jackson Devlin (@Jackdev934) — jrdevlin@email.sc.edu
* Markael Sanders (@MarkSand803) — markael@email.sc.edu
* Nicholas Hippchen (@Njhippchen) — hippchn@email.sc.edu
* Dylan Lesesne (@DylanLesesne24) — dlesesne@email.sc.edu
* Frankie Burgoyne (@frankieburgoyne) — burgoynf@email.sc.edu

## Coding Style & Code Quality

* Style Guide: [Google JavaScript/TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html)
Automated formatting and linted (Prettier and ESLint) to be implemented soon.

## Working Together Online

We coordinate tasks, share updates, and host meetings over our team **Discord** server and group chat. Code reviews and merge conflicts are handled collaboratively via GitHub Pull Requests, ensuring everyone pulls changes before pushing updates.
