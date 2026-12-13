import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Phone,
  MessageCircle,
  Heart,
  Flag,
  MapPin,
  Eye,
  Calendar,
  BadgeCheck,
  Share2,
  ChevronLeft,
  ChevronRight,
  Store,
  AlertTriangle,
  X,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '../constants/api';
import { formatLkr, formatMileage, formatTimeAgo, getWhatsAppUrl, setPageMeta } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import VehicleCard from '../components/VehicleCard';

export default function VehicleDetailPage() {
  const { id } = useParams();
  const { favouriteIds, toggleFavourite } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading information / Fake ad');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setActiveIdx(0);
    apiFetch(`/vehicles/${id}`)
      .then((res) => {
        setData(res);
        const v = res.vehicle;
        setPageMeta({
          title: `${v.title} - ${formatLkr(v.price)} in ${v.district}`,
          description: `${v.title} (${v.manufacturingYear}, ${v.fuelType}, ${v.transmission}) for sale in ${v.city}, ${v.district} at ${formatLkr(v.price)}.`,
        });
      })
      .catch((err) => setError(err.message || 'Vehicle not found'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-96 rounded-3xl bg-slate-200 dark:bg-cardNavy animate-pulse" />
      </div>
    );
  }

  if (error || !data?.vehicle) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-2">
          Advertisement Not Found
        </h1>
        <p className="text-slate-500 mb-6">{error}</p>
        <Link to="/vehicles" className="px-5 py-2.5 rounded-xl bg-techla-600 text-white font-semibold text-sm">
          Browse All Vehicles
        </Link>
      </div>
    );
  }

  const { vehicle: v, similar } = data;
  const images = v.images || [];
  const isFav = favouriteIds.has(v.id);

  const trackClick = (type) => {
    apiFetch(`/vehicles/${v.id}/track`, { method: 'POST', body: { type } }).catch(() => {});
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/reports', {
        method: 'POST',
        body: { vehicleId: v.id, reason: reportReason, details: reportDetails, type: 'REPORT' },
      });
      setReportSent(true);
      setTimeout(() => {
        setReportOpen(false);
        setReportSent(false);
        setReportDetails('');
      }, 1800);
    } catch {
      // ignore
    }
  };

  const specs = [
    ['Category', v.category?.name],
    ['Brand', v.brand?.name],
    ['Model', v.model?.name || v.customModel],
    ['Variant / Trim', v.variant],
    ['Manufacturing Year', v.manufacturingYear],
    ['Registration Year', v.registrationYear],
    ['Condition', v.condition],
    ['Mileage', v.mileage != null ? formatMileage(v.mileage) : null],
    ['Fuel Type', v.fuelType],
    ['Transmission', v.transmission],
    ['Engine Capacity', v.engineCapacity ? `${v.engineCapacity} cc` : null],
    ['Body Type', v.bodyType],
    ['Exterior Colour', v.exteriorColour],
    ['Doors', v.doors],
    ['Seats', v.seats],
    ['Registration Status', v.registrationStatus === 'UNREGISTERED' ? 'Unregistered' : 'Registered'],
    ['Registration Number', v.registrationNumber],
    ['Previous Owners', v.previousOwners],
    ['Import Status', v.importStatus],
  ].filter(([, val]) => val !== null && val !== undefined && val !== '');

  // JSON-LD Vehicle Structured Data for SEO
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    name: v.title,
    brand: v.brand?.name,
    model: v.model?.name || v.customModel,
    vehicleModelDate: String(v.manufacturingYear),
    fuelType: v.fuelType,
    vehicleTransmission: v.transmission,
    mileageFromOdometer: v.mileage ? { '@type': 'QuantitativeValue', value: v.mileage, unitCode: 'KMT' } : undefined,
    offers: {
      '@type': 'Offer',
      price: v.price,
      priceCurrency: 'LKR',
      availability: v.status === 'SOLD' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>

      {/* Breadcrumbs */}
      <nav className="text-xs text-slate-500 mb-5 flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-techla-600">Home</Link>
        <span>/</span>
        <Link to={`/category/${v.category?.slug}`} className="hover:text-techla-600">{v.category?.name}</Link>
        <span>/</span>
        <span className="text-slate-800 dark:text-slate-200 font-medium">{v.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left: Gallery + Specs + Description */}
        <div className="lg:col-span-8 space-y-6">
          {/* Gallery */}
          <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy overflow-hidden shadow-sm">
            <div className="relative aspect-[16/10] bg-slate-950 flex items-center justify-center">
              {images.length > 0 ? (
                <img
                  src={images[activeIdx]?.url}
                  alt={`${v.title} photo ${activeIdx + 1}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-slate-400 text-sm">No photos uploaded</span>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/55 text-white hover:bg-black/80"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/55 text-white hover:bg-black/80"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 text-white text-xs font-tech">
                    {activeIdx + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="p-3 flex gap-2 overflow-x-auto bg-slate-50 dark:bg-slate-900/60">
                {images.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`w-20 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition ${
                      idx === activeIdx ? 'border-techla-500 scale-105' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specifications */}
          <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6">
            <h2 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-4">
              Vehicle Specifications
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {specs.map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-sm"
                >
                  <span className="text-slate-500 dark:text-slate-400">{label}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{val}</span>
                </div>
              ))}
              {(v.specifications || []).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-sm"
                >
                  <span className="text-slate-500 dark:text-slate-400">{s.specKey}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{s.specValue}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6">
            <h2 className="font-heading font-bold text-xl text-slate-900 dark:text-white mb-3">
              Seller Description
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {v.description}
            </p>
          </div>
        </div>

        {/* Right: Price, Seller Info & Contact Actions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 shadow-sm sticky top-32 space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-2">
                {v.status === 'SOLD' && (
                  <span className="px-2.5 py-0.5 rounded-md bg-rose-600 text-white text-xs font-bold">SOLD</span>
                )}
                <span className="px-2.5 py-0.5 rounded-md bg-techla-50 dark:bg-techla-900/40 text-techla-600 dark:text-techla-400 text-xs font-semibold">
                  {v.condition}
                </span>
              </div>
              <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white leading-snug">
                {v.title}
              </h1>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-tech font-extrabold text-3xl text-techla-600 dark:text-techla-400">
                  {formatLkr(v.price)}
                </span>
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  {v.priceType === 'FIXED' ? 'Fixed Price' : 'Negotiable'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-techla-500" />
                  {v.city}, {v.district}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> {formatTimeAgo(v.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {v.viewsCount} views
                </span>
              </div>
            </div>

            {/* Seller Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-borderNavy">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {v.sellerType === 'DEALER' ? 'Dealer Information' : 'Seller Information'}
              </div>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-techla-500/15 text-techla-600 flex items-center justify-center font-bold overflow-hidden shrink-0">
                  {v.dealer?.logo ? (
                    <img src={v.dealer.logo} alt={v.dealer.businessName} className="w-full h-full object-cover" />
                  ) : (
                    (v.dealer?.businessName || v.sellerName || 'S').charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                    <span>{v.dealer?.businessName || v.sellerName}</span>
                    {v.dealer?.isVerified && <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {v.location || `${v.city}, ${v.district}`}
                  </div>
                  {v.dealer && (
                    <Link
                      to={`/dealers/${v.dealer.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-techla-600 hover:underline mt-1"
                    >
                      <Store className="w-3.5 h-3.5" /> View Dealer Showroom
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Contact Buttons */}
            <div className="space-y-2.5">
              <a
                href={`tel:${v.contactNumber}`}
                onClick={() => {
                  setShowPhone(true);
                  trackClick('phone');
                }}
                className="w-full py-3 px-4 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition"
              >
                <Phone className="w-4 h-4" />
                {showPhone ? v.contactNumber : `Call Seller (${v.contactNumber})`}
              </a>

              <a
                href={getWhatsAppUrl(
                  v.whatsappNumber || v.contactNumber,
                  `Hi, I'm interested in your ${v.title} listed on Techla Vehicles (${window.location.href}).`
                )}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackClick('whatsapp')}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp Seller
              </a>
            </div>

            {/* Secondary Actions */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-borderNavy">
              <button
                type="button"
                onClick={() => toggleFavourite(v.id)}
                className={`py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition ${
                  isFav
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-600'
                    : 'border-slate-200 dark:border-borderNavy text-slate-600 dark:text-slate-300 hover:border-rose-400'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} /> {isFav ? 'Saved' : 'Save'}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({ title: v.title, url: window.location.href }).catch(() => {});
                  } else {
                    navigator.clipboard?.writeText(window.location.href);
                  }
                }}
                className="py-2 rounded-xl border border-slate-200 dark:border-borderNavy text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1 hover:border-techla-400"
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="py-2 rounded-xl border border-slate-200 dark:border-borderNavy text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1 hover:border-amber-500 hover:text-amber-600"
              >
                <Flag className="w-3.5 h-3.5" /> Report
              </button>
            </div>

            {/* Safety Tip */}
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-200 flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Always inspect the vehicle and original registration documents in person before making any payment.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Similar Vehicles */}
      {similar?.length > 0 && (
        <section className="mt-12">
          <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-5">
            Similar Vehicles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similar.map((item) => (
              <VehicleCard key={item.id} vehicle={item} />
            ))}
          </div>
        </section>
      )}

      {/* Report Ad Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 relative">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white mb-4">
              Report Advertisement
            </h3>
            {reportSent ? (
              <div className="py-6 text-center text-emerald-600 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-10 h-10" />
                <p className="font-semibold">Report submitted to our moderation team.</p>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Reason</label>
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option>Misleading information / Fake ad</option>
                    <option>Vehicle already sold</option>
                    <option>Fraud / Scam attempt</option>
                    <option>Duplicate advertisement</option>
                    <option>Wrong price or category</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Details (Optional)</label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Provide any extra details for our team..."
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
                >
                  Submit Report
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
