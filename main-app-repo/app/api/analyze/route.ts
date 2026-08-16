import { NextRequest, NextResponse } from "next/server";

type Profile = {
  headline: string;
  targetRoles: string[];
  searchQueries: string[];
  strengths: string[];
  keywords: string[];
  notes: string[];
};

const fallbackProfile: Profile = {
  headline: "Entry-level operations, data, and AI-enabled productivity candidate",
  targetRoles: [
    "Junior Data Analyst",
    "Operations Coordinator",
    "Logistics Coordinator",
    "Inventory Analyst",
    "Administrative Assistant",
    "AI Operations Assistant",
  ],
  searchQueries: [
    "entry level operations coordinator",
    "entry level data analyst",
    "entry level inventory coordinator",
    "entry level administrative assistant",
    "entry level logistics coordinator",
  ],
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
    "Search analyst and coordinator roles where Excel, reporting, operations, inventory, or logistics are central.",
    "For stronger matches, prioritize postings that mention training, junior level, associate level, or no advanced degree requirement.",
  ],
};

export async function POST(request: NextRequest) {
  const { resume } = await request.json();
  const cleanResume = String(resume ?? "").slice(0, 12000);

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
          model: process.env.ANTHROPIC_RESUME_MODEL ?? process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
          max_tokens: 1200,
          system:
            "Read this resume and determine the top 5 best entry-level jobs to search for that this resume would fit. Return only strict JSON with headline, targetRoles, searchQueries, strengths, keywords, and notes arrays. searchQueries must contain exactly 5 simple Google Jobs search queries. Every search query must start with the exact words entry level. Do not use junior, associate, assistant, coordinator, trainee, intern, or new grad as the entry-level marker unless those words are part of the actual role title after entry level. Every query must be one plain job title or role family, must not use OR/AND/quotes/commas, must avoid location words, must be correctly spelled, and must be meaningfully different from the other 4 queries, not just a synonym or reordered version. Before answering, verify: exactly 5 queries, all start with entry level, all unique job families, all spelled correctly. Do not include markdown.",
          messages: [
            {
              role: "user",
              content: `Resume:\n${cleanResume}`,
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
        return NextResponse.json({ mode: "claude", profile: parseJsonProfile(output) });
      }
    } catch {
      // Fall back to the next configured provider or deterministic analysis below.
    }
  }

  if (process.env.OPENAI_API_KEY) {
    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL ?? "gpt-5-mini",
          input: [
            {
              role: "system",
              content:
                "You analyze resumes for entry-level job search targeting. Return only strict JSON with headline, targetRoles, strengths, keywords, and notes arrays.",
            },
            {
              role: "user",
              content: `Resume:\n${cleanResume}`,
            },
          ],
          text: {
            format: {
              type: "json_schema",
              name: "resume_job_profile",
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["headline", "targetRoles", "searchQueries", "strengths", "keywords", "notes"],
                properties: {
                  headline: { type: "string" },
                  targetRoles: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 8 },
                  searchQueries: { type: "array", items: { type: "string" }, minItems: 5, maxItems: 5 },
                  strengths: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 8 },
                  keywords: { type: "array", items: { type: "string" }, minItems: 8, maxItems: 18 },
                  notes: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 5 },
                },
              },
            },
          },
        }),
      });
      const result = await response.json();
      const output = result.output_text ?? result.output?.[0]?.content?.[0]?.text;
      if (output) {
        return NextResponse.json({ mode: "ai", profile: JSON.parse(output) });
      }
    } catch {
      // Fall back to deterministic analysis below.
    }
  }

  return NextResponse.json({ mode: "local", profile: scoreResume(cleanResume) });
}

function parseJsonProfile(output: string): Profile {
  const json = output.match(/\{[\s\S]*\}/)?.[0] ?? output;
  const parsed = JSON.parse(json) as Profile;
  return {
    headline: String(parsed.headline ?? fallbackProfile.headline),
    targetRoles: cleanStringArray(parsed.targetRoles, fallbackProfile.targetRoles, 8),
    searchQueries: cleanEntryLevelSearchQueries(parsed.searchQueries, fallbackProfile.searchQueries),
    strengths: cleanStringArray(parsed.strengths, fallbackProfile.strengths, 8),
    keywords: cleanStringArray(parsed.keywords, fallbackProfile.keywords, 18),
    notes: cleanStringArray(parsed.notes, fallbackProfile.notes, 5),
  };
}

function cleanStringArray(value: unknown, fallback: string[], max: number) {
  if (!Array.isArray(value)) return fallback;
  const clean = value.map(String).map((item) => item.trim()).filter(Boolean);
  return clean.length ? [...new Set(clean)].slice(0, max) : fallback;
}

function cleanEntryLevelSearchQueries(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback.slice(0, 5);

  const distinct: string[] = [];
  const seenFamilies = new Set<string>();
  for (const raw of value) {
    const query = repairSearchQuery(String(raw).trim());
    if (!query) continue;

    const entryQuery = forceEntryLevelPrefix(query);
    const family = normalizeQueryFamily(entryQuery);
    if (seenFamilies.has(family)) continue;

    seenFamilies.add(family);
    distinct.push(entryQuery);
    if (distinct.length === 5) break;
  }

  for (const fallbackQuery of fallback) {
    const family = normalizeQueryFamily(fallbackQuery);
    if (!seenFamilies.has(family)) {
      seenFamilies.add(family);
      distinct.push(fallbackQuery);
    }
    if (distinct.length === 5) break;
  }

  return distinct.slice(0, 5);
}

function normalizeQueryFamily(query: string) {
  return query
    .toLowerCase()
    .replace(/\b(entry level|entry|junior|associate|assistant|coordinator|trainee|intern|new grad|jobs?|role|roles)\b/g, "")
    .replace(/\b(analyst|specialist|clerk|operator)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .sort()
    .join(" ");
}

function repairSearchQuery(query: string) {
  return query
    .replace(/\bunior\b/gi, "")
    .replace(/\bjunior\b/gi, "")
    .replace(/\bentrylevel\b/gi, "entry level")
    .replace(/\bentry-level\b/gi, "entry level")
    .replace(/\s+/g, " ")
    .trim();
}

function forceEntryLevelPrefix(query: string) {
  const withoutMarker = query
    .replace(/^entry\s+level\s+/i, "")
    .replace(/^(junior|unior|associate|trainee|intern|new grad)\s+/i, "")
    .trim();
  return `entry level ${withoutMarker}`.trim();
}

function scoreResume(resume: string): Profile {
  const lower = resume.toLowerCase();
  const profile = structuredClone(fallbackProfile);

  if (lower.includes("python")) profile.targetRoles.unshift("Entry-Level Python Analyst");
  if (lower.includes("visual basic") || lower.includes("excel")) profile.targetRoles.unshift("Excel Reporting Assistant");
  if (lower.includes("warehouse") || lower.includes("packages")) profile.targetRoles.unshift("Warehouse Operations Coordinator");
  if (lower.includes("economics")) profile.targetRoles.unshift("Research Assistant");

  profile.targetRoles = [...new Set(profile.targetRoles)].slice(0, 8);
  profile.searchQueries = profile.targetRoles
    .slice(0, 5)
    .map((role) => `entry level ${role.toLowerCase()}`);
  profile.searchQueries = cleanEntryLevelSearchQueries(profile.searchQueries, fallbackProfile.searchQueries);
  return profile;
}
