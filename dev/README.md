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
3. Start the router, which gives the apps their addresses. In a terminal on your
   machine:

   ```bash
   docker run -d --name mono-router --restart unless-stopped \
     -p 127.0.0.1:80:80 -v mono-dev-router:/router \
     node:20-alpine node /router/router.mjs
   ```

   It restarts itself until your first dev container gives it its code, and from
   then on starts with Docker.

You don't need to clone the repo.

## Start a new dev machine

[![Open in Dev Container](https://img.shields.io/static/v1?label=Dev%20Container&message=Open&color=blue)](https://vscode.dev/redirect?url=vscode://ms-vscode-remote.remote-containers/cloneInVolume?url=https://github.com/RyanRau/mono)

Or, in VS Code: Cmd+Shift+P → **Dev Containers: Clone Repository in Container
Volume…** → `https://github.com/RyanRau/mono`. For SSH, enter
`git@github.com:RyanRau/mono.git` instead.

VS Code clones the latest `main` into a Docker volume, builds the image, and runs
`mono setup`. The first build takes a few minutes; later ones reuse it.

To return to an existing machine, use File → Open Recent, or the Remote Explorer
sidebar. That picks up where you left off; it doesn't pull `main`.

## Work and commit

Open Claude from its VS Code panel, or run `claude` in the terminal, and say what
you want. It reads the repo's `CLAUDE.md`, so it already knows how all this works:

- **A new app**: "Make a new app called Recipe Box that…" It scaffolds the app,
  which gets its own address next to the others.
- **An existing app**: "In stash, add…"
- **To see it**: "Give me the link." Edits appear as they are made.
- **To finish**: "Commit this and open a pull request." Merging to `main` deploys
  it.

Use one container per piece of work: each has its own files, branch, data and
addresses, so they don't affect each other.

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

## See the apps running

Ask Claude: "run the apps", or "give me the link to tony". It starts them in the
background with `mono up`, keeps them running, and replies with the link. Edits
show up by hot reload.

To do it yourself, run `mono up` in the VS Code terminal, or `mono dev` to keep it
in the foreground with live logs.

Each container gets a random name that no other container has, such as
`brave-otter`, and its apps have the same subdomains there as in production:

| What                 | URL                                   |
| -------------------- | ------------------------------------- |
| Everything running   | `http://localhost/`                   |
| ryanzrau             | `http://brave-otter.localhost`        |
| stash                | `http://stash.brave-otter.localhost`  |
| tony                 | `http://tony.brave-otter.localhost`   |
| bluestar (Storybook) | `http://ui.brave-otter.localhost`     |
| PocketBase admin     | `http://api.brave-otter.localhost/_/` |

**Sign in** to any of them except Storybook, which has no login, with
`dev@example.com` / `mono-dev-password`. `mono dev` creates that account, with
admin rights, in this container's own PocketBase, which starts empty and never
touches production. One sign-in covers all the apps in a container; other
containers have their own logins and data, so they can run side by side.

### If the addresses don't work

They come from a small router (`dev/router.mjs`) in a container of its own, started
in the [one-time setup](#one-time-setup-on-your-machine). It serves every dev
container and updates itself, and only your own machine can reach it. If you start
it while the apps are already running, run `mono down` and `mono up` to switch
them over.

- **Port 80 refused?** In Docker Desktop, turn on Settings → Advanced → Allow
  privileged port mapping. If another program is using the port, stop it.
- **Address not found?** Chrome, Edge and Firefox open `*.localhost` by
  themselves. Some Safari versions don't.
- **To type just `mono/`** for the list of what's running, add
  `127.0.0.1 mono` to `/etc/hosts` on your machine. Keep the slash, or the
  browser may search for it.

### Know which container a window is

VS Code shows the container's name at the start of the window title. If it's
missing, run `mono up`.

### Match a name to a Docker container

`mono urls` and `http://localhost/` show each container's Docker ID next to its
name. To name the containers in Docker the same way, as `mono-brave-otter`, run
this on your own machine. It covers every running dev container that has a name;
run it again after creating, rebuilding or renaming one:

```bash
for id in $(docker ps -q -f volume=mono-dev-router); do
  name=$(docker exec "$id" cat /pb_data/.mono-name 2>/dev/null) &&
    docker rename "$id" "mono-$name" 2>/dev/null
done
```

### Rename a container

`mono name api-rework` changes its addresses to `tony.api-rework.localhost` and so
on, after `mono down` and `mono up`. The name survives rebuilds.

### Without the router

`mono dev` prints `http://localhost:<port>` URLs instead: apps from 5173 up in
alphabetical order, Storybook on 6006, PocketBase on 8080. Run it in one container
at a time, since they would all want the same ports.

### What doesn't work locally

- Tony's **Chat and Playground** call the real LLM gateway, which doesn't accept
  local logins, and Tony may show it as offline. The rest of Tony works. To use
  your own gateway, start with `VITE_LLM_GATEWAY_URL=<url> mono dev`.
- **Invite links** from the admin page point at `ryanzrau.dev`.

## Commands

| Command             | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `mono setup`        | Install dependencies, build bluestar, fetch PocketBase; skips what's done |
| `mono dev [app...]` | PocketBase plus the named apps (default all, and Storybook)               |
| `mono urls`         | Show this container's name and the address of each app                    |
| `mono name [name]`  | Show or set this container's name                                         |
| `mono up [app...]`  | The same in the background, restarted if it crashes                       |
| `mono down`         | Stop what `mono up` started                                               |
| `mono logs`         | Recent output from `mono up`                                              |
| `mono pb [args...]` | PocketBase alone, or its CLI: `mono pb superuser upsert <email> <pw>`     |
| `mono storybook`    | bluestar workbench alone                                                  |
| `mono check`        | eslint, prettier, `deploy.yml` validation, ruff                           |

VS Code runs `mono setup` when it creates the container. After pulling changes,
`mono dev` installs anything new by itself.

## Good to know

- **After changing bluestar**, run `npm --prefix packages/bluestar run build` for
  the apps to see it. Storybook updates by itself.
- **PocketBase writes a migration** into `apps/pocketbase/pb_migrations/` when you
  change a collection in the admin UI. Commit it or delete it.
- **Claude can use whatever the container can**, including your git access while
  VS Code is connected. It can't see your machine's files or Docker.
- **To update Claude Code**, run **Dev Containers: Rebuild Container Without
  Cache**. Your code and logins are kept.
