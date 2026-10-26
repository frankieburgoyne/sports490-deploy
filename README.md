# Gridiron Pulse

Gridiron Pulse is a web-based sports application featuring a virtual-token economy, historical fantasy rosters, and prediction challenges utilizing real NFL data. 

[Architecture](https://github.com/SCCapstone/Sports490/wiki/Architecture) and [Requirements](https://github.com/SCCapstone/Sports490/wiki/Requirements) wiki pages.

## External Requirements

To build and run this project, you will need to install the following on your local machine:

* [Node.js](https://nodejs.org/en/)
* PostgreSQL (hosted via [Neon](https://neon.tech/))

Here are the commands to install these dependencies (macOS / Homebrew example):

brew install node
brew install postgresql

## Setup

1. Clone the repository:

git clone https://github.com/SCCapstone/Sports490.git
cd Sports490

2. Install dependencies:

npm install

3. Environment Configuration:
Create a `.env` file in the root directory:

DATABASE_URL=your_neon_postgresql_connection_string
PORT=3000

4. Database Setup:
Run initial schema migrations and seed the database with the NFL data.

## Running

# Run backend server
npm run server

# Run frontend client
npm run dev

## Deployment

Our web application is deployed via pipelines on **Render**:

* Frontend: Deployed as a static site on Render, auto-deploying on pushes to `main`.
* Backend: Deployed as a Node.js web service on Render.
* Database: Hosted on Neon PostgreSQL.

## Testing

* Unit Tests Location: `/test/unit`
* Behavioral Tests Location: `/test/casper/`

## Testing Technology

Ensure all testing runner packages and project dependencies are fully installed via npm.

## Running Tests

Execute the following commands to run the automated test suites:

# Run unit tests
npm run test:unit

# Run behavioral tests
npm run test:casper

## Authors & Team Members

* Jackson Devlin (@Jackdev934) — jrdevlin@email.sc.edu
* Markael Sanders (@MarkSand803) — markael@email.sc.edu
* Nicholas Hippchen (@Njhippchen) — hippchn@email.sc.edu
* Dylan Lesesne (@DylanLesesne24) — dlesesne@email.sc.edu
* Frankie Burgoyne (@frankieburgoyne) — burgoynf@email.sc.edu

## Coding Style & Code Quality

* Style Guide: [Google JavaScript/TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html)
* Code Formatting: Automated code formatting maintained using [Prettier](https://prettier.io/).
* Code Quality: Linting enforced via [ESLint](https://eslint.org/) prior to submitting pull requests.

## Working Together Online

We coordinate tasks, share updates, and host meetings over our team **Discord** server and group chat. Code reviews and merge conflicts are handled collaboratively via GitHub Pull Requests, ensuring everyone pulls changes before pushing updates.
