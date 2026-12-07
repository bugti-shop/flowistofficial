import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, Trash2, Plus, CheckSquare, X } from 'lucide-react';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { DEFAULT_GROCERY_CATEGORIES, detectGroceryCategory, parseGroceryInput } from '@/lib/groceryCategories';
import { cn } from '@/lib/utils';

interface GroceryItem { id: string; name: string; quantity: string; brand: string; category: string; checked: boolean; createdAt: number }

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

export default function Grocery() {
  const navigate = useNavigate();
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [editing, setEditing] = useState<GroceryItem | null>(null);
  const [bulk, setBulk] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [newCat, setNewCat] = useState('');

  useEffect(() => { (async () => {
    setItems(await getSetting<GroceryItem[]>('groceryItems', []));
    setCustom(await getSetting<string[]>('groceryCategories', []));
    setLoaded(true);
  })(); }, []);
  useEffect(() => { if (loaded) void setSetting('groceryItems', items); }, [items, loaded]);
  useEffect(() => { if (loaded) void setSetting('groceryCategories', custom); }, [custom, loaded]);

  const categories = useMemo(() => [...DEFAULT_GROCERY_CATEGORIES.filter(c => c !== 'Other'), ...custom, 'Other'], [custom]);
  const grouped = useMemo(() => categories.map(c => ({ c, list: items.filter(i => (categories.includes(i.category) ? i.category : 'Other') === c).sort((a, b) => Number(a.checked) - Number(b.checked)) })).filter(g => g.list.length), [items, categories]);

  const add = () => {
    const parsed = parseGroceryInput(input);
    if (!parsed.length) return;
    setItems(prev => {
      const next = [...prev];
      parsed.forEach(p => {
        const dup = next.find(i => !i.checked && i.name.toLowerCase() === p.name.toLowerCase());
        if (dup) { if (p.quantity) dup.quantity = p.quantity; return; }
        next.push({ id: uid(), name: p.name, quantity: p.quantity, brand: '', category: detectGroceryCategory(p.name), checked: false, createdAt: Date.now() });
      });
      return next;
    });
    setInput('');
  };
  const update = (id: string, patch: Partial<GroceryItem>) => setItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i));
  const toggleSel = (id: string) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const exitBulk = () => { setBulk(false); setSelected(new Set()); };
  const bulkPatch = (patch: Partial<GroceryItem>) => { setItems(prev => prev.map(i => selected.has(i.id) ? { ...i, ...patch } : i)); exitBulk(); };

  return (
    <div className="min-h-screen bg-background pb-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <header className="flex items-center gap-2 px-4 py-3">
        <button aria-label="Back" onClick={() => navigate(-1)} className="p-2 -ml-2"><ArrowLeft className="h-5 w-5" /></button>
        <ShoppingCart className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold flex-1">Grocery</h1>
        {items.some(i => i.checked) && <button onClick={() => setItems(p => p.filter(i => !i.checked))} className="text-xs text-muted-foreground">Clear bought</button>}
        <button aria-label="Bulk edit" onClick={() => bulk ? exitBulk() : setBulk(true)} className={cn('p-2 rounded-lg', bulk && 'bg-primary/10 text-primary')}><CheckSquare className="h-5 w-5" /></button>
      </header>

      <div className="px-4 flex gap-2">
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()}
          placeholder="Milk, 2 kg Rice, Apples x6…" className="flex-1 rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none focus:border-primary" />
        <button aria-label="Add item" onClick={add} className="rounded-xl bg-primary text-primary-foreground px-3"><Plus className="h-5 w-5" /></button>
      </div>

      {grouped.length === 0 && <p className="text-center text-sm text-muted-foreground mt-16 px-8">Type several items separated by commas — they are grouped by aisle automatically.</p>}

      <div className="px-4 mt-4 space-y-5">
        {grouped.map(({ c, list }) => (
          <section key={c}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{c} · {list.length}</h2>
            <div className="rounded-xl border border-border bg-card divide-y divide-border">
              {list.map(i => (
                <div key={i.id} className="flex items-center gap-3 px-3 py-2.5">
                  <input type="checkbox" aria-label={bulk ? `Select ${i.name}` : `Bought ${i.name}`} className="h-5 w-5 accent-[hsl(var(--primary))]"
                    checked={bulk ? selected.has(i.id) : i.checked} onChange={() => bulk ? toggleSel(i.id) : update(i.id, { checked: !i.checked })} />
                  <button className="flex-1 text-left min-w-0" onClick={() => bulk ? toggleSel(i.id) : setEditing(i)}>
                    <div className={cn('text-sm truncate', i.checked && 'line-through text-muted-foreground')}>{i.name}</div>
                    {i.brand && <div className="text-xs text-muted-foreground truncate">{i.brand}</div>}
                  </button>
                  {i.quantity && <span className="text-xs rounded-full bg-muted px-2 py-0.5">{i.quantity}</span>}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {bulk && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background p-3 space-y-2" style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 12px)' }}>
          <div className="flex items-center gap-2 text-sm">
            <span className="flex-1">{selected.size} selected</span>
            <button onClick={() => setSelected(new Set(items.map(i => i.id)))} className="text-primary">Select all</button>
          </div>
          <div className="flex gap-2">
            <button disabled={!selected.size} onClick={() => bulkPatch({ checked: true })} className="flex-1 rounded-lg bg-muted py-2 text-sm disabled:opacity-40">Mark bought</button>
            <select disabled={!selected.size} value="" onChange={e => e.target.value && bulkPatch({ category: e.target.value })} className="flex-1 rounded-lg bg-muted py-2 text-sm disabled:opacity-40">
              <option value="">Move to…</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button disabled={!selected.size} onClick={() => { setItems(p => p.filter(i => !selected.has(i.id))); exitBulk(); }} className="rounded-lg bg-destructive text-destructive-foreground px-3 disabled:opacity-40" aria-label="Delete selected"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end" onClick={() => setEditing(null)}>
          <div className="w-full rounded-t-2xl bg-background p-4 space-y-3" style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center"><h3 className="flex-1 font-semibold">Edit item</h3><button aria-label="Close" onClick={() => setEditing(null)}><X className="h-5 w-5" /></button></div>
            {(['name', 'quantity', 'brand'] as const).map(f => (
              <label key={f} className="block text-xs text-muted-foreground capitalize">{f}
                <input value={editing[f]} onChange={e => setEditing({ ...editing, [f]: e.target.value })} className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground" />
              </label>
            ))}
            <div className="text-xs text-muted-foreground">Category</div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map(c => (
                <span key={c} className="inline-flex items-center">
                  <button onClick={() => setEditing({ ...editing, category: c })} className={cn('rounded-full px-3 py-1 text-xs border', editing.category === c ? 'bg-primary text-primary-foreground border-primary' : 'border-border')}>{c}</button>
                  {custom.includes(c) && <button aria-label={`Delete category ${c}`} onClick={() => { setCustom(p => p.filter(x => x !== c)); setItems(p => p.map(i => i.category === c ? { ...i, category: 'Other' } : i)); }} className="ml-0.5 text-muted-foreground"><X className="h-3 w-3" /></button>}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="New category (e.g. Vegan)" className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-sm" />
              <button onClick={() => { const n = newCat.trim(); if (n && !categories.includes(n)) setCustom(p => [...p, n]); if (n) setEditing({ ...editing, category: n }); setNewCat(''); }} className="rounded-lg bg-muted px-3 text-sm">Add</button>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => { setItems(p => p.filter(i => i.id !== editing.id)); setEditing(null); }} className="rounded-lg border border-destructive text-destructive px-4 py-2 text-sm">Delete</button>
              <button onClick={() => { if (editing.name.trim()) update(editing.id, { ...editing, name: editing.name.trim() }); setEditing(null); }} className="flex-1 rounded-lg bg-primary text-primary-foreground py-2 text-sm">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
