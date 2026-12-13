import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import VehicleDetailPage from './pages/VehicleDetailPage';
import DealersPage from './pages/DealersPage';
import DealerProfilePage from './pages/DealerProfilePage';
import PostAdPage from './pages/PostAdPage';
import UserDashboardPage from './pages/UserDashboardPage';
import DealerDashboardPage from './pages/DealerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import { VerifyEmailPage, ResetPasswordPage } from './pages/AuthActionPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#050813] text-slate-900 dark:text-slate-100 font-sans selection:bg-techla-500 selection:text-white transition-colors duration-200">
      <Navbar />
      <main className="flex-1 pt-16 lg:pt-[108px]">{children}</main>
      <Footer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/vehicles" element={<SearchPage />} />
            <Route path="/category/:categorySlug" element={<SearchPage />} />
            <Route path="/vehicles/:slug/:id" element={<VehicleDetailPage />} />
            <Route path="/dealers" element={<DealersPage />} />
            <Route path="/dealers/:slug" element={<DealerProfilePage />} />
            <Route path="/post-ad" element={<PostAdPage />} />
            <Route path="/edit-ad/:id" element={<PostAdPage />} />
            <Route path="/dashboard" element={<UserDashboardPage />} />
            <Route path="/dealer-dashboard" element={<DealerDashboardPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}
