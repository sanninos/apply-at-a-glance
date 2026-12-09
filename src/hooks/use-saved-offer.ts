import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { trackEvent } from "@/lib/analytics";
import { useServerFn } from '@tanstack/react-start';
import { useAccess } from '@/components/access-provider';
import { ensureDeviceAccount } from '@/lib/anonymous-access';
import { getSavedOffer, setSavedOffer } from '@/lib/saved-offers.functions';

export function useSavedOffer(jobId: number) {
  const { user, ready } = useAccess();
  const queryClient = useQueryClient();
  const read = useServerFn(getSavedOffer);
  const write = useServerFn(setSavedOffer);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const key = ['saved-offer', user?.id, jobId];
  const query = useQuery({ queryKey: key, enabled: ready && Boolean(user), queryFn: () => read({ data: { jobId } }) });
  const mutation = useMutation({
    mutationFn: ({ saved }: { saved: boolean; accountId: string }) => write({ data: { jobId, saved } }),
    onSuccess: (result, { saved, accountId }) => {
      trackEvent(saved ? 'oferta_guardada' : 'oferta_quitada', { job_id: jobId });
      queryClient.setQueryData(['saved-offer', accountId, jobId], result);
      void queryClient.invalidateQueries({ queryKey: ['saved-offers', accountId] });
    },
  });
  async function toggle() {
    if (accountBusy || mutation.isPending) return;
    setAccountError('');
    if (query.isError) { void query.refetch(); return; }
    let account = user;
    if (!account) {
      setAccountBusy(true);
      try { account = await ensureDeviceAccount(null); }
      catch (caught) { setAccountError(caught instanceof Error ? caught.message : 'No pudimos crear la cuenta anónima. Intentá nuevamente.'); }
      finally { setAccountBusy(false); }
    }
    if (!account) return;
    mutation.mutate({ accountId: account.id, saved: !query.data?.saved });
  }
  return {
    saved: Boolean(user && query.data?.saved),
    busy: !ready || accountBusy || Boolean(user && query.isPending) || mutation.isPending,
    error: accountError || (mutation.isError ? 'No pudimos actualizar tus ofertas guardadas. Intentá nuevamente.' : query.isError ? 'No pudimos comprobar tus guardados. Volvé a intentar.' : ''),
    toggle: () => { void toggle(); },
  };
}
