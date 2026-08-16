import { NextRequest, NextResponse } from "next/server";

type Profile = {
  targetRoles: string[];
  searchQueries?: string[];
  strengths: string[];
  keywords: string[];
};

type NormalizedJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  url: string;
  date: string;
  tags: string[];
  description: string;
  matchScore: number;
  reasons: string[];
};

type ReviewedJob = {
  id: string;
  entryLevel: boolean;
  fitScore: number;
  verdict: "strong" | "maybe" | "reject";
  reasons: string[];
};

type QueryStat = {
  query: string;
  rawCount: number;
  pagesFetched: number;
  error?: string;
};

type RawSerpApiJob = {
  job_id?: string;
  title?: string;
  company_name?: string;
  location?: string;
  apply_options?: Array<{ link?: string }>;
  share_link?: string;
  related_links?: Array<{ link?: string }>;
  detected_extensions?: { posted_at?: string };
  extensions?: string[];
  description?: string;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const role = String(body.role ?? "entry level analyst");
    const location = String(body.location ?? "");
    const remoteOnly = Boolean(body.remoteOnly);
    const entryLevelOnly = body.entryLevelOnly !== false;
    const profile = body.profile as Profile;
    const queries = buildBroadResumeQueries(role, profile);

    const serpApi = await fetchSerpApi(queries, location);
    const rawJobs = serpApi.jobs;
    const jobs = dedupeJobs(rawJobs).slice(0, 100);
    const reviewEnabled = process.env.ANTHROPIC_REVIEW_JOBS === "true";

    return NextResponse.json({
      jobs,
      relatedJobs: [],
      sources: ["SerpApi Google Jobs"],
      sourceCounts: countBySource(jobs),
      relatedSourceCounts: {},
      rawSourceCounts: countBySource(rawJobs),
      locationCount: jobs.length,
      candidateCount: jobs.length,
      claudeReviewCount: 0,
      reviewMode: reviewEnabled && process.env.ANTHROPIC_API_KEY ? "available" : "off",
      providerStatus: serpApi.status,
      providerMessage: serpApi.message,
      searchQueries: serpApi.queries,
      queryStats: serpApi.queryStats,
    });
  } catch (error) {
    return NextResponse.json(
      {
        jobs: [],
        relatedJobs: [],
        sources: ["SerpApi Google Jobs"],
        sourceCounts: {},
        relatedSourceCounts: {},
        rawSourceCounts: {},
        locationCount: 0,
        candidateCount: 0,
        claudeReviewCount: 0,
        reviewMode: "rules",
        providerStatus: "error",
        providerMessage: error instanceof Error ? error.message : "SerpApi search failed.",
        searchQueries: [],
        queryStats: [],
      },
      { status: 200 },
    );
  }
}

async function fetchSerpApi(queries: string[], location: string): Promise<{
  jobs: NormalizedJob[];
  status: "ok" | "missing_key" | "error";
  message: string;
  queries: string[];
  queryStats: QueryStat[];
}> {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey || apiKey === "your_serpapi_key_here") {
    return { jobs: [], status: "missing_key", message: "SERPAPI_API_KEY is not set.", queries: [], queryStats: [] };
  }

  const searchQueries = queries
    .map(toSerpApiJobQuery)
    .filter((query, index, all) => query && all.indexOf(query) === index)
    .slice(0, 5);
  const searchLocation = normalizeSerpApiLocation(location);

  const pagesPerQuery = Math.max(1, Math.min(3, Number(process.env.SERPAPI_PAGES_PER_QUERY ?? 1)));
  const results = await Promise.all(
    searchQueries.map(async (query) => {
      const queryResults = [];
      let nextPageToken = "";
      let pagesFetched = 0;
      let queryError = "";

      for (let page = 0; page < pagesPerQuery; page += 1) {
        const params = new URLSearchParams({
          engine: "google_jobs",
          q: query,
          location: searchLocation,
          gl: "us",
          hl: "en",
          api_key: apiKey,
        });
        if (process.env.SERPAPI_NO_CACHE === "true") params.set("no_cache", "true");
        if (nextPageToken) params.set("next_page_token", nextPageToken);

        try {
          const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
            cache: "no-store",
          });
          const data = await response.json();
          if (data.error) {
            // Treat a per-query "no results" or similar SerpApi error as zero
            // results for this query only, instead of failing the whole batch.
            queryError = String(data.error);
            break;
          }

          queryResults.push(...(data.jobs_results ?? []));
          pagesFetched += 1;
          nextPageToken = data.serpapi_pagination?.next_page_token ?? "";
          if (!nextPageToken) break;
        } catch (error) {
          queryError = error instanceof Error ? error.message : "Request failed.";
          break;
        }
      }

      return {
        jobs: queryResults,
        stat: {
          query: `${query} @ ${searchLocation}`,
          rawCount: queryResults.length,
          pagesFetched,
          error: queryError || undefined,
        },
      };
    }),
  );

  const jobs = results.flatMap((result) => result.jobs).map((job: RawSerpApiJob) => ({
    id: `serpapi-${job.job_id ?? `${job.title}-${job.company_name}-${job.location}`}`,
    title: job.title ?? "",
    company: job.company_name ?? "",
    location: job.location ?? location,
    source: "SerpApi Google Jobs",
    url: job.apply_options?.[0]?.link ?? job.share_link ?? job.related_links?.[0]?.link ?? "",
    date: job.detected_extensions?.posted_at ?? firstExtension(job.extensions),
    tags: job.extensions ?? [],
    description: stripHtml(job.description ?? ""),
    matchScore: 0,
    reasons: [],
  }));

  const erroredCount = results.filter((result) => result.stat.error).length;
  const errorNote = erroredCount
    ? ` ${erroredCount} of ${searchQueries.length} queries returned no results and were skipped.`
    : "";

  return {
    jobs,
    status: "ok",
    message: `SerpApi returned ${jobs.length} raw Google Jobs results from ${searchQueries.length * pagesPerQuery} possible searches.${errorNote}`,
    queries: results.map((result) => result.stat.query),
    queryStats: results.map((result) => result.stat),
  };
}

