import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Upload,
  Trash2,
  Star,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Sparkles,
  Building2,
} from 'lucide-react';
import { apiFetch } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { compressAndOptimizeImage } from '../utils/imageOptimizer';
import { formatLkr, setPageMeta, SRI_LANKA_DISTRICTS } from '../utils/formatters';

const STEPS = ['Vehicle Info', 'Registration & Seller', 'Photos', 'Package & Payment', 'Preview & Publish'];

const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid', 'CNG', 'LPG', 'Other'];
const TRANSMISSIONS = ['Automatic', 'Manual', 'Tiptronic', 'CVT', 'Other'];
const CONDITIONS = ['Used', 'Reconditioned', 'Brand New'];
const BODY_TYPES = ['Sedan', 'Hatchback', 'SUV / 4x4', 'Wagon / Estate', 'Coupe', 'Van / MPV', 'Pickup / Cab', 'Truck / Lorry', 'Bus / Coach', 'Scooter', 'Motorbike', 'Three Wheeler', 'Other'];
const IMPORT_STATUSES = ['Local Agent', 'Reconditioned Import (Japan)', 'Reconditioned Import (Other)', 'Brand New Import', 'Locally Assembled', 'Other'];

export default function PostAdPage() {
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();

  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [packages, setPackages] = useState([]);
  const [siteSettings, setSiteSettings] = useState({});
  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    categoryId: '',
    brandId: '',
    modelId: '',
    customModel: '',
    variant: '',
    title: '',
    manufacturingYear: new Date().getFullYear() - 5,
    registrationYear: '',
    condition: 'Used',
    mileage: '',
    fuelType: 'Petrol',
    transmission: 'Automatic',
    engineCapacity: '',
    bodyType: '',
    exteriorColour: '',
    doors: '',
    seats: '',
    price: '',
    priceType: 'NEGOTIABLE',
    description: '',
    registrationNumber: '',
    registrationStatus: 'REGISTERED',
    previousOwners: '',
    importStatus: 'Reconditioned Import (Japan)',
    sellerType: 'INDIVIDUAL',
    sellerName: '',
    contactNumber: '',
    whatsappNumber: '',
    sellerEmail: '',
    district: 'Colombo',
    city: '',
    location: '',
    packageId: '',
    bankReference: '',
    bankSlipUrl: '',
    images: [],
  });

  useEffect(() => {
    setPageMeta({
      title: isEdit ? 'Edit Vehicle Advertisement' : 'Post Your Vehicle Advertisement',
      description: 'Advertise your car, motorbike, three wheeler, van or SUV on Techla Vehicles Sri Lanka.',
    });
  }, [isEdit]);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      sellerType: user.dealer ? 'DEALER' : prev.sellerType,
      sellerName: prev.sellerName || user.dealer?.businessName || user.name || '',
      contactNumber: prev.contactNumber || user.dealer?.contactNumber || user.phone || '',
      whatsappNumber: prev.whatsappNumber || user.dealer?.whatsappNumber || user.whatsapp || user.phone || '',
      sellerEmail: prev.sellerEmail || user.email || '',
      district: prev.district || user.dealer?.district || user.profile?.district || 'Colombo',
      city: prev.city || user.dealer?.city || user.profile?.city || '',
    }));
  }, [user]);

  useEffect(() => {
    Promise.all([
      apiFetch('/categories'),
      apiFetch('/brands'),
      apiFetch('/packages'),
      apiFetch('/vehicles/meta'),
    ])
      .then(([cats, brs, pkgs, meta]) => {
        setCategories(cats);
        setBrands(brs);
        setPackages(pkgs);
        setSiteSettings(meta.settings || {});
        if (!isEdit && pkgs.length > 0) {
          const freePkg = pkgs.find((p) => p.priceLkr === 0) || pkgs[0];
          setForm((prev) => ({ ...prev, packageId: prev.packageId || freePkg.id }));
        }
      })
      .catch(() => {});
  }, [isEdit]);

  // Load existing ad if editing
  useEffect(() => {
    if (!isEdit || !user) return;
    apiFetch(`/vehicles/${editId}`)
      .then(({ vehicle: v }) => {
        setForm({
          categoryId: v.categoryId || '',
          brandId: v.brandId || '',
          modelId: v.modelId || '',
          customModel: v.customModel || '',
          variant: v.variant || '',
          title: v.title || '',
          manufacturingYear: v.manufacturingYear || '',
          registrationYear: v.registrationYear || '',
          condition: v.condition || 'Used',
          mileage: v.mileage ?? '',
          fuelType: v.fuelType || 'Petrol',
          transmission: v.transmission || 'Automatic',
          engineCapacity: v.engineCapacity ?? '',
          bodyType: v.bodyType || '',
          exteriorColour: v.exteriorColour || '',
          doors: v.doors ?? '',
          seats: v.seats ?? '',
          price: v.price ?? '',
          priceType: v.priceType || 'NEGOTIABLE',
          description: v.description || '',
          registrationNumber: v.registrationNumber || '',
          registrationStatus: v.registrationStatus || 'REGISTERED',
          previousOwners: v.previousOwners ?? '',
          importStatus: v.importStatus || '',
          sellerType: v.sellerType || 'INDIVIDUAL',
          sellerName: v.sellerName || '',
          contactNumber: v.contactNumber || '',
          whatsappNumber: v.whatsappNumber || '',
          sellerEmail: v.sellerEmail || '',
          district: v.district || 'Colombo',
          city: v.city || '',
          location: v.location || '',
          packageId: v.packageId || '',
          bankReference: '',
          bankSlipUrl: '',
          images: (v.images || []).map((img, i) => ({
            url: img.url,
            isPrimary: img.isPrimary,
            sortOrder: i,
            sizeKB: img.sizeKB,
          })),
        });
      })
      .catch((err) => setError(err.message));
  }, [isEdit, editId, user]);

  // Load models for selected brand
  useEffect(() => {
    if (!form.brandId) {
      setModels([]);
      return;
    }
    apiFetch(`/models?brandId=${form.brandId}`)
      .then(setModels)
      .catch(() => setModels([]));
  }, [form.brandId]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-8 shadow-sm">
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-white mb-2">
            Sign in to Post Your Vehicle
          </h1>
          <p className="text-sm text-slate-500 mb-6">
            Create a free Techla Vehicles account to publish, edit, and manage your vehicle advertisements.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-3 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm"
          >
            Login / Register
          </button>
        </div>
      </div>
    );
  }

  const selectedPackage = packages.find((p) => p.id === form.packageId) || packages[0];
  const maxImages = selectedPackage?.maxImages || siteSettings?.maxImagesFree || 5;

  const setField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleImageSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError('');
    setUploadingImg(true);
    try {
      const remaining = Math.max(0, maxImages - form.images.length);
      const toProcess = files.slice(0, remaining);
      if (files.length > remaining) {
        setError(`Your selected package allows up to ${maxImages} photos.`);
      }
      const compressed = [];
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) continue;
        const opt = await compressAndOptimizeImage(file, 1000, 750, 0.78, 70);
        compressed.push({
          url: opt.dataUrl,
          sizeKB: Number(opt.compressedSizeKB),
          isPrimary: false,
        });
      }
      setForm((prev) => {
        const nextImgs = [...prev.images, ...compressed].map((img, idx) => ({
          ...img,
          sortOrder: idx,
          isPrimary: prev.images.length === 0 && idx === 0 ? true : img.isPrimary,
        }));
        if (nextImgs.length > 0 && !nextImgs.some((i) => i.isPrimary)) nextImgs[0].isPrimary = true;
        return { ...prev, images: nextImgs };
      });
    } catch (err) {
      setError(err.message || 'Image processing failed');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleBankSlipSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const opt = await compressAndOptimizeImage(file, 900, 900, 0.75, 75);
      setField('bankSlipUrl', opt.dataUrl);
    } catch {
      setError('Could not process bank slip image');
    }
  };

  const removeImage = (idx) => {
    setForm((prev) => {
      const next = prev.images.filter((_, i) => i !== idx).map((img, i) => ({ ...img, sortOrder: i }));
      if (next.length > 0 && !next.some((i) => i.isPrimary)) next[0].isPrimary = true;
      return { ...prev, images: next };
    });
  };

  const setPrimaryImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, isPrimary: i === idx })),
    }));
  };

  const moveImage = (idx, dir) => {
    setForm((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.images.length) return prev;
      const arr = [...prev.images];
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, images: arr.map((img, i) => ({ ...img, sortOrder: i })) };
    });
  };

  const validateStep = (s) => {
    setError('');
    if (s === 0) {
      if (!form.categoryId || !form.brandId) return setError('Please select a category and brand.'), false;
      if (!form.manufacturingYear) return setError('Manufacturing year is required.'), false;
      if (!form.price || Number(form.price) < 10000) return setError('Please enter a valid price in LKR.'), false;
      if (!form.description || form.description.trim().length < 15) return setError('Please enter a description (at least 15 characters).'), false;
    }
    if (s === 1) {
      if (!form.sellerName || !form.contactNumber || !form.district || !form.city) {
        return setError('Seller name, Sri Lankan contact number, district, and city are required.'), false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep(step)) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handlePublish = async () => {
    setError('');
    setSubmitting(true);
    try {
      if (isEdit) {
        await apiFetch(`/vehicles/${editId}`, { method: 'PUT', body: form });
        navigate('/dashboard');
      } else {
        await apiFetch('/vehicles', { method: 'POST', body: form });
        navigate('/dashboard?posted=1');
      }
    } catch (err) {
      setError(err.message || 'Failed to save advertisement');
    } finally {
      setSubmitting(false);
    }
  };

  const brandName = brands.find((b) => b.id === form.brandId)?.name || '';
  const modelName = models.find((m) => m.id === form.modelId)?.name || form.customModel || '';
  const previewTitle = form.title.trim() || [brandName, modelName, form.variant, form.manufacturingYear].filter(Boolean).join(' ');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white mb-2">
        {isEdit ? 'Edit Vehicle Advertisement' : 'Post Your Vehicle Advertisement'}
      </h1>
      <p className="text-sm text-slate-500 mb-6">
        Complete the steps below to reach thousands of buyers across Sri Lanka.
      </p>

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-2 mb-7">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx < step && setStep(idx)}
            className={`p-2.5 rounded-xl border text-left transition ${
              idx === step
                ? 'border-techla-500 bg-techla-50 dark:bg-techla-900/30 text-techla-700 dark:text-techla-300'
                : idx < step
                ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-borderNavy text-slate-400'
            }`}
          >
            <div className="text-[10px] font-bold uppercase">Step {idx + 1}</div>
            <div className="text-xs font-semibold truncate">{label}</div>
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white dark:bg-cardNavy rounded-3xl border border-slate-200 dark:border-borderNavy p-6 sm:p-8 shadow-sm">
        {/* STEP 1: VEHICLE INFORMATION */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select value={form.categoryId} onChange={(e) => setField('categoryId', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="">Select Category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Brand *</label>
                <select value={form.brandId} onChange={(e) => { setField('brandId', e.target.value); setField('modelId', ''); }} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="">Select Brand</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Model</label>
                <select value={form.modelId} onChange={(e) => setField('modelId', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="">Select Model (or type custom below)</option>
                  {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Custom Model / Variant (e.g. S Grade, Z Package)</label>
                <input type="text" value={form.variant} onChange={(e) => setField('variant', e.target.value)} placeholder="e.g. G Grade / RS Turbo" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Advertisement Title (Optional — auto-generated if empty)</label>
              <input type="text" value={form.title} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. Toyota Aqua S Grade 2018 First Owner" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Mfg. Year *</label>
                <input type="number" value={form.manufacturingYear} onChange={(e) => setField('manufacturingYear', e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reg. Year</label>
                <input type="number" value={form.registrationYear} onChange={(e) => setField('registrationYear', e.target.value)} placeholder="2020" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Condition *</label>
                <select value={form.condition} onChange={(e) => setField('condition', e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mileage (km)</label>
                <input type="number" value={form.mileage} onChange={(e) => setField('mileage', e.target.value)} placeholder="45000" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Fuel Type *</label>
                <select value={form.fuelType} onChange={(e) => setField('fuelType', e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {FUEL_TYPES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Transmission *</label>
                <select value={form.transmission} onChange={(e) => setField('transmission', e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {TRANSMISSIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Engine (cc)</label>
                <input type="number" value={form.engineCapacity} onChange={(e) => setField('engineCapacity', e.target.value)} placeholder="1500" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Body Type</label>
                <select value={form.bodyType} onChange={(e) => setField('bodyType', e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="">Select</option>
                  {BODY_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Exterior Colour</label>
                <input type="text" value={form.exteriorColour} onChange={(e) => setField('exteriorColour', e.target.value)} placeholder="Pearl White" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Doors</label>
                <input type="number" value={form.doors} onChange={(e) => setField('doors', e.target.value)} placeholder="4" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Seats</label>
                <input type="number" value={form.seats} onChange={(e) => setField('seats', e.target.value)} placeholder="5" className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Price (LKR) *</label>
                <input type="number" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="e.g. 8500000" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm font-tech font-bold" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Price Type</label>
                <select value={form.priceType} onChange={(e) => setField('priceType', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="NEGOTIABLE">Negotiable</option>
                  <option value="FIXED">Fixed Price</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Vehicle Description *</label>
              <textarea rows={4} value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="Mention service records, battery health, tyres, options, and why a buyer should choose this vehicle..." className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
            </div>
          </div>
        )}

        {/* STEP 2: REGISTRATION & SELLER */}
        {step === 1 && (
          <div className="space-y-5">
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white">Registration Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Registration Status</label>
                <select value={form.registrationStatus} onChange={(e) => setField('registrationStatus', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="REGISTERED">Registered</option>
                  <option value="UNREGISTERED">Unregistered</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Registration Number (Optional)</label>
                <input type="text" value={form.registrationNumber} onChange={(e) => setField('registrationNumber', e.target.value)} placeholder="e.g. WP CAB-1234" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm uppercase" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Previous Owners</label>
                <input type="number" min="0" value={form.previousOwners} onChange={(e) => setField('previousOwners', e.target.value)} placeholder="1" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Import Status</label>
                <select value={form.importStatus} onChange={(e) => setField('importStatus', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {IMPORT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white pt-3 border-t border-slate-100 dark:border-borderNavy">
              Seller &amp; Location Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Seller Type</label>
                <select value={form.sellerType} onChange={(e) => setField('sellerType', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  <option value="INDIVIDUAL">Individual Seller</option>
                  {user.dealer && <option value="DEALER">Dealer ({user.dealer.businessName})</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Seller Name *</label>
                <input type="text" value={form.sellerName} onChange={(e) => setField('sellerName', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Contact Number *</label>
                <input type="tel" value={form.contactNumber} onChange={(e) => setField('contactNumber', e.target.value)} placeholder="0771234567" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">WhatsApp Number</label>
                <input type="tel" value={form.whatsappNumber} onChange={(e) => setField('whatsappNumber', e.target.value)} placeholder="0771234567" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">District *</label>
                <select value={form.district} onChange={(e) => setField('district', e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm">
                  {SRI_LANKA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">City / Town *</label>
                <input type="text" value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="e.g. Maharagama / Peradeniya" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy bg-slate-50 dark:bg-slate-900 text-sm" />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: IMAGES */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white">Vehicle Photos</h3>
                <p className="text-xs text-slate-500">
                  Auto-compressed to ultra-light WebP for fast mobile loading. Up to {maxImages} images ({form.images.length}/{maxImages} uploaded).
                </p>
              </div>
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-semibold text-sm">
                <Upload className="w-4 h-4" />
                {uploadingImg ? 'Compressing...' : 'Upload Photos'}
                <input type="file" accept="image/*" multiple onChange={handleImageSelect} className="hidden" disabled={uploadingImg || form.images.length >= maxImages} />
              </label>
            </div>

            {form.images.length === 0 ? (
              <div className="p-10 rounded-2xl border-2 border-dashed border-slate-300 dark:border-borderNavy text-center text-sm text-slate-500">
                Upload clear exterior, interior, dashboard, and engine photos. First photo is set as your primary cover.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {form.images.map((img, idx) => (
                  <div key={idx} className={`rounded-2xl overflow-hidden border-2 ${img.isPrimary ? 'border-techla-500' : 'border-slate-200 dark:border-borderNavy'}`}>
                    <div className="relative aspect-[16/10] bg-slate-900">
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                      {img.isPrimary && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-techla-600 text-white text-[10px] font-bold">
                          Primary Cover
                        </span>
                      )}
                    </div>
                    <div className="p-2 flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-900">
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveImage(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"><ArrowLeft className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => moveImage(idx, 1)} disabled={idx === form.images.length - 1} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"><ArrowRight className="w-3.5 h-3.5" /></button>
                      </div>
                      <button type="button" onClick={() => setPrimaryImage(idx)} className="text-[11px] font-semibold text-techla-600 flex items-center gap-0.5">
                        <Star className="w-3 h-3" /> Cover
                      </button>
                      <button type="button" onClick={() => removeImage(idx)} className="p-1 text-rose-500 hover:bg-rose-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: PACKAGE & PAYMENT */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h3 className="font-heading font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-techla-500" /> Choose Advertisement Package
              </h3>
              <p className="text-xs text-slate-500">Free advertisements are Rs. 0. Boost visibility with Featured, Premium, or Top placement.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {packages.map((pkg) => {
                const selected = form.packageId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={isEdit}
                    onClick={() => setField('packageId', pkg.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition ${
                      selected
                        ? 'border-techla-500 bg-techla-50/70 dark:bg-techla-900/30 shadow-md'
                        : 'border-slate-200 dark:border-borderNavy hover:border-techla-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-heading font-bold text-sm text-slate-900 dark:text-white">{pkg.name}</span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-techla-600" />}
                    </div>
                    <div className="font-tech font-extrabold text-xl text-techla-600 dark:text-techla-400">
                      {pkg.priceLkr === 0 ? 'FREE (Rs. 0)' : formatLkr(pkg.priceLkr)}
                    </div>
                    <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <li>• {pkg.durationDays} days active</li>
                      <li>• Up to {pkg.maxImages} photos</li>
                      {pkg.isFeatured && <li>• Featured badge &amp; priority</li>}
                      {pkg.isHomepage && <li>• Homepage spotlight</li>}
                      {pkg.isTopListing && <li>• Top listing placement</li>}
                      {pkg.bumpUpsCount > 0 && <li>• {pkg.bumpUpsCount} free bump-ups</li>}
                    </ul>
                  </button>
                );
              })}
            </div>

            {selectedPackage && selectedPackage.priceLkr > 0 && siteSettings.enableBankTransfer !== false && !isEdit && (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-borderNavy space-y-3">
                <div className="flex items-center gap-2 font-heading font-bold text-sm text-slate-900 dark:text-white">
                  <Building2 className="w-4 h-4 text-techla-500" /> Manual Bank Transfer Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div><strong>Bank:</strong> {siteSettings.bankName || 'Commercial Bank'}</div>
                  <div><strong>Account Name:</strong> {siteSettings.bankAccountName || 'TECHLA (PVT) LTD'}</div>
                  <div><strong>Account No:</strong> {siteSettings.bankAccountNumber || '100012345678'}</div>
                  <div><strong>Branch:</strong> {siteSettings.bankBranch || 'Colombo'}</div>
                </div>
                <p className="text-xs text-slate-500">{siteSettings.bankInstructions}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <input
                    type="text"
                    value={form.bankReference}
                    onChange={(e) => setField('bankReference', e.target.value)}
                    placeholder="Bank Transfer Reference (Optional now)"
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-borderNavy bg-white dark:bg-cardNavy text-xs"
                  />
                  <label className="cursor-pointer px-3.5 py-2 rounded-xl border border-dashed border-techla-400 text-xs font-semibold text-techla-600 text-center">
                    {form.bankSlipUrl ? '✓ Bank Slip Attached (Click to change)' : 'Upload Bank Transfer Slip (Optional)'}
                    <input type="file" accept="image/*" onChange={handleBankSlipSelect} className="hidden" />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5: PREVIEW */}
        {step === 4 && (
          <div className="space-y-5">
            <h3 className="font-heading font-bold text-xl text-slate-900 dark:text-white">Preview Your Advertisement</h3>
            <div className="rounded-2xl border border-slate-200 dark:border-borderNavy overflow-hidden">
              {form.images[0] && (
                <img src={(form.images.find((i) => i.isPrimary) || form.images[0]).url} alt="" className="w-full max-h-72 object-cover" />
              )}
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-heading font-extrabold text-xl text-slate-900 dark:text-white">{previewTitle}</h4>
                  <span className="font-tech font-extrabold text-2xl text-techla-600">{formatLkr(form.price)}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span>Year: <strong>{form.manufacturingYear}</strong></span>
                  <span>Fuel: <strong>{form.fuelType}</strong></span>
                  <span>Gear: <strong>{form.transmission}</strong></span>
                  <span>Location: <strong>{form.city}, {form.district}</strong></span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">{form.description}</p>
                <div className="pt-3 border-t border-slate-100 dark:border-borderNavy flex flex-wrap justify-between text-xs text-slate-500">
                  <span>Seller: <strong>{form.sellerName}</strong> ({form.contactNumber})</span>
                  <span>Package: <strong>{selectedPackage?.name} ({selectedPackage?.priceLkr === 0 ? 'Rs. 0' : formatLkr(selectedPackage?.priceLkr)})</strong></span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-8 pt-5 border-t border-slate-100 dark:border-borderNavy flex items-center justify-between">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-borderNavy text-sm font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white font-bold text-sm shadow"
            >
              Next Step <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-techla-600 to-techla-500 hover:from-techla-700 hover:to-techla-600 text-white font-bold text-sm shadow-lg disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Publishing...' : isEdit ? 'Save Changes' : 'Publish Advertisement'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
