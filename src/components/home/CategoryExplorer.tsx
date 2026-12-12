import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

export interface CategoryCardItem {
  id: string;
  name: string;
  slug: string | null;
  productCount?: number;
  image?: string | null;
  desc?: string;
}

interface CategoryExplorerProps {
  categories?: CategoryCardItem[];
}

// Clean 4-card Danish fallback shown only when the database has no categories yet
const defaultCategories: CategoryCardItem[] = [
  {
    id: 'cat-traepiller',
    name: 'Træpiller',
    slug: 'traepiller',
    image: 'https://res.cloudinary.com/t7r98hdh/image/upload/v1794069048/lenha/woocommerce-import/nhemnuopqbcehe1hoozw.jpg',
    desc: 'ENplus A1 sække & paller',
  },
  {
    id: 'cat-braende',
    name: 'Ovntørret brænde',
    slug: 'braende',
    image: 'https://res.cloudinary.com/t7r98hdh/image/upload/v1794069072/lenha/woocommerce-import/uew0ltmcqaulf0z9cgyi.jpg',
    desc: 'Bøg, ask & eg klar til brug',
  },
  {
    id: 'cat-braendeovne',
    name: 'Brændeovne',
    slug: 'braendeovne',
    image: 'https://res.cloudinary.com/t7r98hdh/image/upload/v1794069904/lenha/woocommerce-import/rgvkzaiphxkaibnnicek.jpg',
    desc: 'EcoDesign støbejern & stål',
  },
  {
    id: 'cat-pejseindsatse',
    name: 'Pejseindsatse',
    slug: 'pejseindsatse',
    image: 'https://res.cloudinary.com/t7r98hdh/image/upload/v1794069415/lenha/woocommerce-import/qxcim4xcgcybajcmvyoi.jpg',
    desc: 'Høj effekt & varmefordeling',
  },
];

export default function CategoryExplorer({ categories }: CategoryExplorerProps) {
  const hasRealCategories = categories && categories.length > 0;

  // If the store only has 1 real category, hide this section to avoid redundancy
  if (hasRealCategories && categories.length === 1) {
    return null;
  }

  const items = hasRealCategories ? categories.slice(0, 6) : defaultCategories;
  const count = items.length;

  // Adaptive grid columns so 2, 3, 4, 5 or 6 categories always look balanced and intentional
  const gridColsClass =
    count === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : count === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : count === 4
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          : count === 5
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';

  const isHorizontalLayout = count <= 4;

  return (
    <section className="py-10 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-3 mb-6">
        <div className="min-w-0">
          <span className="text-red-600 font-bold text-[11px] sm:text-xs uppercase tracking-wider block">
            Sortiment
          </span>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-stone-900 tracking-tight leading-tight">
            Udforsk efter kategori
          </h2>
        </div>
        <Link
          href="/shop"
          className="text-xs sm:text-sm font-bold text-red-600 hover:text-red-700 flex items-center gap-1 shrink-0 transition-colors group pb-0.5"
        >
          <span>Se alle</span>
          <span className="group-hover:translate-x-0.5 transition-transform">&rarr;</span>
        </Link>
      </div>

      <div className={`grid ${gridColsClass} gap-3.5 sm:gap-5`}>
        {items.map((cat) => {
          const href = cat.slug ? `/product-category/${cat.slug}` : '/shop';
          const subtitle =
            cat.desc ||
            (typeof cat.productCount === 'number'
              ? `${cat.productCount} ${cat.productCount === 1 ? 'produkt' : 'produkter'}`
              : 'Se udvalget');

          if (isHorizontalLayout) {
            return (
              <Link
                key={cat.id}
                href={href}
                className="group bg-white rounded-2xl border border-stone-200/90 p-4 hover:border-red-500 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-4"
              >
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-center p-2 shrink-0 group-hover:bg-red-50/40 group-hover:border-red-200 transition-colors">
                  {cat.image ? (
                    <Image
                      src={cat.image}
                      alt={cat.name}
                      width={80}
                      height={80}
                      unoptimized={cat.image.startsWith('http')}
                      className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-3xl select-none">🪵</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-stone-900 text-sm sm:text-base group-hover:text-red-600 transition-colors line-clamp-1">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{subtitle}</p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 mt-2 group-hover:translate-x-0.5 transition-transform">
                    Udforsk &rarr;
                  </span>
                </div>
              </Link>
            );
          }

          return (
            <Link
              key={cat.id}
              href={href}
              className="group relative bg-white rounded-2xl border border-stone-200/90 p-3 sm:p-4 hover:border-red-500 hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col items-center text-center overflow-hidden"
            >
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-center p-1.5 sm:p-2 mb-2.5 group-hover:bg-red-50/30 group-hover:border-red-200 transition-colors">
                {cat.image ? (
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    width={80}
                    height={80}
                    unoptimized={cat.image.startsWith('http')}
                    className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
                    loading="lazy"
                  />
                ) : (
                  <span className="text-3xl select-none">🪵</span>
                )}
              </div>
              <h3 className="font-bold text-stone-900 text-xs sm:text-sm group-hover:text-red-600 transition-colors line-clamp-1">
                {cat.name}
              </h3>
              <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-1">{subtitle}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
