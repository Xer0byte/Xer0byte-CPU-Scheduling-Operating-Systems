# Xer0byte

CPU scheduling and performance simulator. Eight scheduling algorithms, real
execution timelines, and every metric computed from the schedule that was
actually produced.

Designed and developed by **Ghaznain Ahmad**.

Live site: **https://xer0bytecpuscheduling.netlify.app/**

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

## Publish this folder to GitHub

Repository name to use: **xer0bytecpuscheduling**

1. On GitHub choose **New repository**.
2. Name it exactly `xer0bytecpuscheduling`, keep it public, and do **not** add a
   README, a licence or a gitignore (this folder already has them).
3. If you have the GitHub command line tool installed, run:

   ```
   git init
   git add .
   git commit -m "Xer0byte: CPU scheduling and performance simulator"
   git branch -M main
   git remote add origin https://github.com/<your-username>/xer0bytecpuscheduling.git
   git push -u origin main
   ```

   Without the command line tool, use **Add file > Upload files** on the empty
   repository page and drag in everything **except** the `node_modules`,
   `dist` and `.git` folders.

`node_modules`, the build output and any local environment files are excluded by
`.gitignore`, so the repository stays small and clean.

Once it is pushed, the repository address is:

```
https://github.com/<your-username>/xer0bytecpuscheduling
```

and the site it publishes is:

```
https://xer0bytecpuscheduling.netlify.app/
```

## Deploy to Netlify

This folder already contains everything Netlify needs.

| File | Purpose |
| --- | --- |
| `netlify.toml` | Build command `npm run build`, publish directory `dist`, Node 20, single-page-app redirect, security headers, cache rules |
| `public/_redirects` | Fallback so deep links such as `/processes` or `/gantt` open the right screen after a refresh |
| `.nvmrc` | Pins the Node version |
| `.gitignore` | Keeps dependencies and build output out of version control |

Steps:

1. In Netlify choose **Add new site**, then **Import an existing project**.
2. Connect the GitHub repository created above.
3. Confirm build command `npm run build` and publish directory `dist`.
4. Deploy.

The site keeps the address `https://xer0bytecpuscheduling.netlify.app/`, and any
future push to `main` on GitHub publishes a new version automatically.
