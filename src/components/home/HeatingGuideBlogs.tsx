import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import prisma from '@/lib/prisma';

export default async function HeatingGuideBlogs() {
  let articles: any[] = [];
  try {
    articles = await prisma.article.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });
  } catch (e) {
    console.error('Error fetching articles for HeatingGuideBlogs', e);
  }

  const fallbackArticles = [
    {
      id: 'a1',
      title: 'Træpiller eller ovntørret brænde – hvad passer bedst til dit hjem?',
      slug: 'traepiller-eller-ovntoerret-braende',
      category: 'Købsguide',
      excerpt:
        'Se forskellen på brændværdi, varmeøkonomi og komfort, så du vælger den mest effektive løsning til fyringssæsonen.',
      image: null,
      icon: '🪵',
    },
    {
      id: 'a2',
      title: 'Sådan får du mest varme ud af din brændeovn i vinterkulden',
      slug: 'saadan-faar-du-mest-varme-ud-af-din-braendeovn',
      category: 'Vedligeholdelse',
      excerpt:
        'Korrekt optænding fra toppen og tørt brænde under 18 % fugtighed giver renere forbrænding og mindre sod i skorstenen.',
      image: null,
      icon: '🔥',
    },
    {
      id: 'a3',
      title: 'Derfor sparer ENplus A1-certificerede træpiller dig penge',
      slug: 'fordele-ved-enplus-a1-traepiller',
      category: 'Energibesparelse',
      excerpt:
        'Lavt askeindhold og høj ensartethed reducerer forbruget og mindsker vedligeholdelsen på dit pillefyr.',
      image: null,
      icon: '💰',
    },
  ];

  const items = articles.length > 0 ? articles : fallbackArticles;

  const getArticleIcon = (slug?: string, title?: string, fallbackIcon?: string) => {
    if (fallbackIcon) return fallbackIcon;
    const s = `${slug || ''} ${title || ''}`.toLowerCase();
    if (s.includes('pille') || s.includes('brænde') || s.includes('braende')) return '🪵';
    if (s.includes('ovn') || s.includes('pejs') || s.includes('varme')) return '🔥';
    if (s.includes('spar') || s.includes('enplus')) return '💰';
    return '🪵';
  };

  return (
    <section id="blog-guides" className="py-14 bg-white border-t border-stone-200">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header Section */}
        <div className="flex items-end justify-between gap-3 mb-6 sm:mb-8">
          <div className="min-w-0">
            <span className="text-red-600 font-bold text-[11px] sm:text-xs uppercase tracking-wider block">
              Råd &amp; Artikler
            </span>
            <h2 className="text-[17px] sm:text-2xl lg:text-3xl font-extrabold text-stone-900 tracking-tight leading-tight whitespace-nowrap sm:whitespace-normal">
              Guide til effektiv opvarmning
            </h2>
          </div>
          <Link
            href="/blog"
            className="text-xs sm:text-sm font-bold text-red-600 hover:text-red-700 flex items-center gap-1 shrink-0 transition-colors group pb-0.5"
          >
            <span>Se alle</span>
            <span className="hidden sm:inline">artikler</span>
            <span className="group-hover:translate-x-0.5 transition-transform">&rarr;</span>
          </Link>
        </div>

        {/* 3 Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {items.map((art: any) => (
            <article
              key={art.id}
              className="bg-stone-50 rounded-2xl border border-stone-200 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="h-44 bg-gradient-to-br from-stone-100 to-stone-200 flex items-center justify-center text-5xl overflow-hidden relative">
                  {art.image ? (
                    <Image
                      src={art.image}
                      alt={art.title}
                      width={600}
                      height={400}
                      unoptimized={art.image.startsWith('http')}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <span className="select-none">{getArticleIcon(art.slug, art.title, art.icon)}</span>
                  )}
                </div>

                <div className="p-5">
                  <span className="text-[11px] font-bold text-red-600 uppercase tracking-wider block">
                    {art.category || 'Varmeguide'}
                  </span>
                  <Link href={`/blog/${art.slug}`}>
                    <h3 className="font-bold text-stone-900 text-base mt-1 group-hover:text-red-600 transition-colors line-clamp-2">
                      {art.title}
                    </h3>
                  </Link>
                  <p className="text-xs text-stone-500 mt-2 line-clamp-3 leading-relaxed">{art.excerpt}</p>
                </div>
              </div>

              <div className="px-5 pb-5">
                <Link
                  href={`/blog/${art.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 group-hover:translate-x-0.5 transition-transform"
                >
                  <span>Læs mere</span>
                  <span>&rarr;</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