async function reviewJobsWithClaude(
  jobs: NormalizedJob[],
  profile: Profile,
  resume: string,
  location: string,
  entryLevelOnly: boolean,
) {
  if (!process.env.ANTHROPIC_API_KEY || jobs.length === 0) return { strong: jobs, maybe: [] };

  try {
    const reviewJobs = jobs.slice(0, 35).map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      source: job.source,
      tags: job.tags,
      description: job.description.slice(0, 900),
    }));
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001",
        max_tokens: 3000,
        system:
          "You are a careful entry-level job matching agent. Return only JSON. Do not include markdown. Prefer not to reject a role merely because it is adjacent; reject it when it is senior, unrelated, clinical/licensed, software engineering, sales-heavy, outside the requested location, or clearly requires substantial experience.",
        messages: [
          {
            role: "user",
            content: JSON.stringify({
              task:
                "Review these candidate jobs for this resume. Mark entryLevel true only if the listing appears suitable for someone early-career: explicit Entry Level/Associate/Assistant/Coordinator/Junior/Trainee/Intern/New Grad, or low experience requirements such as 0-2 years, or a role title commonly open to early-career applicants. fitScore is 0-100 for this resume. verdict strong means show as main result, maybe means related lead, reject means hide.",
              location,
              entryLevelOnly,
              resume: String(resume ?? "").slice(0, 5000),
              profile,
              jobs: reviewJobs,
              outputShape: {
                reviews: [
                  {
                    id: "job id",
                    entryLevel: true,
                    fitScore: 85,
                    verdict: "strong",
                    reasons: ["short reason", "short reason"],
                  },
                ],
              },
            }),
          },
        ],
      }),
    });
    const result = await response.json();
    const output = result.content
      ?.filter((block: { type: string }) => block.type === "text")
      .map((block: { text: string }) => block.text)
      .join("\n");
    if (!output) return jobs;

    const parsed = JSON.parse(output.match(/\{[\s\S]*\}/)?.[0] ?? output) as { reviews?: ReviewedJob[] };
    const reviews = new Map((parsed.reviews ?? []).map((review) => [review.id, review]));

    const reviewedJobs = jobs
      .map((job) => {
        const review = reviews.get(job.id);
        if (!review) return null;
        if (review.verdict === "reject") return null;
        if (entryLevelOnly && !review.entryLevel) return null;

        return {
          ...job,
          matchScore: Math.max(1, Math.min(99, Number(review.fitScore) || job.matchScore)),
          reasons: cleanReasons(review.reasons, job.reasons),
        };
      })
      .filter((job): job is NormalizedJob => Boolean(job))
      .sort((a, b) => b.matchScore - a.matchScore);
    return {
      strong: reviewedJobs.filter((job) => reviews.get(job.id)?.verdict === "strong"),
      maybe: reviewedJobs.filter((job) => reviews.get(job.id)?.verdict === "maybe"),
    };
  } catch {
    return { strong: jobs, maybe: [] };
  }
}

