import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, PlusCircle, ExternalLink, BadgeCheck, Upload } from 'lucide-react';
import { apiFetch } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { compressAndOptimizeImage } from '../utils/imageOptimizer';
import { setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';

export default function DealerDashboardPage() {
  const { user, openAuthModal, refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    businessName: '',
    contactNumber: '',
    whatsappNumber: '',
    email: '',
    businessAddress: '',
    district: 'Colombo',
    city: '',
    description: '',
    logo: '',
  });

  useEffect(() => {
    setPageMeta({ title: 'Dealer Dashboard', description: 'Manage your Sri Lankan vehicle dealership inventory and showroom profile.' });
  }, []);

  const loadDealer = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch('/dealers/me/stats');
      setData(res);
      setForm({
        businessName: res.dealer.businessName || '',
        contactNumber: res.dealer.contactNumber || '',
        whatsappNumber: res.dealer.whatsappNumber || '',
        email: res.dealer.email || '',
        businessAddress: res.dealer.businessAddress || '',
        district: res.dealer.district || 'Colombo',
        city: res.dealer.city || '',
        description: res.dealer.description || '',
        logo: res.dealer.logo || '',
      });
    } catch {
      setData(null);
      setForm((prev) => ({
        ...prev,
        email: user.email || '',
        contactNumber: user.phone || '',
        whatsappNumber: user.whatsapp || user.phone || '',
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDealer();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8">
          <Store className="w-10 h-10 text-techla-500 mx-auto mb-3" />
          <h1 className="font-heading font-extrabold text-2xl mb-2">Dealer Portal</h1>
          <p className="text-sm text-slate-500 mb-6">Sign in to manage your car sale or register a new dealer showroom.</p>
          <button type="button" onClick={() => openAuthModal('login')} className="px-6 py-3 rounded-xl bg-techla-600 text-white font-bold text-sm">
            Login / Register
          </button>
        </div>
      </div>
    );
  }

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const opt = await compressAndOptimizeImage(file, 400, 400, 0.8, 50);
    setForm((prev) => ({ ...prev, logo: opt.dataUrl }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      if (data?.dealer) {
        await apiFetch('/dealers/me/profile', { method: 'PUT', body: form });
        setMsg('Dealer profile updated successfully!');
      } else {
        await apiFetch('/dealers/register', { method: 'POST', body: form });
        await refreshUser();
        setMsg('Dealer showroom registered successfully!');
      }
      loadDealer();
    } catch (err) {
      setMsg(err.message || 'Failed to save dealer profile');
    }
  };

  if (loading) {
    return <div className="max-w-5xl mx-auto px-4 py-12"><div className="h-48 rounded-3xl bg-slate-200 dark:bg-cardNavy animate-pulse" /></div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white flex items-center gap-2">
            {data?.dealer ? data.dealer.businessName : 'Register Your Dealer Showroom'}
            {data?.dealer?.isVerified && <BadgeCheck className="w-6 h-6 text-emerald-500" />}
          </h1>
          <p className="text-sm text-slate-500">
            {data?.dealer ? 'Track showroom performance and manage your business profile' : 'Open an official Techla Vehicles Dealer account to showcase all your vehicles.'}
          </p>
        </div>

        {data?.dealer && (
          <div className="flex flex-wrap gap-2.5">
            <Link to={`/dealers/${data.dealer.slug}`} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-sm font-semibold inline-flex items-center gap-1.5">
              <ExternalLink className="w-4 h-4" /> Public Showroom
            </Link>
            <Link to="/post-ad" className="px-4 py-2.5 rounded-xl bg-techla-600 text-white text-sm font-bold inline-flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4" /> Add Vehicle
            </Link>
          </div>
        )}
      </div>

      {data?.stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            ['Total Listings', data.stats.totalListings],
            ['Active Ads', data.stats.activeListings],
            ['Total Views', data.stats.totalViews],
            ['Call & WhatsApp Leads', data.stats.phoneClicks + data.stats.whatsappClicks],
          ].map(([label, val]) => (
            <div key={label} className="p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy">
              <div className="text-xs text-slate-500">{label}</div>
              <div className="font-tech font-extrabold text-2xl text-slate-900 dark:text-white mt-1">{val}</div>
            </div>
          ))}
        </div>
      )}

      {msg && (
        <div className="p-3.5 rounded-xl bg-techla-50 dark:bg-techla-900/30 border border-techla-200 text-techla-700 dark:text-techla-300 text-sm font-semibold">
          {msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 sm:p-8 space-y-4">
        <h2 className="font-heading font-bold text-lg text-slate-900 dark:text-white">Business Profile</h2>

        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-borderNavy flex items-center justify-center overflow-hidden">
            {form.logo ? <img src={form.logo} alt="" className="w-full h-full object-cover" /> : <Store className="w-6 h-6 text-slate-400" />}
          </div>
          <label className="cursor-pointer px-4 py-2 rounded-xl border border-slate-200 dark:border-borderNavy text-xs font-semibold inline-flex items-center gap-1.5 hover:border-techla-500">
            <Upload className="w-3.5 h-3.5" /> Upload Business Logo
            <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Business Name *</label>
            <input type="text" required value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Business Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Number *</label>
            <input type="tel" required value={form.contactNumber} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
            <input type="tel" value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">District *</label>
            <select value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
              {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">City</label>
            <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Showroom / Business Address *</label>
          <input type="text" required value={form.businessAddress} onChange={(e) => setForm({ ...form, businessAddress: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">About Your Dealership</label>
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
        </div>

        <button type="submit" className="px-6 py-3 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm shadow">
          {data?.dealer ? 'Save Business Profile' : 'Create Dealer Account'}
        </button>
      </form>
    </div>
  );
}
