import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { BriefcaseBusiness, Search, SlidersHorizontal, Flame, Clock, Landmark, ChevronRight, Building2, ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JobFilterPanel } from "@/components/job-filter-panel";
import { AppBottomNav } from "@/components/app-bottom-nav";
import { HomeAdvertisement } from "@/components/home-advertisement";
import { JobPositionCategories } from "@/components/job-position-categories";
import { HomeJobPosters } from "@/components/home-job-posters";
import { addRecent, loadRecent, storeRecent } from "@/lib/recent-searches";
import { positionsQueryOptions } from "@/lib/job-positions-query";
import { useQuery } from "@tanstack/react-query";
import { filterJobs, isUrgent, publishedAgo, publishedInLastDaysCount, searchSuggestions, type JobListItem, type JobListMode } from "@/lib/job-list";
import { contractFamiliesIn } from "@/lib/job-contracts";
import { useEmployerLogo } from "@/hooks/use-employer-logo";
import { cn } from "@/lib/utils";
import { useNewJobOffers } from "@/hooks/use-new-job-offers";
import { isNewUnseenOffer, newUnseenOffers } from "@/lib/new-job-offers";
import { NewOffersNotice } from "@/components/new-offers-notice";
import { HomeProBar } from "@/components/home-pro-bar";
import { proBarSlotIndex } from "@/lib/pro-bar";
import { HomeSearchBar } from "@/components/home-search-bar";

function EmployerLogo({ job, usePoster }: { job: JobListItem; usePoster: boolean }) {
  const { src, ref, onError } = useEmployerLogo(job.fotoEmpresa?.trim() || job.image?.trim() || null, usePoster ? job.poster?.trim() || null : null);
  return <div className="job-logo">{src ? <img ref={ref} src={src} alt={job.Empresa || "Empresa"} onError={onError} /> : <Building2 aria-hidden="true" />}</div>;
}

const CARD_BATCH = 40;
const POSITIONS_AFTER = 5;

