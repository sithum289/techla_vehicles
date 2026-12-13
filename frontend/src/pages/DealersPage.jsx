import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, MapPin, Phone, BadgeCheck, Search, Car } from 'lucide-react';
import { apiFetch } from '../constants/api';
import { setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';

export default function DealersPage() {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [district, setDistrict] = useState('');

  useEffect(() => {
    setPageMeta({
      title: 'Verified Vehicle Dealers in Sri Lanka',
      description: 'Browse verified car sales, motorbike showrooms and vehicle dealers across Sri Lanka on Techla Vehicles.',
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (district) params.set('district', district);
    apiFetch(`/dealers?${params.toString()}`)
      .then((res) => setDealers(res.items || []))
      .catch(() => setDealers([]))
      .finally(() => setLoading(false));
  }, [q, district]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-heading font-extrabold text-3xl text-slate-900 dark:text-white">
            Vehicle Dealers &amp; Showrooms
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Discover trusted car sales and verified dealerships across Sri Lanka
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search dealer name..."
              className="pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-sm"
            />
          </div>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-sm"
          >
            <option value="">All Districts</option>
            {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => <div key={i} className="h-44 rounded-2xl bg-slate-200 dark:bg-cardNavy animate-pulse" />)}
        </div>
      ) : dealers.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center">
          <Store className="w-10 h-10 text-techla-500 mx-auto mb-3" />
          <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">No dealers found yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">Are you a car sale or showroom? Register your dealer account today.</p>
          <Link to="/dealer-dashboard" className="px-5 py-2.5 rounded-xl bg-techla-600 text-white font-semibold text-sm">
            Register as a Dealer
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dealers.map((d) => (
            <Link
              key={d.id}
              to={`/dealers/${d.slug}`}
              className="p-5 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy hover:border-techla-500 hover:shadow-lg transition flex flex-col gap-3"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-techla-50 dark:bg-techla-900/40 text-techla-600 flex items-center justify-center font-extrabold text-xl overflow-hidden shrink-0">
                  {d.logo ? <img src={d.logo} alt={d.businessName} className="w-full h-full object-cover" /> : d.businessName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="font-heading font-bold text-lg text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                    <span className="truncate">{d.businessName}</span>
                    {d.isVerified && <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-techla-500" /> {d.city ? `${d.city}, ${d.district}` : d.district}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500 line-clamp-2">{d.description || d.businessAddress}</p>
              <div className="mt-auto pt-3 border-t border-slate-100 dark:border-borderNavy flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-techla-500" /> {d.contactNumber}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-techla-600">
                  <Car className="w-3.5 h-3.5" /> {d._count?.vehicles ?? 0} vehicles
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
