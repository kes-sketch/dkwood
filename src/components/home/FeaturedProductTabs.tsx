'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';
import { useCurrency } from '@/components/CurrencyProvider';
import QuickViewModal from '@/components/product/QuickViewModal';

export interface ProductItem {
  id: string;
  title: string;
  slug: string;
  price: number;
  compareAtPrice?: number | null;
  images: string[];
  discountLabel?: string | null;
  isBestSeller?: boolean;
  categorySlug?: string;
  categoryName?: string;
  allCategories?: string;
  categories?: { name: string; slug: string }[];
}

interface FeaturedProductTabsProps {
  initialProducts?: ProductItem[];
}

// Clean Danish fallback products (shown ONLY when the database has no products yet)
const fallbackProducts: ProductItem[] = [
  {
    id: 'dk-p1',
    title: 'Træpiller 6mm ENplus A1 – Palle 975 kg (65 x 15 kg)',
    slug: 'traepiller-6mm-enplus-a1-975kg',
    price: 2895,
    compareAtPrice: 3295,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069048/lenha/woocommerce-import/nhemnuopqbcehe1hoozw.jpg'],
    discountLabel: 'Bestseller',
    categorySlug: 'traepiller',
    categoryName: 'Træpiller',
    categories: [{ name: 'Træpiller', slug: 'traepiller' }],
  },
  {
    id: 'dk-p2',
    title: 'Ovntørret Bøgebrænde – 1,8 rm Brændetårn (Klar til brug)',
    slug: 'ovntoerret-boegebraende-1-8-rm',
    price: 2495,
    compareAtPrice: 2795,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069072/lenha/woocommerce-import/uew0ltmcqaulf0z9cgyi.jpg'],
    discountLabel: 'Tilbud',
    categorySlug: 'braende',
    categoryName: 'Brænde',
    categories: [{ name: 'Brænde', slug: 'braende' }],
  },
  {
    id: 'dk-p3',
    title: 'Ovntørret Askebrænde – 1,8 rm Palle (Høj brændværdi)',
    slug: 'ovntoerret-askebraende-1-8-rm',
    price: 2595,
    compareAtPrice: 2895,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069058/lenha/woocommerce-import/mzx0ucldxrmtcnwoe7pe.jpg'],
    discountLabel: '-10%',
    categorySlug: 'braende',
    categoryName: 'Brænde',
    categories: [{ name: 'Brænde', slug: 'braende' }],
  },
  {
    id: 'dk-p4',
    title: 'Brændeovn EcoDesign 8 kW – Støbejern med glaslåge',
    slug: 'braendeovn-ecodesign-8kw',
    price: 8495,
    compareAtPrice: 9695,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069904/lenha/woocommerce-import/rgvkzaiphxkaibnnicek.jpg'],
    discountLabel: 'EcoDesign',
    categorySlug: 'braendeovne',
    categoryName: 'Brændeovne',
    categories: [{ name: 'Brændeovne', slug: 'braendeovne' }],
  },
  {
    id: 'dk-p5',
    title: 'Hjørnebrændeovn med bageovn – 10 kW',
    slug: 'hjoernebraendeovn-med-bageovn-10kw',
    price: 10295,
    compareAtPrice: 11895,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069940/lenha/woocommerce-import/rjz1i3jj6ouezjpauj7x.jpg'],
    discountLabel: '-13%',
    categorySlug: 'braendeovne',
    categoryName: 'Brændeovne',
    categories: [{ name: 'Brændeovne', slug: 'braendeovne' }],
  },
  {
    id: 'dk-p6',
    title: 'Pejseindsats 70 cm med blæser – 12 kW',
    slug: 'pejseindsats-70cm-med-blaeser',
    price: 7295,
    compareAtPrice: 8495,
    images: ['https://res.cloudinary.com/t7r98hdh/image/upload/v1794069415/lenha/woocommerce-import/qxcim4xcgcybajcmvyoi.jpg'],
    discountLabel: 'Høj effekt',
    categorySlug: 'pejseindsatse',
    categoryName: 'Pejseindsatse',
    categories: [{ name: 'Pejseindsatse', slug: 'pejseindsatse' }],
  },
];

function getCategoryEmoji(categorySlug?: string, title?: string): string {
  const s = `${categorySlug || ''} ${title || ''}`.toLowerCase();
  if (s.includes('pille') || s.includes('brænde') || s.includes('braende') || s.includes('briket')) return '🪵';
  if (s.includes('ovn') || s.includes('pejs') || s.includes('salamandra')) return '🔥';
  if (s.includes('klima') || s.includes('varme') || s.includes('pumpe')) return '❄️';
  return '🔥';
}

