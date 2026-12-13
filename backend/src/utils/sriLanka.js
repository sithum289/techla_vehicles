// Sri Lanka 25 Districts & Vehicle Constants

const SRI_LANKA_DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Moneragala',
  'Ratnapura',
  'Kegalle',
];

const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid', 'CNG', 'LPG', 'Other'];
const TRANSMISSIONS = ['Automatic', 'Manual', 'Tiptronic', 'CVT', 'Other'];
const CONDITIONS = ['Brand New', 'Reconditioned', 'Used'];
const BODY_TYPES = [
  'Sedan',
  'Hatchback',
  'SUV / 4x4',
  'Wagon / Estate',
  'Coupe',
  'Convertible',
  'Van / MPV',
  'Pickup / Cab',
  'Truck / Lorry',
  'Bus / Coach',
  'Scooter',
  'Motorbike',
  'Three Wheeler',
  'Other',
];
const IMPORT_STATUSES = [
  'Local Agent',
  'Reconditioned Import (Japan)',
  'Reconditioned Import (Other)',
  'Brand New Import',
  'Locally Assembled',
  'Other',
];

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function buildVehicleSlug({ brandName, modelName, customModel, manufacturingYear, district, title }) {
  const parts = [
    brandName,
    modelName || customModel,
    manufacturingYear,
    district,
  ].filter(Boolean);
  return slugify(parts.length >= 2 ? parts.join(' ') : title || 'vehicle');
}

module.exports = {
  SRI_LANKA_DISTRICTS,
  FUEL_TYPES,
  TRANSMISSIONS,
  CONDITIONS,
  BODY_TYPES,
  IMPORT_STATUSES,
  slugify,
  buildVehicleSlug,
};
