
import fs from "node:fs/promises";

const username = "HasnainSiddiqui11";
const token = process.env.GITHUB_TOKEN;

const outputDir = "profile/data";
await fs.mkdir(outputDir, { recursive: true });

if (!token) {
  console.log("GITHUB_TOKEN not set. Real GitHub data will be fetched by GitHub Actions later.");
  process.exit(0);
}

const now = new Date();
const from = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString();
const to = now.toISOString();

const query = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    repositories(
      first: 100,
      privacy: PUBLIC,
      isFork: false,
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        description
        url
        stargazerCount
        primaryLanguage { name color }
        languages(first: 10) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            color
          }
        }
      }
    }
  }
}`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    query,
    variables: { login: username, from, to }
  })
});

if (!response.ok) {
  throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
}

const result = await response.json();

if (result.errors?.length) {
  throw new Error(result.errors.map(error => error.message).join("; "));
}

if (!result.data?.user) {
  throw new Error(`GitHub user not found: ${username}`);
}

const user = result.data.user;
const contributions = user.contributionsCollection;
const repositories = user.repositories.nodes;

const languageTotals = {};

for (const repo of repositories) {
  for (const edge of repo.languages.edges) {
    const language = edge.node.name;

    if (!languageTotals[language]) {
      languageTotals[language] = {
        name: language,
        color: edge.node.color,
        bytes: 0
      };
    }

    languageTotals[language].bytes += edge.size;
  }
}

const languages = Object.values(languageTotals)
  .sort((a, b) => b.bytes - a.bytes);

const totalLanguageBytes = languages.reduce(
  (sum, language) => sum + language.bytes, 0
);

for (const language of languages) {
  language.percentage = totalLanguageBytes
    ? Number((language.bytes / totalLanguageBytes * 100).toFixed(1))
    : 0;
}

const contributionDays = contributions.contributionCalendar.weeks
  .flatMap(week => week.contributionDays);

const totalStars = repositories.reduce(
  (sum, repo) => sum + repo.stargazerCount, 0
);

const data = {
  fetchedAt: new Date().toISOString(),
  source: "GitHub GraphQL API",
  username: user.login,
  name: user.name,
  followers: user.followers.totalCount,
  commits: contributions.totalCommitContributions,
  pullRequests: contributions.totalPullRequestContributions,
  issues: contributions.totalIssueContributions,
  contributions: contributions.contributionCalendar.totalContributions,
  repositories: user.repositories.totalCount,
  stars: totalStars,
  languages,
  contributionDays,
  projects: repositories.slice(0, 4).map(repo => ({
    name: repo.name,
    description: repo.description,
    url: repo.url,
    stars: repo.stargazerCount,
    language: repo.primaryLanguage?.name ?? "Not specified"
  }))
};

await fs.writeFile(
  `${outputDir}/github.json`,
  JSON.stringify(data, null, 2),
  "utf8"
);

console.log("Real GitHub profile data fetched successfully!");
console.log(`Repositories: ${data.repositories}`);
console.log(`Contributions this year: ${data.contributions}`);
console.log(`Stars: ${data.stars}`);
