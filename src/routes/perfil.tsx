import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { UserCircle, Megaphone, Bell, UsersRound, ListTodo, ChartNoAxesColumnIncreasing, LogOut, ChevronRight, Download, Trash2, GraduationCap, Bookmark, Building2, Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { AppBottomNav } from '@/components/app-bottom-nav';
import { useAccess } from '@/components/access-provider';
import { useAccessDialog } from '@/components/access-dialog';
import { supabase } from '@/integrations/supabase/client';
import { AccountDeletion } from '@/components/account-deletion';
import { SubscriptionCard } from '@/components/subscription-card';
import { useSubscription } from '@/components/subscription-provider';
import { activeSearchDaysLeft, activeSearchUntil, isActiveSearch } from '@/lib/active-search';
import { isAnonymousUser } from '@/lib/anonymous-access';

export const Route = createFileRoute('/perfil')({
  head: () => ({ meta: [
    { title: 'URUJOBS · Mi perfil' },
    { name: 'description', content: 'Tu cuenta, comunicaciones y accesos personales en URUJOBS.' },
    { property: 'og:title', content: 'URUJOBS · Mi perfil' },
    { property: 'og:description', content: 'Consultá tu cuenta y tus accesos personales en URUJOBS.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: ProfileScreen,
});

type AccountType = 'postulante' | 'empresa';
const ACCOUNT_TYPES = [
  { value: 'postulante' as const, label: 'Postulante', hint: 'Buscá y postulate a ofertas', Icon: UserCircle },
  { value: 'empresa' as const, label: 'Business', hint: 'Cuenta para tu empresa', Icon: Building2 },
];

function ProfileBlock({ title, subtitle, children, className = '' }: { title: string; subtitle: string; children: ReactNode; className?: string }) {
  return <section className={`profile-block ${className}`}>
    <header className="profile-heading"><h2>{title}</h2><p>{subtitle}</p></header>
    {children}
  </section>;
}

function ProfileScreen() {
  const { user, ready } = useAccess();
  const anonymous = isAnonymousUser(user);
  const { open: openAccess } = useAccessDialog();
  const subscription = useSubscription();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [error, setError] = useState('');
  const profile = useQuery({
    queryKey: ['access-profile', user?.id],
    enabled: ready && Boolean(user),
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from('profiles').select('full_name, account_type, busqueda_activa_hasta').eq('id', user.id).single();
      if (error) throw error;
      return data;
    },
  });
  async function signOut() {
    setBusy(true); setError('');
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) { setError('No pudimos cerrar tu sesión. Intentá nuevamente.'); return; }
    void navigate({ to: '/auth', replace: true });
  }
  const fullName = profile.data?.full_name;
  const accountType = (profile.data?.account_type ?? 'postulante') as AccountType;
  const isCompany = Boolean(user) && accountType === 'empresa';
  const [typeError, setTypeError] = useState('');
  const [savingType, setSavingType] = useState(false);
  async function changeAccountType(next: AccountType) {
    if (!user || next === accountType || savingType) return;
    setSavingType(true); setTypeError('');
    const { error } = await supabase.from('profiles').update({ account_type: next }).eq('id', user.id);
    setSavingType(false);
    if (error) { setTypeError('No pudimos cambiar el tipo de cuenta. Intentá nuevamente.'); return; }
    await queryClient.invalidateQueries({ queryKey: ['access-profile', user.id] });
  }
  const searchUntil = profile.data?.busqueda_activa_hasta ?? null;
  const searching = isActiveSearch(searchUntil);
  const daysLeft = activeSearchDaysLeft(searchUntil);
  const [savingSearch, setSavingSearch] = useState(false);
  const [searchError, setSearchError] = useState('');
  async function setActiveSearch(on: boolean) {
    if (!user || savingSearch) return;
    setSavingSearch(true); setSearchError('');
    const { error } = await supabase.from('profiles').update({ busqueda_activa_hasta: on ? activeSearchUntil() : null }).eq('id', user.id);
    setSavingSearch(false);
    if (error) { setSearchError('No pudimos actualizar tu búsqueda activa. Intentá nuevamente.'); return; }
    await queryClient.invalidateQueries({ queryKey: ['access-profile', user.id] });
  }
  return <main className="profile-screen">
    <h1 className="sr-only">Mi perfil</h1>
    <ProfileBlock title="CUENTA" subtitle="Datos de tu sesión en Urujobs">
      <div className="profile-account-row">
        <span className="profile-icon-tile"><UserCircle /></span>
        <div className="profile-account-copy">
          {user ? anonymous ? <><strong>Cuenta de este teléfono</strong><p>Sesión anónima · tus datos quedan en este dispositivo</p></> : <>{fullName && <strong>{fullName}</strong>}<span className="profile-email">{user.email}</span><p>Sesión iniciada</p></> : <><strong>{ready ? 'Tu cuenta Urujobs' : 'Cargando tu cuenta…'}</strong><p>{ready ? 'Sin sesión iniciada' : ' '}</p></>}
        </div>
      </div>
      {profile.isError && <p className="profile-error" role="alert">No pudimos cargar el nombre de tu perfil.</p>}
      {((!user && ready) || anonymous) && <Button variant="outline" className="profile-login" onClick={openAccess}>Ingresar o registrarse<ChevronRight /></Button>}
    </ProfileBlock>
    {user && <ProfileBlock title="TIPO DE CUENTA" subtitle="Elegí cómo usás Urujobs">
      <div className="profile-account-type" role="radiogroup" aria-label="Tipo de cuenta">
        {ACCOUNT_TYPES.map(({ value, label, hint, Icon }) => <button key={value} type="button" role="radio" aria-checked={accountType === value} disabled={savingType || profile.isPending} className={accountType === value ? 'is-active' : ''} onClick={() => void changeAccountType(value)}>
          <Icon aria-hidden="true" /><strong>{label}</strong><span>{hint}</span>
        </button>)}
      </div>
      {typeError && <p className="profile-error" role="alert">{typeError}</p>}
    </ProfileBlock>}
    {user && !isCompany && <ProfileBlock title="BÚSQUEDA ACTIVA" subtitle="Mostrá a las empresas que estás disponible">
      <div className="flex items-center justify-between gap-3">
        <div>
          <strong>Estoy buscando trabajo activamente</strong>
          <p className="text-sm text-muted-foreground">
            {searching ? `Tu CV muestra «Disponible ya». Vence en ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}.` : 'Dura 7 días. Renovala cada semana para seguir visible.'}
          </p>
        </div>
        <Switch checked={searching} disabled={savingSearch || profile.isPending} onCheckedChange={(on) => void setActiveSearch(on)} aria-label="Estoy buscando trabajo activamente" />
      </div>
      {searching && daysLeft <= 2 && <Button variant="outline" className="mt-3" disabled={savingSearch} onClick={() => void setActiveSearch(true)}>Renovar 7 días</Button>}
      {searchError && <p className="profile-error" role="alert">{searchError}</p>}
    </ProfileBlock>}
    {user && subscription.available && <ProfileBlock title="SUSCRIPCIÓN" subtitle="Tu plan Urujobs Pro">
      <SubscriptionCard />
    </ProfileBlock>}
    <ProfileBlock title="ACCESOS" subtitle="Acciones de tu cuenta" className="profile-access-block">
      <div className="profile-access-list">
        <Link to="/alertas" className="profile-access-row"><Bell /><span>Mis notificaciones</span><ChevronRight className="profile-access-arrow" /></Link>
        {isCompany ? <>
          <Link to="/panel-empresa" className="profile-access-row"><UsersRound /><span>Candidatos de tus ofertas</span><ChevronRight className="profile-access-arrow" /></Link>
          <Link to="/empresa-ofertas" className="profile-access-row"><Megaphone /><span>Publicar y gestionar ofertas</span><ChevronRight className="profile-access-arrow" /></Link>
          <Link to="/empresa" className="profile-access-row"><Building2 /><span>Datos de la empresa</span><ChevronRight className="profile-access-arrow" /></Link>
        </> : <>
          <Link to="/mis-postulaciones" className="profile-access-row"><UsersRound /><span>Tus postulaciones</span><ChevronRight className="profile-access-arrow" /></Link>
          <Link to="/ofertas-guardadas" className="profile-access-row"><Bookmark /><span>Ofertas guardadas</span><ChevronRight className="profile-access-arrow" /></Link>
          <Link to="/editar-curriculum" className="profile-access-row"><ListTodo /><span>Edita tu curriculum</span><ChevronRight className="profile-access-arrow" /></Link>
          <Link to="/estadisticas" className="profile-access-row"><ChartNoAxesColumnIncreasing /><span>Visitas a tu perfil</span><ChevronRight className="profile-access-arrow" /></Link>
        </>}
      </div>
    </ProfileBlock>
    {user && <ProfileBlock title="SUSCRIPCIÓN" subtitle="Tu plan y facturación">
      <div className="profile-access-list">
        <Link to="/suscripcion" className="profile-access-row"><Crown /><span>Gestionar suscripción</span><ChevronRight className="profile-access-arrow" /></Link>
      </div>
    </ProfileBlock>}
    <ProfileBlock title="DATOS DE TU CUENTA" subtitle="GDPR · privacidad y portabilidad">
      <div className="profile-data-list">
        <Button variant="ghost" className="profile-data-row" disabled title="Exportar mis datos: próximamente">
          <span className="profile-icon-tile"><Download /></span>
          <span className="profile-data-copy"><strong>Exportar mis datos</strong><span>{isCompany ? 'Descarga un JSON con tu perfil, tu empresa y consentimientos.' : 'Descarga un JSON con tu perfil, convocatorias guardadas y consentimientos.'}</span><small>Próximamente</small></span>
          <ChevronRight className="profile-data-arrow" />
        </Button>
        <Button variant="ghost" className="profile-data-row profile-data-delete" onClick={() => setDeletionOpen(true)}>
          <span className="profile-icon-tile"><Trash2 /></span>
          <span className="profile-data-copy"><strong>Eliminar mi cuenta</strong><span>Solicitá la eliminación de tu cuenta y sus datos.</span></span>
          <ChevronRight className="profile-data-arrow" />
        </Button>
      </div>
    </ProfileBlock>
    <div className="profile-footer-actions">
      <Button variant="outline" className="profile-tutorial" disabled title="Repetir tutorial: próximamente"><GraduationCap /><span>Repetir tutorial<small>Próximamente</small></span></Button>
      {user && !anonymous && <Button variant="outline" className="profile-signout" disabled={busy} onClick={signOut}><LogOut />{busy ? 'Cerrando sesión…' : 'Cerrar sesión'}</Button>}
    </div>
    {error && <p className="profile-error" role="alert">{error}</p>}
    <AppBottomNav active="perfil" />
    <AccountDeletion key={user?.id ?? 'signed-out'} open={deletionOpen} onOpenChange={setDeletionOpen} fullName={fullName ?? undefined} email={user?.email} />
  </main>;
}