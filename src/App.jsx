
import { useMemo, useState, useEffect } from "react";
import "./App.css";
const API_URL =
  "https://edwjiegjb1.execute-api.ap-southeast-2.amazonaws.com/prod/claims";
const initialClaims = [
  {
    id: "CLM-1001",
    supplier: "Sharma Distributors",
    invoice: "INV-2841",
    item: "Fortune Sunflower Oil 1L",
    type: "Short delivery",
    billed: 20,
    received: 17,
    amount: 450,
    status: "Awaiting supplier",
    resolution: "Credit note",
    recovered: 0,
    date: "2026-11-26",
    due: "2026-11-29",
    notes: "Three units missing from the delivery.",
    events: [
      { date: "26 Nov", text: "Claim created", status: "done" },
      { date: "26 Nov", text: "Supplier message prepared", status: "done" },
      { date: "29 Nov", text: "Awaiting supplier response", status: "current" }
    ]
  },
  {
    id: "CLM-1002",
    supplier: "Metro Wholesale",
    invoice: "INV-1932",
    item: "Packaged Biscuits",
    type: "Damaged goods",
    billed: 10,
    received: 10,
    amount: 800,
    status: "Partially resolved",
    resolution: "Credit note",
    recovered: 500,
    date: "2026-11-24",
    due: "2026-11-28",
    notes: "Several packets arrived damaged.",
    events: [
      { date: "24 Nov", text: "Claim created", status: "done" },
      { date: "25 Nov", text: "Supplier acknowledged claim", status: "done" },
      { date: "28 Nov", text: "Partial credit of ₹500 recorded", status: "current" }
    ]
  },
  {
    id: "CLM-1003",
    supplier: "Sharma Distributors",
    invoice: "INV-2850",
    item: "Dairy Products",
    type: "Near-expiry stock",
    billed: 12,
    received: 12,
    amount: 1200,
    status: "Awaiting supplier",
    resolution: "Replacement",
    recovered: 0,
    date: "2026-11-27",
    due: "2026-12-01",
    notes: "Products have a shorter remaining shelf life than expected.",
    events: [
      { date: "27 Nov", text: "Claim created", status: "done" },
      { date: "27 Nov", text: "Evidence recorded", status: "done" },
      { date: "27 Nov", text: "Awaiting supplier response", status: "current" }
    ]
  },
  {
    id: "CLM-1004",
    supplier: "City Electrical Traders",
    invoice: "INV-8820",
    item: "LED Bulbs 9W",
    type: "Wrong item",
    billed: 10,
    received: 10,
    amount: 350,
    status: "Resolved",
    resolution: "Replacement",
    recovered: 350,
    date: "2026-11-20",
    due: "2026-11-22",
    notes: "Incorrect model supplied.",
    events: [
      { date: "20 Nov", text: "Claim created", status: "done" },
      { date: "21 Nov", text: "Supplier acknowledged claim", status: "done" },
      { date: "22 Nov", text: "Replacement received", status: "done" }
    ]
  }
];
const STORAGE_KEY = "retailrecover_claims_v1";

function loadClaims() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : initialClaims;
  } catch (error) {
    console.error("Could not load saved claims:", error);
    return initialClaims;
  }
}

function generateClaimId(claims) {
  const highest = claims.reduce((max, claim) => {
    const number = Number(claim.id.replace("CLM-", ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 1000);

  return `CLM-${highest + 1}`;
}

const navItems = [
  ["Dashboard", "▦"],
  ["Claims", "▤"],
  ["Suppliers", "♙"],
  ["Analytics", "▥"]
];

const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(n);

function App() {
 const [claims, setClaims] = useState([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  async function fetchClaims() {
    try {
      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error("Failed to fetch claims");
      }

      const data = await response.json();
      setClaims(data.claims || []);
    } catch (error) {
      console.error("Error loading claims:", error);
      alert("Could not connect to the RetailRecover server.");
    } finally {
      setLoading(false);
    }
  }

  fetchClaims();
}, []);
  const [page, setPage] = useState("Dashboard");
  const [selectedId, setSelectedId] = useState("CLM-1001");
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("All");

  const selected = claims.find((c) => c.id === selectedId) || claims[0];

  const stats = useMemo(() => {
    const claimed = claims.reduce((s, c) => s + c.amount, 0);
    const recovered = claims.reduce((s, c) => s + c.recovered, 0);
    const open = claims.filter((c) => c.status !== "Resolved");
    return {
      total: claims.length,
      open: open.length,
      claimed,
      recovered,
      outstanding: claimed - recovered,
      rate: claimed ? Math.round((recovered / claimed) * 100) : 0
    };
  }, [claims]);

async function addClaim(form) {
  const id = generateClaimId(claims);

  const newClaim = {
    ...form,
    id,
    status: "Awaiting supplier",
    recovered: 0,
    date: new Date().toISOString().slice(0, 10),
    events: [
      {
        date: new Date().toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short"
        }),
        text: "Claim created",
        status: "current"
      }
    ]
  };

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(newClaim)
    });

    if (!response.ok) {
      throw new Error("Failed to create claim");
    }

    const data = await response.json();
    const savedClaim = data.claim || newClaim;

    setClaims((prev) => [savedClaim, ...prev]);
    setSelectedId(savedClaim.id);
    setShowForm(false);
    setPage("Claim details");
  } catch (error) {
    console.error("Create claim error:", error);
    alert("Could not save the claim. Please try again.");
  }
}

