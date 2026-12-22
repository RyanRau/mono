# dev — VS Code dev container

A disposable development machine in Docker: a fresh clone of `main`, Node 20,
Python + ruff, PocketBase, `gh`, and [Claude Code](https://code.claude.com/docs)
(CLI and VS Code extension). It is never deployed. VS Code reads the config from
`.devcontainer/devcontainer.json`; the image and the `mono` command live here.

## One-time setup on your machine

1. Install Docker Desktop, VS Code, and the **Dev Containers** extension
   (`ms-vscode-remote.remote-containers`).
2. Make sure git works on your machine: `user.name` and `user.email` are set, and
   you can push to GitHub over HTTPS with a credential helper, or over SSH with
   your key added to the agent (`ssh-add`).

You don't need to clone the repo.

## Start a new dev machine

[**Open mono in a dev container**](https://vscode.dev/redirect?url=vscode://ms-vscode-remote.remote-containers/cloneInVolume?url=https://github.com/RyanRau/mono)

Or, in VS Code: Cmd+Shift+P → **Dev Containers: Clone Repository in Container
Volume…** → `https://github.com/RyanRau/mono`. For SSH, enter
`git@github.com:RyanRau/mono.git` instead.

VS Code clones the latest `main` into a Docker volume, builds the image, and runs
`mono setup`. The first build takes a few minutes; later ones reuse it.

To return to an existing machine, use File → Open Recent, or the Remote Explorer
sidebar. That picks up where you left off; it doesn't pull `main`.

## Work and commit

1. Create a branch: click the branch name in the bottom-left corner.
2. Use Claude from its VS Code panel, or run `claude` in the terminal. Run
   `mono dev` to see the apps.
3. Commit and push from the Source Control panel, then open a pull request.

**Push before you delete a machine.** Its files exist only in its Docker volume.
Delete old ones from the Remote Explorer sidebar.

## Logins

- **Git**: VS Code copies your `.gitconfig` in and passes through your credential
  helper or SSH agent. Nothing to do in the container.
- **Claude**: log in once, in the first container. The login is kept in the
  `mono-dev-state` volume, which every later container shares. It can't be
  copied from macOS, where Claude Code keeps it in the Keychain.
- **`gh`** (optional, for pull requests from the terminal or Claude): run
  `gh auth login` once. It is kept in the same volume.

## Commands

Run these in the VS Code terminal:

| Command             | What it does                                                          |
| ------------------- | --------------------------------------------------------------------- |
| `mono setup`        | Install dependencies and build bluestar; skips what is up to date     |
| `mono dev [app...]` | PocketBase plus the named apps (default all), with hot reload         |
| `mono pb [args...]` | PocketBase alone, or its CLI: `mono pb superuser upsert <email> <pw>` |
| `mono storybook`    | bluestar workbench                                                    |
| `mono check`        | eslint, prettier, `deploy.yml` validation, ruff                       |

VS Code forwards the ports: apps from `http://localhost:5173` up (`mono dev`
prints each URL), PocketBase admin at `http://localhost:8080/_/`, Storybook at
`http://localhost:6006`. Run `mono dev` in one machine at a time, since the apps
expect PocketBase on exactly port 8080.

## Signing in to the apps

Each machine has its own empty PocketBase, not production's. To get an account:

1. `mono pb superuser upsert you@example.com 'a-password'`
2. Run `mono dev` and sign in to the admin UI with it.
3. Collections → `users` → New record. Turn on `is_admin` to get into every app
   without adding grants.

PocketBase writes a migration into `apps/pocketbase/pb_migrations/` when you
change a collection in the admin UI. Commit it or delete it.

## Good to know

- **After changing bluestar**, run `npm --prefix packages/bluestar run build`.
- **Claude can use whatever the container can**, including your git access while
  VS Code is connected. It can't see your machine's files or Docker.
- **To update Claude Code**, run **Dev Containers: Rebuild Container Without
  Cache**. Your code and logins are kept.
