import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapPin, Phone, Mail, BadgeCheck, MessageCircle, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../constants/api';
import { getWhatsAppUrl, setPageMeta } from '../utils/formatters';
import VehicleCard from '../components/VehicleCard';

export default function DealerProfilePage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/dealers/${slug}`)
      .then((res) => {
        setData(res);
        setPageMeta({
          title: `${res.dealer.businessName} - Dealer Showroom`,
          description: `Browse vehicles from ${res.dealer.businessName} in ${res.dealer.district}, Sri Lanka.`,
        });
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-12"><div className="h-52 rounded-3xl bg-slate-200 dark:bg-cardNavy animate-pulse" /></div>;
  }

  if (!data?.dealer) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-heading font-bold text-2xl mb-3">Dealer Not Found</h1>
        <Link to="/dealers" className="text-techla-600 font-semibold hover:underline">← Back to Dealers</Link>
      </div>
    );
  }

  const { dealer, vehicles } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <Link to="/dealers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-techla-600 hover:underline">
        <ArrowLeft className="w-4 h-4" /> All Dealers
      </Link>

      {/* Dealer Header Card */}
      <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-techla-50 dark:bg-techla-900/40 text-techla-600 flex items-center justify-center font-extrabold text-3xl overflow-hidden shrink-0">
            {dealer.logo ? <img src={dealer.logo} alt={dealer.businessName} className="w-full h-full object-cover" /> : dealer.businessName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                {dealer.businessName}
              </h1>
              {dealer.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified Dealer
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-techla-500" /> {dealer.businessAddress}, {dealer.district}
            </p>
            {dealer.description && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">{dealer.description}</p>}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a href={`tel:${dealer.contactNumber}`} className="px-4 py-2.5 rounded-xl bg-techla-600 text-white font-semibold text-sm flex items-center gap-2">
            <Phone className="w-4 h-4" /> {dealer.contactNumber}
          </a>
          <a
            href={getWhatsAppUrl(dealer.whatsappNumber || dealer.contactNumber)}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </a>
          <a href={`mailto:${dealer.email}`} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy text-sm font-semibold flex items-center gap-2">
            <Mail className="w-4 h-4" /> Email
          </a>
        </div>
      </div>

      {/* Inventory */}
      <div>
        <h2 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-5">
          Available Vehicles ({data.totalVehicles})
        </h2>
        {vehicles.length === 0 ? (
          <p className="text-slate-500 text-sm">This dealer has no published vehicles at the moment.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {vehicles.map((v) => <VehicleCard key={v.id} vehicle={v} />)}
          </div>
        )}
      </div>
    </div>
  );
}
