'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';
import { useCurrency } from '@/components/CurrencyProvider';

interface ShippingOption {
  id: string;
  name: string;
  eta: string;
  price: number;
  badge?: string;
  description: string;
}

const SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: 'free',
    name: 'Gratis levering',
    eta: '3-7 hverdage',
    price: 0,
    badge: 'Mest populær',
    description: 'Levering til kantstenen med liftbil i hele Danmark.',
  },
  {
    id: 'standard',
    name: 'Standard levering',
    eta: '2-5 hverdage',
    price: 295,
    description: 'Hurtigere planlagt levering med SMS-varsling før ankomst.',
  },
  {
    id: 'express',
    name: 'Ekspres levering',
    eta: '1-2 hverdage',
    price: 495,
    badge: 'Hurtigst',
    description: 'Prioriteret afsendelse for hurtigst mulig levering.',
  },
];

function getDanishRegion(postalCode: string): string | null {
  const num = parseInt(postalCode, 10);
  if (isNaN(num) || postalCode.length !== 4 || num < 1000 || num > 9999) return null;
  if (num < 3000) return 'København & Nordsjælland';
  if (num < 4000) return 'Nordsjælland & Bornholm';
  if (num < 5000) return 'Sjælland & Øerne';
  if (num < 6000) return 'Fyn';
  return 'Jylland';
}

export default function ShippingBubble() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('free');
  const [postalCode, setPostalCode] = useState('');
  const pathname = usePathname();
  const isCartDrawerOpen = useCartStore((state) => state.isOpen);
  const isWishlistDrawerOpen = useWishlistStore((state) => state.isOpen);
  const { formatPrice } = useCurrency();

  // Allow Hero CTA button to open this shipping bubble directly
  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-shipping-bubble', handleOpen);
    return () => window.removeEventListener('open-shipping-bubble', handleOpen);
  }, []);

  // Hide on admin routes or when side drawers are open
  if (pathname?.startsWith('/admin')) return null;

  const isCheckoutOrCart = pathname?.includes('/checkout') || pathname?.includes('/cart');
  const isAnyDrawerOpen = isCartDrawerOpen || isWishlistDrawerOpen;

  let visibilityClasses = '';
  if (isAnyDrawerOpen) {
    visibilityClasses = 'hidden';
  } else if (isCheckoutOrCart) {
    visibilityClasses = 'hidden lg:block';
  }

  const cleanZip = postalCode.replace(/\D/g, '').slice(0, 4);
  const detectedRegion = getDanishRegion(cleanZip);
  const selectedOption = SHIPPING_OPTIONS.find((o) => o.id === selectedId) || SHIPPING_OPTIONS[0];

  return (
    <div className={`fixed bottom-[9.5rem] lg:bottom-[5.25rem] right-5 sm:right-6 ${isOpen ? 'z-50' : 'z-40'} font-sans ${visibilityClasses}`}>
      {/* Floating Trigger Bubble right above ChatWidget */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Beregn levering og fragt"
          title="Levering fra 0,00 kr."
          className="group relative w-12 h-12 bg-stone-900 hover:bg-red-600 text-white rounded-full shadow-lg transition-all duration-200 hover:scale-105 flex items-center justify-center border border-stone-700/60 cursor-pointer"
        >
          {/* Free shipping micro-pill */}
          <span className="absolute -top-2 -left-2 bg-emerald-500 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shadow-sm tracking-tight">
            0 kr.
          </span>

          {/* Tooltip on hover (desktop) */}
          <span className="hidden lg:block pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-full mr-3 whitespace-nowrap bg-stone-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-md border border-stone-700">
            Levering &amp; fragtpriser
          </span>

          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"
            />
          </svg>
        </button>
      )}

      {/* Compact Popover Card */}
      {isOpen && (
        <div className="bg-white w-[330px] sm:w-[370px] rounded-2xl shadow-2xl border border-stone-200 overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
          {/* Header */}
          <div className="bg-stone-900 text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1"
                  />
                </svg>
              </div>
              <div>
                <h3 className="font-bold text-sm leading-tight">Levering i hele Danmark</h3>
                <p className="text-[11px] text-stone-300">Vælg leveringsmetode og se pris</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Luk leveringsberegner"
              className="text-stone-400 hover:text-white transition p-1 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3.5 max-h-[70vh] overflow-y-auto">
            {/* Optional Danish Postal Code check */}
            <div>
              <label htmlFor="dk-shipping-zip" className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-1">
                Tjek dit postnummer (valgfrit)
              </label>
              <div className="relative">
                <input
                  id="dk-shipping-zip"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={cleanZip}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="F.eks. 2100, 5000 eller 8000"
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500 text-stone-900"
                />
                {detectedRegion && (
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    ✓ {detectedRegion}
                  </span>
                )}
              </div>
              {cleanZip.length === 4 && !detectedRegion && (
                <p className="text-[11px] text-red-600 mt-1">Indtast et gyldigt 4-cifret dansk postnummer.</p>
              )}
            </div>

            {/* 3 Danish Shipping Options */}
            <div className="space-y-2">
              {SHIPPING_OPTIONS.map((opt) => {
                const isSelected = opt.id === selectedId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedId(opt.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-red-500 bg-red-50/50 ring-1 ring-red-500/30'
                        : 'border-stone-200 hover:border-stone-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-red-600' : 'border-stone-300'
                          }`}
                        >
                          {isSelected && <span className="w-2 h-2 rounded-full bg-red-600" />}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm text-stone-900">{opt.name}</span>
                            {opt.badge && (
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  opt.price === 0
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">{opt.eta}</p>
                        </div>
                      </div>
                      <span
                        className={`font-extrabold text-sm whitespace-nowrap ${
                          opt.price === 0 ? 'text-emerald-700' : 'text-stone-900'
                        }`}
                      >
                        {formatPrice(opt.price)}
                      </span>
                    </div>
                    {isSelected && (
                      <p className="text-[11px] text-stone-600 mt-2 pl-6 leading-relaxed">
                        {opt.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Summary & CTA */}
            <div className="bg-stone-50 rounded-xl p-3 border border-stone-200/80 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-stone-500 font-medium">Valgt levering ({selectedOption.eta})</p>
                <p className="text-sm font-extrabold text-stone-900">
                  {selectedOption.name} · {formatPrice(selectedOption.price)}
                </p>
              </div>
              <Link
                href="/shop"
                onClick={() => setIsOpen(false)}
                className="px-3 py-2 bg-stone-900 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
              >
                Gå til butik
              </Link>
            </div>

            <p className="text-[11px] text-stone-400 text-center">
              Alle priser er inkl. moms. Leveringsmetode vælges endeligt ved kassen.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
