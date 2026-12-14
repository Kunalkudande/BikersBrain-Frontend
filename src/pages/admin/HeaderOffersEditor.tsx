import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { adminApi } from "@/lib/api";
import { readHeaderOffers, type HeaderOffer } from "@/lib/headerOffers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function HeaderOffersEditor() {
  const [offers, setOffers] = useState<HeaderOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    adminApi.getSettings().then(response => {
      if (active) setOffers(readHeaderOffers((response.data as Record<string, string>).header_offers));
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const update = (index: number, fields: Partial<HeaderOffer>) =>
    setOffers(current => current.map((offer, position) => position === index ? { ...offer, ...fields } : offer));
  const move = (index: number, direction: number) => {
    const reordered = [...offers];
    [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]];
    setOffers(reordered);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateSettings({ header_offers: JSON.stringify(offers) });
      await queryClient.invalidateQueries({ queryKey: ["header-offers"] });
      toast({ title: "Header offers saved" });
    } catch (error) {
      toast({ title: "Could not save header offers", description: error instanceof Error ? error.message : undefined, variant: "destructive" });
    } finally { setSaving(false); }
  };
  return (
    <form onSubmit={save} className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-oswald text-xl font-bold uppercase">Header offer lines</h2><p className="mt-1 text-sm text-white/50">Short messages in the orange strip. Active lines and available coupons rotate every 6 seconds. Coupons from Admin → Coupons appear automatically.</p></div>
        <Button type="button" variant="outline" disabled={loading || failed || saving || offers.length >= 8} onClick={() => setOffers(current => [...current, { text: "", href: "/products?sale=true", active: true }])} className="gap-2"><Plus size={16} /> Add line</Button>
      </div>
      {loading ? <Loader2 className="animate-spin text-primary" /> : failed ? <p className="text-sm text-red-400">Could not load header offers. Refresh this page to try again.</p> : (
        <>
          {offers.length === 0 && <p className="text-sm text-white/50">No custom messages. Available coupons will still appear in the orange strip.</p>}
          {offers.map((offer, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-white/10 p-3 lg:grid-cols-[1.6fr_1fr_auto]">
              <label className="space-y-1 text-xs text-white/60">Offer line {index + 1}<Input value={offer.text} required maxLength={140} disabled={saving} onChange={event => update(index, { text: event.target.value })} placeholder="Free shipping on orders of ₹2,999 or more" className="border-white/15 bg-white/5 text-white" /></label>
              <label className="space-y-1 text-xs text-white/60">Store link (optional)<Input value={offer.href} maxLength={500} disabled={saving} onChange={event => update(index, { href: event.target.value })} placeholder="/products?sale=true" className="border-white/15 bg-white/5 text-white" /></label>
              <div className="flex items-center gap-1 self-end">
                <label className="mr-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={offer.active} disabled={saving} onChange={event => update(index, { active: event.target.checked })} /> Active</label>
                <Button type="button" size="icon" variant="ghost" aria-label="Move offer up" disabled={saving || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Move offer down" disabled={saving || index === offers.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Remove offer" disabled={saving} className="text-red-400" onClick={() => setOffers(current => current.filter((_, position) => position !== index))}><Trash2 size={16} /></Button>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3"><p className="text-xs text-white/40">Up to 8 lines. Use a store path starting with / for links.</p><Button type="submit" disabled={saving} className="gap-2">{saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Save header offers</Button></div>
        </>
      )}
    </form>
  );
}
