import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Gauge, Fuel, Settings2, Calendar, BadgeCheck, Star, Zap } from 'lucide-react';
import { formatLkr, formatMileage, formatTimeAgo, getVehiclePath } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

export default function VehicleCard({ vehicle }) {
  const { favouriteIds, toggleFavourite } = useAuth();
  const isFav = favouriteIds.has(vehicle.id);
  const coverImage = vehicle.images?.[0]?.url;

  return (
    <div className="group bg-white dark:bg-cardNavy rounded-2xl border border-slate-200 dark:border-borderNavy overflow-hidden shadow-sm hover:shadow-xl hover:border-techla-400/70 transition-all duration-200 flex flex-col">
      {/* Image */}
      <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-900 overflow-hidden">
        <Link to={getVehiclePath(vehicle)} className="block w-full h-full">
          {coverImage ? (
            <img
              src={coverImage}
              alt={vehicle.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs">
              <span>No photo uploaded</span>
            </div>
          )}
        </Link>

        {/* Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {vehicle.isTopAd && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wide shadow">
              <Zap className="w-3 h-3" /> Top Ad
            </span>
          )}
          {vehicle.isFeatured && !vehicle.isTopAd && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-techla-600 text-white text-[10px] font-bold uppercase tracking-wide shadow">
              <Star className="w-3 h-3" /> Featured
            </span>
          )}
          {vehicle.status === 'SOLD' && (
            <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-bold uppercase shadow">
              SOLD
            </span>
          )}
        </div>

        {/* Favourite Button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            toggleFavourite(vehicle.id);
          }}
          aria-label="Toggle favourite"
          className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition ${
            isFav
              ? 'bg-rose-500 text-white shadow'
              : 'bg-black/40 text-white hover:bg-rose-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
        </button>

        {/* Condition pill */}
        <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px] font-semibold">
          {vehicle.condition}
        </span>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col">
        <Link to={getVehiclePath(vehicle)} className="block">
          <h3 className="font-heading font-bold text-slate-900 dark:text-white text-base line-clamp-1 group-hover:text-techla-600 dark:group-hover:text-techla-400 transition">
            {vehicle.title}
          </h3>
        </Link>

        {/* Price */}
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-tech font-extrabold text-lg text-techla-600 dark:text-techla-400">
            {formatLkr(vehicle.price)}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {vehicle.priceType === 'FIXED' ? 'Fixed' : 'Negotiable'}
          </span>
        </div>

        {/* Specs Grid */}
        <div className="mt-3 grid grid-cols-2 gap-y-1.5 gap-x-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5 truncate">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{vehicle.manufacturingYear}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Gauge className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{formatMileage(vehicle.mileage)}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Fuel className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{vehicle.fuelType}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Settings2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{vehicle.transmission}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-slate-100 dark:border-borderNavy flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-techla-500 shrink-0" />
            <span className="truncate">{vehicle.city ? `${vehicle.city}, ${vehicle.district}` : vehicle.district}</span>
          </div>
          {vehicle.dealer?.isVerified ? (
            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
              <BadgeCheck className="w-3.5 h-3.5" /> Dealer
            </span>
          ) : (
            <span className="shrink-0">{formatTimeAgo(vehicle.createdAt)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
