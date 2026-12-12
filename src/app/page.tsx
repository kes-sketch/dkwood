import ThermalHero from '@/components/home/ThermalHero';
import Newsletter from '@/components/home/Newsletter';
import PromoBanners from '@/components/home/PromoBanners';
import FullWidthBanner from '@/components/home/FullWidthBanner';
import TrustBar from '@/components/home/TrustBar';
import CategoryExplorer from '@/components/home/CategoryExplorer';
import FeaturedProductTabs from '@/components/home/FeaturedProductTabs';
import HeatingGuideBlogs from '@/components/home/HeatingGuideBlogs';
import prisma from '@/lib/prisma';
import { SectionConfig } from '@/app/admin/(dashboard)/landing/LandingForm';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const settings = await import('@/lib/cache').then((m) => m.getCachedSettings());

  // Fetch products & top-level categories from Prisma
  let formattedProducts: any[] = [];
  let homeCategories: any[] = [];

  try {
    const [allDbProds, dbCategories] = await Promise.all([
      prisma.product.findMany({
        where: { isDeleted: false },
        select: {
          id: true,
          title: true,
          slug: true,
          price: true,
          compareAtPrice: true,
          images: true,
          discountLabel: true,
          isBestSeller: true,
          gtin: true,
          brand: { select: { name: true } },
          categories: { select: { name: true, slug: true } },
        },
        orderBy: [{ isBestSeller: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.category.findMany({
        where: { parentId: null },
        include: {
          products: {
            where: { isDeleted: false },
            select: { images: true },
            take: 1,
          },
          _count: {
            select: { products: { where: { isDeleted: false } } },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    homeCategories = dbCategories
      .filter((c) => c._count.products > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        productCount: c._count.products,
        image: c.products[0]?.images?.[0] || null,
      }));

    formattedProducts = allDbProds.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      images: p.images || [],
      isBestSeller: p.isBestSeller,
      discountLabel:
        p.discountLabel ||
        (p.compareAtPrice && p.compareAtPrice > p.price
          ? `-${Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)}%`
          : null),
      categorySlug: p.categories[0]?.slug || '',
      categoryName: p.categories[0]?.name || '',
      categories: p.categories.map((c) => ({ name: c.name, slug: c.slug || '' })),
      allCategories: p.categories.map((c) => `${c.name} ${c.slug}`).join(' '),
    }));
  } catch (e) {
    console.error('Failed to fetch products for homepage:', e);
  }

  let layout: SectionConfig[] = [];
  try {
    if (settings.HOMEPAGE_LAYOUT) {
      layout = JSON.parse(settings.HOMEPAGE_LAYOUT);
    } else {
      layout = [
        { id: 'sec_1', type: 'Hero', name: 'Hero', enabled: true, settings: {} },
        { id: 'sec_featured', type: 'FeaturedProductTabs', name: 'Udvalgte produkter', enabled: true, settings: {} },
        { id: 'sec_blogs', type: 'HeatingGuideBlogs', name: 'Varmeguide & Artikler', enabled: true, settings: {} },
        { id: 'sec_newsletter', type: 'Newsletter', name: 'Nyhedsbrev', enabled: true, settings: {} },
      ];
    }
  } catch (e) {
    console.error('Failed to parse HOMEPAGE_LAYOUT', e);
  }

  // Extract top products for Hero Showcase Card rotation (100% Danish & DKK)
  const heroShowcaseProducts = formattedProducts
    .filter((p) => p.images && p.images.length > 0)
    .slice(0, 8)
    .map((p) => {
      const savings = p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice - p.price : 0;
      const discountPct =
        p.compareAtPrice && p.compareAtPrice > p.price
          ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
          : null;
      return {
        id: p.id,
        title: p.title,
        subtitle: p.categoryName ? `${p.categoryName} • Høj effektivitet EcoDesign` : 'Garanteret kvalitet',
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        image: p.images[0],
        badge: discountPct ? `SPAR -${discountPct}%` : 'BESTSELLER',
        badgeTech: p.categoryName ? `🔥 ${p.categoryName}` : '🔥 Høj ydeevne',
        badgeTech2: savings > 0 ? `Spar ${savings.toFixed(2).replace('.', ',')} kr.` : 'På lager',
        categoryName: p.categoryName || '',
      };
    });

  // Filter only enabled sections (ShippingSimulator is now handled by the floating ShippingBubble above ChatWidget)
  const activeSections = layout.filter((s) => s.enabled);

  const renderSection = (section: SectionConfig) => {
    switch (section.type) {
      case 'Hero':
        return (
          <div key={section.id}>
            <ThermalHero config={section.settings} showcaseProducts={heroShowcaseProducts} />
            <TrustBar />
            <CategoryExplorer categories={homeCategories} />
          </div>
        );
      case 'FeaturedProductTabs':
      case 'BestDeals':
      case 'ProductGrid':
        return <FeaturedProductTabs key={section.id} initialProducts={formattedProducts} />;
      case 'ShippingSimulator':
      case 'BestSeller':
        // Replaced by floating ShippingBubble right above ChatWidget
        return null;
      case 'HeatingGuideBlogs':
      case 'LatestBlogs':
        return <HeatingGuideBlogs key={section.id} />;
      case 'Newsletter':
        return <Newsletter key={section.id} config={section.settings} />;
      case 'PromoBanners':
        return <PromoBanners key={section.id} config={section.settings} />;
      case 'FullWidthBanner':
        return <FullWidthBanner key={section.id} config={section.settings} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <main>{activeSections.map(renderSection)}</main>
    </div>
  );
}