function rankJob(
  job: NormalizedJob,
  role: string,
  location: string,
  remoteOnly: boolean,
  profile: Profile,
): NormalizedJob {
  const haystack = `${job.title} ${job.company} ${job.location} ${job.tags.join(" ")} ${job.description}`.toLowerCase();
  const keywords = [...new Set([role, ...(profile?.keywords ?? []), ...(profile?.targetRoles ?? [])])];
  const reasons: string[] = [];
  let score = 25;

  for (const keyword of keywords) {
    const parts = String(keyword).toLowerCase().split(/\W+/).filter((part) => part.length > 2);
    if (parts.some((part) => haystack.includes(part))) score += 4;
  }

  if (/entry|junior|associate|assistant|coordinator|trainee|0\s*-\s*2|0\s*to\s*2|1\+?\s+years?/i.test(haystack)) {
    score += 18;
    reasons.push("entry-level wording");
  }
  if (/excel|spreadsheet|report|data|analyst|python|sql/i.test(haystack)) {
    score += 16;
    reasons.push("data or Excel overlap");
  }
  if (/operation|logistics|inventory|warehouse|supply/i.test(haystack)) {
    score += 16;
    reasons.push("operations background fit");
  }
  if (/remote/i.test(job.location) || /remote/i.test(haystack)) {
    score += remoteOnly ? 12 : 5;
    reasons.push("remote-friendly");
  }
  if (location && haystack.includes(location.toLowerCase())) {
    score += 12;
    reasons.push("location match");
  }
  if (reasons.length === 0) reasons.push("keyword overlap");

  return {
    ...job,
    matchScore: Math.min(98, score),
    reasons: [...new Set(reasons)].slice(0, 4),
    description: job.description.slice(0, 700),
  };
}

function buildBroadResumeQueries(role: string, profile: Profile) {
  const agentQueries = cleanSearchQueries(profile?.searchQueries);
  if (agentQueries.length) return agentQueries;

  if (role === "Claude Search Targets") {
    return [
      "entry level cybersecurity analyst",
      "entry level data analyst",
      "data entry clerk",
      "entry level operations coordinator",
      "entry level administrative assistant",
    ];
  }

  const dataQueries = [
    role,
    "entry level data analyst",
    "junior data analyst",
    "associate data analyst",
    "data coordinator",
    "reporting analyst",
    "business analyst",
    "business intelligence analyst",
    "excel analyst",
  ];
  const operationsQueries = [
    role,
    "entry level operations analyst",
    "junior operations analyst",
    "operations coordinator",
    "inventory analyst",
    "logistics coordinator",
    "supply chain coordinator",
    "warehouse operations coordinator",
  ];
  const adminQueries = [
    role,
    "administrative assistant",
    "office assistant",
    "data entry clerk",
    "operations assistant",
    "office coordinator",
  ];

  return [
    role,
    ...(profile?.targetRoles ?? []),
    ...dataQueries,
    ...operationsQueries,
    ...adminQueries,
    "entry level research assistant",
    "customer operations associate",
    "warehouse coordinator",
    "supply chain assistant",
    "quality assurance analyst",
    "entry level jobs",
    "associate jobs",
    "trainee jobs",
    "coordinator jobs",
  ]
    .map((query) => query.toLowerCase().trim())
    .filter(Boolean)
    .filter((query, index, all) => all.indexOf(query) === index)
    .slice(0, 24);
}

function cleanSearchQueries(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map(String)
    .map(toSerpApiJobQuery)
    .map(forceEntryLevelQuery)
    .filter(Boolean)
    .filter((query, index, all) => all.indexOf(query) === index)
    .slice(0, 5);
}

