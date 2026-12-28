import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  PlusCircle,
  Car,
  Heart,
  CreditCard,
  Settings,
  Bell,
  Eye,
  Edit3,
  Trash2,
  CheckCircle2,
  RefreshCw,
  ArrowUpCircle,
  Rocket,
  Phone,
  MessageCircle,
  Zap,
  Star,
} from 'lucide-react';
import { apiFetch } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { formatLkr, getVehiclePath, setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';
import VehicleCard from '../components/VehicleCard';
import BoostAdModal from '../components/BoostAdModal';

const STATUS_BADGE = {
  PUBLISHED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  REJECTED: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  EXPIRED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  SOLD: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
};

export default function UserDashboardPage() {
  const { user, openAuthModal, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'ads';

  const [summary, setSummary] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [favourites, setFavourites] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', whatsapp: '', nicNumber: '', district: 'Colombo', city: '', address: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [boostVehicle, setBoostVehicle] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setPageMeta({ title: 'My Dashboard', description: 'Manage your vehicle advertisements, favourites, payments and account settings.' });
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = useCallback(async () => {
    if (!user) return;
    const [sum, myAds, favs, pays, notifs] = await Promise.all([
      apiFetch('/users/me/dashboard').catch(() => null),
      apiFetch('/users/me/vehicles').catch(() => ({ items: [] })),
      apiFetch('/favourites').catch(() => []),
      apiFetch('/payments/my').catch(() => []),
      apiFetch('/notifications').catch(() => []),
    ]);
    setSummary(sum);
    setVehicles(myAds.items || []);
    setFavourites(favs);
    setPayments(pays);
    setNotifications(notifs);
  }, [user]);

  useEffect(() => {
    loadData();
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        whatsapp: user.whatsapp || '',
        nicNumber: user.profile?.nicNumber || '',
        district: user.profile?.district || 'Colombo',
        city: user.profile?.city || '',
        address: user.profile?.address || '',
      });
    }
  }, [user, loadData]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8">
          <h1 className="font-heading font-extrabold text-2xl mb-2">Login Required</h1>
          <p className="text-sm text-slate-500 mb-6">Sign in to access your advertisements, favourites, and payment history.</p>
          <button type="button" onClick={() => openAuthModal('login')} className="px-6 py-3 rounded-xl bg-techla-600 text-white font-bold text-sm">
            Login / Register
          </button>
        </div>
      </div>
    );
  }

  const handleAction = async (fn, successMsg) => {
    try {
      await fn();
      showToast(successMsg);
      loadData();
    } catch (err) {
      showToast(err.message || 'Action failed');
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    await handleAction(async () => {
      await apiFetch('/users/me/profile', { method: 'PUT', body: profileForm });
      await refreshUser();
    }, 'Profile updated successfully!');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    await handleAction(async () => {
      await apiFetch('/auth/change-password', { method: 'POST', body: pwForm });
      setPwForm({ currentPassword: '', newPassword: '' });
    }, 'Password updated successfully!');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Welcome, {user.name || user.email}
          </h1>
          <p className="text-sm text-slate-500">Manage your Techla Vehicles listings and account</p>
        </div>
        <Link
          to="/post-ad"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm shadow"
        >
          <PlusCircle className="w-4 h-4" /> Add New Advertisement
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          ['Total Ads', summary?.totalAds ?? 0],
          ['Published', summary?.publishedAds ?? 0],
          ['Pending', summary?.pendingAds ?? 0],
          ['Sold', summary?.soldAds ?? 0],
          ['Total Views', summary?.totalViews ?? 0],
          ['Favourites', summary?.favouritesCount ?? 0],
        ].map(([label, val]) => (
          <div key={label} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="font-tech font-extrabold text-2xl text-slate-900 dark:text-white mt-1">{val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-borderNavy pb-3">
        {[
          ['ads', 'My Advertisements', Car],
          ['favourites', 'Favourites', Heart],
          ['payments', 'Payment History', CreditCard],
          ['notifications', 'Notifications', Bell],
          ['settings', 'Account Settings', Settings],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSearchParams({ tab: key })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === key
                ? 'bg-techla-600 text-white shadow-sm'
                : 'bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-slate-600 dark:text-slate-300'
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* TAB: MY ADS */}
      {tab === 'ads' && (
        <div className="space-y-3.5">
          {vehicles.length === 0 ? (
            <div className="p-10 rounded-3xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center">
              <p className="text-slate-500 mb-4">You haven&apos;t posted any vehicle advertisements yet.</p>
              <Link to="/post-ad" className="px-5 py-2.5 rounded-xl bg-techla-600 text-white font-semibold text-sm">
                Post Your First Ad
              </Link>
            </div>
          ) : (
            vehicles.map((v) => (
              <div key={v.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={v.images?.[0]?.url || '/logo.webp'}
                    alt={v.title}
                    className="w-24 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link to={getVehiclePath(v)} className="font-heading font-bold text-base text-slate-900 dark:text-white hover:text-techla-600 truncate">
                        {v.title}
                      </Link>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${STATUS_BADGE[v.status] || ''}`}>
                        {v.status.replace('_', ' ')}
                      </span>
                      {v.isTopAd && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold uppercase">
                          <Zap className="w-3 h-3" /> Top Ad
                        </span>
                      )}
                      {v.isFeatured && !v.isTopAd && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-techla-600 text-white text-[10px] font-bold uppercase">
                          <Star className="w-3 h-3" /> Featured
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-tech font-bold text-techla-600 mt-0.5">{formatLkr(v.price)}</div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3 mt-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <Eye className="w-3.5 h-3.5 text-techla-500" /> {v.viewsCount || 0} views
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-emerald-500" /> {v.phoneClicks || 0} calls
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> {v.whatsappClicks || 0} WhatsApp
                      </span>
                      <span>{v.district}</span>
                      <span>Package: {v.package?.name || 'Free'}</span>
                    </div>
                    {v.rejectionReason && (
                      <p className="text-xs text-rose-600 mt-1">Rejection note: {v.rejectionReason}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {v.status !== 'SOLD' && !v.isTopAd && (
                    <button
                      type="button"
                      onClick={() => setBoostVehicle(v)}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-bold inline-flex items-center gap-1 shadow-sm"
                    >
                      <Rocket className="w-3.5 h-3.5" /> Boost Ad
                    </button>
                  )}
                  <Link to={`/edit-ad/${v.id}`} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-borderNavy text-xs font-semibold inline-flex items-center gap-1">
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </Link>
                  {v.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => handleAction(() => apiFetch(`/vehicles/${v.id}/mark-sold`, { method: 'PATCH' }), 'Marked as Sold')}
                      className="px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Sold
                    </button>
                  )}
                  {(v.status === 'EXPIRED' || v.status === 'PUBLISHED') && (
                    <button
                      type="button"
                      onClick={() => handleAction(() => apiFetch(`/vehicles/${v.id}/renew`, { method: 'PATCH' }), 'Advertisement renewed!')}
                      className="px-3 py-1.5 rounded-lg bg-techla-50 text-techla-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Renew
                    </button>
                  )}
                  {v.bumpUpsRemaining > 0 && v.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => handleAction(() => apiFetch(`/vehicles/${v.id}/bump`, { method: 'PATCH' }), 'Bumped to top!')}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" /> Bump ({v.bumpUpsRemaining})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Delete this advertisement permanently?')) {
                        handleAction(() => apiFetch(`/vehicles/${v.id}`, { method: 'DELETE' }), 'Advertisement deleted');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: FAVOURITES */}
      {tab === 'favourites' && (
        favourites.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center text-slate-500">
            No saved favourite vehicles yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {favourites.map((f) => f.vehicle && <VehicleCard key={f.favouriteId} vehicle={f.vehicle} />)}
          </div>
        )
      )}

      {/* TAB: PAYMENTS */}
      {tab === 'payments' && (
        <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3.5">Reference</th>
                <th className="p-3.5">Vehicle</th>
                <th className="p-3.5">Package</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-borderNavy">
              {payments.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-slate-500">No payment records yet.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3.5 font-tech text-xs font-bold">{p.referenceCode}</td>
                    <td className="p-3.5">{p.vehicle?.title || '-'}</td>
                    <td className="p-3.5">{p.package?.name}</td>
                    <td className="p-3.5 font-tech font-bold">{formatLkr(p.amountLkr)}</td>
                    <td className="p-3.5 text-xs">{p.paymentMethod}</td>
                    <td className="p-3.5"><span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold">{p.status}</span></td>
                    <td className="p-3.5 text-xs text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="space-y-2.5">
          {notifications.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center text-slate-500 text-sm">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">{n.title}</div>
                  <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleDateString()}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={saveProfile} className="p-6 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy space-y-4">
            <h3 className="font-heading font-bold text-lg">Profile Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input type="text" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone Number</label>
                <input type="tel" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">WhatsApp</label>
                <input type="tel" value={profileForm.whatsapp} onChange={(e) => setProfileForm({ ...profileForm, whatsapp: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">NIC Number (Private — Admin Verification)</label>
                <input type="text" value={profileForm.nicNumber} onChange={(e) => setProfileForm({ ...profileForm, nicNumber: e.target.value.toUpperCase() })} placeholder="951234567V or 199512345678" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm uppercase" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">District</label>
                <select value={profileForm.district} onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <input type="text" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} placeholder="City / Town" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-techla-600 text-white font-bold text-sm">Save Profile</button>
          </form>

          <form onSubmit={changePassword} className="p-6 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy space-y-4">
            <h3 className="font-heading font-bold text-lg">Security &amp; Password</h3>
            <input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} placeholder="Current Password" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
            <input type="password" required minLength={6} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} placeholder="New Password (min 6 chars)" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-techla-600 text-white font-bold text-sm">Update Password</button>
          </form>
        </div>
      )}
      {boostVehicle && (
        <BoostAdModal
          vehicle={boostVehicle}
          onClose={() => setBoostVehicle(null)}
          onSuccess={() => {
            showToast('Boost payment submitted! Track status under Payment History.');
            loadData();
          }}
        />
      )}
    </div>
  );
}
