export function formatLkr(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Rs. 0';
  return `Rs. ${Math.round(num).toLocaleString('en-LK')}`;
}

export function formatMileage(km) {
  if (km == null || km === '') return 'N/A';
  return `${Number(km).toLocaleString('en-LK')} km`;
}

export function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatWhatsAppNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `94${digits.slice(1)}`;
  if (digits.startsWith('94')) return digits;
  return `94${digits}`;
}

export function getWhatsAppUrl(phone, text = '') {
  const num = formatWhatsAppNumber(phone);
  if (!num) return '#';
  return `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function getVehiclePath(vehicle) {
  if (!vehicle) return '/vehicles';
  const slug = vehicle.slug || 'vehicle';
  return `/vehicles/${slug}/${vehicle.id}`;
}

export function setPageMeta({ title, description, exactTitle = false }) {
  if (typeof document === 'undefined') return;
  if (title) {
    document.title = exactTitle ? title : `${title} | Techla Vehicles`;
  }
  if (description) {
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', description);
  }
}

export const SRI_LANKA_DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Nuwara Eliya',
  'Galle', 'Matara', 'Hambantota', 'Jaffna', 'Kilinochchi', 'Mannar',
  'Vavuniya', 'Mullaitivu', 'Batticaloa', 'Ampara', 'Trincomalee',
  'Kurunegala', 'Puttalam', 'Anuradhapura', 'Polonnaruwa', 'Badulla',
  'Moneragala', 'Ratnapura', 'Kegalle',
];