function toSerpApiJobQuery(value: string) {
  return value
    .toLowerCase()
    .replace(/\bunior\b/g, "")
    .replace(/\bjunior\b/g, "")
    .replace(/\bentrylevel\b/g, "entry level")
    .replace(/\bentry-level\b/g, "entry level")
    .split(/\s+\bor\b\s+|\s+\band\b\s+|[,;/|]/i)[0]
    .replace(/\b(massachusetts|boston|cambridge|worcester|ma|united states|usa|u\.s\.)\b/g, "")
    .replace(/\bjobs?\b/g, "")
    .replace(/["']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function forceEntryLevelQuery(query: string) {
  const withoutMarker = query
    .replace(/^entry\s+level\s+/, "")
    .replace(/^(associate|trainee|intern|new grad)\s+/, "")
    .trim();
  return `entry level ${withoutMarker}`.trim();
}

function queryTerms(queries: string[]) {
  const stop = new Set(["level", "jobs"]);
  return [
    ...queries,
    ...queries.flatMap((query) => query.split(/\W+/)),
    "analyst",
    "data",
    "operations",
    "coordinator",
    "inventory",
    "logistics",
    "excel",
  ]
    .map((term) => term.toLowerCase().trim())
    .filter((term) => term.length > 2 && !stop.has(term))
    .filter((term, index, all) => all.indexOf(term) === index);
}

function dedupeJobs(jobs: NormalizedJob[]) {
  const seen = new Set<string>();
  return jobs.filter((job) => {
    const keys = dedupeKeys(job);
    if (keys.some((key) => seen.has(key))) return false;
    keys.forEach((key) => seen.add(key));
    return true;
  });
}

function jobKey(job: NormalizedJob) {
  return dedupeKeys(job)[0];
}

function dedupeKeys(job: NormalizedJob) {
  const title = normalizeDedupeText(job.title)
    .replace(/\b(remote|hybrid|onsite|full time|part time|contract|temporary)\b/g, "")
    .trim();
  const company = normalizeDedupeText(job.company);
  const location = normalizeDedupeText(job.location)
    .replace(/\b(flexible remote|remote|worldwide|usa|united states)\b/g, "")
    .trim();
  const canonicalUrl = normalizeJobUrl(job.url);

  return [
    `${company}-${title}-${location}`,
    `${company}-${title}`,
    canonicalUrl,
  ]
    .filter(Boolean)
    .map((key) => key.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
}

function normalizeDedupeText(value: string) {
  return value
    .toLowerCase()
    .replace(/&amp;/g, "and")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(jr\.?|junior|sr\.?|senior)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeJobUrl(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return `${url.hostname}${url.pathname}`.toLowerCase().replace(/\/$/, "");
  } catch {
    return value.toLowerCase().split("?")[0].split("#")[0];
  }
}

function countBySource(jobs: NormalizedJob[]) {
  return jobs.reduce<Record<string, number>>((counts, job) => {
    counts[job.source] = (counts[job.source] ?? 0) + 1;
    return counts;
  }, {});
}

function cleanReasons(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const reasons = value.map(String).map((reason) => reason.trim()).filter(Boolean);
  return reasons.length ? reasons.slice(0, 4) : fallback;
}

function matchesLocation(job: NormalizedJob, location: string, remoteOnly: boolean) {
  const requested = normalizeLocation(location);
  const jobLocation = normalizeLocation(job.location);
  const haystack = normalizeLocation(`${job.title} ${job.location} ${job.description}`);
  const remote = /\bremote\b|worldwide|anywhere/i.test(`${job.location} ${job.description}`);
  const usWide = /\b(united states|usa|u\.s\.|us only|north america|americas)\b/i.test(`${job.location} ${job.description}`);

  if (requested.includes("massachusetts") && hasOtherUsState(jobLocation)) return false;
  if (requested.includes("massachusetts") && hasForeignLocation(jobLocation)) return false;

  if (remoteOnly) {
    return remote && isUsFriendlyRemote(haystack);
  }

  if (!requested) return true;
  if (remote && isUsFriendlyRemote(haystack)) return true;
  if (usWide) return false;

  return requested
    .split(/\s+/)
    .concat(locationAliases(requested))
    .filter((part) => part.length > 2)
    .some((part) => jobLocation.includes(part) || haystack.includes(part));
}

function matchesResumeFit(job: NormalizedJob, queries: string[]) {
  const title = job.title.toLowerCase();
  const haystack = `${job.title} ${job.tags.join(" ")} ${job.description}`.toLowerCase();

  if (isClearlyOffTrack(job)) return false;

  const earlyCareerTitle = /\b(analyst|analytics?|coordinator|assistant|associate|clerk|specialist|representative|technician|data entry|research)\b/i.test(title);
  const resumeDomain = /\b(data|business|reporting|bi|analytics?|insights?|excel|spreadsheet|research|operations?|logistics?|inventory|warehouse|supply chain|quality|office|administrative|customer operations|microsoft office|python)\b/i.test(haystack);

  if (earlyCareerTitle && resumeDomain) {
    return true;
  }

  return queryTerms(queries).some((term) => title.includes(term)) && resumeDomain;
}

function isJuniorFriendly(job: NormalizedJob, queries: string[]) {
  const haystack = `${job.title} ${job.tags.join(" ")} ${job.description}`.toLowerCase();
  const title = job.title.toLowerCase();

  if (hasSeniorSignals(job)) return false;

  if (/\b(entry[-\s]?level|junior|jr\.?|associate|assistant|coordinator|trainee|intern|apprentice|new grad|recent graduate|no experience|required training|will train|0\s*-\s*2|0\s*to\s*2|1\+?\s+years?)\b/i.test(
    haystack,
  )) {
    return true;
  }

  const titleLooksEarlyCareer = /\b(analyst|coordinator|assistant|clerk|specialist|representative)\b/i.test(title);
  const titleMatchesQuery = queryTerms(queries).some((term) => title.includes(term));
  const asksForDegreeOrBasics = /\b(bachelor|degree|excel|spreadsheet|training|detail oriented|communication|microsoft office)\b/i.test(haystack);

  return titleLooksEarlyCareer && titleMatchesQuery && asksForDegreeOrBasics;
}

function hasSeniorSignals(job: NormalizedJob) {
  const haystack = `${job.title} ${job.tags.join(" ")} ${job.description}`.toLowerCase();
  if (
    /\b(senior|sr\.?|lead|principal|staff|director|head of|manager|architect|consultant|specialist ii|specialist iii|level ii|level iii|expert|chief|coo|cfo|cto|ceo|founder|executive)\b/i.test(
      haystack,
    )
  ) {
    return true;
  }

  if (/\b(5\+|6\+|7\+|8\+|9\+|10\+)\s+years?\b/i.test(haystack)) return true;
  return /\b([5-9]|10)\s+years?\s+(of\s+)?experience\b/i.test(haystack);
}

function matchesRelatedFamily(job: NormalizedJob, queries: string[]) {
  const title = job.title.toLowerCase();
  const haystack = `${job.title} ${job.tags.join(" ")} ${job.description}`.toLowerCase();

  if (isClearlyOffTrack(job)) return false;

  return /\b(analyst|analytics?|data|reporting|research|operations|inventory|quality assurance|coordinator|assistant|associate|office|administrative|warehouse|logistics|supply)\b/i.test(title)
    && /\b(data|excel|spreadsheet|report|metrics|operations|inventory|quality|research|business|analysis|analytics?|warehouse|logistics|supply|administrative|office)\b/i.test(haystack);
}

function isClearlyOffTrack(job: NormalizedJob) {
  const title = job.title.toLowerCase();
  return /\b(nurse|physician|clinical|patient care|radiology|radiologic|technologist|sterile processing|mental health|counselor|therapist|driver|teacher|attorney|lawyer|insurance agent|real estate|devops|software engineer|developer|frontend|backend|full stack|voice actor|actor|dental|principal|senior|director|consultant)\b/i.test(title)
    || title.includes("manager");
}

function isUsFriendlyRemote(value: string) {
  return /\b(united states|usa|u\.s\.|us only|americas|north america|worldwide|anywhere)\b/i.test(value);
}

function normalizeLocation(value: string) {
  return value
    .toLowerCase()
    .replace(/\bma\b/g, "massachusetts")
    .replace(/\bu\.s\.\b/g, "united states")
    .replace(/\busa\b/g, "united states")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSerpApiLocation(value: string) {
  const normalized = value.trim();
  if (!normalized || normalized.toLowerCase() === "massachusetts") {
    return "Boston, Massachusetts, United States";
  }
  return normalized;
}

function locationAliases(location: string) {
  if (location.includes("massachusetts")) {
    return [
      "boston",
      "cambridge",
      "waltham",
      "somerville",
      "quincy",
      "worcester",
      "framingham",
      "natick",
      "holliston",
      "watertown",
      "burlington",
      "lowell",
      "andover",
    ];
  }

  return [];
}

function hasOtherUsState(location: string) {
  const otherStates = [
    "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware",
    "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
    "louisiana", "maine", "maryland", "michigan", "minnesota", "mississippi", "missouri", "montana",
    "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "new york", "north carolina",
    "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina",
    "south dakota", "tennessee", "texas", "utah", "vermont", "virginia", "washington", "west virginia",
    "wisconsin", "wyoming",
  ];
  return otherStates.some((state) => location.includes(state));
}

function hasForeignLocation(location: string) {
  const foreignSignals = [
    "germany", "munich", "berlin", "kleve", "india", "mumbai", "canada", "mexico", "europe", "latam",
    "netherlands", "france", "spain", "poland", "brazil", "argentina", "australia", "united kingdom",
  ];
  return foreignSignals.some((signal) => location.includes(signal));
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function firstExtension(value: unknown) {
  return Array.isArray(value) ? String(value[0] ?? "") : "";
}

function readableDate(value: string | number | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
