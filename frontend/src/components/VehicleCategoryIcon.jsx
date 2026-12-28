import React from 'react';

export default function VehicleCategoryIcon({ slug = '', className = 'w-7 h-7' }) {
  const s = String(slug || '').toLowerCase();

  const common = {
    viewBox: '0 0 32 32',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': true,
  };

  switch (s) {
    case 'cars':
      return (
        <svg {...common}>
          <path d="M4 19l2-6.5A2.5 2.5 0 0 1 8.4 11h15.2a2.5 2.5 0 0 1 2.4 1.5L28 19" />
          <path d="M3 19h26v4a1.5 1.5 0 0 1-1.5 1.5H26m-20 0H4.5A1.5 1.5 0 0 1 3 23v-4z" />
          <path d="M10.5 24.5h11" />
          <circle cx="8.2" cy="24.5" r="2.3" />
          <circle cx="23.8" cy="24.5" r="2.3" />
          <path d="M7.5 15.5h17" />
        </svg>
      );

    case 'motorbikes':
      return (
        <svg {...common}>
          <circle cx="7.5" cy="23" r="4" />
          <circle cx="24.5" cy="23" r="4" />
          <path d="M19 10h3.5l2 5-4 8h-8l-3-5.5 5-3.5h5.5" />
          <path d="M7.5 23l3-6.5h4" />
          <path d="M21 15l3.5 8" />
          <path d="M12 13.5h4.5" />
        </svg>
      );

    case 'three-wheelers':
      // Iconic Sri Lankan Tuk-Tuk / Three Wheeler
      return (
        <svg {...common}>
          <path d="M6 22V13.5A4.5 4.5 0 0 1 10.5 9H19a4 4 0 0 1 3.8 2.8L25 18.5V22" />
          <path d="M6 16.5h18.2" />
          <path d="M13 9v7.5" />
          <path d="M5 22h21.5a1.5 1.5 0 0 0 1.5-1.5v-1a1.5 1.5 0 0 0-1.5-1.5H25" />
          <circle cx="9.5" cy="23.5" r="2.5" />
          <circle cx="23" cy="23.5" r="2.5" />
          <path d="M19 13h3.2" />
        </svg>
      );

    case 'vans':
      return (
        <svg {...common}>
          <path d="M3 22V11.5A2.5 2.5 0 0 1 5.5 9h15.2a3 3 0 0 1 2.7 1.7l2.6 5.3 2 1.2A2 2 0 0 1 29 19v3h-2.5" />
          <path d="M3 22h3m5 0h10.5" />
          <path d="M7 13h5v3.5H7zM14.5 13h6.8l1.6 3.5h-8.4z" />
          <circle cx="8.5" cy="23" r="2.5" />
          <circle cx="24" cy="23" r="2.5" />
        </svg>
      );

    case 'suvs':
      return (
        <svg {...common}>
          <path d="M4 18.5l1.6-6A2 2 0 0 1 7.5 11h12.8a2.5 2.5 0 0 1 2.2 1.4l2 4.1 3 .9A2 2 0 0 1 29 19.3V22.5h-2.2" />
          <path d="M4 18.5v4h2.2m5.2 0h10.4" />
          <path d="M12.5 11v5.5M7 16.5h17.5" />
          <circle cx="8.8" cy="23" r="2.6" />
          <circle cx="24.2" cy="23" r="2.6" />
          <path d="M8.5 8.5h10" />
        </svg>
      );

    case 'jeeps':
      // Classic boxy 4x4 Jeep with rear spare tyre
      return (
        <svg {...common}>
          <path d="M6.5 22V11.5A1.5 1.5 0 0 1 8 10h11.5l1.8 5.5h5.2a2 2 0 0 1 2 2V22h-2" />
          <path d="M6.5 22h1.2m5.6 0h8.2" />
          <path d="M13 10v5.5M6.5 15.5h14.8" />
          <rect x="3" y="13" width="3" height="6" rx="1" />
          <circle cx="10.5" cy="22.8" r="2.8" />
          <circle cx="24" cy="22.8" r="2.8" />
        </svg>
      );

    case 'lorries':
      return (
        <svg {...common}>
          <rect x="3" y="9" width="16" height="12.5" rx="1.5" />
          <path d="M19 13h5.5a2 2 0 0 1 1.8 1.2l2.2 4.3V21.5h-2" />
          <path d="M19 21.5h2.5m-15 0H3m8 0h8" />
          <path d="M21.5 15.5h4.2" />
          <circle cx="8.5" cy="22.5" r="2.5" />
          <circle cx="24" cy="22.5" r="2.5" />
        </svg>
      );

    case 'buses':
      return (
        <svg {...common}>
          <rect x="3" y="8.5" width="26" height="14" rx="2.5" />
          <path d="M3 16.5h26" />
          <path d="M9.5 8.5v8M16 8.5v8M22.5 8.5v8" />
          <circle cx="9" cy="23.5" r="2.3" />
          <circle cx="23" cy="23.5" r="2.3" />
          <path d="M6 19.5h2M24 19.5h2" />
        </svg>
      );

    case 'pickups':
      // Single-cab pickup truck
      return (
        <svg {...common}>
          <path d="M3 16.5h11v-5a1.5 1.5 0 0 1 1.5-1.5h4.2a2 2 0 0 1 1.8 1.2l2 4.3 4 .9a2 2 0 0 1 1.5 1.9V22h-2.2" />
          <path d="M3 16.5V22h3.2m5.4 0h10.2" />
          <path d="M14 16.5h9.5" />
          <circle cx="8.8" cy="22.5" r="2.6" />
          <circle cx="24.2" cy="22.5" r="2.6" />
        </svg>
      );

    case 'double-cabs':
      // 4-door Double Cab pickup
      return (
        <svg {...common}>
          <path d="M3 16.5h7.5v-5A1.5 1.5 0 0 1 12 10h7.8a2 2 0 0 1 1.8 1.2l1.9 4.3 4 .9a2 2 0 0 1 1.5 1.9V22h-2.2" />
          <path d="M3 16.5V22h3.2m5.4 0h10.2" />
          <path d="M16 10v6.5M10.5 16.5h13" />
          <circle cx="8.8" cy="22.5" r="2.6" />
          <circle cx="24.2" cy="22.5" r="2.6" />
        </svg>
      );

    case 'heavy-vehicles':
      // Excavator / Heavy Machinery
      return (
        <svg {...common}>
          <rect x="4" y="21" width="16" height="4.5" rx="2.2" />
          <path d="M6 21v-5.5A1.5 1.5 0 0 1 7.5 14H15a1.5 1.5 0 0 1 1.5 1.5V21" />
          <path d="M16.5 17.5l5.5-7 4 3.5-1.5 4.5" />
          <path d="M23.5 19.5l3.5-1-1 3.5-3-1z" />
          <circle cx="7.5" cy="23.2" r="0.8" fill="currentColor" />
          <circle cx="12" cy="23.2" r="0.8" fill="currentColor" />
          <circle cx="16.5" cy="23.2" r="0.8" fill="currentColor" />
        </svg>
      );

    default:
      // Other Vehicles (Steering wheel)
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="10.5" />
          <circle cx="16" cy="16" r="2.5" />
          <path d="M6 14.5h7.5m5 0H26M16 18.5v8" />
        </svg>
      );
  }
}
