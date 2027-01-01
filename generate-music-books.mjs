import fs from "node:fs";
import path from "node:path";

function parseCsv(csvText) {
  // Basic CSV parser that handles quoted fields and commas inside quotes.
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const c = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (c === '"' && next === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n") {
        row.push(field);
        field = "";
        // Ignore empty trailing line
        if (!(row.length === 1 && row[0].trim() === "")) rows.push(row);
        row = [];
      } else if (c === "\r") {
        // skip
      } else {
        field += c;
      }
    }
  }

  // last field/row
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function rowsToObjects(rows) {
  const header = rows[0].map((h) => h.trim());
  const objects = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.every((v) => String(v ?? "").trim() === "")) continue;
    const obj = {};
    for (let j = 0; j < header.length; j++) {
      obj[header[j]] = (r[j] ?? "").trim();
    }
    objects.push(obj);
  }
  return objects;
}

function jsString(s) {
  // safe JSON string literal
  return JSON.stringify(s ?? "");
}

function numOrNull(s) {
  const n = Number(String(s).trim());
  return Number.isFinite(n) ? n : null;
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function normalizeIsbn(raw) {
  // Allow user to type ISBN-10 or ISBN-13 with hyphens/spaces.
  // Open Library cover endpoint expects digits (and X for ISBN-10).
  const s = String(raw ?? "").trim();
  if (!s) return "";
  return s.replace(/[\s-]/g, "");
}

function artistSortKey(artist) {
  // "The Avalanches" sorts under A, like a record store.
  return artist.replace(/^the\s+/i, "");
}

function writeYearFile(outDir, year, playlistUrl, ranked, albums, booksFiction, booksNonfiction) {
  const lines = [];
  lines.push(`export const year = ${year};`);
  lines.push("");
  lines.push(`export const spotifyPlaylistUrl = ${jsString(playlistUrl || "https://open.spotify.com/")};`);
  lines.push("");
  if (!ranked) {
    lines.push("export const ranked = false;");
    lines.push("");
  }
  lines.push("export const albums = [");
  for (const a of albums) {
    lines.push(
      `  { title: ${jsString(a.title)}, artist: ${jsString(a.artist)}, url: ${jsString(a.spotify_url)} },`
    );
  }
  lines.push("];");
  lines.push("");
  lines.push("export const books = {");
  lines.push("  fiction: [");
  for (const b of booksFiction) {
    // Only include isbn field if present (keeps output clean)
    if (b.isbn) {
      lines.push(
        `    { title: ${jsString(b.title)}, author: ${jsString(b.author)}, url: ${jsString(b.goodreads_url)}, isbn: ${jsString(b.isbn)} },`
      );
    } else {
      lines.push(
        `    { title: ${jsString(b.title)}, author: ${jsString(b.author)}, url: ${jsString(b.goodreads_url)} },`
      );
    }
  }
  lines.push("  ],");
  lines.push("  nonfiction: [");
  for (const b of booksNonfiction) {
    if (b.isbn) {
      lines.push(
        `    { title: ${jsString(b.title)}, author: ${jsString(b.author)}, url: ${jsString(b.goodreads_url)}, isbn: ${jsString(b.isbn)} },`
      );
    } else {
      lines.push(
        `    { title: ${jsString(b.title)}, author: ${jsString(b.author)}, url: ${jsString(b.goodreads_url)} },`
      );
    }
  }
  lines.push("  ],");
  lines.push("};");
  lines.push("");

  const outPath = path.join(outDir, `${year}.js`);
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(`Wrote ${outPath}`);
}

function main() {
  const projectRoot = process.cwd();
  const contentDir = path.join(projectRoot, "content");
  const outDir = path.join(projectRoot, "src", "data", "music-books");

  const albumsCsvPath = path.join(contentDir, "Albums.csv");
  const booksCsvPath = path.join(contentDir, "Books.csv");
  const playlistsCsvPath = path.join(contentDir, "Playlists.csv");

  for (const p of [albumsCsvPath, booksCsvPath, playlistsCsvPath]) {
    if (!fs.existsSync(p)) {
      console.error(`Missing required file: ${p}`);
      process.exit(1);
    }
  }

  const albumsRows = parseCsv(fs.readFileSync(albumsCsvPath, "utf8"));
  const booksRows = parseCsv(fs.readFileSync(booksCsvPath, "utf8"));
  const playlistsRows = parseCsv(fs.readFileSync(playlistsCsvPath, "utf8"));

  const albums = rowsToObjects(albumsRows);
  const books = rowsToObjects(booksRows);
  const playlists = rowsToObjects(playlistsRows);

  // Build playlist map: year -> url
  const playlistByYear = new Map();
  for (const p of playlists) {
    const y = numOrNull(p.year);
    if (!y) continue;
    playlistByYear.set(y, p.spotify_playlist_url || "");
  }

  // Determine years present (from albums or books or playlists)
  const years = new Set();
  for (const a of albums) {
    const y = numOrNull(a.year);
    if (y) years.add(y);
  }
  for (const b of books) {
    const y = numOrNull(b.year);
    if (y) years.add(y);
  }
  for (const y of playlistByYear.keys()) years.add(y);

  const sortedYears = [...years].sort((a, b) => a - b);

  ensureDir(outDir);

  for (const y of sortedYears) {
    const albumRows = albums.filter((a) => numOrNull(a.year) === y);

    // Leave the rank column blank for a whole year to publish it unranked:
    // no numbers on the page, and albums listed alphabetically by artist.
    const ranked = albumRows.length === 0 || albumRows.some((a) => a.rank);

    const yearAlbums = albumRows
      .sort((a, b) =>
        ranked
          ? (numOrNull(a.rank) ?? 9999) - (numOrNull(b.rank) ?? 9999)
          : artistSortKey(a.artist).localeCompare(artistSortKey(b.artist))
      )
      .map((a) => ({
        title: a.title,
        artist: a.artist,
        spotify_url: a.spotify_url,
      }))
      .filter((a) => a.title && a.artist && a.spotify_url);

    const yearBooks = books
      .filter((b) => numOrNull(b.year) === y)
      .map((b) => ({
        category: (b.category || "").toLowerCase(),
        title: b.title,
        author: b.author,
        goodreads_url: b.goodreads_url,
        isbn: normalizeIsbn(b.isbn || b.ISBN || ""),
      }))
      .filter((b) => b.title && b.author && b.goodreads_url);

    const fiction = yearBooks.filter((b) => b.category === "fiction");
    const nonfiction = yearBooks.filter((b) => b.category === "nonfiction");

    const playlistUrl = playlistByYear.get(y) || "";

    writeYearFile(outDir, y, playlistUrl, ranked, yearAlbums, fiction, nonfiction);
  }

  console.log("Done.");
}

main();
