'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';

export default function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);
  const pathname = usePathname();
  const isCartDrawerOpen = useCartStore((state) => state.isOpen);
  const isWishlistDrawerOpen = useWishlistStore((state) => state.isOpen);

  useEffect(() => {
    const toggleVisibility = () => {
      setIsVisible(window.scrollY > 300);
    };

    window.addEventListener('scroll', toggleVisibility, { passive: true });
    return () => window.removeEventListener('scroll', toggleVisibility);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  if (!isVisible || pathname?.startsWith('/admin') || isCartDrawerOpen || isWishlistDrawerOpen) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={scrollToTop}
      title="Tilbage til toppen"
      aria-label="Tilbage til toppen"
      className="fixed bottom-[13.5rem] lg:bottom-[9.25rem] right-5 sm:right-6 z-40 w-11 h-11 bg-white/95 hover:bg-stone-900 text-stone-700 hover:text-white border border-stone-200/90 hover:border-stone-900 rounded-full shadow-md backdrop-blur-sm transition-all duration-200 hover:scale-105 flex items-center justify-center cursor-pointer"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
      </svg>
    </button>
  );
}
