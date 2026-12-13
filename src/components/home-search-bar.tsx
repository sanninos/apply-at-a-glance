import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/components/access-provider";
import { avatarUrlOf } from "@/components/app-bottom-nav";
import { useAlertBadgeCount } from "@/lib/alert-badge";

export function HomeSearchBar() {
  const { user } = useAccess();
  const avatarUrl = avatarUrlOf(user);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const unread = useAlertBadgeCount();

  return <div className="home-search-bar">
    <Button asChild variant="ghost" size="icon" className="home-search-profile">
      <Link to="/perfil" preload="intent" preloadDelay={0} aria-label="Abrir perfil" title="Perfil">
        {avatarUrl && failedAvatar !== avatarUrl
          ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailedAvatar(avatarUrl)} />
          : <UserRound aria-hidden="true" />}
      </Link>
    </Button>
    <Button asChild variant="ghost" className="home-search-field">
      <Link to="/buscar" preload="intent" preloadDelay={0} aria-label="Buscar un puesto de trabajo">
        <Search aria-hidden="true" /><span>Buscar en URUJOBS</span>
      </Link>
    </Button>
    <Button asChild variant="ghost" size="icon" className="home-search-notifications">
      <Link to="/alertas" preload="intent" preloadDelay={0} aria-label={unread > 0 ? `Notificaciones, ${unread} avisos sin leer` : "Abrir notificaciones"} title="Notificaciones">
        <Bell aria-hidden="true" />
        {unread > 0 && <span className="home-search-badge" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </Link>
    </Button>
  </div>;
}