import { NextRequest, NextResponse } from "next/server";

type ModifierJob = {
  id?: string;
  title?: string;
  company?: string;
  location?: string;
  url?: string;
  description?: string;
  tags?: string[];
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const baseResume = String(body.resume ?? "").slice(0, 12000);
    const jobs = Array.isArray(body.jobs) ? (body.jobs as ModifierJob[]).slice(0, 100) : [];

    if (!baseResume.trim()) {
      return NextResponse.json({ ok: false, error: "Missing base resume." }, { status: 400 });
    }

    if (!jobs.length) {
      return NextResponse.json({ ok: false, error: "No jobs to modify resumes for." }, { status: 400 });
    }

    const modifiedResumes: ModifiedResume[] = [];
    for (const [index, job] of jobs.entries()) {
      modifiedResumes.push(await modifyResumeForJob(baseResume, job, index));
    }

    return NextResponse.json({
      ok: true,
      mode: process.env.ANTHROPIC_API_KEY ? "claude" : "local",
      count: modifiedResumes.length,
      modifiedResumes,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Resume modification failed.",
      },
      { status: 500 },
    );
  }
}

async function modifyResumeForJob(baseResume: string, job: ModifierJob, index: number): Promise<ModifiedResume> {
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model:
            process.env.ANTHROPIC_RESUME_MODIFIER_MODEL ??
            process.env.ANTHROPIC_RESUME_MODEL ??
            process.env.ANTHROPIC_MODEL ??
            "claude-opus-4-8",
          max_tokens: 1800,
          system:
            "You tailor resumes for job applications. Keep every edit truthful and based only on the provided base resume. Do not invent employers, degrees, certifications, tools, dates, metrics, or experience. Return only strict JSON with resumeText and strategy arrays. The resumeText should be a complete plain-text resume tailored to the job. The strategy array should list 3-6 short changes you made.",
          messages: [
            {
              role: "user",
              content: JSON.stringify({
                task: "Modify this base resume to best fit the target job. Keep it concise, truthful, ATS-friendly, and entry-level appropriate.",
                baseResume,
                job: {
                  title: job.title ?? "",
                  company: job.company ?? "",
                  location: job.location ?? "",
                  url: job.url ?? "",
                  tags: job.tags ?? [],
                  description: String(job.description ?? "").slice(0, 2500),
                },
                outputShape: {
                  resumeText: "complete tailored resume text",
                  strategy: ["short truthful change", "short truthful change"],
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
      if (output) {
        const parsed = JSON.parse(output.match(/\{[\s\S]*\}/)?.[0] ?? output) as {
          resumeText?: string;
          strategy?: string[];
        };
        return toModifiedResume(job, index, parsed.resumeText || baseResume, parsed.strategy ?? []);
      }
    } catch {
      // Fall back to deterministic tailoring below for this job.
    }
  }

  return toModifiedResume(job, index, locallyTailorResume(baseResume, job), [
    "Reordered summary language around the job title.",
    "Emphasized relevant skills already present in the base resume.",
    "Kept all experience truthful and based on the original resume.",
  ]);
}

function toModifiedResume(job: ModifierJob, index: number, resumeText: string, strategy: string[]): ModifiedResume {
  const title = String(job.title || `Job Listing ${index + 1}`).trim();
  const company = String(job.company || "").trim();
  return {
    index: index + 1,
    jobId: String(job.id || `job-${index + 1}`),
    title,
    company,
    fileName: `${slugify(company || "company")}-${slugify(title) || `job-${index + 1}`}-resume.pdf`,
    resumeText,
    strategy: cleanStringArray(strategy).slice(0, 6),
  };
}

function locallyTailorResume(baseResume: string, job: ModifierJob) {
  const title = String(job.title || "target role").trim();
  const description = `${job.title ?? ""} ${job.description ?? ""} ${(job.tags ?? []).join(" ")}`.toLowerCase();
  const focus = [
    description.match(/\b(data|analyst|report|excel|sql|dashboard|analytics?)\b/) ? "data analysis, Excel, reporting, and structured problem solving" : "",
    description.match(/\b(operation|logistics|inventory|warehouse|supply chain|coordinator)\b/)
      ? "operations coordination, inventory awareness, quality tracking, and high-volume workflow management"
      : "",
    description.match(/\b(admin|office|customer|communication|document|clerical)\b/)
      ? "administrative support, communication, document handling, and dependable follow-through"
      : "",
  ].filter(Boolean);

  return [
    "Yonathan Dagnachew",
    "Holliston, Massachusetts",
    "",
    "Target Role",
    title,
    "",
    "Professional Summary",
    `Entry-level candidate with an economics and mathematics background, hands-on operations experience, and practical AI/productivity tooling exposure. For this role, emphasis is on ${focus.join("; ") || "Excel, communication, operational discipline, and fast learning"}.`,
    "",
    baseResume,
  ].join("\n");
}

function cleanStringArray(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map(String).map((item) => item.trim()).filter(Boolean);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
