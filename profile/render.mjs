
import fs from "node:fs/promises";
import path from "node:path";

const config = JSON.parse(
  await fs.readFile("profile/config.json", "utf8")
);

const output = "profile/cards";
await fs.mkdir(output, { recursive: true });

let data = null;

try {
  data = JSON.parse(
    await fs.readFile("profile/data/github.json", "utf8")
  );
} catch {
  console.log("Live GitHub data is pending workflow execution.");
}

const esc = value => String(value ?? "").replace(/[<>&"']/g, c => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;",
  '"': "&quot;", "'": "&apos;"
})[c]);

const themes = {
  light: {
    bg: "#FBF3EC", border: "#EAD3CC",
    text: "#1E0B0C", muted: "#7A5E5A",
    palette: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"]
  },
  dark: {
    bg: "#140A0B", border: "#2E1A1C",
    text: "#FBF3EC", muted: "#A98F8B",
    palette: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"]
  }
};

function svgCard(title, subtitle, body, theme, height = 280) {
  const c = themes[theme];

  return `<svg xmlns="http://www.w3.org/2000/svg"
    width="1280" height="${height}" viewBox="0 0 1280 ${height}">
    <title>${esc(title)}</title>
    <style>
      text { font-family: 'JetBrains Mono', 'Courier New', monospace; }
      .pixel { opacity:0; animation: build 12s ease-in-out infinite; }
      @keyframes build {
        0% {opacity:0; transform:scale(.4)}
        4% {opacity:1; transform:scale(1)}
        72% {opacity:1; transform:scale(1)}
        84% {opacity:0; transform:scale(.6)}
        100% {opacity:0}
      }
      @media (prefers-reduced-motion: reduce) {
        .pixel { animation:none; opacity:1; }
      }
    </style>
    <rect width="1280" height="${height}" rx="18"
      fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>
    <text x="35" y="55" fill="${c.text}" font-size="30"
      font-weight="bold">${esc(title)}</text>
    <text x="35" y="85" fill="${c.muted}" font-size="16">
      ${esc(subtitle)}</text>
    ${body}
  </svg>`;
}

function textLine(x, y, value, theme, size = 21) {
  return `<text x="${x}" y="${y}" fill="${themes[theme].text}"
    font-size="${size}">${esc(value)}</text>`;
}

function statsCard(theme) {
  const c = themes[theme];
  const stats = [
    ["COMMITS", data?.commits],
    ["PULL REQUESTS", data?.pullRequests],
    ["ISSUES", data?.issues],
    ["REPOSITORIES", data?.repositories],
    ["STARS", data?.stars],
    ["FOLLOWERS", data?.followers]
  ];

  const body = stats.map(([label, value], i) => {
    const x = 35 + (i % 3) * 410;
    const y = 130 + Math.floor(i / 3) * 85;
    const shown = Number.isFinite(value) ? value.toLocaleString() : "Pending";

    return `
      <rect x="${x}" y="${y - 28}" width="370" height="65"
        rx="10" fill="${c.border}" opacity=".5"/>
      ${textLine(x + 18, y, shown, theme, 25)}
      <text x="${x + 18}" y="${y + 23}" fill="${c.muted}"
        font-size="13">${label}</text>
    `;
  }).join("");

  return svgCard(
    "GITHUB STATS",
    data ? "Public GitHub activity · Current year contributions" :
      "Live GitHub data will appear after workflow runs",
    body, theme, 330
  );
}

function languagesCard(theme) {
  const c = themes[theme];
  const langs = data?.languages?.slice(0, 8) ?? [];

  const body = langs.length ? langs.map((lang, i) => {
    const y = 125 + i * 19;
    const width = Math.max(2, Math.min(900, lang.percentage * 9));

    return `
      <text x="35" y="${y}" fill="${c.text}" font-size="14">
        ${esc(lang.name)} · ${lang.percentage}%
      </text>
      <rect x="330" y="${y - 12}" width="850" height="10"
        rx="5" fill="${c.border}"/>
      <rect x="330" y="${y - 12}" width="${width}" height="10"
        rx="5" fill="${esc(lang.color || "#E1141A")}"/>
    `;
  }).join("") : textLine(
    35, 145, "Language data pending — run GitHub Actions to load it.", theme, 19
  );

  return svgCard(
    "TOP LANGUAGES",
    "Based on language bytes in your public, non-fork repositories",
    body, theme, 310
  );
}

