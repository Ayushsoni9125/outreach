"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import type { FounderRecommendationItem } from "@/services/discovery.service";
import { getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";

interface DiscoveryClientProps {
  initialData: {
    items: FounderRecommendationItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    facets: {
      industries: string[];
      locations: string[];
      stages: string[];
    };
  };
}

export function DiscoveryClient({ initialData }: DiscoveryClientProps) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");
  const [stage, setStage] = useState("");
  const [sort, setSort] = useState<"score" | "name" | "recent">("score");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function fetchRecommendations(nextPage = page) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (industry) params.set("industry", industry);
      if (location) params.set("location", location);
      if (stage) params.set("stage", stage);
      params.set("sort", sort);
      params.set("page", String(nextPage));
      params.set("pageSize", "12");

      const res = await fetch(`/api/recommendations?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load recommendations.");
        return;
      }
      setData(json);
      setPage(json.page);
    } catch {
      setError("Network error while loading recommendations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRecommendations(1);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, industry, location, stage, sort]);

  async function handleToggleSave(founderId: string, currentlySaved: boolean) {
    setSavingId(founderId);
    try {
      const res = currentlySaved
        ? await fetch(`/api/saved?founderId=${encodeURIComponent(founderId)}`, {
            method: "DELETE",
          })
        : await fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ founderId }),
          });

      if (res.ok) {
        setData((prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            item.founder.id === founderId
              ? { ...item, isSaved: !currentlySaved }
              : item
          ),
        }));
      }
    } finally {
      setSavingId(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setIndustry("");
    setLocation("");
    setStage("");
    setSort("score");
  }

  const hasFilters = Boolean(search || industry || location || stage);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
            Curated Directory &amp; Matching
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Discover Indian Startup Founders
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Deterministic recommendations scored by skills, industry, stage,
            location, and verifiable background overlap.
          </p>
        </div>
        <div className="font-mono text-xs text-ink-muted">
          Showing {data.items.length} of {data.total} founders
        </div>
      </div>

      {/* Search & Filters */}
      <search className="rounded-xl border border-border bg-surface p-4 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchRecommendations(1);
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="relative lg:col-span-2">
            <label htmlFor="disc-search" className="visually-hidden">
              Search founders, startups, or tech stack
            </label>
            <Search
              className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="disc-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search founder, startup, tech stack..."
              className="pl-9"
            />
          </div>

          <div>
            <label htmlFor="disc-industry" className="visually-hidden">
              Filter by industry
            </label>
            <Select
              id="disc-industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            >
              <option value="">All industries</option>
              {data.facets.industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="disc-location" className="visually-hidden">
              Filter by headquarters
            </label>
            <Select
              id="disc-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            >
              <option value="">All cities</option>
              {data.facets.locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex gap-2">
            <label htmlFor="disc-sort" className="visually-hidden">
              Sort founders
            </label>
            <Select
              id="disc-sort"
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as "score" | "name" | "recent")
              }
            >
              <option value="score">Best match</option>
              <option value="name">Name (A–Z)</option>
              <option value="recent">Recently verified</option>
            </Select>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="disc-stage" className="text-xs font-medium text-ink-muted">
              Stage:
            </label>
            <Select
              id="disc-stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="h-8 w-auto text-xs"
            >
              <option value="">All stages</option>
              {data.facets.stages.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      </search>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface py-16 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Scoring founder matches...
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
          title="No founders match these filters"
          description="Try clearing a city or industry filter, or search for another keyword."
          action={
            <Button type="button" variant="secondary" onClick={clearFilters}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((item) => (
            <article
              key={item.founder.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-2xs transition-colors hover:border-border-strong"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted font-mono text-xs font-semibold text-ink">
                      {getInitials(item.founder.fullName)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-ink">
                        <Link
                          href={`/founders/${item.founder.slug}`}
                          className="hover:text-accent hover:underline"
                        >
                          {item.founder.fullName}
                        </Link>
                      </h2>
                      <p className="truncate text-xs text-ink-muted">
                        {item.founder.role} &middot;{" "}
                        <span className="font-medium text-ink">
                          {item.startup.name}
                        </span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral">{item.startup.industry}</Badge>
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {item.startup.headquarters}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 rounded-lg border border-emerald-200 bg-accent-soft px-2.5 py-1 text-center">
                    <span className="block font-mono text-base font-semibold leading-none text-accent">
                      {item.matchScore}
                    </span>
                    <span className="font-mono text-[10px] text-accent-ink">
                      SCORE
                    </span>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                  {item.founder.relevantExperience}
                </p>

                {/* Genuine Match Reasons */}
                <div className="mt-4 space-y-1.5 rounded-lg border border-border/80 bg-canvas p-3">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    Why relevant
                  </p>
                  {item.matchReasons.length > 0 ? (
                    item.matchReasons.slice(0, 2).map((reason, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-1.5 text-xs text-ink"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span>{reason.evidence}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-ink-muted">
                      Add skills and preferred industries in your profile to
                      surface tailored overlap reasons.
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                <Button
                  type="button"
                  size="sm"
                  variant={item.isSaved ? "secondary" : "outline"}
                  disabled={savingId === item.founder.id}
                  onClick={() =>
                    void handleToggleSave(item.founder.id, item.isSaved)
                  }
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 ${
                      item.isSaved ? "fill-accent text-accent" : ""
                    }`}
                    aria-hidden="true"
                  />
                  {item.isSaved ? "Saved" : "Save Founder"}
                </Button>

                <Link
                  href={`/founders/${item.founder.slug}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
                >
                  <span>View Profile &amp; Draft</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {data.totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="font-mono text-xs text-ink-muted">
            Page {data.page} of {data.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={data.page <= 1 || loading}
              onClick={() => void fetchRecommendations(data.page - 1)}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={data.page >= data.totalPages || loading}
              onClick={() => void fetchRecommendations(data.page + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
