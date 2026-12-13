import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ShieldCheck, Car } from 'lucide-react';
import TechlaLogo from './TechlaLogo';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <TechlaLogo className="w-9 h-9" />
            <div>
              <div className="font-heading font-extrabold text-lg text-white">
                TECHLA <span className="text-techla-400">VEHICLES</span>
              </div>
              <div className="text-xs text-slate-400">techlavehicles.techla.lk</div>
            </div>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed mb-4">
            Sri Lanka&apos;s trusted vehicle classified marketplace under the TECHLA brand. Buy and sell cars,
            motorbikes, three wheelers, vans, SUVs, and commercial vehicles across all 25 districts.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 text-xs text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" /> Verified Listings &amp; Dealers
          </div>
        </div>

        {/* Categories */}
        <div>
          <h4 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">Vehicle Categories</h4>
          <ul className="space-y-2 text-sm">
            {[
              ['Cars', '/category/cars'],
              ['Motorbikes', '/category/motorbikes'],
              ['Three Wheelers', '/category/three-wheelers'],
              ['Vans', '/category/vans'],
              ['SUVs & Jeeps', '/category/suvs'],
              ['Lorries & Heavy Vehicles', '/category/lorries'],
            ].map(([label, to]) => (
              <li key={to}>
                <Link to={to} className="hover:text-techla-400 transition">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">Marketplace</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/vehicles" className="hover:text-techla-400 transition">Advanced Search</Link></li>
            <li><Link to="/post-ad" className="hover:text-techla-400 transition">Post Your Vehicle Ad</Link></li>
            <li><Link to="/dealers" className="hover:text-techla-400 transition">Verified Vehicle Dealers</Link></li>
            <li><Link to="/dashboard" className="hover:text-techla-400 transition">My Account &amp; Ads</Link></li>
            <li><Link to="/dealer-dashboard" className="hover:text-techla-400 transition">Dealer Portal</Link></li>
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h4 className="font-heading font-bold text-white mb-3 text-sm uppercase tracking-wider">Contact Techla Vehicles</h4>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-techla-400 shrink-0" />
              <a href="tel:+94756404100" className="hover:text-white">+94 75 640 4100</a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-techla-400 shrink-0" />
              <a href="mailto:vehicles@techla.lk" className="hover:text-white">vehicles@techla.lk</a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-techla-400 shrink-0 mt-0.5" />
              <span>TECHLA (PVT) LTD, Colombo &amp; Matale, Sri Lanka</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800 py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {year} TECHLA (PVT) LTD — Techla Vehicles. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1"><Car className="w-3.5 h-3.5 text-techla-400" /> Island-wide Sri Lanka</span>
            <a href="https://techla.lk" target="_blank" rel="noreferrer" className="hover:text-slate-300">
              Main Techla Store
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