function contributionCard(theme) {
  const c = themes[theme];
  const days = data?.contributionDays ?? [];
  const cell = 13;
  const gap = 5;
  const startX = 35;
  const startY = 125;

  const squares = days.length ? days.map((day, i) => {
    const week = Math.floor(i / 7);
    const row = i % 7;
    const count = day.contributionCount;
    const level = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4;
    const x = startX + week * (cell + gap);
    const y = startY + row * (cell + gap);

    return `<rect class="pixel" style="animation-delay:${(i * .008).toFixed(3)}s"
      x="${x}" y="${y}" width="${cell}" height="${cell}"
      rx="2" fill="${c.palette[level]}">
      <title>${day.date}: ${count} contributions</title>
    </rect>`;
  }).join("") : textLine(
    35, 150, "Contribution calendar pending — run GitHub Actions.", theme, 19
  );

  const total = data?.contributions;
  const summary = Number.isFinite(total)
    ? `${total.toLocaleString()} contributions this year`
    : "Your contribution activity will appear here";

  return svgCard("CONTRIBUTION GRAPH", summary, squares, theme, 260);
}

function projectsCard(theme) {
  const c = themes[theme];
  const projects = data?.projects ?? [];

  const body = projects.length ? projects.map((project, i) => {
    const x = 35 + (i % 2) * 600;
    const y = 130 + Math.floor(i / 2) * 85;

    return `
      <a href="${esc(project.url)}">
        <rect x="${x}" y="${y - 28}" width="550" height="68"
          rx="10" fill="${c.border}" opacity=".55"/>
        <text x="${x + 16}" y="${y}" fill="${c.text}"
          font-size="19" font-weight="bold">${esc(project.name)}</text>
        <text x="${x + 16}" y="${y + 23}" fill="${c.muted}"
          font-size="13">${esc(project.language)} · ★ ${project.stars}</text>
      </a>
    `;
  }).join("") : textLine(
    35, 145, "Projects will appear after live GitHub data is fetched.", theme, 19
  );

  return svgCard(
    "FEATURED PROJECTS",
    "Recently updated public repositories",
    body, theme, 320
  );
}

function streakCard(theme) {
  const days = data?.contributionDays ?? [];
  const activeDates = new Set(
    days.filter(day => day.contributionCount > 0).map(day => day.date)
  );

  let longest = 0;
  let running = 0;

  for (const day of days) {
    if (day.contributionCount > 0) {
      running++;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000)
    .toISOString().slice(0, 10);

  let current = 0;
  let cursor = activeDates.has(today) ? today : yesterday;

  while (activeDates.has(cursor)) {
    current++;
    const previous = new Date(`${cursor}T00:00:00Z`);
    previous.setUTCDate(previous.getUTCDate() - 1);
    cursor = previous.toISOString().slice(0, 10);
  }

  const c = themes[theme];

  const body = `
    <rect x="35" y="125" width="550" height="90"
      rx="12" fill="${c.border}" opacity=".5"/>
    <text x="65" y="165" fill="${c.text}" font-size="31"
      font-weight="bold">${data ? current : "—"}</text>
    <text x="65" y="190" fill="${c.muted}" font-size="15">
      CURRENT STREAK (DAYS)</text>

    <rect x="650" y="125" width="550" height="90"
      rx="12" fill="${c.border}" opacity=".5"/>
    <text x="680" y="165" fill="${c.text}" font-size="31"
      font-weight="bold">${data ? longest : "—"}</text>
    <text x="680" y="190" fill="${c.muted}" font-size="15">
      LONGEST STREAK (DAYS)</text>
  `;

  return svgCard(
    "CONTRIBUTION STREAK",
    "Based on your available contribution calendar",
    body,
    theme,
    250
  );
}

const generators = [
  ["stats", statsCard],
  ["languages", languagesCard],
  ["contributions", contributionCard],
  ["projects", projectsCard],
  ["streak", streakCard]
];

for (const [name, render] of generators) {
  for (const theme of ["light", "dark"]) {
    await fs.writeFile(
      path.join(output, `${name}-${theme}.svg`),
      render(theme),
      "utf8"
    );
  }
}

console.log("Stats, languages, contribution and project cards generated.");
