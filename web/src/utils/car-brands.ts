export interface CarBrandInfo {
  name: string;
  slug: string;
  aliases?: string[];
  logoUrl: string;
}

const BRAND_DEFS: Array<{ name: string; slug: string; aliases?: string[] }> = [
  { name: 'Mahindra', slug: 'mahindra' },
  { name: 'Hyundai', slug: 'hyundai' },
  { name: 'Suzuki', slug: 'suzuki' },
  { name: 'MG', slug: 'mg' },
  { name: 'Volkswagen', slug: 'volkswagen', aliases: ['vw'] },
  { name: 'Fiat', slug: 'fiat' },
  { name: 'Renault', slug: 'renault' },
  { name: 'Peugeot', slug: 'peugeot' },
  { name: 'Dacia', slug: 'dacia' },
  { name: 'Toyota', slug: 'toyota' },
  { name: 'Kia', slug: 'kia' },
  { name: 'Citroën', slug: 'citroen', aliases: ['citroen'] },
  { name: 'Nissan', slug: 'nissan' },
  { name: 'Ford', slug: 'ford' },
  { name: 'Seat', slug: 'seat' },
  { name: 'Audi', slug: 'audi' },
  { name: 'BMW', slug: 'bmw' },
  { name: 'Skoda', slug: 'skoda', aliases: ['škoda'] },
  { name: 'Opel', slug: 'opel' },
];

export const CAR_BRANDS: CarBrandInfo[] = BRAND_DEFS.map((b) => ({
  ...b,
  logoUrl: `https://cdn.simpleicons.org/${b.slug}`,
}));

export function getCarBrandLogoUrl(brandName?: string, hexColor?: string): string | null {
  const info = getCarBrandLogo(brandName);
  if (!info) return null;
  if (!hexColor) return info.logoUrl;
  const cleanHex = hexColor.replace('#', '');
  return `https://cdn.simpleicons.org/${info.slug}/${cleanHex}`;
}

export function getCarBrandLogo(brandName?: string): CarBrandInfo | null {
  const clean = (brandName || '').trim().toLowerCase();
  if (!clean) return null;

  return (
    CAR_BRANDS.find(
      (b) =>
        clean === b.name.toLowerCase() ||
        clean.includes(b.name.toLowerCase()) ||
        b.aliases?.some((a) => clean === a || clean.includes(a)),
    ) || null
  );
}
