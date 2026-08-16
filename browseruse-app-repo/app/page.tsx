"use client";

import {
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileJson,
  Filter,
  FileText,
  ListChecks,
  MapPin,
  Search,
  SkipForward,
  Sparkles,
  UserRound,
  WandSparkles,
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

type QueryStat = {
  query: string;
  rawCount: number;
  pagesFetched: number;
};

type RunExportListing = {
  index: number;
  title: string;
  company: string;
  location: string;
  source: string;
  url: string;
  pdfFile: string;
  pdfDataUrl: string;
};

type ModifiedResume = {
  index: number;
  jobId: string;
  title: string;
  company: string;
  fileName: string;
  resumeText: string;
  strategy: string[];
};

type ApplicationProfile = {
  fullName: string;
  email: string;
  phone: string;
  cityState: string;
  linkedIn: string;
  portfolio: string;
  availability: string;
  workAuthorization: string;
  sponsorship: string;
  salaryExpectation: string;
  resumeFileName: string;
};

type ApplicationPacket = {
  job: Job;
  coverLetter: string;
  browserPrompt: string;
  bookmarklet: string;
  fieldValues: Record<string, string>;
  resumeFileName: string;
  resumeText: string;
  resumeStrategy: string[];
};

type ApplicationStatus = "pending" | "in_progress" | "applied" | "skipped";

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

const defaultApplicationProfile: ApplicationProfile = {
  fullName: "Yonathan Dagnachew",
  email: "",
  phone: "",
  cityState: "Holliston, MA",
  linkedIn: "",
  portfolio: "",
  availability: "Available to start within two weeks",
  workAuthorization: "Authorized to work in the United States",
  sponsorship: "No sponsorship required",
  salaryExpectation: "Open to discussing based on the role and total compensation",
  resumeFileName: "Yonathan Dagnachew Resume .docx",
};

function buildApplicationPacket(
  job: Job,
  applicationProfile: ApplicationProfile,
  profile: Profile,
  resume: string,
  modifiedResume?: ModifiedResume,
): ApplicationPacket {
  const resumeText = modifiedResume?.resumeText || resume;
  const resumeFileName = modifiedResume?.fileName || applicationProfile.resumeFileName;
  const coverLetter = buildCoverLetter(job, applicationProfile, profile);
  const fieldValues: Record<string, string> = {
    "Full name": applicationProfile.fullName,
    Email: applicationProfile.email,
    Phone: applicationProfile.phone,
    Location: applicationProfile.cityState,
    "LinkedIn URL": applicationProfile.linkedIn,
    "Portfolio URL": applicationProfile.portfolio,
    "Work authorization": applicationProfile.workAuthorization,
    Sponsorship: applicationProfile.sponsorship,
    Availability: applicationProfile.availability,
    "Salary expectation": applicationProfile.salaryExpectation,
    "Cover letter": coverLetter,
  };
  const browserPrompt = buildBrowserPrompt(job, applicationProfile, profile, resumeText, coverLetter, resumeFileName, modifiedResume?.strategy ?? []);
  const bookmarklet = createAutofillBookmarklet(fieldValues);

  return {
    job,
    coverLetter,
    browserPrompt,
    bookmarklet,
    fieldValues,
    resumeFileName,
    resumeText,
    resumeStrategy: modifiedResume?.strategy ?? [],
  };
}

function buildCoverLetter(job: Job, applicationProfile: ApplicationProfile, profile: Profile) {
  const strengths = profile.strengths.slice(0, 3).join(", ");
  const role = job.title || "this role";
  const company = job.company || "your team";

  return [
    `Dear ${company} hiring team,`,
    "",
    `I am excited to apply for the ${role} role. My background combines economics and math coursework with hands-on operations experience, including high-volume warehouse work, lane coordination, quality awareness, and practical AI and productivity tooling.`,
    "",
    `I would bring ${strengths || "strong communication, operational discipline, and a quick learning mindset"} to the position. I am especially interested in roles where I can use Excel, structured problem solving, and careful follow-through to make daily work more organized and measurable.`,
    "",
    `Thank you for considering my application. I would welcome the chance to discuss how my operations experience and interest in data-enabled work can support ${company}.`,
    "",
    `Sincerely,`,
    applicationProfile.fullName || "Yonathan Dagnachew",
  ].join("\n");
}

function buildBrowserPrompt(
  job: Job,
  applicationProfile: ApplicationProfile,
  profile: Profile,
  resume: string,
  coverLetter: string,
  resumeFileName: string,
  resumeStrategy: string[],
) {
  return [
    `Open this job application page: ${job.url}`,
    "",
    "Fill the application form using the profile below. Do not click any final Submit, Apply, Send, or Confirm button. Stop when the form is filled and ask me to review it.",
    "",
    "Applicant profile:",
    `- Name: ${applicationProfile.fullName}`,
    `- Email: ${applicationProfile.email || "[add email before submitting]"}`,
    `- Phone: ${applicationProfile.phone || "[add phone before submitting]"}`,
    `- Location: ${applicationProfile.cityState}`,
    `- LinkedIn: ${applicationProfile.linkedIn || "[leave blank if optional]"}`,
    `- Portfolio: ${applicationProfile.portfolio || "[leave blank if optional]"}`,
    `- Work authorization: ${applicationProfile.workAuthorization}`,
    `- Sponsorship: ${applicationProfile.sponsorship}`,
    `- Availability: ${applicationProfile.availability}`,
    `- Salary expectation: ${applicationProfile.salaryExpectation}`,
    `- Resume file to upload if requested: ${resumeFileName}`,
    ...(resumeStrategy.length ? [`- Tailored resume strategy: ${resumeStrategy.join("; ")}`] : []),
    "",
    "Target role:",
    `- ${job.title} at ${job.company}`,
    `- Location: ${job.location}`,
    `- Fit notes: ${job.reasons.join(", ") || profile.headline}`,
    "",
    "Cover letter draft:",
    coverLetter,
    "",
    "Resume context to use for this specific job:",
    resume,
  ].join("\n");
}

function createAutofillBookmarklet(fieldValues: Record<string, string>) {
  const compactValues = Object.fromEntries(Object.entries(fieldValues).filter(([, value]) => value.trim()));
  const script = `(()=>{const data=${JSON.stringify(compactValues)};const aliases={"Full name":["full name","name","legal name","preferred name"],Email:["email","e-mail"],Phone:["phone","mobile","telephone"],Location:["address","city","location","current location"],"LinkedIn URL":["linkedin","linked in"],"Portfolio URL":["portfolio","website","personal site"],"Work authorization":["authorized","authorization","eligible to work","work eligibility"],Sponsorship:["sponsorship","visa"],Availability:["availability","start date","available"],"Salary expectation":["salary","compensation","pay expectation"],"Cover letter":["cover letter","message to hiring","why are you interested","additional information"]};const norm=(v)=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();const labelFor=(el)=>{const parts=[el.name,el.id,el.placeholder,el.getAttribute("aria-label")];if(el.id){const label=document.querySelector('label[for="'+CSS.escape(el.id)+'"]');if(label)parts.push(label.textContent)}const parent=el.closest("label");if(parent)parts.push(parent.textContent);return norm(parts.join(" "))};const setValue=(el,value)=>{const tag=el.tagName.toLowerCase();if(tag==="select"){const option=[...el.options].find((opt)=>norm(opt.textContent).includes(norm(value))||norm(value).includes(norm(opt.textContent)));if(option)el.value=option.value}else if(el.type==="checkbox"||el.type==="radio"){const yes=/yes|authorized|no sponsorship|true/i.test(value);if(yes&&!el.checked)el.click()}else{el.focus();el.value=value}el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))};const fields=[...document.querySelectorAll("input, textarea, select")].filter((el)=>!["hidden","password","submit","button","reset","file"].includes(el.type||""));let count=0;for(const el of fields){const label=labelFor(el);for(const [key,words] of Object.entries(aliases)){if(words.some((word)=>label.includes(word))){setValue(el,data[key]||"");count+=1;break}}}alert("Filled "+count+" fields. Review everything manually before submitting.");})();`;
  return `javascript:${encodeURIComponent(script)}`;
}

export default function Home() {
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [searchTargets, setSearchTargets] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [relatedJobs, setRelatedJobs] = useState<Job[]>([]);
  const [location, setLocation] = useState("Massachusetts");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [entryLevelOnly, setEntryLevelOnly] = useState(true);
  const [loading, setLoading] = useState(false);
  const [modifyingResumes, setModifyingResumes] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [status, setStatus] = useState("Ready to search SerpApi Google Jobs.");
  const [applicationProfile, setApplicationProfile] = useState<ApplicationProfile>(defaultApplicationProfile);
  const [applicationPacket, setApplicationPacket] = useState<ApplicationPacket | null>(null);
  const [applicationStatuses, setApplicationStatuses] = useState<Record<string, ApplicationStatus>>({});
  const [activeApplicationJobId, setActiveApplicationJobId] = useState<string>("");
  const [modifiedResumes, setModifiedResumes] = useState<ModifiedResume[]>([]);

  const topJobs = useMemo(() => jobs.slice().sort((a, b) => b.matchScore - a.matchScore), [jobs]);
  const topRelatedJobs = useMemo(
    () => relatedJobs.slice().sort((a, b) => b.matchScore - a.matchScore),
    [relatedJobs],
  );
  const applicationJobs = useMemo(() => topJobs.filter((job) => job.url), [topJobs]);
  const activeApplicationJob = applicationJobs.find((job) => job.id === activeApplicationJobId) ?? null;
  const modifiedResumeByJobId = useMemo(() => {
    const byJobId = new Map<string, ModifiedResume>();
    modifiedResumes.forEach((resume) => byJobId.set(resume.jobId, resume));
    return byJobId;
  }, [modifiedResumes]);
  const queueCounts = useMemo(
    () =>
      applicationJobs.reduce(
        (counts, job) => {
          const jobStatus = applicationStatuses[job.id] ?? "pending";
          counts[jobStatus] += 1;
          return counts;
        },
        { pending: 0, in_progress: 0, applied: 0, skipped: 0 } satisfies Record<ApplicationStatus, number>,
      ),
    [applicationJobs, applicationStatuses],
  );
  const tailoredResumeCount = applicationJobs.filter((job) => Boolean(getModifiedResumeForJob(job))).length;
  const deepSearchLinks = useMemo(() => {
    const query = (searchTargets.length ? searchTargets : defaultSearchQueries).join(" OR ");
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
  }, [location, searchTargets]);

  async function searchJobs() {
    setLoading(true);
    setHasSearched(true);
    setStatus("Asking Claude for 5 distinct entry-level search targets...");
    try {
      const analysisResponse = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: starterResume }),
      });
      const analysis = await analysisResponse.json();
      const nextProfile = analysis.profile ?? defaultProfile;
      const nextTargets = (nextProfile.searchQueries ?? []).slice(0, 5);
      setProfile(nextProfile);
      setSearchTargets(nextTargets);
      setStatus(`Claude picked ${nextTargets.length} entry-level search targets. Searching SerpApi Google Jobs...`);

      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "Agent Search Targets",
          location,
          remoteOnly,
          entryLevelOnly,
          profile: nextProfile,
          resume: starterResume,
        }),
      });
      const data = await response.json();
      setJobs(data.jobs);
      setRelatedJobs(data.relatedJobs ?? []);
      downloadResumeJson(data.jobs ?? [], data.searchQueries ?? []);
      const exportNote = " Downloaded resume.json for this run.";
      const counts = Object.entries(data.sourceCounts ?? {})
        .map(([source, count]) => `${source}: ${count}`)
        .join(", ");
      const queryCount = data.searchQueries?.length ?? profile.searchQueries.length;
      const rawCount = Object.values(data.rawSourceCounts ?? {}).reduce((total: number, count) => total + Number(count), 0);
      const searched = data.searchQueries?.length ? ` Searched: ${data.searchQueries.join("; ")}.` : "";
      const queryStats = Array.isArray(data.queryStats)
        ? ` Per query: ${data.queryStats
            .map((stat: QueryStat) => `${stat.query}: ${stat.rawCount}`)
            .join("; ")}.`
        : "";
      const providerNote =
        data.providerStatus && data.providerStatus !== "ok"
          ? ` SerpApi says: ${data.providerMessage}`
          : data.providerMessage
            ? ` ${data.providerMessage}`
            : "";
      setStatus(
        counts
          ? `Used ${queryCount} agent search targets. Showing ${data.jobs.length} deduped results from ${rawCount} raw results. ${counts}.${providerNote}${queryStats}${searched}${exportNote}`
          : `Used ${queryCount} agent search targets. Showing ${data.jobs.length} deduped results from ${rawCount} raw results.${providerNote}${queryStats}${searched}${exportNote}`,
      );
    } catch {
      setStatus("The live job search failed. Try again in a minute or adjust the search terms.");
    } finally {
      setLoading(false);
    }
  }

  function downloadJobLinks() {
    const lines = topJobs.map((job, index) => {
      return [
        `${index + 1}. ${job.title}`,
        `Company: ${job.company}`,
        `Location: ${job.location}`,
        `Source: ${job.source}`,
        `URL: ${job.url}`,
      ].join("\n");
    });
    const text = lines.join("\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "job-links.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function downloadJobUrlsJson() {
    const exportData = {
      createdAt: new Date().toISOString(),
      count: applicationJobs.length,
      jobs: applicationJobs.map((job, index) => {
        const modifiedResume = getModifiedResumeForJob(job);
        return {
          index: index + 1,
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          source: job.source,
          url: job.url,
          status: applicationStatuses[job.id] ?? "pending",
          resumeFileName: modifiedResume?.fileName ?? applicationProfile.resumeFileName,
          resumeText: modifiedResume?.resumeText ?? starterResume,
          resumeStrategy: modifiedResume?.strategy ?? [],
        };
      }),
    };
    downloadJson(exportData, "job-urls.json");
    setStatus(`Downloaded job-urls.json with ${applicationJobs.length} application links.`);
  }

  function downloadResumeJson(runJobs: Job[], searchQueries: string[]) {
    const listings: RunExportListing[] = runJobs.map((job, index) => {
      const title = job.title || `Job Listing ${index + 1}`;
      return {
        index: index + 1,
        title,
        company: job.company,
        location: job.location,
        source: job.source,
        url: job.url,
        pdfFile: `${slugify(title) || `job-listing-${index + 1}`}.pdf`,
        pdfDataUrl: createTitlePdfDataUrl(title),
      };
    });
    const runExport = {
      createdAt: new Date().toISOString(),
      searchQueries,
      count: listings.length,
      listings,
    };
    const blob = new Blob([JSON.stringify(runExport, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "resume.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function modifyResumes() {
    if (!topJobs.length) {
      setStatus("Run a job search first, then Modify Resume can tailor one resume per listing.");
      return;
    }

    setModifyingResumes(true);
    setStatus(`Modifying the base resume for ${topJobs.length} job listings...`);
    try {
      const response = await fetch("/api/modify-resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: starterResume,
          jobs: topJobs,
        }),
      });
      const data = await response.json();
      if (!data.ok) {
        setStatus(data.error || "Resume modification failed.");
        return;
      }

      const nextModifiedResumes = Array.isArray(data.modifiedResumes) ? data.modifiedResumes : [];
      setModifiedResumes(nextModifiedResumes);
      downloadModifiedResumeJson(nextModifiedResumes, data.mode ?? "unknown");
      setStatus(`Modified ${data.count} resumes with ${data.mode}. Downloaded resume.json with the tailored resume file list.`);
    } catch {
      setStatus("Resume modification failed. Try again in a minute.");
    } finally {
      setModifyingResumes(false);
    }
  }

  function downloadModifiedResumeJson(modifiedResumes: ModifiedResume[], mode: string) {
    const files = modifiedResumes.map((resume) => ({
      index: resume.index,
      jobId: resume.jobId,
      jobTitle: resume.title,
      company: resume.company,
      fileName: resume.fileName,
      fileType: "application/pdf",
      pdfDataUrl: createResumePdfDataUrl(resume.resumeText),
      resumeText: resume.resumeText,
      strategy: resume.strategy,
    }));
    downloadJson(
      {
        createdAt: new Date().toISOString(),
        mode,
        baseResume: applicationProfile.resumeFileName,
        count: files.length,
        files,
      },
      "resume.json",
    );
  }

  function updateApplicationProfile(field: keyof ApplicationProfile, value: string) {
    setApplicationProfile((current) => ({ ...current, [field]: value }));
  }

  function prepareApplication(job: Job) {
    const modifiedResume = getModifiedResumeForJob(job);
    const packet = buildApplicationPacket(job, applicationProfile, profile, starterResume, modifiedResume);
    setApplicationPacket(packet);
    setStatus(
      modifiedResume
        ? `Prepared a browser-fill packet for ${job.title} using ${modifiedResume.fileName}. Review it before using it on the application page.`
        : `Prepared a browser-fill packet for ${job.title} at ${job.company}. No tailored resume was matched, so it used the base resume.`,
    );
  }

  function getModifiedResumeForJob(job: Job) {
    const directMatch = modifiedResumeByJobId.get(job.id);
    if (directMatch) return directMatch;

    const normalizedTitle = normalizeMatchText(job.title);
    const normalizedCompany = normalizeMatchText(job.company);
    return modifiedResumes.find((resume) => {
      const titleMatches = normalizeMatchText(resume.title) === normalizedTitle;
      const companyMatches = normalizeMatchText(resume.company) === normalizedCompany;
      return titleMatches && (!normalizedCompany || companyMatches);
    });
  }

  async function importModifiedResumeJson(file: File | undefined) {
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text()) as { files?: unknown; modifiedResumes?: unknown };
      const source = Array.isArray(parsed.files)
        ? parsed.files
        : Array.isArray(parsed.modifiedResumes)
          ? parsed.modifiedResumes
          : [];
      const imported = source.map(normalizeModifiedResume).filter((resume): resume is ModifiedResume => Boolean(resume));
      setModifiedResumes(imported);
      setApplicationPacket(null);
      setStatus(`Imported ${imported.length} tailored resumes. The application queue will use matched resumes by job ID first.`);
    } catch {
      setStatus("Could not import that resume JSON. Use the resume.json produced by Modify Resume.");
    }
  }

  function normalizeModifiedResume(value: unknown): ModifiedResume | null {
    if (!value || typeof value !== "object") return null;
    const resume = value as Record<string, unknown>;
    const jobId = String(resume.jobId ?? "").trim();
    const title = String(resume.jobTitle ?? resume.title ?? "").trim();
    const company = String(resume.company ?? "").trim();
    const resumeText = String(resume.resumeText ?? "").trim();
    if (!resumeText || (!jobId && !title)) return null;

    return {
      index: Number(resume.index) || 0,
      jobId: jobId || `${normalizeMatchText(company)}-${normalizeMatchText(title)}`,
      title,
      company,
      fileName: String(resume.fileName ?? `${slugify(company || "company")}-${slugify(title) || "tailored"}-resume.pdf`),
      resumeText,
      strategy: Array.isArray(resume.strategy) ? resume.strategy.map(String).filter(Boolean) : [],
    };
  }

  function startApplicationRun() {
    const firstJob = applicationJobs.find((job) => !["applied", "skipped"].includes(applicationStatuses[job.id] ?? "pending"));
    if (!firstJob) {
      setStatus("No job links are ready. Run a search first or reset skipped/applied jobs.");
      return;
    }

    openApplicationJob(firstJob);
  }

  function openApplicationJob(job: Job) {
    prepareApplication(job);
    setActiveApplicationJobId(job.id);
    setApplicationStatuses((current) => ({ ...current, [job.id]: "in_progress" }));
    window.open(job.url, "_blank", "noopener,noreferrer");
    setStatus(`Opened ${job.title} at ${job.company}. Use the packet, review the form, then mark it applied or skipped.`);
  }

  function moveApplicationQueue(currentJob: Job, nextStatus: "applied" | "skipped") {
    const currentIndex = applicationJobs.findIndex((job) => job.id === currentJob.id);
    const updatedStatuses = {
      ...applicationStatuses,
      [currentJob.id]: nextStatus,
    };
    const nextJob = applicationJobs
      .slice(currentIndex + 1)
      .find((job) => !["applied", "skipped"].includes(updatedStatuses[job.id] ?? "pending"));

    setApplicationStatuses(updatedStatuses);
    if (nextJob) {
      setTimeout(() => openApplicationJob(nextJob), 0);
    } else {
      setActiveApplicationJobId("");
      setStatus(`Application queue complete. Marked ${currentJob.title} as ${nextStatus}.`);
    }
  }

  function resetApplicationRun() {
    setApplicationStatuses({});
    setActiveApplicationJobId("");
    setApplicationPacket(null);
    setStatus("Application queue reset.");
  }

  async function copyText(value: string, nextStatus: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(nextStatus);
    } catch {
      setStatus("Copy failed. Select the text manually and copy it from the packet.");
    }
  }

  function downloadApplicationPacket() {
    if (!applicationPacket) return;

    const exportData = {
      createdAt: new Date().toISOString(),
      safety: "Autofill only. Review every field manually before submitting.",
      job: {
        title: applicationPacket.job.title,
        company: applicationPacket.job.company,
        location: applicationPacket.job.location,
        url: applicationPacket.job.url,
      },
      fieldValues: applicationPacket.fieldValues,
      resumeFileName: applicationPacket.resumeFileName,
      resumeText: applicationPacket.resumeText,
      resumeStrategy: applicationPacket.resumeStrategy,
      coverLetter: applicationPacket.coverLetter,
      browserPrompt: applicationPacket.browserPrompt,
      bookmarklet: applicationPacket.bookmarklet,
    };
    downloadJson(exportData, `${slugify(applicationPacket.job.company)}-${slugify(applicationPacket.job.title)}-application-packet.json`);
  }

  function downloadJson(value: unknown, fileName: string) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function slugify(value: string) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }

  function normalizeMatchText(value: string) {
    return value
      .toLowerCase()
      .replace(/&amp;/g, "and")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function createTitlePdfDataUrl(title: string) {
    const asciiTitle = title.replace(/[^\x20-\x7E]/g, "?");
    const safeTitle = asciiTitle.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const content = `BT\n/F1 24 Tf\n72 720 Td\n(${safeTitle}) Tj\nET`;
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];

    objects.forEach((object, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });

    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return `data:application/pdf;base64,${btoa(pdf)}`;
  }

  function createResumePdfDataUrl(resumeText: string) {
    const lines = resumeText
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?")
      .split(/\r?\n/)
      .flatMap((line) => wrapPdfLine(line, 82))
      .slice(0, 52);
    const content = [
      "BT",
      "/F1 10 Tf",
      "50 750 Td",
      "14 TL",
      ...lines.map((line, index) => `${index === 0 ? "" : "T* "}${line ? `(${escapePdfText(line)}) Tj` : ""}`.trim()),
      "ET",
    ].join("\n");
    return createPdfDataUrl(content);
  }

  function wrapPdfLine(line: string, maxLength: number) {
    if (!line.trim()) return [""];
    const words = line.split(/\s+/);
    const wrapped: string[] = [];
    let current = "";

    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxLength && current) {
        wrapped.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) wrapped.push(current);
    return wrapped;
  }

  function escapePdfText(value: string) {
    return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function createPdfDataUrl(content: string) {
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];

    objects.forEach((object, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });

    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return `data:application/pdf;base64,${btoa(pdf)}`;
  }

  return (
    <main className="min-h-screen bg-[#f4f6f1] text-[#17201b]">
      <section className="border-b border-[#d7ddcf] bg-[#fbfcf8]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-7 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#416557]">
                <Sparkles size={18} />
                SerpApi Google Jobs search
              </div>
              <h1 className="max-w-3xl text-4xl font-semibold tracking-normal text-[#111814] sm:text-5xl">
                Search Massachusetts jobs with five agent-picked targets.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#51605a]">
                Claude reads the resume, chooses five different entry-level search targets, then SerpApi Google Jobs returns listings without extra filtering.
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
              {(searchTargets.length ? searchTargets : ["Claude will pick 5 entry-level targets when you search."]).map((query, index) => (
                <div key={query} className="rounded-md bg-[#f4f6f1] px-3 py-2 text-sm text-[#26342d]">
                  {searchTargets.length ? `${index + 1}. ${query}` : query}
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
            <button
              className="mt-3 inline-flex w-full items-center justify-center rounded-md border border-[#18352c] px-4 py-3 text-sm font-bold text-[#18352c] disabled:opacity-60"
              type="button"
              onClick={() => modifyResumes()}
              disabled={modifyingResumes || !topJobs.length}
            >
              {modifyingResumes ? "Modifying..." : "Modify Resume"}
            </button>
            <label className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#ccd5c5] px-4 py-3 text-sm font-bold text-[#18352c]">
              <FileJson size={16} />
              Import Resume JSON
              <input
                className="hidden"
                type="file"
                accept="application/json,.json"
                onChange={(event) => importModifiedResumeJson(event.target.files?.[0])}
              />
            </label>
            {modifiedResumes.length > 0 && (
              <div className="mt-3 rounded-md bg-[#edf5eb] px-3 py-2 text-sm font-semibold text-[#18352c]">
                {modifiedResumes.length} tailored resumes loaded
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <UserRound size={18} />
              Application Profile
            </div>
            <div className="grid gap-3">
              {[
                ["fullName", "Full name"],
                ["email", "Email"],
                ["phone", "Phone"],
                ["cityState", "City, state"],
                ["linkedIn", "LinkedIn"],
                ["portfolio", "Portfolio"],
                ["availability", "Availability"],
                ["workAuthorization", "Work authorization"],
                ["sponsorship", "Sponsorship"],
                ["salaryExpectation", "Salary expectation"],
                ["resumeFileName", "Resume file name"],
              ].map(([field, label]) => (
                <label key={field} className="block text-sm font-medium text-[#51605a]">
                  {label}
                  <input
                    className="mt-1 w-full rounded-md border border-[#ccd5c5] bg-[#fbfcf8] px-3 py-2 text-[#17201b] outline-none focus:border-[#4f8a70]"
                    value={applicationProfile[field as keyof ApplicationProfile]}
                    onChange={(event) => updateApplicationProfile(field as keyof ApplicationProfile, event.target.value)}
                  />
                </label>
              ))}
            </div>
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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{status}</span>
              {topJobs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    className="inline-flex items-center justify-center rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                    onClick={downloadJobLinks}
                  >
                    Export TXT
                  </button>
                  <button
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                    onClick={downloadJobUrlsJson}
                  >
                    <FileJson size={16} />
                    Export JSON
                  </button>
                </div>
              )}
            </div>
          </div>
          {applicationJobs.length > 0 && (
            <div className="mb-4 rounded-lg border border-[#d7ddcf] bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#18352c]">
                    <ListChecks size={18} />
                    Application Queue
                  </div>
                  <h2 className="mt-1 text-xl font-semibold">Apply one by one</h2>
                  <p className="mt-1 text-sm leading-6 text-[#51605a]">
                    Opens each job link, prepares the autofill packet, then waits for you to mark the application applied or skipped.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="inline-flex items-center gap-2 rounded-md bg-[#18352c] px-3 py-2 text-sm font-semibold text-white"
                    type="button"
                    onClick={startApplicationRun}
                  >
                    <WandSparkles size={16} />
                    Start Run
                  </button>
                  <button
                    className="inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                    type="button"
                    onClick={downloadJobUrlsJson}
                  >
                    <FileJson size={16} />
                    Export URLs
                  </button>
                  <button
                    className="inline-flex items-center rounded-md border border-[#ccd5c5] px-3 py-2 text-sm font-semibold text-[#51605a]"
                    type="button"
                    onClick={resetApplicationRun}
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-4">
                <div className="rounded-md bg-[#f4f6f1] px-3 py-2">
                  <span className="font-semibold">{queueCounts.pending}</span> pending
                </div>
                <div className="rounded-md bg-[#edf5eb] px-3 py-2">
                  <span className="font-semibold">{queueCounts.in_progress}</span> in progress
                </div>
                <div className="rounded-md bg-[#e8f1ff] px-3 py-2">
                  <span className="font-semibold">{queueCounts.applied}</span> applied
                </div>
                <div className="rounded-md bg-[#fff3e8] px-3 py-2">
                  <span className="font-semibold">{queueCounts.skipped}</span> skipped
                </div>
              </div>
              <div className="mt-2 rounded-md bg-[#f4f6f1] px-3 py-2 text-sm text-[#51605a]">
                {tailoredResumeCount} of {applicationJobs.length} job links have matched tailored resumes.
              </div>

              {activeApplicationJob && (
                <div className="mt-4 rounded-md border border-[#b8cdbf] bg-[#fbfcf8] p-3">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="text-xs font-semibold uppercase text-[#4f8a70]">Current application</div>
                      <div className="mt-1 font-semibold">{activeApplicationJob.title}</div>
                      <div className="text-sm text-[#51605a]">{activeApplicationJob.company} - {activeApplicationJob.location}</div>
                      <div className="mt-1 text-sm font-semibold text-[#18352c]">
                        Resume: {getModifiedResumeForJob(activeApplicationJob)?.fileName ?? applicationProfile.resumeFileName}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                        type="button"
                        onClick={() => openApplicationJob(activeApplicationJob)}
                      >
                        <ExternalLink size={16} />
                        Open Current
                      </button>
                      <button
                        className="inline-flex items-center gap-2 rounded-md bg-[#2f6d52] px-3 py-2 text-sm font-semibold text-white"
                        type="button"
                        onClick={() => moveApplicationQueue(activeApplicationJob, "applied")}
                      >
                        <CheckCircle2 size={16} />
                        Applied, Next
                      </button>
                      <button
                        className="inline-flex items-center gap-2 rounded-md border border-[#c95f3d] px-3 py-2 text-sm font-semibold text-[#9d4528]"
                        type="button"
                        onClick={() => moveApplicationQueue(activeApplicationJob, "skipped")}
                      >
                        <SkipForward size={16} />
                        Skip, Next
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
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
          {applicationPacket && (
            <div className="mb-4 rounded-lg border border-[#b8cdbf] bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#18352c]">
                    <ClipboardList size={18} />
                    Browser Autofill Packet
                  </div>
                  <h2 className="mt-1 text-xl font-semibold">
                    {applicationPacket.job.title} at {applicationPacket.job.company}
                  </h2>
                  <p className="mt-1 text-sm text-[#51605a]">
                    Autofills common fields only. Review the page yourself before submitting anything.
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#18352c]">
                    Resume: {applicationPacket.resumeFileName}
                  </p>
                </div>
                <button
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                  type="button"
                  onClick={downloadApplicationPacket}
                >
                  <Download size={16} />
                  Download Packet
                </button>
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <div className="rounded-md border border-[#d7ddcf] bg-[#fbfcf8] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <FileText size={16} />
                      Browser-use prompt
                    </div>
                    <button
                      className="rounded-md border border-[#ccd5c5] px-2 py-1 text-xs font-semibold text-[#18352c]"
                      type="button"
                      onClick={() => copyText(applicationPacket.browserPrompt, "Copied the browser-use prompt.")}
                    >
                      Copy
                    </button>
                  </div>
                  <textarea
                    className="h-52 w-full resize-none rounded-md border border-[#ccd5c5] bg-white p-3 text-xs leading-5 text-[#26342d] outline-none"
                    value={applicationPacket.browserPrompt}
                    readOnly
                  />
                </div>

                <div className="rounded-md border border-[#d7ddcf] bg-[#fbfcf8] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold">Autofill helper</div>
                    <button
                      className="rounded-md border border-[#ccd5c5] px-2 py-1 text-xs font-semibold text-[#18352c]"
                      type="button"
                      onClick={() => copyText(applicationPacket.bookmarklet, "Copied the autofill helper. Paste it into the address bar on an application form.")}
                    >
                      Copy
                    </button>
                  </div>
                  <textarea
                    className="h-24 w-full resize-none rounded-md border border-[#ccd5c5] bg-white p-3 text-xs leading-5 text-[#26342d] outline-none"
                    value={applicationPacket.bookmarklet}
                    readOnly
                  />
                  <div className="mt-3 rounded-md bg-[#edf5eb] p-3 text-sm leading-6 text-[#31443a]">
                    Open the listing, start the application, paste this helper into the address bar, and press Enter. Some browsers strip the initial javascript: text, so check that it is still there before running it.
                  </div>
                  <div className="mt-3 grid gap-2 text-sm">
                    {Object.entries(applicationPacket.fieldValues)
                      .filter(([, value]) => value.trim())
                      .map(([key, value]) => (
                        <div key={key} className="rounded-md bg-white px-3 py-2">
                          <span className="font-semibold text-[#17201b]">{key}: </span>
                          <span className="text-[#51605a]">{value.length > 120 ? `${value.slice(0, 120)}...` : value}</span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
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
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      className="inline-flex items-center gap-2 rounded-md bg-[#18352c] px-3 py-2 text-sm font-semibold text-white"
                      type="button"
                      onClick={() => prepareApplication(job)}
                    >
                      <WandSparkles size={16} />
                      Prepare Autofill
                    </button>
                    <a
                      className="inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                      href={job.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open listing
                    </a>
                  </div>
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
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        className="inline-flex items-center gap-2 rounded-md bg-[#18352c] px-3 py-2 text-sm font-semibold text-white"
                        type="button"
                        onClick={() => prepareApplication(job)}
                      >
                        <WandSparkles size={16} />
                        Prepare Autofill
                      </button>
                      <a
                        className="inline-flex items-center gap-2 rounded-md border border-[#18352c] px-3 py-2 text-sm font-semibold text-[#18352c]"
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open listing
                      </a>
                    </div>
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
