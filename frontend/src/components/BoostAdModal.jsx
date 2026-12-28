import React, { useEffect, useState } from 'react';
import { X, Rocket, CheckCircle2, Building2, Upload, AlertCircle, Sparkles } from 'lucide-react';
import { apiFetch } from '../constants/api';
import { formatLkr } from '../utils/formatters';
import { compressAndOptimizeImage } from '../utils/imageOptimizer';

export default function BoostAdModal({ vehicle, onClose, onSuccess }) {
  const [packages, setPackages] = useState([]);
  const [settings, setSettings] = useState({});
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [bankReference, setBankReference] = useState('');
  const [bankSlipUrl, setBankSlipUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch('/packages'), apiFetch('/vehicles/meta')])
      .then(([pkgs, meta]) => {
        const paid = pkgs.filter((p) => Number(p.priceLkr) > 0);
        setPackages(paid);
        setSettings(meta.settings || {});
        if (paid.length > 0) setSelectedPkgId(paid[0].id);
      })
      .catch((err) => setError(err.message || 'Failed to load boost packages'))
      .finally(() => setLoading(false));
  }, []);

  if (!vehicle) return null;

  const selectedPkg = packages.find((p) => p.id === selectedPkgId);

  const handleSlipUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const opt = await compressAndOptimizeImage(file, 950, 950, 0.78, 80);
      setBankSlipUrl(opt.dataUrl);
    } catch {
      setError('Could not process bank slip image. Please select a valid image file.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPkgId) return setError('Please select a boost package.');
    if (!bankReference.trim() && !bankSlipUrl) {
      return setError('Please enter your bank transfer reference or upload your transfer slip.');
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/payments', {
        method: 'POST',
        body: {
          vehicleId: vehicle.id,
          packageId: selectedPkgId,
          paymentMethod: 'BANK_TRANSFER',
          bankReference: bankReference.trim(),
          bankSlipUrl: bankSlipUrl || null,
          notes: notes.trim() || `Boost request for vehicle #${vehicle.id}`,
        },
      });
      setResult(res.payment);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Failed to submit boost request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy shadow-2xl p-6 sm:p-7 my-4 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-heading font-extrabold text-xl text-slate-900 dark:text-white">
              Boost Your Advertisement
            </h2>
            <p className="text-xs text-slate-500 truncate max-w-md">
              Get up to 5× more views &amp; buyer calls for <strong>{vehicle.title}</strong>
            </p>
          </div>
        </div>

        {result ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="font-heading font-extrabold text-xl text-slate-900 dark:text-white">
              Boost Payment Submitted!
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Reference Code: <strong className="font-tech text-techla-600">{result.referenceCode}</strong>.
              Once our team verifies your bank transfer ({formatLkr(result.amountLkr)}), your ad will be
              automatically promoted and you will receive a notification.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm"
            >
              Done
            </button>
          </div>
        ) : loading ? (
          <div className="h-48 rounded-2xl bg-slate-100 dark:bg-slate-900 animate-pulse" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Paid Boost Packages */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> 1. Select a Boost Package
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {packages.map((pkg) => {
                  const active = selectedPkgId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition ${
                        active
                          ? 'border-techla-500 bg-techla-50/70 dark:bg-techla-900/30 shadow-md'
                          : 'border-slate-200 dark:border-borderNavy hover:border-techla-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-heading font-bold text-sm text-slate-900 dark:text-white">{pkg.name}</span>
                        {active && <CheckCircle2 className="w-4 h-4 text-techla-600" />}
                      </div>
                      <div className="font-tech font-extrabold text-xl text-techla-600 dark:text-techla-400 mt-1">
                        {formatLkr(pkg.priceLkr)}
                      </div>
                      <ul className="mt-2 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                        <li>• Active for {pkg.durationDays} days</li>
                        {pkg.isFeatured && <li>• Featured badge &amp; priority ranking</li>}
                        {pkg.isHomepage && <li>• Homepage Spotlight section</li>}
                        {pkg.isTopListing && <li>• Top of Search &amp; Category</li>}
                        {pkg.bumpUpsCount > 0 && <li>• {pkg.bumpUpsCount} free Bump-Ups</li>}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bank Transfer Details */}
            {selectedPkg && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-borderNavy space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-techla-500" /> 2. Bank Transfer Payment
                  </span>
                  <span className="font-tech font-extrabold text-sm text-techla-600">
                    Pay {formatLkr(selectedPkg.priceLkr)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <div><strong>Bank:</strong> {settings.bankName || 'Commercial Bank of Ceylon'}</div>
                  <div><strong>Account Name:</strong> {settings.bankAccountName || 'TECHLA (PVT) LTD'}</div>
                  <div><strong>Account No:</strong> <span className="font-tech font-bold">{settings.bankAccountNumber || '100012345678'}</span></div>
                  <div><strong>Branch:</strong> {settings.bankBranch || 'Colombo Branch'}</div>
                </div>
                {settings.bankInstructions && (
                  <p className="text-[11px] text-slate-500">{settings.bankInstructions}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <input
                    type="text"
                    value={bankReference}
                    onChange={(e) => setBankReference(e.target.value)}
                    placeholder="Bank Transfer Ref / Receipt No"
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-xs"
                  />
                  <label className="cursor-pointer px-3.5 py-2.5 rounded-xl border border-dashed border-techla-400 text-xs font-semibold text-techla-600 flex items-center justify-center gap-1.5 hover:bg-techla-50 dark:hover:bg-techla-950/30">
                    <Upload className="w-3.5 h-3.5" />
                    {bankSlipUrl ? '✓ Transfer Slip Attached' : 'Upload Bank Slip Photo'}
                    <input type="file" accept="image/*" onChange={handleSlipUpload} className="hidden" />
                  </label>
                </div>

                {bankSlipUrl && (
                  <div className="pt-1">
                    <img src={bankSlipUrl} alt="Bank slip preview" className="h-24 rounded-xl border border-slate-200 object-contain bg-white" />
                  </div>
                )}

                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional note (e.g. transferred via Sampath Vishwa / FriMi)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-sm shadow-lg disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Rocket className="w-4 h-4" />
                {submitting ? 'Submitting...' : 'Submit Boost Payment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
