# Caribbean

Caribbean is a Windows app for watching and organizing the films on your hard drive. It includes rotating recommendations from your library, filters and grouping, and Git backup across laptops.

[Download for Windows](https://github.com/aryanxxvii/carribean-desktop/releases/latest) · [Browse all releases](https://github.com/aryanxxvii/carribean-desktop/releases)

> The Windows installer is currently unsigned. Windows may show a SmartScreen warning on first launch. Check that the publisher is unknown, then choose **More info → Run anyway** to continue.

## Screenshots

### Your library

Filter by genre, runtime, and watch status. Sort and group the collection, browse shelves such as Unwatched Picks and Top Rated, and open film details or play a local file.

![Caribbean library with filters, featured film, and poster shelves](docs/screenshots/library.png)

### List view

See runtimes, directors, genres, and IMDb ratings alongside playback and watched controls. Group results by director, genre, decade, or runtime.

![Caribbean library in compact list view](docs/screenshots/list.png)

### Film details

View the poster, synopsis, cast, and metadata, then play the movie, save it, mark it watched, or edit its details.

![Caribbean film detail panel](docs/screenshots/film-details.png)

## Install on Windows

1. Download the Windows setup executable from the [latest release](https://github.com/aryanxxvii/carribean-desktop/releases/latest).
2. Open the downloaded installer. Choose an install folder if you want to change the default, then finish setup.
3. Launch **Caribbean Desktop** from the Start menu or its desktop shortcut.
4. Open **Settings → Library → Browse**, choose the folder containing your movies, and save. Caribbean scans that folder and its subfolders.

Use names like `Movie Title (Year).mkv`. Add an OMDb key in **Settings → Metadata** and click **Sync library** to fetch film details and posters. Sync also looks for TMDB landscape artwork across the drive library and saves its links locally for Featured. With FFprobe available on PATH, sync reads and caches the file’s resolution, encoded aspect ratio, HDR formats, and audio tracks.

Your video files stay where they are. Caribbean stores its catalog and settings in your Windows user profile.

### Import an existing Caribbean library

On first launch, Caribbean looks for data from the previous desktop app. You can also open **Settings → Library → Import from the original app** and choose its `backend` or `theatre-data` folder. Export and import of a JSON library snapshot are available in the same settings area.

## Back up and sync between laptops

Caribbean can save your film metadata and watched status to a private Git repository. Video files, drive paths, and credentials stay on your laptop.

### Set up Git sync

1. Install [Git for Windows](https://git-scm.com/download/win), including Git Credential Manager.
2. Create a private GitHub repository for the backup, or choose another Git remote that accepts HTTPS.
3. In Caribbean, open **Settings → Git sync** and enter the repository HTTPS URL, your Git author name and email, and the backup branch. The default branch name is `carribean-library`.
4. Choose **Sign in to Git** and finish authentication in Git Credential Manager.
5. Choose **Sync now**. Enable **Sync with Git on startup** to sync automatically when Caribbean launches. The toolbar sync control refreshes your movie folder and syncs the configured backup.

### Restore on another laptop

Install Caribbean, enter the same repository URL and branch in **Settings → Git sync**, sign in, and sync. Then choose that laptop’s movie folder in **Settings → Library**. This restores film metadata and watched status, then reconnects playback to files on the new drive.

## What Caribbean includes

- A local movie catalog with automatic scans, removable-drive status, and playback in your default Windows video player.
- Poster shelves, poster-grid and list views, film search, genre/runtime/watch-status filters, sorting, and grouping.
- Watched history, film details, and OMDb lookup in the metadata editor.
- Git backup and restore across devices, plus JSON export and import.

## Full-screen prints

Select **Caribbean** beside **Search films** to browse the whole collection as full-screen prints. Scroll, swipe, or use the arrow keys to change films. The eye picks a random film, and the counter opens a reel of titles. Select a print to see the credits and, in the desktop app, play the film.

Choose **Library** or press **Esc** from a print to return to your previous view. Caribbean remembers your mode on this device. The prints open with three films drawn at random each local day, followed by the rest of the collection in alphabetical order.

## Run from source

Requirements: Windows, Node.js, and npm.

```powershell
git clone https://github.com/aryanxxvii/carribean-desktop.git
cd carribean-desktop
npm ci
npm run dev
```

Open the localhost URL printed by Vite (the default is `http://127.0.0.1:4317/`). Source changes reload in the browser. To run the Electron desktop shell, use `npm run desktop`. To build a Windows installer, use `npm run dist:win`. Run the test suite with `npm test`.

## Read-only website

Run `npm run build:web` and publish the contents of `dist-web/` on a static host. Run `npm run preview:web` to preview that build at `http://127.0.0.1:4318/`.

The web build reads the [published library JSON](https://raw.githubusercontent.com/aryanxxvii/carribean-library/refs/heads/carribean-library/carribean-library.json) directly in the browser on each page load. It requires no backend, credentials, or environment variables. It includes search, filters, layouts, film details, file specifications, and saved watched status. Anyone who can open the public JSON can view the library data.

## Credits

Caribbean’s original library data and poster cache come from the [original Caribbean project](https://github.com/aryanxxvii/carribean). Its regional collections and their posters come from [Afterlight](https://afterlight-watchlist.aryanwdn.chatgpt.site/). Spotlight artwork sources are listed below.

[Arrival](https://www.moma.org/calendar/events/2555) · [White Sun](https://trigon-film.org/en/films/white-sun/) · [A Road to a Village](https://www.biff.kr/eng/html/archive/arc_history_view.asp?kind=history&m_idx=68649&pyear=2023) · [Kagbeni](https://www.thefilmnepal.com/movie/kagbeni) · [Pashupati Prasad](https://www.youtube.com/watch?v=CIMUupnpo5Y)

The bundled fonts [Geist](https://vercel.com/font), Anton, Bodoni Moda, and Unbounded are available under the SIL Open Font License. Each license is included in `public/fonts/`.

The format badges identify media tracks and edition tags. Assets come from [Dolby’s logo collection](https://commons.wikimedia.org/wiki/Category:Dolby_logos), the [DTS website](https://dts.com/), and the [IMAX wordmark](https://commons.wikimedia.org/wiki/File:IMAX.svg).

The [transparent DTS:X wordmark](https://seeklogo.com/vector-logo/377202/dtsx) is sourced from Seeklogo. The [DTS-HD Master Audio wordmark](https://commons.wikimedia.org/wiki/File:DTS-HD-MA.svg) is by DTS, Inc., with SVG extraction by Locke Cole.
