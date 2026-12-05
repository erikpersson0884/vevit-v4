 <img src="./images/vevit-white.png" style="width:20rem;" /> 

## The third (and hopefully final) version of the booking application to book vev in the Sandlådan. 
[![Last Commit][last-commit-shield]][last-commit-url]
[![Build Status][build-shield]][build-url]
[![Repo Size][repo-size-shield]][repo-size-url]
[![Author][author-shield]][author-url]

<!-- ![Contributions Welcome](https://img.shields.io/badge/contributions-welcome-brightgreen?style=for-the-badge) -->
<!-- [![Stars][stars-shield]][stars-url] -->

## Table of Contents
- [About the project](#about-the-project)
- [Features](#features)
- [Screenshots](#screenshots)
- [Built with](#built-with)
- [Getting started](#getting-started)
- [Contribute](#contribute)
- [Acknowledgements](#acknowledgements)

# About the Project
vevIT started as a gag-joke when two recently elected people in <a href="https://fikit.chalmers.it">FikIT</a> could not agree. During that same summer <a href="https://github.com/erikpersson0884">Erik Persson</a> decided to turn the website into a reality with vevIT-v1. However since he did not know anything about web development, it did not turn out very well... 
Three years later, on the 16:th of september 2025 vevIT version 4 was deployed as a stable realisation of the idea, finally letting people book vev in the <a href="https://maps.app.goo.gl/LLm5NugsixquoynM7">Sandlådan</a>.


## Built with
![Vite][vite-shield]
![React][react-shield]
![Vitest][vitest-shield]
![Prisma][prisma-shield]
![Docker][docker-shield]
![TypeScript][typescript-shield]
![Express][express-shield]


## Features
- Book vevs
- User-friendly interface
- Secure authentication
- Real-time updates
- Admin controls

## Screenshots

| Screenshot 1 | Screenshot 2 | Screenshot 3 |
|---|---|---|
|  ![Home page - mobile](./images/vevit-home-mobile.png) | ![Login popup - mobile](./images/vevit-vev-mobile.png)  | ![Login popup - mobile](./images/vevit-login-mobile.png) |

| Screenshot 4 |
|---|
| ![Home page](./images/vevit-home.png) |


# Getting started

## Installation

### Requirements

- Node.js 24.15 or newer in the Node 24 release line, and npm
- Docker with Docker Compose v2.20 or newer

### First-time setup

1. Clone the repository:
    ```sh
    git clone https://github.com/erikpersson0884/vevit-v4
    cd vevit-v4
    ```

2. Create local environment files from the examples:
    ```sh
    cp client/.env.example client/.env
    cp server/.env.example server/.env
    ```
   Replace `JWT_SECRET` with a long random value and fill in the Gamma OAuth
   credentials. Register the configured `GAMMA_REDIRECT_URI` with Gamma.
   Its hostname must match `frontend_url`: use `localhost` for both when
   accessing the app locally, or your LAN hostname for both when using another
   device. Gamma sign-in redirects to that configured hostname before starting,
   so the browser can retain the OAuth state cookie. The configured frontend
   address must therefore be reachable by the device being used.
   The app can start without OAuth credentials, but Gamma sign-in will
   not work until they are configured.

3. Install dependencies and generate the Prisma client:
    ```sh
    npm run setup
    ```

4. Start the local PostgreSQL database:
    ```sh
    npm run db:up
    ```

5. Apply the database migrations:
    ```sh
    cd server
    npx prisma migrate deploy
    cd ..
    ```
   For an existing database, follow the upgrade instructions below instead.

6. Optionally add development data:
    ```sh
    npm run db:seed
    ```
   Set `NODE_ENV=development` in `server/.env` first. The command only accepts
   local database hosts and adds 10 users (Alva, Oskar, Maja, Elias, Sofia,
   Viktor, Nora, Hugo, Linn and Arvid) and 20 past and upcoming vevs. Their
   shared password is `vevit-demo`; these accounts are for local development
   only. Rerunning the command adds only missing sample records and does not
   overwrite existing data. The seed also awards demo users any achievements
   they qualify for based on their completed vevs.

   To replace all development data with fresh sample data:
   ```sh
   npm run db:reseed -- --confirm
   ```
   **Warning:** This permanently deletes every user, external account, vev, and
   earned achievement in the configured database, including records that were not seeded.
   The deletion and reseeding run in one transaction. It requires
   `NODE_ENV=development` and a local database host; never use it on a
   production database, even if that database is local.

## Usage
When a Gamma nickname matches an existing vevIT username, Gamma sign-in asks
for that account's vevIT password before linking. Accounts without a vevIT
password cannot be linked this way. Alternatively, log in to vevIT and choose
**Koppla Gamma-konto** in the profile popup. A Gamma account already connected
to another vevIT account cannot be linked or merged.

Start the app from the repository root:
```sh 
npm run dev
```
This starts the local database (and waits until it is healthy), then runs the
backend and frontend in development mode. The frontend is available at
http://localhost:3000 and the API at http://localhost:3001.

Stop the database when you are finished; its data is preserved in a Docker
volume:
```sh
npm run db:down
```

To run the backend or frontend separately, first start the database with
`npm run db:up`, then use:
```sh
npm run server
npm run client
```

Useful checks:
```sh
npm test
npm run build
```
`npm test` runs both the backend and frontend suites once.

The SonarQube workflow scans pushes to `main` for the `vevit` project. Configure
the GitHub secrets `SONAR_TOKEN` and `SONAR_HOST_URL`; the SonarQube server must
be reachable from GitHub-hosted runners.

### Achievements

Open your profile in the top-right corner and select **Mina prestationer**.
Match milestones count vevs whose date has passed, whether or not a winner
was recorded. Achievements are checked when you view them and when a vev is
created or updated; earned achievements remain even if a result changes.
Achievement definitions are installed by the database migrations.
The challenger milestone is awarded after 100 completed vevs; awards already
earned under the previous 50-vev threshold are retained.

For local development, manually award one achievement or the entire catalog
to an existing username:
```sh
npm run achievement:award -- "Alva" WIN_1_VEV
npm run achievement:award-all -- "Alva"
```
These commands require `NODE_ENV=development` and a local database. They
award achievements regardless of vev history, skip awards already earned,
and keep the awards permanently, just like normal awards. They modify the
configured database, so never use them against production data.

To customize icons, add image files to `client/src/assets/achievement-icons/`
named after the achievement key, for example `WIN_1_VEV.png` or
`CHALLANGE_1_OPPONENT.svg` (the spelling matches the existing key). Supported
formats are SVG, PNG, WebP, JPG, and JPEG; if several exist for the same key,
they are chosen in that order. Remove an existing icon if you want to replace it
with a file of a lower-priority format.
The [achievement migration](server/prisma/migrations/20261205122540_achievements/migration.sql)
lists the keys, except that `CHALLANGE_50_OPPONENTS` was renamed to
`CHALLANGE_100_OPPONENTS`. Rebuild the frontend to include new icons.
Missing or unreadable icons use `fallback.svg`.

Run `npx prisma migrate deploy` from `server/` after updating. The achievement
integrity migration removes duplicate awards while retaining the earliest one;
back up existing databases before applying migrations.

### Existing databases and password migration

Back up the database and stop the application before upgrading. Existing
passwords were stored in plaintext; the upgraded application accepts only
hashed passwords. Do not start it until the following steps are complete.

1. Compare the existing schema with the initial migration in
   `server/prisma/migrations/20261205122538_init/migration.sql`. If it differs,
   reconcile the differences before continuing; marking an incompatible
   database as baselined will not change its schema.
2. From `server/`, run the following against the existing database:
   ```sh
   npx prisma migrate resolve --applied 20261205122538_init
   npx prisma migrate deploy
   npm run prisma:generate --prefix ..
   npm run migrate:passwords
   ```
   If Prisma reports that the initial migration is already applied, omit the
   `migrate resolve` command. The password migration is transactional and can
   be rerun safely. It refuses passwords over 72 UTF-8 bytes because bcrypt
   would truncate them. If this happens, have an administrator securely set
   those users' database passwords to temporary values of at most 72 bytes
   while the application is stopped, then rerun the migration. The affected
   users should change their temporary passwords after signing in.
3. Restart the application and verify a password login and a Gamma login.
   Rotate `JWT_SECRET` if it was previously shared or used with the example
   value; doing so signs out existing sessions.

### Production

Copy `.env.production.example` to a secure location, fill in the values, and
provide it to Compose with `--env-file`. The password in `DATABASE_URL` must
match `POSTGRES_PASSWORD` and be URL-encoded if it contains special
characters. Keep the file out of version control.

```sh
docker compose --env-file /path/to/production.env up -d --build
```

The backend applies committed migrations before starting. Configure HTTPS at
your reverse proxy: production OAuth cookies require HTTPS. The public
`FRONTEND_URL` and `GAMMA_REDIRECT_URI` must use the same hostname. For an
existing production database, baseline it and migrate passwords as described
above before allowing traffic. After backing up the database, stopping the
application, and comparing the existing schema as described above, use:

```sh
docker compose --env-file /path/to/production.env up -d db
docker compose --env-file /path/to/production.env build backend
docker compose --env-file /path/to/production.env run --rm --no-deps backend npx prisma migrate resolve --applied 20261205122538_init
docker compose --env-file /path/to/production.env run --rm --no-deps backend npx prisma migrate deploy
docker compose --env-file /path/to/production.env run --rm --no-deps backend npm run migrate:passwords
```

Omit `migrate resolve` if the initial migration is already applied.

The image publishing workflow builds amd64 and arm64 images on separate native
GitHub runners, caches build layers per image and architecture, and publishes
the combined `latest` and commit-SHA tags after both platform builds succeed.


# Contribute
Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would make this better, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/myCoolFeature`)
3. Commit your Changes (`git commit -m 'Add a very cool feature!'`)
4. Push to the Branch (`git push origin feature/myCoolFeature`)
5. Open a Pull Request


# Acknowledgements
<!-- ![Gustav 'Goose' Asplund][goose-shield]
![Oscar 'Space' Eriksson][space-shield]
![Oscar 'Saxen' Palm][saxen-shield]
![Hanna 'Neinei' Adenholm][neinei-shield] -->

Without the help of a lot of wonderful people, this project would not have been possible! Therefore, there are a few people I would like to acknowledge for their help and support along the way.

First of all, a huge thanks to <a href="https://github.com/GAsplund">Gustav 'Goose' Asplund</a> and <a href="https://github.com/Oscariremma">Oscar 'Space' Eriksson</a> for their enormous help and, not to mention, their encouragement to make this a real website.

Next, I would like to thank <a href="https://github.com/x183">Oscar 'Saxen' Palm</a> for a huge amount of time spent helping me learn, debug, and deploy this and various other pet projects of mine.

A big thanks also goes out to my wonderful girlfriend <a href="https://github.com/Adenholm">Hanna 'Neinei' Adenholm</a> for her guidance on the design of the site, as well as supporting me along the way.

Finally, a big thanks to all the people who encouraged and helped me along the way, always keeping me motivated to finish this project!🩵

<img src="./images/goose.svg" style="height:50px"/>

<img src="./images/space.svg" style="height:50px"/>

<img src="./images/saxen.svg" style="height:50px"/>

<img src="./images/neinei.svg" style="height:50px"/>



# Authors

<p align="center">
  <img src="https://github.com/erikpersson0884.png?size=100" alt="Erik Persson" width="100" height="100" />
  <br />
  <strong><a href="https://github.com/erikpersson0884">Erik Persson</a></strong><br />
  Creator &amp; Maintainer
</p>


<!--  CONFIG FOR README.md   -->

<!-- Repo info Shields -->
[last-commit-shield]: https://img.shields.io/github/last-commit/erikpersson0884/vevit-v4.svg?style=for-the-badge
[last-commit-url]: https://github.com/erikpersson0884/vevit-v4/commits/main
[repo-size-shield]: https://img.shields.io/github/repo-size/erikpersson0884/vevit-v4?style=for-the-badge
[repo-size-url]: https://github.com/erikpersson0884/vevit-v4
[author-shield]: https://img.shields.io/badge/Author-Erik%20Persson-blue?style=for-the-badge
[author-url]: https://github.com/erikpersson0884
[stars-shield]: https://img.shields.io/github/stars/erikpersson0884/vevit-v4?style=for-the-badge
[stars-url]: https://github.com/erikpersson0884/vevit-v4/stargazers
[build-shield]: https://img.shields.io/github/actions/workflow/status/erikpersson0884/vevit-v4/.github/workflows/tests.yml?branch=main&style=for-the-badge
[build-url]: https://github.com/erikpersson0884/vevit-v4/actions


<!-- Frameworks & Languages Shields -->
[vite-shield]: https://img.shields.io/badge/Vite-646CFF?logo=Vite&logoColor=white&style=for-the-badge
[react-shield]: https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=white&style=for-the-badge
[next-shield]: https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white&style=for-the-badge
[vitest-shield]: https://img.shields.io/badge/Vitest-3E7CFF?logo=vitest&logoColor=white&style=for-the-badge
[prisma-shield]: https://img.shields.io/badge/Prisma-3178C6?logo=prisma&logoColor=white&style=for-the-badge
[docker-shield]: https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white&style=for-the-badge
[typescript-shield]: https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white&style=for-the-badge
[express-shield]: https://img.shields.io/badge/Express.js-000000?logo=express&logoColor=white&style=for-the-badge


<!-- Contributors shields -->
[goose-shield]: https://img.shields.io/badge/Gustav%20'Goose'%20Asplund-000000?logo=github&logoColor=white&style=for-the-badge
[space-shield]: https://img.shields.io/badge/Oscar%20'Space'%20Eriksson-000000?logo=github&logoColor=white&style=for-the-badge
[saxen-shield]: https://img.shields.io/badge/Oscar%20'Saxen'%20Palm-000000?logo=github&logoColor=white&style=for-the-badge
[neinei-shield]: https://img.shields.io/badge/Hanna%20'Neinei'%20Adenholm-000000?logo=github&logoColor=white&style=for-the-badge




<!-- SADLY README.md dont suport this, so i use images instead

<ul class="acknowledgements-list">
  <li class="acknowledgement-item">
    <img src="https://github.com/GAsplund.png" alt="Gustav 'Goose' Asplund">
    <a href="https://github.com/GAsplund">Gustav "Goose" Asplund</a>
  </li>
  <li class="acknowledgement-item">
    <img src="https://github.com/Oscariremma.png" alt="Oscar 'Space' Eriksson">
    <a href="https://github.com/Oscariremma">Oscar "Space" Eriksson</a>
  </li>
  <li class="acknowledgement-item">
    <img src="https://github.com/x183.png" alt="Oscar 'Saxen' Palm">
    <a href="https://github.com/x183">Oscar "Saxen" Palm</a>
  </li>
  <li class="acknowledgement-item">
    <img src="https://github.com/Adenholm.png" alt="Hanna 'Neinei' Adenholm">
    <a href="https://github.com/Adenholm">Hanna "Neinei" Adenholm</a>
  </li>
</ul>


<style>
  .acknowledgements-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .acknowledgement-item {
    display: flex;
    align-items: center;
    margin-bottom: 1rem;
  }

  .acknowledgement-item img {
    width: 50px;
    height: 50px;
    border-radius: 50%;
    margin-right: 1rem;
    object-fit: cover;
  }

  .acknowledgement-item a {
    text-decoration: none;
    font-weight: bold;
    color: #c4c4c4ff;
  }
</style>
-->