function ProductCardImage({
  src,
  alt,
  categorySlug,
  title,
  categoryName,
}: {
  src?: string;
  alt: string;
  categorySlug?: string;
  title: string;
  categoryName?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (!src || imgError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200/70 p-4 text-center select-none">
        <span className="text-5xl mb-2 drop-shadow-sm">{getCategoryEmoji(categorySlug, title)}</span>
        <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase line-clamp-1">
          {categoryName || 'DK Wood'}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      title={title}
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
      unoptimized={src.startsWith('http')}
      onError={() => setImgError(true)}
      className="object-contain p-2.5 group-hover:scale-105 transition-transform duration-500"
    />
  );
}

export default function FeaturedProductTabs({ initialProducts }: FeaturedProductTabsProps) {
  const [activeTab, setActiveTab] = useState('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const cartStore = useCartStore();
  const wishlistStore = useWishlistStore();
  const { formatPrice } = useCurrency();
  const [quickViewProduct, setQuickViewProduct] = useState<any | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);

  // Use real DB products whenever available; fall back to Danish showcase items only if DB is empty
  const products: ProductItem[] = useMemo(() => {
    if (initialProducts && initialProducts.length > 0) {
      return initialProducts;
    }
    return fallbackProducts;
  }, [initialProducts]);

  // Build dynamic category tabs from the actual products (up to 4 categories + "Alle")
  const tabs = useMemo(() => {
    const categoryCounts = new Map<string, { id: string; label: string; count: number }>();

    for (const p of products) {
      const catSlug = p.categorySlug || p.categories?.[0]?.slug;
      const catName = p.categoryName || p.categories?.[0]?.name;
      if (catSlug && catName) {
        const existing = categoryCounts.get(catSlug);
        if (existing) {
          existing.count += 1;
        } else {
          categoryCounts.set(catSlug, { id: catSlug, label: catName, count: 1 });
        }
      }
    }

    const topCategories = Array.from(categoryCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map(({ id, label }) => ({ id, label }));

    return [{ id: 'all', label: 'Alle produkter' }, ...topCategories];
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (activeTab === 'all') return products;
    return products.filter(
      (p) =>
        p.categorySlug === activeTab ||
        p.categories?.some((c) => c.slug === activeTab)
    );
  }, [products, activeTab]);

  const checkScrollState = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = sliderRef.current;
    setCanScrollLeft(scrollLeft > 15);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 15);
  };

  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return;
    checkScrollState();
    el.addEventListener('scroll', checkScrollState, { passive: true });
    window.addEventListener('resize', checkScrollState);
    return () => {
      el.removeEventListener('scroll', checkScrollState);
      window.removeEventListener('resize', checkScrollState);
    };
  }, [filteredProducts]);

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!sliderRef.current) return;
    const container = sliderRef.current;
    const scrollAmount = container.clientWidth * 0.85;
    container.scrollBy({
      left: direction === 'right' ? scrollAmount : -scrollAmount,
      behavior: 'smooth',
    });
  };

  const handleToggleWishlist = (e: React.MouseEvent, prod: ProductItem) => {
    e.preventDefault();
    e.stopPropagation();
    const wasWishlisted = wishlistStore.hasItem(prod.id);
    wishlistStore.toggleItem(prod.id);
    if (!wasWishlisted) {
      wishlistStore.setIsOpen(true);
    }
  };

  const handleOpenQuickView = (e: React.MouseEvent, prod: ProductItem) => {
    e.preventDefault();
    e.stopPropagation();
    setQuickViewProduct({
      id: prod.id,
      title: prod.title,
      slug: prod.slug,
      price: prod.price,
      compareAtPrice: prod.compareAtPrice,
      images: prod.images,
      description: '',
      shortDescription: prod.discountLabel || '',
      category: prod.categoryName || '',
      stock: 15,
      type: 'SIMPLE',
    });
    setIsQuickViewOpen(true);
  };

  const handleAddToCart = (product: ProductItem) => {
    cartStore.addItem({
      id: product.id,
      productId: product.id,
      title: product.title,
      price: product.price,
      image: product.images[0] || '',
      quantity: 1,
    });
    cartStore.setIsOpen(true);

    setToastMessage(`✓ ${product.title} blev lagt i kurven!`);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const hasSlider = filteredProducts.length > 4;

  return (
    <section id="katalog" className="py-14 bg-stone-100/70 border-t border-stone-200 relative">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header & Filter Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-red-600 font-extrabold text-xs uppercase tracking-wider block">
              Brænde, træpiller &amp; opvarmning
            </span>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                Udvalgte produkter
              </h2>
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-bold border border-red-200">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'produkt' : 'produkter'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Dynamic Category Tabs */}
            {tabs.length > 1 && (
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-stone-200 shadow-sm overflow-x-auto no-scrollbar">
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabChange(tab.id)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Carousel Navigation Arrows */}
            {hasSlider && (
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scroll('left')}
                  disabled={!canScrollLeft}
                  aria-label="Forrige produkter"
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    canScrollLeft
                      ? 'bg-white border-stone-300 text-stone-800 hover:bg-red-600 hover:text-white hover:border-red-600 shadow-sm'
                      : 'bg-stone-100 border-stone-200 text-stone-300 cursor-not-allowed'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => scroll('right')}
                  disabled={!canScrollRight}
                  aria-label="Næste produkter"
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    canScrollRight
                      ? 'bg-white border-stone-300 text-stone-800 hover:bg-red-600 hover:text-white hover:border-red-600 shadow-sm'
                      : 'bg-stone-100 border-stone-200 text-stone-300 cursor-not-allowed'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Carousel / Grid Container */}
        <div className="relative group/carousel">
          {/* Floating Left Arrow on Desktop */}
          {hasSlider && canScrollLeft && (
            <button
              type="button"
              onClick={() => scroll('left')}
              aria-label="Forrige produkter"
              className="hidden lg:flex absolute -left-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-stone-900 shadow-xl border border-stone-200 items-center justify-center hover:bg-red-600 hover:text-white hover:border-red-600 transition-all cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          {/* Floating Right Arrow on Desktop */}
          {hasSlider && canScrollRight && (
            <button
              type="button"
              onClick={() => scroll('right')}
              aria-label="Næste produkter"
              className="hidden lg:flex absolute -right-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-stone-900 shadow-xl border border-stone-200 items-center justify-center hover:bg-red-600 hover:text-white hover:border-red-600 transition-all cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          {/* Product Cards Track */}
          <div
            ref={sliderRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-3 pt-1 px-1"
          >
            {filteredProducts.map((prod) => (
              <div
                key={prod.id}
                className="w-[84vw] max-w-[320px] sm:max-w-none sm:w-[calc(50%-12px)] lg:w-[calc(25%-18px)] shrink-0 snap-start bg-white rounded-2xl border border-stone-200 hover:border-red-400 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-3.5 sm:p-4 flex flex-col justify-between group"
              >
                <div>
                  {/* Image & Badges */}
                  <div className="relative rounded-xl bg-stone-50 border border-stone-100 aspect-square flex items-center justify-center mb-4 overflow-hidden group/img">
                    {/* Top Left Badges */}
                    <div className="absolute top-2.5 left-2.5 z-10 flex flex-col items-start gap-1 pointer-events-none">
                      {prod.discountLabel ? (
                        <span className="px-2.5 py-1 bg-red-600 text-white font-extrabold text-[10px] rounded-md uppercase tracking-wider shadow-sm">
                          {prod.discountLabel}
                        </span>
                      ) : null}
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-semibold text-[10px] rounded border border-emerald-200 shadow-xs">
                        På lager
                      </span>
                    </div>

                    {/* Top Right Actions: Wishlist & Quick View */}
                    <div className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleToggleWishlist(e, prod)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-md cursor-pointer ${
                          wishlistStore.hasItem(prod.id)
                            ? 'bg-red-600 text-white shadow-red-500/30 ring-2 ring-red-400'
                            : 'bg-white/95 text-stone-700 hover:bg-red-600 hover:text-white border border-stone-200/80 hover:border-red-600'
                        }`}
                        title={wishlistStore.hasItem(prod.id) ? 'Fjern fra ønskeliste' : 'Tilføj til ønskeliste'}
                        aria-label="Ønskeliste"
                      >
                        <svg
                          className="w-4 h-4"
                          fill={wishlistStore.hasItem(prod.id) ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                          />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleOpenQuickView(e, prod)}
                        className="w-8 h-8 rounded-full bg-white/95 text-stone-700 hover:bg-red-600 hover:text-white border border-stone-200/80 hover:border-red-600 flex items-center justify-center transition-all shadow-md cursor-pointer"
                        title="Hurtig visning"
                        aria-label="Hurtig visning"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                      </button>
                    </div>

                    {/* Product Image */}
                    <Link href={`/produto/${prod.slug}`} className="w-full h-full block">
                      <ProductCardImage
                        src={prod.images && prod.images[0] ? prod.images[0] : undefined}
                        alt={prod.title}
                        categorySlug={prod.categorySlug}
                        title={prod.title}
                        categoryName={prod.categoryName}
                      />
                    </Link>
                  </div>

                  {/* Category & Title */}
                  <div className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1 flex flex-wrap items-center gap-1 z-20 relative">
                    {prod.categories && prod.categories.length > 0 ? (
                      prod.categories.map((cat, idx) => (
                        <React.Fragment key={cat.slug || idx}>
                          <Link
                            href={`/product-category/${cat.slug}`}
                            className="hover:text-red-600 hover:underline transition-colors"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {cat.name}
                          </Link>
                          {idx < prod.categories!.length - 1 && (
                            <span className="text-stone-300 font-normal">,</span>
                          )}
                        </React.Fragment>
                      ))
                    ) : prod.categorySlug ? (
                      <Link
                        href={`/product-category/${prod.categorySlug}`}
                        className="hover:text-red-600 hover:underline transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {prod.categoryName || 'Varmeløsninger'}
                      </Link>
                    ) : (
                      <span>{prod.categoryName || 'Varmeløsninger'}</span>
                    )}
                  </div>

                  <Link href={`/produto/${prod.slug}`}>
                    <h4 className="font-bold text-stone-900 text-sm mt-1 line-clamp-2 min-h-[40px] group-hover:text-red-600 transition-colors">
                      {prod.title}
                    </h4>
                  </Link>

                  {/* Delivery & Rating micro-row */}
                  <div className="flex items-center justify-between text-xs mt-2">
                    <div className="flex items-center gap-1 text-amber-500">
                      <span className="tracking-tighter">★★★★★</span>
                      <span className="text-stone-400 font-normal text-[11px]">4,9</span>
                    </div>
                    <span className="text-[11px] text-emerald-700 font-semibold">Fri fragt mulighed</span>
                  </div>
                </div>

                {/* Price (DKK via CurrencyProvider) & Add to Cart */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                  <div>
                    {prod.compareAtPrice && prod.compareAtPrice > prod.price && (
                      <span className="text-stone-400 line-through text-xs block font-medium">
                        {formatPrice(prod.compareAtPrice)}
                      </span>
                    )}
                    <span className="text-stone-900 font-extrabold text-base sm:text-lg whitespace-nowrap">
                      {formatPrice(prod.price)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddToCart(prod)}
                    className="px-3.5 py-2 bg-stone-900 hover:bg-red-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer flex items-center gap-1.5 shrink-0"
                    title={`Læg ${prod.title} i kurven`}
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                      />
                    </svg>
                    <span>Læg i kurv</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Mobile Swipe Indicator */}
          {hasSlider && (
            <div className="flex items-center justify-between sm:hidden mt-4 pt-2">
              <span className="text-xs font-semibold text-stone-500">
                {filteredProducts.length} produkter (stryg for at se flere)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scroll('left')}
                  disabled={!canScrollLeft}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                    canScrollLeft ? 'bg-white text-stone-900 border-stone-300' : 'bg-stone-100 text-stone-300 border-stone-200'
                  }`}
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => scroll('right')}
                  disabled={!canScrollRight}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                    canScrollRight ? 'bg-white text-stone-900 border-stone-300' : 'bg-stone-100 text-stone-300 border-stone-200'
                  }`}
                >
                  ›
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA to full shop */}
        <div className="mt-8 text-center">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-stone-900 text-stone-900 hover:text-white border border-stone-300 hover:border-stone-900 font-bold text-sm transition-all shadow-sm"
          >
            <span>Se hele sortimentet</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-stone-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-stone-700 text-xs font-semibold flex items-center gap-3 z-50">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Quick View Modal */}
      {quickViewProduct && (
        <QuickViewModal
          isOpen={isQuickViewOpen}
          onClose={() => setIsQuickViewOpen(false)}
          product={quickViewProduct}
        />
      )}
    </section>
  );
}
