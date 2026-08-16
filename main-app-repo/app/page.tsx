"use client";

import {
  BriefcaseBusiness,
  Filter,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";

type Profile = {
  headline: string;
  targetRoles: string[];
  searchQueries: string[];
  strengths: string[];
  keywords: string[];
  notes: string[];
};

type Job = {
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

const starterResume = `Yonathan Dagnachew
Holliston, Massachusetts

Education
University of Massachusetts Amherst, Bachelor of Arts in Economics, Minor in Mathematics
Coursera online data analytics course
Anthropic course on Claude CLI

Skills
Microsoft Office, word processing 110 WPM, Visual Basic in Excel, Python basics, AI tools, building useful apps and programs from scratch

Experience
Philips Research paid apprenticeship: basic Python programming, self-directed learning, professional communication
Amazon Warehouse: stowing about 200 packages an hour, lane management, oversaw about 20 stowers, quality and rate tracking
Target overnight: managed incoming packages from trucks, directed workers, assigned store areas for efficient shelving`;

const defaultProfile: Profile = {
  headline: "Entry-level operations, data, and AI-enabled productivity candidate",
  targetRoles: [
    "Junior Data Analyst",
    "Operations Coordinator",
    "Logistics Coordinator",
    "Inventory Analyst",
    "Administrative Assistant",
    "AI Operations Assistant",
  ],
  searchQueries: [],
  strengths: [
    "Economics and math background",
    "High-volume warehouse operations",
    "Team coordination and lane management",
    "Excel, Office, Python basics, and AI tooling",
  ],
  keywords: [
    "entry level",
    "data analyst",
    "operations",
    "logistics",
    "inventory",
    "excel",
    "python",
    "coordinator",
    "analyst",
    "assistant",
  ],
  notes: [
    "Best early searches combine analyst/coordinator titles with Excel, operations, logistics, or inventory.",
    "Remote feeds are included, but Massachusetts and hybrid roles may be stronger for warehouse-to-office transitions.",
  ],
};

const defaultSearchQueries = [
  "entry level cyber security",
  "entry level data analyst",
  "data entry specialist clerk",
];

export default function Home() {
  const [profile] = useState<Profile>(defaultProfile);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [relatedJobs, setRelatedJobs] = useState<Job[]>([]);
  const [location, setLocation] = useState("Massachusetts");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [entryLevelOnly, setEntryLevelOnly] = useState(true);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [status, setStatus] = useState("Ready to search SerpApi Google Jobs.");

  const topJobs = useMemo(() => jobs.slice().sort((a, b) => b.matchScore - a.matchScore), [jobs]);
  const topRelatedJobs = useMemo(
    () => relatedJobs.slice().sort((a, b) => b.matchScore - a.matchScore),
    [relatedJobs],
  );
  const deepSearchLinks = useMemo(() => {
    const query = defaultSearchQueries.join(" OR ");
    const encodedQuery = encodeURIComponent(query);
    const encodedLocation = encodeURIComponent(location);

    return [
      {
        name: "Indeed",
        url: `https://www.indeed.com/jobs?q=${encodedQuery}&l=${encodedLocation}&fromage=14`,
      },
      {
        name: "LinkedIn",
        url: `https://www.linkedin.com/jobs/search/?keywords=${encodedQuery}&location=${encodedLocation}&f_E=2`,
      },
      {
        name: "Google Jobs",
        url: `https://www.google.com/search?q=${encodedQuery}+${encodedLocation}+jobs`,
      },
      {
        name: "ZipRecruiter",
        url: `https://www.ziprecruiter.com/jobs-search?search=${encodedQuery}&location=${encodedLocation}`,
      },
      {
        name: "Handshake",
        url: `https://joinhandshake.com/`,
      },
    ];
  }, [location]);

  async function searchJobs() {
    setLoading(true);
    setHasSearched(true);
    setStatus("Searching SerpApi Google Jobs...");
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "Claude Search Targets", location, remoteOnly, entryLevelOnly, profile, resume: starterResume }),
      });
      const data = await response.json();
      setJobs(data.jobs);
      setRelatedJobs(data.relatedJobs ?? []);
      const counts = Object.entries(data.sourceCounts ?? {})
        .map(([source, count]) => `${source}: ${count}`)
        .join(", ");
      const queryCount = data.searchQueries?.length ?? profile.searchQueries.length;
      const rawCount = Object.values(data.rawSourceCounts ?? {}).reduce((total: number, count) => total + Number(count), 0);
      const providerNote =
        data.providerStatus && data.providerStatus !== "ok"
          ? ` SerpApi says: ${data.providerMessage}`
          : data.providerMessage
            ? ` ${data.providerMessage}`
            : "";
      setStatus(
        counts
          ? `Used ${queryCount} SerpApi searches. Showing ${data.jobs.length} deduped results from ${rawCount} raw results. ${counts}.${providerNote}`
          : `Used ${queryCount} SerpApi searches. Showing ${data.jobs.length} deduped results from ${rawCount} raw results.${providerNote}`,
      );
    } catch {
      setStatus("The live job search failed. Try again in a minute or adjust the search terms.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f6f1] text-[#17201b]">
      <section className="border-b border-[#d7ddcf] bg-[#fbfcf8]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-7 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#416557]">
                <Sparkles size={18} />
                SerpApi job search
              </div>
              <h1 className="max-w-3xl text-4xl font-semibold tracking-normal text-[#111814] sm:text-5xl">
                Search Massachusetts jobs with three focused targets.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#51605a]">
                The app sends your saved search targets to SerpApi Google Jobs, dedupes the returned listings, and shows the results without extra filtering.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {profile.strengths.slice(0, 3).map((strength) => (
                <div key={strength} className="border-l-2 border-[#4f8a70] bg-white px-4 py-3 text-sm text-[#29352f] shadow-sm">
                  {strength}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <BriefcaseBusiness size={18} />
              Search Targets
            </div>
            <div className="space-y-2">
              {defaultSearchQueries.map((query, index) => (
                <div key={query} className="rounded-md bg-[#f4f6f1] px-3 py-2 text-sm text-[#26342d]">
                  {index + 1}. {query}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-6 lg:grid-cols-[360px_1fr] lg:px-8">
        <aside className="space-y-5">
          <div className="rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Filter size={18} />
              Search Controls
            </div>
            <label className="mb-3 block text-sm font-medium text-[#51605a]">
              Location
              <span className="mt-1 flex items-center gap-2 rounded-md border border-[#ccd5c5] bg-[#fbfcf8] px-3 py-2">
                <MapPin size={16} />
                <input
                  className="w-full bg-transparent text-[#17201b] outline-none"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </span>
            </label>
            <label className="mb-4 flex items-center justify-between rounded-md border border-[#ccd5c5] bg-[#fbfcf8] px-3 py-2 text-sm font-medium">
              Remote only
              <input type="checkbox" checked={remoteOnly} onChange={(event) => setRemoteOnly(event.target.checked)} />
            </label>
            <label className="mb-4 flex items-center justify-between rounded-md border border-[#ccd5c5] bg-[#fbfcf8] px-3 py-2 text-sm font-medium">
              Entry-level only
              <input type="checkbox" checked={entryLevelOnly} onChange={(event) => setEntryLevelOnly(event.target.checked)} />
            </label>
            <button
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#c95f3d] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
              onClick={() => searchJobs()}
              disabled={loading}
            >
              <Search size={17} />
              {loading ? "Searching..." : "Search Jobs"}
            </button>
          </div>

          <div className="rounded-lg border border-[#d7ddcf] bg-white p-4 text-sm leading-6 text-[#51605a] shadow-sm">
            <p className="font-semibold text-[#17201b]">Agent Notes</p>
            {profile.notes.map((note) => (
              <p key={note} className="mt-2">{note}</p>
            ))}
          </div>
        </aside>

        <section className="min-w-0">
          <div className="mb-4 rounded-lg border border-[#d7ddcf] bg-white px-4 py-3 text-sm text-[#51605a] shadow-sm">
            {status}
          </div>
          <div className="mb-4 rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
            <div className="mb-3 text-sm font-semibold text-[#17201b]">Deep Search Shortcuts</div>
            <div className="flex flex-wrap gap-2">
              {deepSearchLinks.map((link) => (
                <a
                  key={link.name}
                  className="rounded-md border border-[#ccd5c5] bg-[#fbfcf8] px-3 py-2 text-sm font-semibold text-[#18352c]"
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.name}
                </a>
              ))}
            </div>
          </div>
          <div className="grid gap-3">
            {topJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#aebba7] bg-white p-8 text-center">
                <p className="text-lg font-semibold">{hasSearched ? "No results returned." : "Ready to search."}</p>
                <p className="mt-2 text-sm text-[#51605a]">
                  {hasSearched
                    ? "Check the status message above for SerpApi details, or adjust the search/location settings."
                    : "Run a search to see SerpApi Google Jobs listings here."}
                </p>
              </div>
            ) : (
              topJobs.map((job) => (
                <article key={job.id} className="rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="text-xs font-semibold uppercase text-[#4f8a70]">{job.source} · {job.date || "Recent"}</div>
                      <h2 className="mt-1 text-xl font-semibold">{job.title}</h2>
                      <p className="mt-1 text-sm text-[#51605a]">{job.company} · {job.location}</p>
                    </div>
                    <div className="rounded-md bg-[#edf5eb] px-3 py-2 text-center text-sm font-bold text-[#18352c]">
                      {job.source}
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#3f4d46]">{job.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {job.reasons.map((reason) => (
                      <span key={reason} className="rounded-md bg-[#f4f6f1] px-2.5 py-1 text-xs font-medium text-[#51605a]">
                        {reason}
                      </span>
                    ))}
                  </div>
                  <a
                    className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open listing
                  </a>
                </article>
              ))
            )}
          </div>
          {topRelatedJobs.length > 0 && (
            <div className="mt-6">
              <div className="mb-3">
                <h2 className="text-lg font-semibold">Related Leads</h2>
                <p className="text-sm text-[#51605a]">Broader analyst/coordinator roles that may still be worth checking.</p>
              </div>
              <div className="grid gap-3">
                {topRelatedJobs.map((job) => (
                  <article key={job.id} className="rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="text-xs font-semibold uppercase text-[#4f8a70]">{job.source} · {job.date || "Recent"}</div>
                        <h3 className="mt-1 text-lg font-semibold">{job.title}</h3>
                        <p className="mt-1 text-sm text-[#51605a]">{job.company} · {job.location}</p>
                      </div>
                      <div className="rounded-md bg-[#f4f6f1] px-3 py-2 text-center text-sm font-bold text-[#18352c]">
                        {job.matchScore}% lead
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#3f4d46]">{job.description}</p>
                    <a
                      className="mt-4 inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                      href={job.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open listing
                    </a>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
