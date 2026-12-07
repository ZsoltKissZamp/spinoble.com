# spinoble.com

The spinoble.com website: a 3D entrance hall ("Előszoba") with three ways out: the garage door
(→ fussball.spinoble.com), the attic ladder (→ `/padlas`, under construction) and the bookshelf
(information panel). Vite + TypeScript + Three.js, no framework. Plan: [PLAN.md](PLAN.md).

## Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev server | `npm run dev` |
| Tests (Vitest) | `npm test` |
| Type check + production build → `build/` | `npm run build` |
| Serve the build locally | `npm run preview` |

## Deploy

Every push to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests,
build, then force-pushes the contents of `build/` to the **`deploy`** branch. Plesk (spinoble.com →
Git) pulls that branch into `httpdocs`. Static site, no Node.js app on the server.
`public/.htaccess` sends unknown paths (such as `/padlas`) to `index.html`.
