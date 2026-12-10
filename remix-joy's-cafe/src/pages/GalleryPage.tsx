import { useMemo, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryImageEntry } from '../types';

interface GalleryPageProps {
  images: GalleryImageEntry[];
}

const GALLERY_CATEGORIES = [
  'All',
  'Cafe Interior',
  'Restaurant Seating',
  'Snacks',
  'Combo Meals',
  'Rice Dishes',
  'Beverages',
];

export function GalleryPage({ images }: GalleryPageProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleCategories = useMemo(() => {
    const present = new Set(images.map((img) => img.category));
    return GALLERY_CATEGORIES.filter((cat) => cat === 'All' || present.has(cat));
  }, [images]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return images;
    return images.filter((img) => img.category === selectedCategory);
  }, [images, selectedCategory]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] ?? null : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <p className="text-xs font-semibold text-[#711B2B]">Inside Our Kitchen &amp; Dining</p>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#292323]">
          JOY&apos;S CAFE Gallery
        </h1>
        <p className="text-sm sm:text-base text-[#292323]/75">
          Explore our warm cafe atmosphere, comfortable seating, freshly griddled dosas, thali combos, biryanis, and signature beverages.
        </p>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {visibleCategories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setLightboxIndex(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#711B2B] text-white border-[#711B2B]'
                  : 'bg-white text-[#292323] border-[#711B2B]/20 hover:bg-[#FFF5E9]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#711B2B]/12 p-12 text-center space-y-2">
          <Camera className="w-8 h-8 text-[#711B2B]/40 mx-auto" />
          <p className="text-sm text-[#292323]/70">
            No photographs found in this gallery category yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIndex(index)}
              className="group text-left bg-white rounded-xl border border-[#711B2B]/12 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F7EBDC]">
                <img
                  src={photo.imageUrl}
                  alt={photo.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-4">
                <p className="text-[11px] font-semibold text-[#711B2B]">{photo.category}</p>
                <h2 className="font-display text-lg font-semibold text-[#292323] mt-0.5">
                  {photo.title}
                </h2>
                {photo.caption && (
                  <p className="text-xs text-[#292323]/70 mt-1 line-clamp-2">{photo.caption}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {activePhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close gallery preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative aspect-[16/10] bg-[#292323]">
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#711B2B]">{activePhoto.category}</p>
                <h3 className="font-display text-xl font-bold text-[#292323]">
                  {activePhoto.title}
                </h3>
                {activePhoto.caption && (
                  <p className="text-xs sm:text-sm text-[#292323]/75 mt-1">{activePhoto.caption}</p>
                )}
              </div>
              <span className="text-xs font-mono-num text-[#292323]/60">
                {lightboxIndex + 1} / {filtered.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
