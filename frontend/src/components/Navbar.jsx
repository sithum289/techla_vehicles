import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Menu,
  X,
  User,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  Store,
  Heart,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react';
import TechlaLogo from './TechlaLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const MAIN_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Cars', to: '/category/cars' },
  { label: 'Motorbikes', to: '/category/motorbikes' },
  { label: 'Three Wheelers', to: '/category/three-wheelers' },
  { label: 'Vans', to: '/category/vans' },
  { label: 'SUVs', to: '/category/suvs' },
  { label: 'Other Vehicles', to: '/vehicles' },
  { label: 'Dealers', to: '/dealers' },
];

export default function Navbar() {
  const { user, isAdmin, isDealer, openAuthModal, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handlePostAd = () => {
    setMobileOpen(false);
    if (!user) {
      openAuthModal('login');
      return;
    }
    navigate('/post-ad');
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-white/95 dark:bg-[#070c18]/95 backdrop-blur-md border-b border-slate-200 dark:border-borderNavy shadow-sm">
      {/* Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <TechlaLogo className="w-9 h-9" />
          <div className="leading-tight">
            <div className="font-heading font-extrabold text-lg tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
              TECHLA <span className="text-techla-500">VEHICLES</span>
            </div>
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
              Sri Lanka Vehicle Marketplace
            </div>
          </div>
        </Link>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-xl border border-slate-200 dark:border-borderNavy text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-cardNavy transition"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Prominent Post Your Ad CTA */}
          <button
            type="button"
            onClick={handlePostAd}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-techla-600 to-techla-500 hover:from-techla-700 hover:to-techla-600 text-white font-semibold text-xs sm:text-sm shadow-md shadow-techla-500/25 transition active:scale-[0.98]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Post Your Ad</span>
          </button>

          {/* Auth / User Dropdown */}
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-cardNavy hover:border-techla-500 transition text-sm"
              >
                <div className="w-7 h-7 rounded-full bg-techla-500/15 text-techla-600 dark:text-techla-400 flex items-center justify-center font-bold text-xs overflow-hidden">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    (user.name || user.email || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <span className="hidden md:inline font-medium text-slate-800 dark:text-slate-200 max-w-[110px] truncate">
                  {user.name || user.email}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-cardNavy border border-slate-200 dark:border-borderNavy shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-borderNavy">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user.name || 'Member'}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <LayoutDashboard className="w-4 h-4 text-techla-500" /> My Dashboard
                    </Link>
                    <Link
                      to="/dashboard?tab=favourites"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <Heart className="w-4 h-4 text-rose-500" /> Favourites
                    </Link>
                    {isDealer && (
                      <Link
                        to="/dealer-dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <Store className="w-4 h-4 text-emerald-500" /> Dealer Dashboard
                      </Link>
                    )}
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-techla-600 dark:text-techla-400 hover:bg-techla-50 dark:hover:bg-techla-900/30"
                      >
                        <ShieldCheck className="w-4 h-4" /> Admin Panel
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-t border-slate-100 dark:border-borderNavy mt-1"
                    >
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy text-slate-700 dark:text-slate-200 hover:border-techla-500 hover:text-techla-600 font-medium text-sm transition"
            >
              <User className="w-4 h-4" />
              <span>Login / Register</span>
            </button>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-borderNavy text-slate-700 dark:text-slate-200"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop Navigation Bar */}
      <nav className="hidden lg:block bg-slate-50/90 dark:bg-[#0a1224]/90 border-t border-slate-200/80 dark:border-borderNavy/70">
        <div className="max-w-7xl mx-auto px-6 h-11 flex items-center justify-between">
          <div className="flex items-center gap-1">
            {MAIN_NAV.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? 'bg-techla-500 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-cardNavy hover:text-techla-600 dark:hover:text-techla-400'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <Link
            to="/post-ad"
            onClick={(e) => {
              if (!user) {
                e.preventDefault();
                openAuthModal('register');
              }
            }}
            className="text-xs font-semibold text-techla-600 dark:text-techla-400 hover:underline"
          >
            Sell Your Vehicle →
          </Link>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white dark:bg-[#070c18] border-t border-slate-200 dark:border-borderNavy px-4 py-3 space-y-1 shadow-xl">
          {MAIN_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2.5 rounded-xl text-sm font-medium ${
                location.pathname === item.to
                  ? 'bg-techla-500 text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-cardNavy'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={handlePostAd}
            className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-techla-600 dark:text-techla-400 hover:bg-techla-50 dark:hover:bg-cardNavy"
          >
            Sell Your Vehicle
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAuthModal('login');
              }}
              className="w-full mt-2 px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-techla-600 text-white font-semibold text-sm text-center"
            >
              Login / Register
            </button>
          )}
        </div>
      )}
    </header>
  );
}
