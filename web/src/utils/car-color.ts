export interface CarColorStyle {
  body: string;
  roof: string;
  border: string;
  highlight: string;
  isLight: boolean;
  label: string;
}

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixColor(rgb: [number, number, number], target: [number, number, number], amount: number): string {
  return toHex(
    rgb[0] + (target[0] - rgb[0]) * amount,
    rgb[1] + (target[1] - rgb[1]) * amount,
    rgb[2] + (target[2] - rgb[2]) * amount,
  );
}

export function getCarColor(colorName?: string): CarColorStyle {
  const c = (colorName || '').trim().toLowerCase();

  // Support hex colors directly (e.g. #ffffff, #b36b29, #0e0f10, #3b3f45, #9aa6b6, #52340a)
  if (c.startsWith('#')) {
    const rgb = parseHex(c);
    if (rgb) {
      const luminance = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      const isLight = luminance > 180;
      const isVeryDark = luminance < 60;
      return {
        body: toHex(rgb[0], rgb[1], rgb[2]),
        roof: isVeryDark
          ? mixColor(rgb, [255, 255, 255], 0.14)
          : mixColor(rgb, [0, 0, 0], 0.18),
        border: isVeryDark
          ? mixColor(rgb, [255, 255, 255], 0.35)
          : isLight
            ? mixColor(rgb, [0, 0, 0], 0.22)
            : mixColor(rgb, [255, 255, 255], 0.2),
        highlight: mixColor(rgb, [255, 255, 255], 0.28),
        isLight,
        label: colorName!.toUpperCase(),
      };
    }
  }

  if (c.includes('blanc') || c.includes('white')) {
    return {
      body: '#ffffff',
      roof: '#e2e8f0',
      border: '#cbd5e1',
      highlight: '#f8fafc',
      isLight: true,
      label: 'Blanc',
    };
  }
  if (c.includes('noir') || c.includes('black')) {
    return {
      body: '#18181b',
      roof: '#27272a',
      border: '#52525b',
      highlight: '#3f3f46',
      isLight: false,
      label: 'Noir',
    };
  }
  if (c.includes('gold') || c.includes('or') || c.includes('jaune') || c.includes('yellow')) {
    return {
      body: '#eab308',
      roof: '#ca8a04',
      border: '#854d0e',
      highlight: '#fef08a',
      isLight: false,
      label: 'Gold',
    };
  }
  if (c.includes('gris') || c.includes('grey') || c.includes('gray') || c.includes('argent') || c.includes('silver')) {
    return {
      body: '#94a3b8',
      roof: '#64748b',
      border: '#475569',
      highlight: '#cbd5e1',
      isLight: false,
      label: 'Gris',
    };
  }
  if (c.includes('marron') || c.includes('brown')) {
    return {
      body: '#854d0e',
      roof: '#713f12',
      border: '#451a03',
      highlight: '#a16207',
      isLight: false,
      label: 'Marron',
    };
  }
  if (c.includes('rouge') || c.includes('red')) {
    return {
      body: '#ef4444',
      roof: '#dc2626',
      border: '#991b1b',
      highlight: '#fca5a5',
      isLight: false,
      label: 'Rouge',
    };
  }
  if (c.includes('bleu') || c.includes('blue')) {
    return {
      body: '#3b82f6',
      roof: '#2563eb',
      border: '#1d4ed8',
      highlight: '#93c5fd',
      isLight: false,
      label: 'Bleu',
    };
  }
  if (c.includes('vert') || c.includes('green')) {
    return {
      body: '#10b981',
      roof: '#059669',
      border: '#047857',
      highlight: '#6ee7b7',
      isLight: false,
      label: 'Vert',
    };
  }

  // Fallback for unknown color
  return {
    body: '#64748b',
    roof: '#475569',
    border: '#334155',
    highlight: '#94a3b8',
    isLight: false,
    label: colorName || 'Standard',
  };
}

/**
 * Returns a sleek top-down car SVG string styled with the car's color
 */
export function getCarSvg(colorName?: string, size: { width: number; height: number } = { width: 22, height: 36 }): string {
  const c = getCarColor(colorName);

  return `
    <svg 
      width="${size.width}" 
      height="${size.height}" 
      viewBox="0 0 24 38" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      class="car-topdown-vector drop-shadow-sm"
    >
      <!-- 4 Wheels / Tires -->
      <rect x="0.5" y="6" width="2.5" height="6" rx="1.25" fill="#0f172a" />
      <rect x="21" y="6" width="2.5" height="6" rx="1.25" fill="#0f172a" />
      <rect x="0.5" y="24" width="2.5" height="6" rx="1.25" fill="#0f172a" />
      <rect x="21" y="24" width="2.5" height="6" rx="1.25" fill="#0f172a" />

      <!-- Main Car Body (in vehicle color) -->
      <path 
        d="M 4,7 C 4,2 8,0.5 12,0.5 C 16,0.5 20,2 20,7 L 20.5,30 C 20.5,35.5 17,37.5 12,37.5 C 7,37.5 3.5,35.5 3.5,30 Z" 
        fill="${c.body}" 
        stroke="${c.border}" 
        stroke-width="1.2"
      />

      <!-- Side Mirrors -->
      <path d="M 1.5,10.5 C 1,10.5 1,12 2,12.5 L 4,12 Z" fill="${c.body}" stroke="${c.border}" stroke-width="0.8" />
      <path d="M 22.5,10.5 C 23,10.5 23,12 22,12.5 L 20,12 Z" fill="${c.body}" stroke="${c.border}" stroke-width="0.8" />

      <!-- Front Windshield -->
      <path 
        d="M 5.5,10 C 7.5,8.5 16.5,8.5 18.5,10 L 17.5,14.5 C 15.5,13.8 8.5,13.8 6.5,14.5 Z" 
        fill="#0f172a" 
        fill-opacity="0.9" 
        stroke="${c.border}" 
        stroke-width="0.5"
      />

      <!-- Roof / Cabin -->
      <rect 
        x="6" 
        y="14" 
        width="12" 
        height="9" 
        rx="1.5" 
        fill="${c.roof}" 
        stroke="${c.border}" 
        stroke-width="0.8"
      />

      <!-- Rear Window -->
      <path 
        d="M 7,24 C 8.5,25 15.5,25 17,24 L 16.2,27 C 14.5,26.5 9.5,26.5 7.8,27 Z" 
        fill="#0f172a" 
        fill-opacity="0.85"
      />

      <!-- Headlights (yellow/white front lights) -->
      <ellipse cx="5.5" cy="3" rx="1.5" ry="2" fill="#fef08a" />
      <ellipse cx="18.5" cy="3" rx="1.5" ry="2" fill="#fef08a" />

      <!-- Tail Lights (red rear lights) -->
      <rect x="5" y="35.5" width="3" height="1.5" rx="0.75" fill="#ef4444" />
      <rect x="16" y="35.5" width="3" height="1.5" rx="0.75" fill="#ef4444" />
    </svg>
  `;
}
