# dev — local development container

One container with everything needed to work on this repo: Node 20, Python +
ruff, PocketBase, git, `gh`, and [Claude Code](https://code.claude.com/docs).
Your checkout is bind-mounted at `/workspace/mono`, so edit with your usual
editor on the host and run things inside. It is never deployed.

The host needs only Docker with Compose 2.24+.

## Start

From the repo root:

```bash
docker compose -f dev/compose.yaml up -d --build
```

```bash
docker compose -f dev/compose.yaml exec dev bash
```

Then, inside the container:

```bash
mono setup    # first time: installs dependencies, builds bluestar
```

```bash
claude        # first time: open the printed URL and paste the code back
```

Stop it with `docker compose -f dev/compose.yaml down`. **Adding `-v` deletes the
`state` volume**: your logins and all local PocketBase data.

## Commands

| Command             | What it does                                                          |
| ------------------- | --------------------------------------------------------------------- |
| `mono setup`        | Install dependencies and build bluestar; skips what is up to date     |
| `mono dev [app...]` | PocketBase plus the named apps (default all), with hot reload         |
| `mono pb [args...]` | PocketBase alone, or its CLI: `mono pb superuser upsert <email> <pw>` |
| `mono storybook`    | bluestar workbench                                                    |
| `mono check`        | eslint, prettier, `deploy.yml` validation, ruff                       |

| URL                                        | What                                                              |
| ------------------------------------------ | ----------------------------------------------------------------- |
| `http://localhost:5173` and up (to `5182`) | Apps, one port each in alphabetical order; `mono dev` prints them |
| `http://localhost:8080/_/`                 | PocketBase admin UI                                               |
| `http://localhost:6006`                    | Storybook                                                         |

Ports are published on the host's loopback interface only.

## First sign-in

Apps use the container's own empty PocketBase, not production. To get an account:

1. `mono pb superuser upsert you@example.com 'a-password'`
2. Run `mono dev` and sign in to the admin UI with it.
3. Collections → `users` → New record. Turn on `is_admin` to get into every app
   without adding grants.

PocketBase writes a migration into `apps/pocketbase/pb_migrations/` when you
change a collection in the admin UI. Commit it or delete it.

## GitHub access

The container doesn't see your host's git config or SSH keys. Set it up once:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
gh auth login --git-protocol https
```

If `origin` is an SSH URL, push from the host, or have git use HTTPS in here:

```bash
git config --global url."https://github.com/".insteadOf "git@github.com:"
```

## Good to know

- **Options** go in `dev/.env`; copy `dev/.env.example`. On Linux, set `DEV_UID`
  and `DEV_GID` if yours aren't 1000.
- **`node_modules` is shared with the host.** The container installs Linux
  binaries, so on macOS run npm only in the container. `mono setup` replaces an
  install made elsewhere.
- **After changing bluestar**, run `npm --prefix packages/bluestar run build`.
- **Claude can edit everything in this checkout** and use any login you set up
  here, but it sees no other host files and has no Docker access. Build
  production images from the host.
- **To update Claude Code**, rebuild with `docker compose -f dev/compose.yaml build --no-cache`,
  then `up -d` again.
