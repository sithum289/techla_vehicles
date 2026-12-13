import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Car,
  Bike,
  Truck,
  Bus,
  Compass,
  Package,
  Wrench,
  Shield,
  Cog,
  Grid,
  Navigation,
  BusFront,
  MapPin,
  ArrowRight,
  Store,
  PlusCircle,
  Star,
  Clock,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../constants/api';
import { setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';
import VehicleCard from '../components/VehicleCard';
import { useAuth } from '../context/AuthContext';

const ICON_MAP = {
  Car,
  Bike,
  Navigation,
  BusFront,
  Truck,
  Compass,
  Package,
  Bus,
  Wrench,
  Shield,
  Cog,
  Grid,
};

export default function HomePage() {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [district, setDistrict] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    setPageMeta({
      title: 'Buy & Sell Cars, Bikes, Vans & SUVs',
      description:
        'Techla Vehicles is Sri Lanka’s trusted vehicle classified marketplace. Search cars, motorbikes, three wheelers, vans, SUVs and verified dealers across all 25 districts.',
    });

    apiFetch('/vehicles/home')
      .then((data) => setHome(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (district) params.set('district', district);
    if (maxPrice) params.set('maxPrice', maxPrice);
    navigate(`/vehicles?${params.toString()}`);
  };

  return (
    <div className="space-y-14 pb-10">
      {/* 1. Hero Search Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-techla-950 via-techla-900 to-slate-900 text-white py-12 sm:py-16 px-4 sm:px-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,114,255,0.35),transparent_55%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-cyan-300 mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Sri Lanka&apos;s Modern Vehicle Marketplace by TECHLA
            </div>
            <h1 className="font-heading font-extrabold text-3xl sm:text-5xl leading-tight tracking-tight">
              Find Your Next Vehicle Across <span className="text-cyan-400">Sri Lanka</span>
            </h1>
            <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl">
              Browse verified cars, motorbikes, three wheelers, vans, SUVs, and commercial vehicles from
              trusted individual sellers and registered dealers island-wide.
            </p>
          </div>

          {/* Search Box */}
          <form
            onSubmit={handleSearch}
            className="mt-7 bg-white dark:bg-cardNavy p-3 sm:p-4 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-borderNavy grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-slate-900 dark:text-white"
          >
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search Toyota Aqua, Wagon R, Honda Vezel..."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-borderNavy text-sm focus:outline-none focus:border-techla-500"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-borderNavy text-sm focus:outline-none focus:border-techla-500"
              >
                <option value="">All Categories</option>
                {(home?.categories || []).map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-borderNavy text-sm focus:outline-none focus:border-techla-500"
              >
                <option value="">All Districts</option>
                {SRI_LANKA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-borderNavy text-sm focus:outline-none focus:border-techla-500"
              >
                <option value="">Max Price (LKR)</option>
                <option value="1000000">Up to 1M</option>
                <option value="3000000">Up to 3M</option>
                <option value="5000000">Up to 5M</option>
                <option value="8000000">Up to 8M</option>
                <option value="12000000">Up to 12M</option>
                <option value="20000000">Up to 20M</option>
                <option value="50000000">Up to 50M</option>
              </select>
            </div>

            <div className="lg:col-span-1">
              <button
                type="submit"
                className="w-full h-full min-h-[42px] rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-md transition"
              >
                <Search className="w-4 h-4" />
                <span className="lg:hidden">Search Vehicles</span>
              </button>
            </div>
          </form>

          {/* Quick Stats */}
          <div className="mt-6 flex flex-wrap items-center gap-6 text-xs sm:text-sm text-slate-300">
            <span>
              <strong className="text-white font-tech">{home?.stats?.totalPublished ?? 0}</strong> Active Vehicles
            </span>
            <span>
              <strong className="text-white font-tech">{home?.stats?.totalDealers ?? 0}</strong> Registered Dealers
            </span>
            <span>
              <strong className="text-white font-tech">25</strong> Sri Lankan Districts
            </span>
            <Link to="/vehicles" className="text-cyan-300 hover:underline font-semibold ml-auto">
              Advanced Filters →
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Browse by Vehicle Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white">
              Browse by Category
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Select a vehicle category to explore live listings</p>
          </div>
          <Link to="/vehicles" className="text-sm font-semibold text-techla-600 hover:underline flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {(home?.categories || []).map((cat) => {
            const Icon = ICON_MAP[cat.icon] || Car;
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group p-4 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy hover:border-techla-500 hover:shadow-lg transition text-center flex flex-col items-center"
              >
                <div className="w-11 h-11 rounded-xl bg-techla-50 dark:bg-techla-900/40 text-techla-600 dark:text-techla-400 flex items-center justify-center mb-2.5 group-hover:bg-techla-500 group-hover:text-white transition">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="font-semibold text-sm text-slate-900 dark:text-white">{cat.name}</span>
                <span className="text-xs text-slate-500 mt-0.5">{cat._count?.vehicles ?? 0} ads</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Advertisements */}
      {(home?.featuredVehicles?.length > 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-600">
                <Star className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white">
                  Featured Advertisements
                </h2>
                <p className="text-sm text-slate-500">Top &amp; spotlight vehicles across Sri Lanka</p>
              </div>
            </div>
            <Link to="/vehicles?featured=true" className="text-sm font-semibold text-techla-600 hover:underline flex items-center gap-1">
              See All Featured <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {home.featuredVehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Latest Advertisements */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-techla-100 dark:bg-techla-900/40 text-techla-600">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white">
                Latest Advertisements
              </h2>
              <p className="text-sm text-slate-500">Freshly listed vehicles from verified sellers</p>
            </div>
          </div>
          <Link to="/vehicles" className="text-sm font-semibold text-techla-600 hover:underline flex items-center gap-1">
            Browse All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-slate-200 dark:bg-cardNavy animate-pulse" />
            ))}
          </div>
        ) : home?.latestVehicles?.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {home.latestVehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        ) : (
          <div className="p-10 rounded-3xl bg-white dark:bg-cardNavy border border-dashed border-slate-300 dark:border-borderNavy text-center">
            <Car className="w-10 h-10 text-techla-500 mx-auto mb-3" />
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">
              Be the first to list your vehicle on Techla Vehicles!
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              Post a Free Advertisement at Rs. 0 in under 2 minutes and reach buyers across all 25 districts.
            </p>
            <button
              type="button"
              onClick={() => (user ? navigate('/post-ad') : openAuthModal('register'))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-semibold text-sm shadow"
            >
              <PlusCircle className="w-4 h-4" /> Post Your First Ad Free
            </button>
          </div>
        )}
      </section>

      {/* 5. Popular Brands */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-5">
          Popular Brands in Sri Lanka
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {(home?.popularBrands || []).map((b) => (
            <Link
              key={b.id}
              to={`/vehicles?brand=${b.slug}`}
              className="px-4 py-3.5 rounded-xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy hover:border-techla-500 transition flex items-center justify-between"
            >
              <span className="font-semibold text-sm text-slate-900 dark:text-white">{b.name}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-tech">
                {b._count?.vehicles ?? 0}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Browse by Sri Lankan District */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-5">
            <MapPin className="w-5 h-5 text-techla-500" />
            <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white">
              Browse Vehicles by District
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {(home?.districts || SRI_LANKA_DISTRICTS.map((name) => ({ name, count: 0 }))).map((d) => (
              <Link
                key={d.name}
                to={`/vehicles?district=${encodeURIComponent(d.name)}`}
                className="px-3 py-2 rounded-xl hover:bg-techla-50 dark:hover:bg-techla-950/40 text-sm text-slate-700 dark:text-slate-200 flex items-center justify-between transition"
              >
                <span>{d.name}</span>
                <span className="text-xs text-slate-400 font-tech">({d.count})</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Seller & Dealer Registration CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-r from-techla-600 via-techla-700 to-techla-900 text-white p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-xl">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
              <Store className="w-3.5 h-3.5" /> For Individual Sellers &amp; Car Sales
            </div>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl">
              Sell Your Vehicle Faster on Techla Vehicles
            </h2>
            <p className="mt-2 text-techla-100 text-sm sm:text-base">
              Post a Free Ad in minutes or open a Verified Dealer showroom to manage your entire vehicle
              inventory, track views, and promote listings island-wide.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (user ? navigate('/post-ad') : openAuthModal('register'))}
              className="px-5 py-3 rounded-xl bg-white text-techla-700 hover:bg-slate-100 font-bold text-sm shadow-lg transition flex items-center gap-2"
            >
              <PlusCircle className="w-4 h-4" /> Post Your Ad Now
            </button>
            <Link
              to="/dealers"
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition"
            >
              Explore Dealers
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