async function updateClaim(id, updates, eventText) {
  const existingClaim = claims.find((c) => c.id === id);

  if (!existingClaim) return;

  const event = {
    date: new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short"
    }),
    text: eventText,
    status: "current"
  };

  const updatedClaim = {
    ...existingClaim,
    ...updates,
    events: [...(existingClaim.events || []), event]
  };

  try {
    const response = await fetch(API_URL, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(updatedClaim)
    });

    if (!response.ok) {
      throw new Error("Failed to update claim");
    }

    const data = await response.json();
    const savedClaim = data.claim || updatedClaim;

    setClaims((prev) =>
      prev.map((c) => c.id === id ? savedClaim : c)
    );
  } catch (error) {
    console.error("Update claim error:", error);
    alert("Could not update the claim. Please try again.");
  }
}

const visibleClaims = claims.filter((c) => {
  if (filter === "All") return true;
  if (filter === "Open") return c.status !== "Resolved";
  return c.status === filter;
});


  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">R</div>
          <div>
            <strong>RetailRecover</strong>
            <span>Supplier claim manager</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        {navItems.map(([name, icon]) => (
          <button
            key={name}
            className={`nav-item ${page === name ? "active" : ""}`}
            onClick={() => setPage(name)}
          >
            <span>{icon}</span>{name}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="demo-tag">DEMO ENVIRONMENT</div>
          <p>All records are synthetic sample data.</p>
          <div className="profile">
            <div className="avatar">RK</div>
            <div><strong>Retail Store</strong><span>Demo account</span></div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>{page}</strong>
          </div>
          <div className="top-actions">
            <span className="demo-pill">● Demo data</span>
            <button className="primary-button" onClick={() => setShowForm(true)}>
              + New claim
            </button>
          </div>
        </header>

        <div className="content">
          {page === "Dashboard" && (
            <Dashboard
              stats={stats}
              claims={claims}
              onOpen={(id) => {
                setSelectedId(id);
                setPage("Claim details");
              }}
              onNew={() => setShowForm(true)}
            />
          )}

          {page === "Claims" && (
            <ClaimsPage
              claims={visibleClaims}
              filter={filter}
              setFilter={setFilter}
              onOpen={(id) => {
                setSelectedId(id);
                setPage("Claim details");
              }}
            />
          )}

          {page === "Claim details" && selected && (
            <ClaimDetails
              claim={selected}
              onBack={() => setPage("Claims")}
              onUpdate={updateClaim}
            />
          )}

          {page === "Suppliers" && <Suppliers claims={claims} />}

          {page === "Analytics" && <Analytics claims={claims} stats={stats} />}
        </div>
      </main>

      {showForm && (
        <ClaimForm
          onClose={() => setShowForm(false)}
          onSubmit={addClaim}
        />
      )}
    </div>
  );
}

function PageHeading({ title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      {action}
    </div>
  );
}

function Metric({ label, value, note, icon }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span><span className="metric-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function Status({ value }) {
  const cls = value === "Resolved" ? "green"
    : value === "Partially resolved" ? "blue" : "amber";
  return <span className={`status ${cls}`}>{value}</span>;
}

function Dashboard({ stats, claims, onOpen, onNew }) {
  return (
    <>
      <PageHeading
        title="Good morning"
        subtitle="Here's what's happening with your supplier claims."
        action={<button className="primary-button" onClick={onNew}>+ Create claim</button>}
      />
<div className="hero-banner">
  <div className="hero-content">
    <span className="hero-eyebrow">RETAIL BUSINESS OVERVIEW</span>
    <h2>Every claim matters.<br />Every rupee counts.</h2>
    <p>Keep supplier discrepancies organised, follow up faster, and track what your business recovers.</p>
    <div className="hero-tags">
      <span>✓ Claim tracking</span>
      <span>✓ Supplier follow-ups</span>
      <span>✓ Recovery insights</span>
    </div>
  </div>
  <div className="hero-visual">
    <div className="hero-circle">
      <span>₹</span>
      <strong>{money(stats.recovered)}</strong>
      <small>RECOVERED</small>
    </div>
    <div className="floating-label">↗ Recovery tracking</div>
  </div>
</div>

      <div className="metric-grid">
        <Metric label="Total claims" value={stats.total} note="All recorded claims" icon="▤" />
        <Metric label="Open claims" value={stats.open} note="Need attention" icon="◷" />
        <Metric label="Value at risk" value={money(stats.outstanding)} note="Not yet recovered" icon="₹" />
        <Metric label="Value recovered" value={money(stats.recovered)} note="Confirmed resolutions" icon="✓" />
      </div>
      
<div className="attention-panel">
  <div className="attention-heading">
    <div>
      <span className="attention-label">PRIORITY CENTRE</span>
      <h2>Claims needing attention</h2>
      <p>Keep track of unresolved supplier issues.</p>
    </div>
    <span className="attention-count">
      {claims.filter(c => c.status !== "Resolved").length} OPEN
    </span>
  </div>

  <div className="attention-items">
    {claims
      .filter(c => c.status !== "Resolved")
      .slice(0, 3)
      .map(c => (
        <div className="attention-item" key={c.id}>
          <div className="attention-icon">!</div>
          <div className="attention-info">
            <strong>{c.supplier}</strong>
            <span>{c.id} · {c.type}</span>
          </div>
          <strong className="attention-amount">{money(c.amount - c.recovered)}</strong>
          <button
            className="text-button"
            onClick={() => {
              // The existing Dashboard can use its onOpen callback.
              // Add this action through the parent callback below.
              onOpen(c.id);
            }}
          >
            Review →
          </button>
        </div>
      ))}
    {claims.every(c => c.status === "Resolved") && (
      <p className="empty">All claims are resolved.</p>
    )}
  </div>
</div>

      <div className="section-heading">
        <div><h2>Recent claims</h2><p>Latest supplier discrepancies recorded</p></div>
        <span className="muted">{claims.length} records</span>
      </div>
      <ClaimTable claims={claims.slice(0, 5)} onOpen={onOpen} />

      <div className="insight-card">
        <div className="insight-symbol">✦</div>
        <div>
          <strong>Keep your claims moving</strong>
          <p>Record delivery issues as soon as goods arrive. Attach evidence and track the supplier response until the claim is resolved.</p>
        </div>
      </div>
    </>
  );
}

function ClaimTable({ claims, onOpen }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>CLAIM ID</th><th>SUPPLIER / ITEM</th><th>ISSUE</th>
            <th>AMOUNT</th><th>STATUS</th><th></th>
          </tr>
        </thead>
        <tbody>
          {claims.map((c) => (
            <tr key={c.id} onClick={() => onOpen(c.id)} className="click-row">
              <td><strong>{c.id}</strong><small>{c.invoice}</small></td>
              <td><strong>{c.supplier}</strong><small>{c.item}</small></td>
              <td>{c.type}</td>
              <td><strong>{money(c.amount)}</strong></td>
              <td><Status value={c.status} /></td>
              <td><button className="text-button">View →</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {claims.length === 0 && <div className="empty">No claims match this filter.</div>}
    </div>
  );
}

function ClaimsPage({ claims, filter, setFilter, onOpen }) {
  return (
    <>
      <PageHeading title="Claims" subtitle="Track every supplier discrepancy from report to resolution." />
      <div className="filter-row">
        {["All", "Open", "Awaiting supplier", "Partially resolved", "Resolved"].map((f) => (
          <button key={f} className={`filter-button ${filter === f ? "selected" : ""}`} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      <ClaimTable claims={claims} onOpen={onOpen} />
    </>
  );
}

function ClaimDetails({ claim, onBack, onUpdate }) {
  const [resolutionAmount, setResolutionAmount] = useState(claim.recovered);
  const [resolutionType, setResolutionType] = useState(claim.resolution || "Credit note");
  const [followUp, setFollowUp] = useState(claim.due);
  const message = `Hello, regarding invoice ${claim.invoice}, we noticed an issue with ${claim.item}. Issue: ${claim.type}. Billed quantity: ${claim.billed}, received quantity: ${claim.received}. Claim amount: ${money(claim.amount)}. Please review and confirm the resolution. Thank you.`;

  return (
    <>
      <button className="back-button" onClick={onBack}>← Back to claims</button>
      <PageHeading title={claim.id} subtitle={`${claim.supplier} · ${claim.invoice}`} action={<Status value={claim.status} />} />
      <div className="detail-grid">
        <div className="panel">
          <h2>Claim information</h2>
          <div className="detail-list">
            <Detail label="Supplier" value={claim.supplier} />
            <Detail label="Item" value={claim.item} />
            <Detail label="Issue type" value={claim.type} />
            <Detail label="Invoice" value={claim.invoice} />
            <Detail label="Billed quantity" value={claim.billed} />
            <Detail label="Received quantity" value={claim.received} />
            <Detail label="Claimed amount" value={money(claim.amount)} />
            <Detail label="Notes" value={claim.notes} />
          </div>
          <div className="divider" />
          <h3>Supplier message</h3>
          <div className="message-box">{message}</div>
          <button className="secondary-button full" onClick={() => navigator.clipboard?.writeText(message)}>
            Copy WhatsApp-ready message
          </button>
        </div>

        <div className="panel">
          <h2>Claim timeline</h2>
          <div className="timeline">
            {claim.events.map((e, i) => (
              <div className="timeline-item" key={i}>
                <span className={`timeline-dot ${e.status}`} />
                <div><strong>{e.text}</strong><small>{e.date}</small></div>
              </div>
            ))}
          </div>
          <div className="divider" />
          <h3>Update claim</h3>
          <label>Supplier response / new status</label>
          <select id="claim-status" defaultValue={claim.status}>
            <option>Awaiting supplier</option>
            <option>Supplier acknowledged</option>
            <option>Replacement promised</option>
            <option>Credit note promised</option>
            <option>Partially resolved</option>
            <option>Resolved</option>
            <option>Rejected</option>
          </select>
          <label>Follow-up date</label>
          <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          <label>Resolution type</label>
          <select value={resolutionType} onChange={(e) => setResolutionType(e.target.value)}>
            <option>Credit note</option><option>Replacement</option><option>Refund</option>
          </select>
          <label>Confirmed recovered value (₹)</label>
          <input type="number" min="0" value={resolutionAmount} onChange={(e) => setResolutionAmount(Number(e.target.value))} />
          <button className="primary-button full"onClick={() => {
  const status = document.getElementById("claim-status").value;

  if (resolutionAmount < 0 || resolutionAmount > claim.amount) {
    alert("Recovered value must be between ₹0 and the claim amount.");
    return;
  }

  if (
    ["Awaiting supplier", "Supplier acknowledged",
     "Credit note promised", "Replacement promised",
     "Rejected"].includes(status) &&
    resolutionAmount > 0
  ) {
    alert("A promised or pending resolution cannot be counted as recovered. Record the amount only after actual receipt.");
    return;
  }

  if (
    status === "Resolved" &&
    resolutionAmount === 0
  ) {
    alert("Enter the confirmed recovered value before resolving this claim.");
    return;
  }

  onUpdate(
    claim.id,
    {
      status,
      due: followUp,
      resolution: resolutionType,
      recovered: resolutionAmount
    },
    `Status updated to ${status}`
  );
}}>
            Save update
          </button>
          <p className="field-note">Only enter amounts confirmed by the retailer. A promised credit is not yet a recovered amount.</p>
        </div>
      </div>
    </>
  );
}

function Detail({ label, value }) {
  return <div className="detail-row"><span>{label}</span><strong>{value}</strong></div>;
}

function Suppliers({ claims }) {
  const names = [...new Set(claims.map((c) => c.supplier))];
  return (
    <>
      <PageHeading title="Suppliers" subtitle="Review claim activity and outstanding value by supplier." />
      <div className="supplier-grid">
        {names.map((name) => {
          const list = claims.filter((c) => c.supplier === name);
          const total = list.reduce((s, c) => s + c.amount, 0);
          const recovered = list.reduce((s, c) => s + c.recovered, 0);
          return (
            <div className="supplier-card" key={name}>
              <div className="supplier-avatar">{name.charAt(0)}</div>
              <h3>{name}</h3>
              <p>{list.length} recorded claims</p>
              <div className="supplier-stats">
                <div><small>Claimed</small><strong>{money(total)}</strong></div>
                <div><small>Recovered</small><strong>{money(recovered)}</strong></div>
              </div>
              <div className="progress"><span style={{ width: `${total ? recovered / total * 100 : 0}%` }} /></div>
              <small>{money(total - recovered)} outstanding</small>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Analytics({ claims, stats }) {
  const types = [...new Set(claims.map((c) => c.type))];
  return (
    <>
      <PageHeading title="Recovery analytics" subtitle="Understand how much value is being recovered from supplier claims." />
      <div className="metric-grid">
        <Metric label="Claimed value" value={money(stats.claimed)} note="Total value recorded" icon="₹" />
        <Metric label="Recovered value" value={money(stats.recovered)} note="Confirmed only" icon="✓" />
        <Metric label="Recovery rate" value={`${stats.rate}%`} note="By value" icon="↗" />
        <Metric label="Outstanding" value={money(stats.outstanding)} note="Claimed minus recovered" icon="◷" />
      </div>
      <div className="panel analytics-panel">
        <h2>Claims by issue type</h2>
        {types.map((type) => {
          const amount = claims.filter((c) => c.type === type).reduce((s, c) => s + c.amount, 0);
          const percentage = stats.claimed ? amount / stats.claimed * 100 : 0;
          return (
            <div className="bar-row" key={type}>
              <div><strong>{type}</strong><span>{money(amount)}</span></div>
              <div className="bar-track"><span style={{ width: `${percentage}%` }} /></div>
            </div>
          );
        })}
      </div>
      <p className="field-note">All metrics are calculated from the synthetic demonstration records currently loaded in this browser session.</p>
    </>
  );
}

function ClaimForm({ onClose, onSubmit }) {
  const [form, setForm] = useState({
    supplier: "",
    invoice: "",
    item: "",
    type: "Short delivery",
    billed: 1,
    received: 0,
    amount: 0,
    resolution: "Credit note",
    due: "",
    notes: ""
  });

  function change(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function submit(e) {
    e.preventDefault();
    onSubmit({
      ...form,
      billed: Number(form.billed),
      received: Number(form.received),
      amount: Number(form.amount)
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-heading">
          <div><h2>Create a claim</h2><p>Record a supplier delivery discrepancy.</p></div>
          <button type="button" className="close-button" onClick={onClose}>×</button>
        </div>
        <div className="form-grid">
          <div className="form-field"><label>Supplier name *</label><input required value={form.supplier} onChange={(e) => change("supplier", e.target.value)} placeholder="e.g. Sharma Distributors" /></div>
          <div className="form-field"><label>Invoice number *</label><input required value={form.invoice} onChange={(e) => change("invoice", e.target.value)} placeholder="e.g. INV-1234" /></div>
          <div className="form-field"><label>Item name *</label><input required value={form.item} onChange={(e) => change("item", e.target.value)} placeholder="Product name" /></div>
          <div className="form-field"><label>Issue type</label><select value={form.type} onChange={(e) => change("type", e.target.value)}><option>Short delivery</option><option>Damaged goods</option><option>Wrong item</option><option>Near-expiry stock</option><option>Price mismatch</option></select></div>
          <div className="form-field"><label>Quantity billed</label><input type="number" min="0" value={form.billed} onChange={(e) => change("billed", e.target.value)} /></div>
          <div className="form-field"><label>Quantity received</label><input type="number" min="0" value={form.received} onChange={(e) => change("received", e.target.value)} /></div>
          <div className="form-field"><label>Claim amount (₹)</label><input type="number" min="0" value={form.amount} onChange={(e) => change("amount", e.target.value)} /></div>
          <div className="form-field"><label>Requested resolution</label><select value={form.resolution} onChange={(e) => change("resolution", e.target.value)}><option>Credit note</option><option>Replacement</option><option>Refund</option></select></div>
          <div className="form-field"><label>Follow-up date</label><input type="date" value={form.due} onChange={(e) => change("due", e.target.value)} /></div>
          <div className="form-field full-field"><label>Notes</label><textarea rows="3" value={form.notes} onChange={(e) => change("notes", e.target.value)} placeholder="Describe what happened..." /></div>
        </div>
        <div className="modal-footer">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button">Create claim</button>
        </div>
      </form>
    </div>
  );
}

export default App;
