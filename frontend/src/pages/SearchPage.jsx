import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, ChevronLeft, ChevronRight, Car } from 'lucide-react';
import { apiFetch } from '../constants/api';
import { setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';
import VehicleCard from '../components/VehicleCard';

const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid', 'CNG', 'LPG', 'Other'];
const TRANSMISSIONS = ['Automatic', 'Manual', 'Tiptronic', 'CVT', 'Other'];
const CONDITIONS = ['Brand New', 'Reconditioned', 'Used'];

export default function SearchPage() {
  const { categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [results, setResults] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    category: categorySlug || searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    model: searchParams.get('model') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minYear: searchParams.get('minYear') || '',
    maxYear: searchParams.get('maxYear') || '',
    maxMileage: searchParams.get('maxMileage') || '',
    fuelType: searchParams.get('fuelType') || '',
    transmission: searchParams.get('transmission') || '',
    district: searchParams.get('district') || '',
    sellerType: searchParams.get('sellerType') || '',
    condition: searchParams.get('condition') || '',
    featured: searchParams.get('featured') || '',
    sort: searchParams.get('sort') || 'newest',
    page: Number(searchParams.get('page') || 1),
  });

  // Sync when route categorySlug changes
  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      category: categorySlug || searchParams.get('category') || '',
      page: 1,
    }));
  }, [categorySlug]);

  // Load taxonomies
  useEffect(() => {
    Promise.all([apiFetch('/categories'), apiFetch('/brands')])
      .then(([cats, brs]) => {
        setCategories(cats);
        setBrands(brs);
      })
      .catch(() => {});
  }, []);

  // Load models when brand changes
  useEffect(() => {
    if (!filters.brand) {
      setModels([]);
      return;
    }
    const isUuid = filters.brand.length > 20;
    const qs = isUuid ? `brandId=${filters.brand}` : `brandSlug=${filters.brand}`;
    apiFetch(`/models?${qs}`)
      .then(setModels)
      .catch(() => setModels([]));
  }, [filters.brand]);

  const fetchResults = useCallback(async (activeFilters) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) qs.set(k, String(v));
      });
      const data = await apiFetch(`/search?${qs.toString()}`);
      setResults(data);
    } catch {
      setResults({ items: [], total: 0, page: 1, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResults(filters);
    const activeCat = categories.find((c) => c.slug === filters.category || c.id === filters.category);
    setPageMeta({
      title: activeCat ? `${activeCat.name} for Sale in Sri Lanka` : 'Search Vehicles in Sri Lanka',
      description: `Browse ${results.total} vehicles for sale in Sri Lanka with advanced price, year, brand, model and district filters.`,
    });
  }, [filters, fetchResults, categories]);

  const updateFilter = (key, value) => {
    const next = { ...filters, [key]: value, page: key === 'page' ? value : 1 };
    if (key === 'brand') next.model = '';
    setFilters(next);

    const params = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v && !(k === 'page' && v === 1) && !(k === 'sort' && v === 'newest')) {
        params.set(k, String(v));
      }
    });
    setSearchParams(params, { replace: true });
  };

  const clearFilters = () => {
    const reset = {
      q: '',
      category: categorySlug || '',
      brand: '',
      model: '',
      minPrice: '',
      maxPrice: '',
      minYear: '',
      maxYear: '',
      maxMileage: '',
      fuelType: '',
      transmission: '',
      district: '',
      sellerType: '',
      condition: '',
      featured: '',
      sort: 'newest',
      page: 1,
    };
    setFilters(reset);
    setSearchParams({}, { replace: true });
  };

  const activeCategoryName =
    categories.find((c) => c.slug === filters.category || c.id === filters.category)?.name || 'All Vehicles';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {activeCategoryName} in Sri Lanka
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Showing <strong className="text-slate-800 dark:text-slate-200">{results.total}</strong> matching vehicles
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-sm font-semibold"
          >
            <SlidersHorizontal className="w-4 h-4 text-techla-500" /> Filters
          </button>

          <select
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-sm font-medium focus:outline-none focus:border-techla-500"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="price_asc">Price: Lowest First</option>
            <option value="price_desc">Price: Highest First</option>
            <option value="year_desc">Year: Newest First</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Filters Sidebar */}
        <aside className={`lg:col-span-3 ${mobileFiltersOpen ? 'block' : 'hidden lg:block'}`}>
          <div className="bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy p-5 space-y-4 sticky top-32">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-techla-500" /> Advanced Filters
              </h2>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Clear
              </button>
            </div>

            {/* Keyword */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Keyword</label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={filters.q}
                  onChange={(e) => updateFilter('q', e.target.value)}
                  placeholder="Model, grade, town..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Category</label>
              <select
                value={filters.category}
                onChange={(e) => updateFilter('category', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Brand */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Brand</label>
              <select
                value={filters.brand}
                onChange={(e) => updateFilter('brand', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>{b.name}</option>
                ))}
              </select>
            </div>

            {/* Model */}
            {models.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Model</label>
                <select
                  value={filters.model}
                  onChange={(e) => updateFilter('model', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  <option value="">All Models</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.slug}>{m.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Price Range */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Price Range (LKR)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={filters.minPrice}
                  onChange={(e) => updateFilter('minPrice', e.target.value)}
                  placeholder="Min"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  value={filters.maxPrice}
                  onChange={(e) => updateFilter('maxPrice', e.target.value)}
                  placeholder="Max"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            {/* Manufacturing Year */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Manufacturing Year</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={filters.minYear}
                  onChange={(e) => updateFilter('minYear', e.target.value)}
                  placeholder="From (e.g. 2015)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  value={filters.maxYear}
                  onChange={(e) => updateFilter('maxYear', e.target.value)}
                  placeholder="To (e.g. 2026)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
            </div>

            {/* Max Mileage */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Max Mileage (km)</label>
              <input
                type="number"
                value={filters.maxMileage}
                onChange={(e) => updateFilter('maxMileage', e.target.value)}
                placeholder="e.g. 80000"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            {/* Fuel & Transmission */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Fuel</label>
                <select
                  value={filters.fuelType}
                  onChange={(e) => updateFilter('fuelType', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="">Any</option>
                  {FUEL_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Gearbox</label>
                <select
                  value={filters.transmission}
                  onChange={(e) => updateFilter('transmission', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="">Any</option>
                  {TRANSMISSIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {/* District */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">District</label>
              <select
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="">All 25 Districts</option>
                {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            {/* Condition & Seller Type */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Condition</label>
                <select
                  value={filters.condition}
                  onChange={(e) => updateFilter('condition', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="">Any</option>
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Seller</label>
                <select
                  value={filters.sellerType}
                  onChange={(e) => updateFilter('sellerType', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-xs"
                >
                  <option value="">All</option>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="DEALER">Dealer</option>
                </select>
              </div>
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-72 rounded-2xl bg-slate-200 dark:bg-cardNavy animate-pulse" />
              ))}
            </div>
          ) : results.items.length === 0 ? (
            <div className="p-12 rounded-3xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy text-center">
              <Car className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">No matching vehicles found</h3>
              <p className="text-sm text-slate-500 mt-1 mb-4">Try widening your price range, year, or district filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-xl bg-techla-600 text-white text-sm font-semibold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {results.items.map((v) => (
                  <VehicleCard key={v.id} vehicle={v} />
                ))}
              </div>

              {/* Pagination */}
              {results.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={results.page <= 1}
                    onClick={() => updateFilter('page', results.page - 1)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Page {results.page} of {results.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={results.page >= results.totalPages}
                    onClick={() => updateFilter('page', results.page + 1)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
