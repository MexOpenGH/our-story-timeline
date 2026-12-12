# Our Story Timeline

A React and Vite project for the interactive relationship timeline. The original page styling, editor, photo/video handling, export, and browser persistence are retained while the page is split into components and source modules.

## Requirements

- Node.js 18 or newer
- npm

## Local development

```sh
npm install
npm run dev
```

Vite prints the local URL after it starts. To create and preview a production build:

```sh
npm run build
npm run preview
```

The production files are written to `dist/`.

The Windows `start-server.bat` launcher uses Vite when Node.js is available. If Node.js is not installed, it can serve an existing `dist/` build instead. On a fresh checkout, install Node.js and build the project before using that fallback.

## Deployment

### Vercel or Netlify

- Build command: `npm run build`
- Output directory: `dist`

### GitHub Pages

The Vite `base: './'` setting makes generated asset paths relative, including when the site is hosted under a repository subpath. Configure the GitHub Pages workflow to run `npm ci`, `npm run build`, and publish `dist/`.

## Project layout

- `src/components/` contains the React page sections.
- `src/components/markup/` contains the original section markup, split by page area.
- `src/legacy/timeline.js` retains the established timeline interactions while exposing them to the React-mounted page.
- `src/utils/historyStore.js` stores the previous timeline state in IndexedDB before each saved update.
- `src/index.css` contains Tailwind directives and the page's global styles.
- `public/legacy-template.html` is the standalone template used by the download/export action.

Timeline settings are saved in this browser's local storage. Previous versions and uploaded videos are stored in IndexedDB for the same site origin; browser storage is not synchronized between devices.

No API keys were found in the original page. Google Maps links use the public search URL and do not require a key, so an `.env.example` file is not needed.
