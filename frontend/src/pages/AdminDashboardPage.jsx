import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  Store,
  Car,
  CheckSquare,
  Layers,
  Tag,
  ListTree,
  Package,
  CreditCard,
  Flag,
  MessageSquareWarning,
  Settings,
  UserCog,
  Shield,
  FileText,
  Check,
  X,
  Trash2,
  Plus,
} from 'lucide-react';
import { apiFetch } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { formatLkr, setPageMeta } from '../utils/formatters';

const MODULES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'approvals', label: 'Ad Approvals', icon: CheckSquare },
  { id: 'vehicles', label: 'Advertisements', icon: Car },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'dealers', label: 'Dealers', icon: Store },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'brands', label: 'Brands', icon: Tag },
  { id: 'models', label: 'Models', icon: ListTree },
  { id: 'packages', label: 'Ad Packages', icon: Package },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'reports', label: 'Reports', icon: Flag },
  { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning },
  { id: 'settings', label: 'Website Settings', icon: Settings },
  { id: 'admin_users', label: 'Admin Users', icon: UserCog },
  { id: 'roles', label: 'Roles & Permissions', icon: Shield },
  { id: 'audit_logs', label: 'Audit Logs', icon: FileText },
];

export default function AdminDashboardPage() {
  const { user, isAdmin, openAuthModal } = useAuth();
  const [active, setActive] = useState('overview');
  const [toast, setToast] = useState('');

  const [overview, setOverview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [users, setUsers] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [packages, setPackages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reports, setReports] = useState([]);
  const [settings, setSettings] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Quick add forms
  const [newCat, setNewCat] = useState({ name: '', icon: 'Car', sortOrder: 0 });
  const [newBrand, setNewBrand] = useState({ name: '', isPopular: false });
  const [newModel, setNewModel] = useState({ brandId: '', name: '' });
  const [newAdmin, setNewAdmin] = useState({ email: '', name: '', password: '', roleId: '', department: '' });
  const [slipPreview, setSlipPreview] = useState(null);

  useEffect(() => {
    setPageMeta({ title: 'Admin Dashboard', description: 'Techla Vehicles Administrator Control Panel' });
  }, []);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadTab = useCallback(async (tab) => {
    if (!isAdmin) return;
    try {
      if (tab === 'overview') setOverview(await apiFetch('/admin/overview'));
      else if (tab === 'approvals') setVehicles((await apiFetch('/admin/vehicles?status=PENDING_APPROVAL&limit=50')).items || []);
      else if (tab === 'vehicles') setVehicles((await apiFetch('/admin/vehicles?limit=50')).items || []);
      else if (tab === 'users') setUsers((await apiFetch('/admin/users?limit=50')).items || []);
      else if (tab === 'dealers') setDealers((await apiFetch('/admin/dealers?limit=50')).items || []);
      else if (tab === 'categories') setCategories(await apiFetch('/categories?all=true'));
      else if (tab === 'brands') setBrands(await apiFetch('/brands?all=true'));
      else if (tab === 'models') {
        const [b, m] = await Promise.all([apiFetch('/brands?all=true'), apiFetch('/models?all=true')]);
        setBrands(b);
        setModels(m);
      } else if (tab === 'packages') setPackages(await apiFetch('/packages?all=true'));
      else if (tab === 'payments') setPayments((await apiFetch('/admin/payments?limit=50')).items || []);
      else if (tab === 'reports') setReports(await apiFetch('/admin/reports?type=REPORT'));
      else if (tab === 'complaints') setReports(await apiFetch('/admin/reports?type=COMPLAINT'));
      else if (tab === 'settings') setSettings(await apiFetch('/admin/settings'));
      else if (tab === 'admin_users') {
        const [au, r] = await Promise.all([apiFetch('/admin/admin-users'), apiFetch('/admin/roles')]);
        setAdminUsers(au);
        setRoles(r);
      } else if (tab === 'roles') setRoles(await apiFetch('/admin/roles'));
      else if (tab === 'audit_logs') setAuditLogs(await apiFetch('/admin/audit-logs'));
    } catch (err) {
      notify(err.message || 'Failed to load module');
    }
  }, [isAdmin]);

  useEffect(() => {
    loadTab(active);
  }, [active, loadTab]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8">
          <Shield className="w-10 h-10 text-techla-500 mx-auto mb-3" />
          <h1 className="font-heading font-extrabold text-2xl mb-2">Administrator Access Only</h1>
          <p className="text-sm text-slate-500 mb-6">Please sign in with an authorized Techla Vehicles administrator account.</p>
          {!user && (
            <button type="button" onClick={() => openAuthModal('login')} className="px-6 py-2.5 rounded-xl bg-techla-600 text-white font-bold text-sm">
              Admin Login
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold shadow-xl">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy p-3 sticky top-32 space-y-1">
            <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-borderNavy">
              <div className="font-heading font-extrabold text-sm text-slate-900 dark:text-white">Admin Control Panel</div>
              <div className="text-[11px] text-techla-600 font-semibold">{user.role}</div>
            </div>
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActive(m.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    active === m.id
                      ? 'bg-techla-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* OVERVIEW */}
          {active === 'overview' && overview && (
            <div className="space-y-6">
              <h1 className="font-heading font-extrabold text-2xl">Platform Overview</h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {[
                  ['Total Users', overview.totalUsers],
                  ['Total Dealers', overview.totalDealers],
                  ['Total Ads', overview.totalAdvertisements],
                  ['Active Ads', overview.activeAdvertisements],
                  ['Pending Approvals', overview.pendingAdvertisements],
                  ['Rejected Ads', overview.rejectedAdvertisements],
                  ['Sold Ads', overview.soldAdvertisements],
                  ['Expired Ads', overview.expiredAdvertisements],
                  ['Total Revenue', formatLkr(overview.totalRevenueLkr)],
                  ['Pending Payments', overview.pendingPayments],
                ].map(([label, val]) => (
                  <div key={label} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="font-tech font-extrabold text-xl text-slate-900 dark:text-white mt-1">{val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* APPROVALS & VEHICLES */}
          {(active === 'approvals' || active === 'vehicles') && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">
                {active === 'approvals' ? 'Pending Advertisement Approvals' : 'All Advertisements'}
              </h1>
              <div className="space-y-3">
                {vehicles.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center text-sm text-slate-500">
                    No advertisements in this queue.
                  </div>
                ) : (
                  vehicles.map((v) => (
                    <div key={v.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img src={v.images?.[0]?.url || '/logo.webp'} alt="" className="w-20 h-14 rounded-xl object-cover bg-slate-100 shrink-0" />
                        <div>
                          <div className="font-bold text-sm">{v.title}</div>
                          <div className="text-xs text-techla-600 font-tech font-bold">{formatLkr(v.price)}</div>
                          <div className="text-xs text-slate-500">
                            {v.district} • {v.user?.email} • NIC: <strong>{v.user?.profile?.nicNumber || 'Not provided'}</strong> • Status: <strong>{v.status}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {v.status !== 'PUBLISHED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/admin/vehicles/${v.id}/approve`, { method: 'PATCH' });
                              notify('Advertisement approved!');
                              loadTab(active);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {v.status !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const reason = window.prompt('Rejection reason:', 'Incomplete or invalid vehicle details');
                              if (reason === null) return;
                              await apiFetch(`/admin/vehicles/${v.id}/reject`, { method: 'PATCH', body: { reason } });
                              notify('Advertisement rejected');
                              loadTab(active);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/admin/vehicles/${v.id}`, { method: 'PATCH', body: { isFeatured: !v.isFeatured } });
                            notify('Updated featured status');
                            loadTab(active);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy text-xs font-semibold"
                        >
                          {v.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm('Delete vehicle?')) return;
                            await apiFetch(`/vehicles/${v.id}`, { method: 'DELETE' });
                            notify('Deleted');
                            loadTab(active);
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* USERS */}
          {active === 'users' && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">Users Management</h1>
              <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
                    <tr>
                      <th className="p-3">User</th>
                      <th className="p-3">NIC Number</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Ads</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-borderNavy">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3">
                          <div className="font-bold">{u.name || 'Unnamed'}</div>
                          <div className="text-slate-500">{u.email}</div>
                        </td>
                        <td className="p-3 font-tech font-semibold text-slate-700 dark:text-slate-300">
                          {u.profile?.nicNumber || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="p-3 font-semibold">{u.role}</td>
                        <td className="p-3">{u._count?.vehicles ?? 0}</td>
                        <td className="p-3">{u.isBanned ? 'Banned' : u.isActive ? 'Active' : 'Inactive'}</td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/admin/users/${u.id}`, { method: 'PATCH', body: { isBanned: !u.isBanned } });
                              notify('User status updated');
                              loadTab('users');
                            }}
                            className={`px-2.5 py-1 rounded-lg font-bold ${u.isBanned ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}
                          >
                            {u.isBanned ? 'Unban' : 'Ban'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DEALERS */}
          {active === 'dealers' && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">Dealers Management</h1>
              <div className="space-y-3">
                {dealers.map((d) => (
                  <div key={d.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{d.businessName} {d.isVerified && '✓'}</div>
                      <div className="text-xs text-slate-500">{d.district} • {d.contactNumber} • Status: {d.status} • {d._count?.vehicles ?? 0} ads</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/admin/dealers/${d.id}`, { method: 'PATCH', body: { isVerified: !d.isVerified } });
                          notify('Dealer verification toggled');
                          loadTab('dealers');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold"
                      >
                        {d.isVerified ? 'Unverify' : 'Verify Dealer'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/admin/dealers/${d.id}`, { method: 'PATCH', body: { status: d.status === 'APPROVED' ? 'SUSPENDED' : 'APPROVED' } });
                          notify('Dealer status updated');
                          loadTab('dealers');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy text-xs font-bold"
                      >
                        {d.status === 'APPROVED' ? 'Suspend' : 'Approve'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {active === 'categories' && (
            <div className="space-y-5">
              <h1 className="font-heading font-extrabold text-2xl">Vehicle Categories</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/categories', { method: 'POST', body: newCat });
                  setNewCat({ name: '', icon: 'Car', sortOrder: 0 });
                  notify('Category added');
                  loadTab('categories');
                }}
                className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-wrap gap-3"
              >
                <input required value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="New Category Name" className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-techla-600 text-white text-sm font-bold inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categories.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm">{c.name}</div>
                      <div className="text-xs text-slate-500">/{c.slug} • {c._count?.vehicles ?? 0} ads</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/categories/${c.id}`, { method: 'PUT', body: { isActive: !c.isActive } });
                        loadTab('categories');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}
                    >
                      {c.isActive ? 'Active' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BRANDS */}
          {active === 'brands' && (
            <div className="space-y-5">
              <h1 className="font-heading font-extrabold text-2xl">Vehicle Brands</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/brands', { method: 'POST', body: newBrand });
                  setNewBrand({ name: '', isPopular: false });
                  notify('Brand created');
                  loadTab('brands');
                }}
                className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-wrap items-center gap-3"
              >
                <input required value={newBrand.name} onChange={(e) => setNewBrand({ ...newBrand, name: e.target.value })} placeholder="Brand Name (e.g. Subaru)" className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
                <label className="text-xs flex items-center gap-1.5">
                  <input type="checkbox" checked={newBrand.isPopular} onChange={(e) => setNewBrand({ ...newBrand, isPopular: e.target.checked })} /> Popular
                </label>
                <button type="submit" className="px-4 py-2 rounded-xl bg-techla-600 text-white text-sm font-bold inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add Brand</button>
              </form>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {brands.map((b) => (
                  <div key={b.id} className="p-3 rounded-xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex items-center justify-between text-sm">
                    <span className="font-semibold">{b.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/brands/${b.id}`, { method: 'PUT', body: { isPopular: !b.isPopular } });
                        loadTab('brands');
                      }}
                      className={`text-xs px-2 py-0.5 rounded font-bold ${b.isPopular ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}
                    >
                      {b.isPopular ? 'Popular' : 'Normal'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODELS */}
          {active === 'models' && (
            <div className="space-y-5">
              <h1 className="font-heading font-extrabold text-2xl">Vehicle Models</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/models', { method: 'POST', body: newModel });
                  setNewModel({ ...newModel, name: '' });
                  notify('Model added');
                  loadTab('models');
                }}
                className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-wrap gap-3"
              >
                <select required value={newModel.brandId} onChange={(e) => setNewModel({ ...newModel, brandId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="">Select Brand</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <input required value={newModel.name} onChange={(e) => setNewModel({ ...newModel, name: e.target.value })} placeholder="Model Name (e.g. Harrier)" className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-techla-600 text-white text-sm font-bold inline-flex items-center gap-1"><Plus className="w-4 h-4" /> Add Model</button>
              </form>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[500px] overflow-y-auto">
                {models.map((m) => (
                  <div key={m.id} className="p-2.5 rounded-xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex items-center justify-between text-xs">
                    <span><strong>{m.brand?.name}</strong> {m.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/models/${m.id}`, { method: 'DELETE' });
                        loadTab('models');
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PACKAGES */}
          {active === 'packages' && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">Advertisement Packages (Configurable Pricing)</h1>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {packages.map((pkg) => (
                  <div key={pkg.id} className="p-5 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading font-bold text-base">{pkg.name}</h3>
                      <span className="font-tech font-extrabold text-techla-600">{formatLkr(pkg.priceLkr)}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <label>
                        Price (LKR)
                        <input
                          type="number"
                          disabled={pkg.slug === 'free'}
                          defaultValue={pkg.priceLkr}
                          onBlur={async (e) => {
                            await apiFetch(`/packages/${pkg.id}`, { method: 'PUT', body: { priceLkr: Number(e.target.value) } });
                            notify('Package price updated');
                            loadTab('packages');
                          }}
                          className="w-full mt-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900"
                        />
                      </label>
                      <label>
                        Days
                        <input
                          type="number"
                          defaultValue={pkg.durationDays}
                          onBlur={async (e) => {
                            await apiFetch(`/packages/${pkg.id}`, { method: 'PUT', body: { durationDays: Number(e.target.value) } });
                            notify('Duration updated');
                          }}
                          className="w-full mt-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900"
                        />
                      </label>
                      <label>
                        Max Photos
                        <input
                          type="number"
                          defaultValue={pkg.maxImages}
                          onBlur={async (e) => {
                            await apiFetch(`/packages/${pkg.id}`, { method: 'PUT', body: { maxImages: Number(e.target.value) } });
                            notify('Max images updated');
                          }}
                          className="w-full mt-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      {[
                        ['isFeatured', 'Featured'],
                        ['isHomepage', 'Homepage'],
                        ['isTopListing', 'Top Ad'],
                        ['isActive', 'Active'],
                      ].map(([field, label]) => (
                        <label key={field} className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={pkg[field]}
                            onChange={async (e) => {
                              await apiFetch(`/packages/${pkg.id}`, { method: 'PUT', body: { [field]: e.target.checked } });
                              notify('Package updated');
                              loadTab('packages');
                            }}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PAYMENTS */}
          {active === 'payments' && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">Advertisement Payments &amp; Bank Transfer Verification</h1>
              <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900 uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Ref</th>
                      <th className="p-3">User / Vehicle</th>
                      <th className="p-3">Package</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-borderNavy">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-tech font-bold">{p.referenceCode}</td>
                        <td className="p-3">
                          <div className="font-semibold">{p.vehicle?.title}</div>
                          <div className="text-slate-500">{p.user?.email}</div>
                          {p.bankReference && <div className="text-techla-600">Bank Ref: {p.bankReference}</div>}
                          {p.bankSlipUrl && (
                            <button
                              type="button"
                              onClick={() => setSlipPreview(p.bankSlipUrl)}
                              className="mt-1 text-[11px] font-bold text-amber-600 hover:underline"
                            >
                              View Bank Slip
                            </button>
                          )}
                        </td>
                        <td className="p-3">{p.package?.name}</td>
                        <td className="p-3 font-tech font-bold">{formatLkr(p.amountLkr)}</td>
                        <td className="p-3 font-bold">{p.status}</td>
                        <td className="p-3 flex gap-1.5">
                          {p.status !== 'PAID' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/payments/${p.id}`, { method: 'PATCH', body: { status: 'PAID' } });
                                notify('Payment verified & ad activated!');
                                loadTab('payments');
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold"
                            >
                              Verify Paid
                            </button>
                          )}
                          {p.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/payments/${p.id}`, { method: 'PATCH', body: { status: 'FAILED' } });
                                notify('Marked failed');
                                loadTab('payments');
                              }}
                              className="px-2.5 py-1 rounded bg-rose-100 text-rose-700 font-bold"
                            >
                              Fail
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTS & COMPLAINTS */}
          {(active === 'reports' || active === 'complaints') && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">
                {active === 'reports' ? 'Reported Advertisements' : 'User Complaints'}
              </h1>
              {reports.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center text-sm text-slate-500">
                  No open {active}.
                </div>
              ) : (
                reports.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-wrap justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{r.reason} <span className="text-xs font-normal text-slate-500">({r.status})</span></div>
                      {r.vehicle && <div className="text-xs text-techla-600">Ad #{r.vehicle.id}: {r.vehicle.title}</div>}
                      {r.details && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{r.details}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status: 'RESOLVED' } });
                          notify('Marked resolved');
                          loadTab(active);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status: 'DISMISSED' } });
                          notify('Dismissed');
                          loadTab(active);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* WEBSITE SETTINGS */}
          {active === 'settings' && settings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/admin/settings', { method: 'PUT', body: settings });
                notify('Website settings saved!');
              }}
              className="p-6 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy space-y-4"
            >
              <h1 className="font-heading font-extrabold text-2xl">Website Settings</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {[
                  ['siteName', 'Site Name'],
                  ['siteUrl', 'Site URL'],
                  ['hotlinePhone', 'Hotline Phone'],
                  ['whatsappNumber', 'WhatsApp Number'],
                  ['supportEmail', 'Support Email'],
                  ['bankName', 'Bank Name'],
                  ['bankAccountName', 'Bank Account Name'],
                  ['bankAccountNumber', 'Bank Account Number'],
                  ['bankBranch', 'Bank Branch'],
                  ['smtpHost', 'SMTP Host (Optional)'],
                  ['smtpUser', 'SMTP User (Optional)'],
                  ['smtpFrom', 'SMTP From Email'],
                ].map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="text-xs font-semibold text-slate-500">{label}</span>
                    <input
                      type="text"
                      value={settings[key] || ''}
                      onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900"
                    />
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-5 text-sm pt-2">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={settings.requireAdApproval} onChange={(e) => setSettings({ ...settings, requireAdApproval: e.target.checked })} />
                  Require Admin Approval before Publishing Ads
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={settings.enableBankTransfer} onChange={(e) => setSettings({ ...settings, enableBankTransfer: e.target.checked })} />
                  Enable Manual Bank Transfer Verification
                </label>
              </div>
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-techla-600 text-white font-bold text-sm">Save Settings</button>
            </form>
          )}

          {/* ADMIN USERS */}
          {active === 'admin_users' && (
            <div className="space-y-5">
              <h1 className="font-heading font-extrabold text-2xl">Admin Users</h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/admin/admin-users', { method: 'POST', body: newAdmin });
                  setNewAdmin({ email: '', name: '', password: '', roleId: '', department: '' });
                  notify('Admin user added');
                  loadTab('admin_users');
                }}
                className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
              >
                <input required type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="Email" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs" />
                <input value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs" />
                <input type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} placeholder="Password (if new)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs" />
                <select required value={newAdmin.roleId} onChange={(e) => setNewAdmin({ ...newAdmin, roleId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs">
                  <option value="">Select Role</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.displayName}</option>)}
                </select>
                <button type="submit" className="px-4 py-2 rounded-xl bg-techla-600 text-white text-xs font-bold">Add Admin</button>
              </form>
              <div className="space-y-2.5">
                {adminUsers.map((au) => (
                  <div key={au.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm">{au.user?.name} ({au.user?.email})</div>
                      <div className="text-xs text-techla-600 font-semibold">{au.role?.displayName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/admin/admin-users/${au.id}`, { method: 'DELETE' });
                        notify('Admin access removed');
                        loadTab('admin_users');
                      }}
                      className="text-xs text-rose-600 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ROLES & PERMISSIONS */}
          {active === 'roles' && (
            <div className="space-y-5">
              <h1 className="font-heading font-extrabold text-2xl">Roles &amp; Permissions</h1>
              {roles.map((r) => (
                <div key={r.id} className="p-5 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy space-y-3">
                  <div className="font-heading font-bold text-lg">{r.displayName} <span className="text-xs font-normal text-slate-500">({r.name})</span></div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {(r.permissions || []).map((p) => (
                      <div key={p.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
                        <span className="font-semibold capitalize">{p.module.replace('_', ' ')}</span>
                        <span className="text-[11px] text-slate-500">
                          {[p.canView && 'V', p.canCreate && 'C', p.canEdit && 'E', p.canDelete && 'D'].filter(Boolean).join('/')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* AUDIT LOGS */}
          {active === 'audit_logs' && (
            <div className="space-y-4">
              <h1 className="font-heading font-extrabold text-2xl">Audit Logs</h1>
              <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900 uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Time</th>
                      <th className="p-3">Actor</th>
                      <th className="p-3">Action</th>
                      <th className="p-3">Entity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-borderNavy">
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-3 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                        <td className="p-3">{l.actorEmail || 'System'}</td>
                        <td className="p-3 font-bold">{l.action}</td>
                        <td className="p-3">{l.entityType} {l.entityId ? `#${l.entityId}` : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
      {slipPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setSlipPreview(null)}
        >
          <div className="bg-white dark:bg-cardNavy p-4 rounded-2xl max-w-lg w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm">Bank Transfer Slip</h3>
              <button type="button" onClick={() => setSlipPreview(null)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={slipPreview} alt="Bank transfer slip" className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100" />
          </div>
        </div>
      )}
    </div>
  );
}
