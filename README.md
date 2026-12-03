# Xer0byte

CPU scheduling and performance simulator. Eight scheduling algorithms, real
execution timelines, and every metric computed from the schedule that was
actually produced.

Designed and developed by **Ghaznain Ahmad**.

## What it does

- Add, edit and clear processes (arrival time, burst time, priority, queue level)
- Run eight scheduling algorithms and see the real CPU timeline
- Inspect a Gantt chart with idle gaps and preemption slices
- Compare every algorithm on the same process set
- Read performance metrics derived from the timeline
- Save runs to history, switch between light and dark, tune tie-break rules

Everything runs in the browser. Saved simulations live in your browser's local
storage, so no account or server is required.

## Requirements

- Node.js 20 (see `.nvmrc`)
- npm

## Local development

```
npm install
npm run dev
```

Open the address printed in the terminal.

## Build and preview

```
npm run build
npm run preview
```

The production build is written to `dist`.

## Tests

```
npm test
```

## Deploy to GitHub

1. Create an empty repository on GitHub (no README, no licence).
2. In this folder run:

   ```
   git init
   git add .
   git commit -m "Xer0byte: CPU scheduling and performance simulator"
   git branch -M main
   git remote add origin <your-repository-url>
   git push -u origin main
   ```

`node_modules`, the build output and any local environment files are excluded,
so the repository stays small and clean.

## Deploy to Netlify

The repository already contains everything Netlify needs:

| File | Purpose |
| --- | --- |
| `netlify.toml` | Build command `npm run build`, publish directory `dist`, Node 20, single-page-app redirect, cache headers for hashed assets |
| `public/_redirects` | Fallback so deep links such as `/processes` or `/gantt` open the right screen after a refresh |
| `.nvmrc` | Pins the Node version |
| `.gitignore` | Keeps dependencies and build output out of version control |

Steps:

1. In Netlify choose **Add new site**, then **Import an existing project**.
2. Connect the GitHub repository created above.
3. Build command: `npm run build`. Publish directory: `dist`.
4. Deploy.

Any future push to `main` on GitHub publishes a new version automatically.