export function JobListScreen({ jobs, variant = "home", categoryTitle }: { jobs: JobListItem[]; variant?: "home" | "search" | "category" | "llamados"; categoryTitle?: string }) {
  const router = useRouter();
  const newOffers = useNewJobOffers(jobs);
  const isNew = (job: JobListItem) => newOffers ? isNewUnseenOffer(job, newOffers.seen, newOffers.now) : false;
  const isSearch = variant === "search";
  const isHome = variant === "home";
  const accountScope = newOffers?.userId || "guest";
  const [newOnlyScope, setNewOnlyScope] = useState<string | null>(null);
  const newOnly = isHome && newOnlyScope === accountScope;
  const unseenJobs = newOffers ? newUnseenOffers(jobs, newOffers.seen, newOffers.now) : [];
  const positions = useQuery({ ...positionsQueryOptions, enabled: isHome });
  const [search, setSearch] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => { if (isSearch) setRecent(loadRecent()); }, [isSearch]);
  const updateRecent = (next: string[]) => { setRecent(next); storeRecent(next); };
  const remember = (term: string) => { if (isSearch) updateRecent(addRecent(loadRecent(), term)); };
  const [mode, setMode] = useState<JobListMode>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [department, setDepartment] = useState("");
  const [contract, setContract] = useState("");
  const [limit, setLimit] = useState(CARD_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const visible = filterJobs(newOnly ? unseenJobs : jobs, search, mode, department, contract);
  const idle = isSearch && !search.trim();
  const shown = idle ? [] : visible.slice(0, limit);
  const proBarSlot = proBarSlotIndex(shown.length);
  const suggestions = isSearch ? searchSuggestions(jobs, search) : [];
  const positionsBlock = isHome && positions.data ? <JobPositionCategories positions={positions.data} jobs={jobs} /> : null;

  // Restart incremental rendering whenever the result set changes.
  useEffect(() => { setLimit(CARD_BATCH); }, [search, mode, department, contract, newOnly]);

  // Mount the next batch only when the user scrolls near the end.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || shown.length >= visible.length) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) setLimit(current => current + CARD_BATCH);
    }, { rootMargin: "600px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [shown.length, visible.length]);
  const contracts = contractFamiliesIn(jobs);
  const tabs = [
    { id: "all" as const, label: "Todas", icon: BriefcaseBusiness, count: `+${publishedInLastDaysCount(jobs)}` },
    { id: "urgent" as const, label: "Urgentes", icon: Flame, count: undefined },
    { id: "latest" as const, label: "Últimos", icon: Clock, count: Math.min(36, jobs.length) },
  ];
  return <main className={cn("employment-screen", isSearch && "search-screen")}>
    <h1 className={categoryTitle ? "position-jobs-title" : "sr-only"}>{categoryTitle || "Empleos en Uruguay"}</h1>
    {isHome && <HomeAdvertisement />}
    {isHome && newOffers && <NewOffersNotice key={accountScope} count={unseenJobs.length} signature={unseenJobs.map(job => job.id).sort((a, b) => a - b).join(",")} onView={() => { setNewOnlyScope(accountScope); setMode("all"); setDepartment(""); setContract(""); }} />}
    <header className="employment-header">
      {isHome ? <HomeSearchBar /> : <div className="employment-search-row">
        {!isHome && <Button variant="ghost" size="icon" className="search-back" aria-label="Volver" onClick={() => (window.history.length > 1 ? router.history.back() : router.navigate({ to: isSearch || variant === "llamados" ? "/" : "/puestos" }))}><ArrowLeft /></Button>}
        {!isHome
          ? <div className="employment-search"><Search aria-hidden="true" /><Input autoFocus={isSearch} type="search" aria-label="Buscar un puesto de trabajo" placeholder={variant === "llamados" ? "Buscar llamados públicos" : categoryTitle ? "Buscar en este puesto" : "Busca un puesto de trabajo"} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") remember(search); }} />{search && <Button variant="ghost" size="icon" className="search-clear" aria-label="Borrar búsqueda" onClick={() => setSearch("")}><X /></Button>}</div>
          : <Link to="/buscar" preload="intent" preloadDelay={0} className="employment-search employment-search-link" aria-label="Buscar un puesto de trabajo"><Search aria-hidden="true" /><span>Busca un puesto de trabajo</span></Link>}
        <Button variant="outline" size="icon" className={cn("employment-filter", (department || contract) && "filter-active")} aria-label="Filtrar empleos" title="Filtrar empleos" onClick={() => setFiltersOpen(true)}><SlidersHorizontal /></Button>
      </div>}
      {isHome && <div className="home-browse-row"><div className="employment-tabs" role="tablist" aria-label="Tipo de empleos">
        {tabs.map(({ id, label, icon: Icon, count }) => <Button key={id} role="tab" aria-selected={!newOnly && mode === id} variant="ghost" className={cn("employment-tab", !newOnly && mode === id && "selected")} onClick={() => { setMode(id); setNewOnlyScope(null); }}><Icon /><span>{label}</span>{count !== undefined && <span className="tab-count">{count}</span>}</Button>)}
        <Link to="/llamados-publicos" preload="intent" preloadDelay={0} className="employment-tab"><Landmark /><span>Llamados</span></Link>
      </div><Button variant="outline" size="icon" className={cn("employment-filter home-browse-filter", (department || contract) && "filter-active")} aria-label="Filtrar empleos" title="Filtrar empleos" onClick={() => setFiltersOpen(true)}><SlidersHorizontal /></Button></div>}
    </header>
    {newOnly && <div className="new-offers-selection"><span>Nuevas sin ver · {unseenJobs.length}</span><Button variant="link" onClick={() => setNewOnlyScope(null)}>Ver todas</Button></div>}
    {idle && recent.length > 0 && <section className="recent-searches" aria-labelledby="recent-searches-title">
      <header><h2 id="recent-searches-title">Búsquedas recientes</h2><button type="button" onClick={() => updateRecent([])}>Borrar todo</button></header>
      <ul>{recent.map(term => <li key={term} className="recent-chip"><button type="button" onClick={() => { setSearch(term); remember(term); }}>{term}</button><button type="button" aria-label={`Borrar ${term}`} onClick={() => updateRecent(recent.filter(x => x !== term))}><X aria-hidden="true" /></button></li>)}</ul>
    </section>}
    {idle && <div className="search-idle"><Search aria-hidden="true" /><p>Escribí un puesto, empresa o ciudad para ver ofertas.</p></div>}
    {suggestions.length > 0 && <ul className="search-suggestions" aria-label="Sugerencias de búsqueda">{suggestions.map(title => <li key={title}><button type="button" onClick={() => { setSearch(title); remember(title); }}><Search aria-hidden="true" /><span>{title}</span></button></li>)}</ul>}
    <section className="employment-list" aria-label="Empleos disponibles">
      {shown.map((job, index) => <Fragment key={job.id}>
        <Link className={cn("employment-card", job.isFeatured && "featured", isUrgent(job) && "urgent")} to="/llamado/$jobId" params={{ jobId: String(job.id) }} preload="intent" preloadDelay={0} onClick={() => remember(search)}>
        {isNew(job) && <span className="new-offer-badge">Nuevo</span>}
        <div className="employment-card-main"><EmployerLogo job={job} usePoster={isHome} /><div className="employment-copy"><p className="employment-company">{job.Empresa || "Empresa"}</p><h2 title={job.titulo || "Oferta de empleo"}>{job.titulo || "Oferta de empleo"}</h2><p className="employment-description">{job.descripcion}</p></div><span className="employment-arrow"><ChevronRight aria-hidden="true" /></span></div>
        <div className="employment-meta"><span className="location-chip"><span className="location-pin" aria-hidden="true">📍</span><span>{job.ubicacion || job.ciudad || "Uruguay"}</span></span><span className="date-chip"><Clock aria-hidden="true" />{publishedAgo(job.created_at)}</span></div>
        {(job.isLlamado || job.isFeatured || isUrgent(job)) && <div className="employment-badges">{job.isLlamado && <span className="llamado-badge">Llamado público</span>}{job.isFeatured && <span>Destacada</span>}{isUrgent(job) && <span>Urgente</span>}</div>}
      </Link>
        {positionsBlock && index === POSITIONS_AFTER - 1 && positionsBlock}
        {isHome && index === proBarSlot && <HomeProBar />}
        {isHome && index === 7 && <HomeJobPosters jobs={visible} />}
      </Fragment>)}
      {positionsBlock && shown.length < POSITIONS_AFTER && positionsBlock}
      {isHome && proBarSlot < 0 && shown.length > 0 && <HomeProBar />}
      {!idle && !visible.length && <div className="employment-empty"><Search /><h2>No se encontraron empleos</h2><Button variant="outline" onClick={() => { setSearch(""); setDepartment(""); setContract(""); setMode("all"); }}>Ver todos</Button></div>}
      {!idle && shown.length < visible.length && <div ref={sentinelRef} className="employment-list-sentinel" aria-hidden="true" />}
    </section>
    <AppBottomNav active="empleos" />
    <JobFilterPanel open={filtersOpen} onOpenChange={setFiltersOpen} value={{ mode, department, contract }} contracts={contracts} onApply={(value) => { setMode(value.mode); setDepartment(value.department); setContract(value.contract); }} />
  </main>;
}