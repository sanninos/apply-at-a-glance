import { markRadarSeen } from '@/lib/radar-badge';
/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { BriefcaseBusiness, ChevronRight, LocateFixed, MapPin, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AppBottomNav } from '@/components/app-bottom-nav';
import { useEmployerLogo } from '@/hooks/use-employer-logo';
import { loadRadarMap } from '@/lib/google-map-loader';
import { createRadarPinElement } from '@/lib/radar-pins';
import type { RadarJob } from '@/lib/radar-jobs';

// Zoom 14 en Montevideo ≈ 7,8 m/px: en un celular se ven unos 3 km de ancho (~10 km² o algo más).
const RADAR_ZOOM = 14;
const MONTEVIDEO = { lat: -34.9011, lng: -56.1645 };

// Coordenadas seguras: acepta números o strings y descarta lo inválido.
function toLatLng(position: { lat: unknown; lng: unknown } | null | undefined) {
  if (!position) return null;
  const lat = Number(position.lat);
  const lng = Number(position.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function RadarScreen({ jobs, search, onSearch }: { jobs: RadarJob[]; search: string; onSearch: (value: string) => void }) {
  const navigate = useNavigate();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Cargando mapa…');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<RadarJob | null>(null);
  useEffect(() => { if (selected) markRadarSeen([String(selected.id)]); }, [selected]);

  const visible = useMemo(() => {
    const term = search.toLocaleLowerCase();
    return jobs.filter((job) => `${job.titulo || ''} ${job.Empresa || ''} ${job.ubicacion || ''} ${job.ciudad || ''}`.toLocaleLowerCase().includes(term));
  }, [jobs, search]);

  useEffect(() => {
    let cancelled = false;
    // Maps cannot be validated on sandbox or credential-bearing preview origins.
    if (location.hostname === 'localhost' || location.hostname.includes('-devserver-')) {
      setMessage('El mapa estará disponible al abrir la app publicada.');
      return;
    }
    loadRadarMap().then(() => {
      if (cancelled || !container.current) return;
      map.current = new google.maps.Map(container.current, {
        center: MONTEVIDEO, zoom: RADAR_ZOOM, disableDefaultUI: true,
        clickableIcons: false, gestureHandling: 'greedy',
        styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
      });
      setReady(true);
      setMessage('');
    }).catch((error: unknown) => { if (!cancelled) setMessage(error instanceof Error ? error.message : 'No pudimos cargar el mapa.'); });
    return () => { cancelled = true; map.current = null; setReady(false); };
  }, []);

  // Si el usuario ya autorizó la ubicación, se centra ahí; si no, el mapa queda en Montevideo.
  // No se pide el permiso automáticamente: eso queda para el botón "Mi ubicación".
  useEffect(() => {
    if (!ready || !navigator.geolocation || !navigator.permissions?.query) return;
    let cancelled = false;
    navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (cancelled || status.state !== 'granted') return;
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (cancelled) return;
        map.current?.setCenter({ lat: coords.latitude, lng: coords.longitude });
        map.current?.setZoom(RADAR_ZOOM);
      }, () => { /* sin ubicación: se queda en Montevideo */ }, { timeout: 10000 });
    }).catch(() => { /* Permissions API no disponible: se queda en Montevideo */ });
    return () => { cancelled = true; };
  }, [ready]);

  useEffect(() => {
    const current = map.current;
    if (!ready || !current) return;

    // Cada pin muestra la foto de la empresa, luego el afiche de la oferta y por
    // último el placeholder compartido: el mismo orden que el logo de las cards del home.
    const located = visible
      .map((job) => ({ job, latLng: toLatLng(job.position as { lat: unknown; lng: unknown }) }))
      .filter((item): item is { job: RadarJob; latLng: { lat: number; lng: number } } => item.latLng !== null);

    const pins = located.map(({ job, latLng }) => {
      const pin = new google.maps.OverlayView();
      const element = createRadarPinElement(job, () => {
        markRadarSeen([String(job.id)]);
        navigate({ to: '/llamado/$jobId', params: { jobId: String(job.id) } });
      });
      const position = new google.maps.LatLng(latLng.lat, latLng.lng);

      // El elemento vive dentro de un pane que Google desplaza al arrastrar el mapa,
      // así que se posiciona con coordenadas del pane (DivPixel), no del contenedor.
      element.style.position = 'absolute';
      element.style.transform = 'translate(-50%, -100%)';

      pin.onAdd = () => { pin.getPanes()?.overlayMouseTarget?.appendChild(element); };
      pin.draw = () => {
        const point = pin.getProjection()?.fromLatLngToDivPixel(position);
        if (!point) return;
        element.style.left = `${point.x}px`;
        element.style.top = `${point.y}px`;
      };
      pin.onRemove = () => { element.remove(); };
      pin.setMap(current);
      return pin;
    });

    // Si la proyección no estaba lista en el primer draw, se reposiciona al quedar el mapa quieto.
    const idle = google.maps.event.addListenerOnce(current, 'idle', () => pins.forEach((pin) => pin.draw()));

    return () => {
      idle.remove();
      pins.forEach((pin) => pin.setMap(null));
    };
  }, [visible, ready, navigate]);

  function locate() {
    if (!navigator.geolocation) { setNotice('Este dispositivo no permite obtener tu ubicación.'); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      map.current?.panTo({ lat: coords.latitude, lng: coords.longitude });
      map.current?.setZoom(RADAR_ZOOM);
      setNotice('');
    }, () => setNotice('No pudimos obtener tu ubicación. Revisá el permiso de ubicación.'), { timeout: 10000 });
  }

  return <main className="radar-screen">
    <h1 className="sr-only">Radar de empleos</h1>
    <div ref={container} className="radar-map" aria-label="Mapa de ofertas de trabajo" />
    {message && <div className="radar-map-message"><MapPin /><p>{message}</p></div>}
    <div className="radar-toolbar">
      <Button variant="outline" className="radar-count" onClick={() => setOpen(true)}><BriefcaseBusiness /><span>{visible.length} {visible.length === 1 ? 'oferta de trabajo encontrada' : 'ofertas de trabajo encontradas'}</span></Button>
      <Button variant="outline" size="icon" className="radar-filter" aria-label="Filtrar ofertas del Radar" title="Filtrar ofertas" onClick={() => setOpen(true)}><SlidersHorizontal /></Button>
    </div>
    {!visible.length && <div className="radar-empty">No hay ofertas con ubicación{search ? ' para esta búsqueda' : ''}.</div>}
    {notice && <p role="status" className="radar-notice">{notice}</p>}
    <Button size="icon" className="radar-locate" title="Mi ubicación" aria-label="Centrar en mi ubicación" onClick={locate}><LocateFixed /></Button>
    {selected && <div className="radar-selected"><Button variant="ghost" size="icon" className="radar-close" aria-label="Cerrar oferta" onClick={() => setSelected(null)}><X /></Button><RadarOffer job={selected} /></div>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="radar-dialog">
        <DialogTitle>Ofertas en el Radar</DialogTitle>
        <DialogDescription>Ofertas con ubicación publicada.</DialogDescription>
        <Input aria-label="Buscar ofertas en Radar" placeholder="Puesto, empresa o ubicación" value={search} onChange={(event) => onSearch(event.target.value)} />
        <div className="radar-results">{visible.map((job) => <Button key={job.id} variant="ghost" className="radar-result" onClick={() => {
          setSelected(job);
          setOpen(false);
          const latLng = toLatLng(job.position as { lat: unknown; lng: unknown });
          if (latLng) map.current?.panTo(latLng);
        }}><span className="location-pin" aria-hidden="true">📍</span><span>{job.titulo || 'Oferta de empleo'}<small>{job.ubicacion || job.ciudad || 'Uruguay'}</small></span><ChevronRight /></Button>)}</div>
        {!visible.length && <p className="text-sm text-muted-foreground">No hay ofertas para esta búsqueda.</p>}
      </DialogContent>
    </Dialog>
    <AppBottomNav active="radar" />
  </main>;
}

function RadarOffer({ job }: { job: RadarJob }) {
  const { src, ref, onError } = useEmployerLogo(job.fotoEmpresa || job.image, job.poster);
  return <Link to="/llamado/$jobId" params={{ jobId: String(job.id) }} preload="intent" preloadDelay={0} className="radar-offer">
    <div className="job-logo">{src ? <img ref={ref} src={src} onError={onError} alt={job.Empresa || 'Empresa'} /> : <BriefcaseBusiness />}</div>
    <div className="social-summary-copy"><p className="social-summary-title">{job.titulo || 'Oferta de empleo'}</p><p className="social-summary-loc"><span className="location-pin" aria-hidden="true">📍</span><span>{job.ubicacion || job.ciudad || 'Uruguay'}</span></p><p className="social-summary-company">{job.Empresa || 'Empresa'}</p></div>
    <span className="employment-arrow"><ChevronRight /></span>
  </Link>;
}
