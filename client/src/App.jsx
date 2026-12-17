import { useEffect, useState } from 'react';

const CATEGORIES = ['All', 'Tools', 'Books', 'Sports Equipment', 'Electronics', 'Household Appliances'];

export default function App() {
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('All');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', category: 'Tools', type: 'Free Lend' });

  async function load() {
    try {
      const res = await fetch(`/api/items?category=${encodeURIComponent(category)}&q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error();
      setItems(await res.json());
      setError('');
    } catch {
      setError('Items could not be loaded. Refresh to try again.');
    }
  }
  useEffect(() => { load(); }, [category, q]);

  async function giveBack(id) {
    await fetch(`/api/items/${id}/return`, { method: 'POST' });
    load();
  }

  async function borrow(id) {
    await fetch(`/api/items/${id}/borrow`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ borrower: 'Aarav Sharma' }) });
    load();
  }
  async function share(e) {
    e.preventDefault();
    if (!form.title.trim()) return;
    await fetch('/api/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    setForm({ ...form, title: '' });
    load();
  }

  const free = items.filter((i) => i.status === 'Available').length;
  return (
    <main>
      <header>
        <h1>ShareHood</h1>
        <p>Borrow what you need from the people next door. Lend what you are not using.</p>
        <b>{free} items available on your block right now</b>
      </header>

      <section className="bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by item or neighbour" aria-label="Search items" />
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c} className={c === category ? 'on' : ''} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
      </section>

      {error && <p className="err" role="alert">{error}</p>}

      <section className="grid">
        {items.map((i) => (
          <article key={i.id}>
            <span className="tag">{i.category}</span>
            <h3>{i.title}</h3>
            <p>{i.owner}, {i.block} - {i.type}</p>
            {i.status === 'Available'
              ? <button onClick={() => borrow(i.id)}>Request to borrow</button>
              : <button onClick={() => giveBack(i.id)}>Mark as returned</button>}
          </article>
        ))}
      </section>

      <form className="share" onSubmit={share}>
        <h2>Share an item</h2>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What are you lending?" aria-label="Item name" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} aria-label="Category">
          {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} aria-label="Lend or rent">
          <option>Free Lend</option><option>Rent</option>
        </select>
        <button>List item</button>
      </form>
    </main>
  );
}
