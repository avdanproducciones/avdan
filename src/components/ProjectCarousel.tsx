import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Project, ProjectMedia } from '../types/project';
import { attachZoom } from '../scripts/zoom';
import { animateSwipeImage, attachSwipe } from '../scripts/swipe';
import { thumbnail, thumbnailSet, categoryThumbnail, categoryThumbnailSet } from '../data/images';

interface ProjectCarouselProps {
  projects: Project[];
}

interface GalleryItem {
  id: string;
  title: string;
  media: ProjectMedia;
  src?: string;
  preview?: boolean;
}

interface ProjectCategory {
  name: string;
  items: GalleryItem[];
}

interface GalleryHistory {
  category: string;
  item?: string;
}

const DEMO_CATEGORIES: Array<{ name: string; media: ProjectMedia }> = [
  { name: 'Video', media: 'video' },
  { name: 'Fotografia', media: 'photo' },
  { name: 'Campañas', media: 'video' },
  { name: 'Matrimonios', media: 'photo' },
  { name: 'Editorial', media: 'photo' },
];
const DEMO_ITEMS_PER_CATEGORY = 6;
const WEDDING_IMAGE = '/media/projects/matrimonios-14.webp';

const buildCategories = (projects: Project[]): ProjectCategory[] => {
  const published = projects.filter((project) => project.published);

  if (published.length > 0) {
    return published.reduce<ProjectCategory[]>((result, project) => {
      const item: GalleryItem = { id: project.slug, title: project.title, media: project.media, src: project.cover || undefined, preview: project.preview };
      const existing = result.find((category) => category.name === project.category);

      if (existing) existing.items.push(item);
      else result.push({ name: project.category, items: [item] });

      return result;
    }, []);
  }

  return DEMO_CATEGORIES.map(({ name, media }) => ({
    name,
    items: Array.from({ length: DEMO_ITEMS_PER_CATEGORY }, (_, index) => {
      const isWedding = name === 'Matrimonios' && index === 0;
      return {
        id: `demo-${name.toLowerCase()}-${index}`,
        title: isWedding ? 'Matrimonio en iglesia' : `${name} ${index + 1}`,
        media: isWedding ? 'photo' : media,
        src: isWedding ? WEDDING_IMAGE : undefined,
      };
    }),
  }));
};

function ZoomImage({ src, alt, onOutside }: { src: string; alt: string; onOutside: () => void }) {
  const frameRef = useRef<HTMLDivElement>(null);
  // Muestra la foto anterior hasta que la nueva esté decodificada: evita el destello en blanco.
  const [shown, setShown] = useState<string | undefined>(undefined);

  useEffect(() => (frameRef.current ? attachZoom(frameRef.current, onOutside) : undefined), []);

  useEffect(() => {
    let cancelled = false;
    const preload = new Image();
    preload.src = src;
    const ready = preload.decode ? preload.decode() : Promise.resolve();
    ready.catch(() => undefined).then(() => {
      if (!cancelled) setShown(src);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <div className="zoom-frame" ref={frameRef}>
      {shown && <img src={shown} alt={alt} />}
    </div>
  );
}

const galleryImagePositions: Partial<Record<string, string>> = {
  'seleccion-01': '50% 8%',
  'matrimonios-04': '50% 0%',
  'matrimonios-08': '50% 5%',
  'matrimonios-12': '50% 0%',
  'matrimonios-15': '50% 20%',
  'sesiones-04': '50% 5%',
};

function GalleryImage({ src, lazy, position }: { src: string; lazy: boolean; position?: string }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  return (
    <span className={`category-dialog__image category-dialog__image--${status}`}>
      {status === 'error' && <span className="category-dialog__image-error">No se pudo cargar la imagen</span>}
      <img src={thumbnail(src)} srcSet={thumbnailSet(src)} sizes="(max-width: 700px) 90vw, 30vw" style={{ objectPosition: position }} alt="" loading={lazy ? 'lazy' : 'eager'} decoding="async" onLoad={() => setStatus('loaded')} onError={() => setStatus('error')} />
    </span>
  );
}

export default function ProjectCarousel({ projects }: ProjectCarouselProps) {
  const [startIndex, setStartIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory | null>(null);
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [direction, setDirection] = useState<'next' | 'previous'>('next');
  const [slides, setSlides] = useState(0);
  const [swipeHint, setSwipeHint] = useState(false);
  const dialogContentRef = useRef<HTMLDivElement>(null);
  const itemDialogRef = useRef<HTMLDivElement>(null);
  const categoryOpener = useRef<HTMLButtonElement>(null);
  const itemOpener = useRef<HTMLButtonElement>(null);
  const animateNextItem = useRef(false);
  const historyPending = useRef(false);
  const selectedGalleryEntry = useRef<GalleryHistory | undefined>(undefined);

  useEffect(() => {
    if (!selectedCategory) return;
    const node = dialogContentRef.current;
    if (node) {
      node.scrollTop = 0;
      setSwipeHint(selectedCategory.items.length > 6 && node.scrollHeight > node.clientHeight + 8);
    }
  }, [selectedCategory]);
  const categories = buildCategories(projects);

  useEffect(() => {
    const url = location.href;
    const restore = (gallery?: GalleryHistory) => {
      selectedGalleryEntry.current = gallery;
      const category = buildCategories(projects).find(({ name }) => name === gallery?.category) ?? null;
      setSelectedCategory(category);
      setSelectedItem(category?.items.find(({ id }) => id === gallery?.item) ?? null);
    };
    if (history.state?.portfolioGallery) restore(history.state.portfolioGallery);

    const onPopState = (event: PopStateEvent) => {
      const next = event.state?.portfolioGallery as GalleryHistory | undefined;
      if (location.href !== url) return;
      if (!next && !selectedGalleryEntry.current) return;
      event.stopImmediatePropagation();
      historyPending.current = false;
      restore(next);
    };
    // The gallery entries share the page URL and belong to the island, not ClientRouter.
    window.addEventListener('popstate', onPopState, true);
    return () => window.removeEventListener('popstate', onPopState, true);
  }, [projects]);

  useLayoutEffect(() => {
    const entry = history.state?.portfolioGallery as GalleryHistory | undefined;
    if (!entry || !selectedCategory || Boolean(entry.item) !== Boolean(selectedItem)) return;
    if (entry.category === selectedCategory.name && entry.item === selectedItem?.id) return;
    history.replaceState({
      ...history.state,
      portfolioGallery: { category: selectedCategory.name, item: selectedItem?.id },
    }, '');
  }, [selectedCategory, selectedItem]);

  function openGalleryLayer(entry: GalleryHistory) {
    if (historyPending.current) return false;
    history.pushState({ ...history.state, portfolioGallery: entry }, '');
    selectedGalleryEntry.current = entry;
    return true;
  }

  function closeGalleryLayer() {
    if (historyPending.current || !history.state?.portfolioGallery) return;
    historyPending.current = true;
    history.back();
  }

  // Cada capa modal retiene el foco y restaura la capa anterior al cerrarse.
  useLayoutEffect(() => {
    if (!selectedCategory) {
      if (categoryOpener.current?.isConnected) categoryOpener.current.focus({ preventScroll: true });
      categoryOpener.current = null;
      itemOpener.current = null;
      return;
    }
    const modal = selectedItem
      ? itemDialogRef.current
      : dialogContentRef.current?.closest<HTMLElement>('.category-dialog');
    if (!modal) return;
    const background = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== modal && !element.inert,
    );
    background.forEach((element) => { element.inert = true; });
    const focusable = () => Array.from(modal.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex="0"]'))
      .filter((element) => element.getClientRects().length > 0);
    const initial = !selectedItem && itemOpener.current?.isConnected
      ? itemOpener.current
      : modal.querySelector<HTMLElement>('.image-dialog__close, .category-dialog__close');
    initial?.focus({ preventScroll: true });
    if (!selectedItem) itemOpener.current = null;
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      background.forEach((element) => { element.inert = false; });
    };
  }, [Boolean(selectedCategory), Boolean(selectedItem)]);

  useLayoutEffect(() => {
    if (!animateNextItem.current) return;
    animateNextItem.current = false;
    const frame = itemDialogRef.current?.querySelector<HTMLElement>('.zoom-frame');
    if (frame) animateSwipeImage(frame);
  }, [selectedItem]);

  useEffect(() => {
    if (!selectedCategory) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const step = event.key === 'ArrowRight' ? 1 : -1;
        if (!selectedItem) {
          if (document.activeElement?.closest('.category-dialog__gallery')) {
            dialogContentRef.current?.querySelector<HTMLElement>('.category-dialog__close')?.focus();
          }
          const index = categories.findIndex((category) => category.name === selectedCategory.name);
          setSelectedCategory(categories[(index + step + categories.length) % categories.length]);
          return;
        }
        const items = selectedCategory.items;
        const current = items.findIndex((item) => item.id === selectedItem.id);
        setSelectedItem(items[(current + step + items.length) % items.length]);
        return;
      }
      if (event.key !== 'Escape') return;
      closeGalleryLayer();
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [selectedCategory, selectedItem]);

  useEffect(() => {
    const dialog = itemDialogRef.current;
    if (!dialog || !selectedCategory || !selectedItem) return;
    return attachSwipe(dialog, (step) => {
      const items = selectedCategory.items;
      const current = items.findIndex((item) => item.id === selectedItem.id);
      const next = items[(current + step + items.length) % items.length];
      if (next === selectedItem) return;
      animateNextItem.current = true;
      setSelectedItem(next);
    });
  }, [selectedCategory, selectedItem]);

  useEffect(() => {
    const content = dialogContentRef.current;
    if (!content || !selectedCategory || selectedItem) return;
    return attachSwipe(content, (step) => {
      const current = categories.findIndex((category) => category.name === selectedCategory.name);
      setSelectedCategory(categories[(current + step + categories.length) % categories.length]);
    }, '.category-dialog__item');
  }, [selectedCategory, selectedItem, projects]);

  if (categories.length === 0) {
    return (
      <div className="carousel-empty" role="status">
        <p className="empty-title">Estamos preparando una selección de trabajos para compartir contigo.</p>
      </div>
    );
  }

  // Con 5 tarjetas (una extra a cada lado, recortadas) la tira se desliza de verdad entre posiciones.
  const slots = categories.length >= 5 ? [-1, 0, 1, 2, 3] : categories.slice(0, Math.min(3, categories.length)).map((_, offset) => offset);
  const visibleCategories = slots.map((slot) => categories[(((startIndex + slot) % categories.length) + categories.length) % categories.length]);
  const looped = slots.length === 5;

  const showPrevious = () => {
    setDirection('previous');
    setSlides((count) => count + 1);
    setStartIndex((index) => (index - 1 + categories.length) % categories.length);
  };

  const showNext = () => {
    setDirection('next');
    setSlides((count) => count + 1);
    setStartIndex((index) => (index + 1) % categories.length);
  };

  const moveCategory = (step: number) => {
    if (!selectedCategory) return;
    const current = categories.findIndex((category) => category.name === selectedCategory.name);
    setSelectedCategory(categories[(current + step + categories.length) % categories.length]);
  };

  const moveItem = (step: number) => {
    if (!selectedCategory || !selectedItem) return;
    const items = selectedCategory.items;
    const current = items.findIndex((item) => item.id === selectedItem.id);
    setSelectedItem(items[(current + step + items.length) % items.length]);
  };

  const isStatic = categories.length <= 3;

  const renderCategory = (category: ProjectCategory, key: string, tabIndex?: number) => {
    const cover = category.items.find((item) => item.preview)?.src ?? category.items[0]?.src;
    return (
      <button
        className="category-card"
        type="button"
        key={key}
        tabIndex={tabIndex}
        onClick={(event) => {
          if (!openGalleryLayer({ category: category.name })) return;
          categoryOpener.current = event.currentTarget;
          setSelectedCategory(category);
        }}
        aria-label={`Abrir galería de ${category.name}`}
      >
        <span className="category-card__preview" aria-hidden="true">
          {cover && <img src={categoryThumbnail(cover)} srcSet={categoryThumbnailSet(cover)} sizes="(max-width: 900px) calc(100vw - 64px), 30vw" width="720" height="540" alt="" loading="lazy" decoding="async" />}
          <span>+</span>
        </span>
        <span className="category-card__name">{category.name}</span>
      </button>
    );
  };

  return (
    <>
      <div className={`carousel carousel--categories${isStatic ? ' carousel--static' : ''}${slides > 0 ? ` carousel--${direction}` : ''}`} aria-label="Categorías de trabajos">
        {!isStatic && (
          <button className="carousel__control carousel__control--previous" type="button" onClick={showPrevious} aria-label="Categoría anterior">
            <span aria-hidden="true">‹</span>
          </button>
        )}
        <div className="carousel__track">
          <div className={`carousel__strip${looped ? ' carousel__strip--looped' : ''}`} key={slides}>
          {visibleCategories.map((category, position) =>
            renderCategory(category, `${position}-${category.name}`, looped && (position === 0 || position === 4) ? -1 : undefined),
          )}
          </div>
        </div>
        {!isStatic && (
          <button className="carousel__control carousel__control--next" type="button" onClick={showNext} aria-label="Siguiente categoría">
            <span aria-hidden="true">›</span>
          </button>
        )}
      </div>
      <div className="category-list" aria-label="Categorías de trabajos">
        {categories.map((category) => renderCategory(category, category.name))}
      </div>

      {selectedCategory && typeof document !== 'undefined' && createPortal(
        <div className="category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" onClick={closeGalleryLayer}>
          <button className="item-dialog__nav item-dialog__nav--previous category-dialog__side" type="button" onClick={(event) => { event.stopPropagation(); moveCategory(-1); }} aria-label="Categoría anterior"><span aria-hidden="true">‹</span></button>
          <div className="category-dialog__content" ref={dialogContentRef} onScroll={() => swipeHint && setSwipeHint(false)} onClick={(event) => event.stopPropagation()}>
            <header className="category-dialog__header">
              <h3 id="category-dialog-title">{selectedCategory.name}</h3>
              <button className="category-dialog__close" type="button" onClick={closeGalleryLayer} aria-label="Cerrar galería">
                <span aria-hidden="true">×</span>
              </button>
              {categories.length > 1 && <p className="popup-swipe-hint">Desliza hacia los lados para cambiar de categoría</p>}
            </header>
            <div className="category-dialog__gallery" key={selectedCategory.name}>
              {selectedCategory.items.map((item, index) => (
                <button className="category-dialog__item" type="button" key={item.id} onClick={(event) => {
                  if (!openGalleryLayer({ category: selectedCategory.name, item: item.id })) return;
                  itemOpener.current = event.currentTarget;
                  setSelectedItem(item);
                }} aria-label={`Abrir ${item.title}`}>
                  <span className="category-dialog__placeholder" aria-hidden="true">
                    {item.src ? <GalleryImage src={item.src} lazy={index >= 6} position={galleryImagePositions[item.id]} /> : <span>+</span>}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {swipeHint && (
            <div className="category-dialog__swipe" aria-hidden="true">
              <span className="category-dialog__mouse"><em></em></span>
              <b>Desliza</b>
            </div>
          )}
          <button className="item-dialog__nav item-dialog__nav--next category-dialog__side" type="button" onClick={(event) => { event.stopPropagation(); moveCategory(1); }} aria-label="Categoría siguiente"><span aria-hidden="true">›</span></button>
        </div>,
        document.body,
      )}

      {selectedItem && selectedCategory && typeof document !== 'undefined' && createPortal(
        <div className="item-dialog" ref={itemDialogRef} role="dialog" aria-modal="true" aria-label={selectedItem.title} onClick={closeGalleryLayer}>
          <div className="item-dialog__content" onClick={(event) => event.stopPropagation()}>
            <div className="image-dialog__header">
              {selectedCategory.items.length > 1 && <p className="popup-swipe-hint">Desliza para cambiar de foto</p>}
              <button className="image-dialog__close" type="button" onClick={closeGalleryLayer} aria-label="Cerrar trabajo">
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <div className="item-dialog__stage">
              <button className="item-dialog__nav item-dialog__nav--previous" type="button" onClick={() => moveItem(-1)} aria-label="Trabajo anterior">
                <span aria-hidden="true">‹</span>
              </button>
              {selectedItem.src ? (
                <ZoomImage src={selectedItem.src} alt={selectedItem.title} onOutside={closeGalleryLayer} />
              ) : (
                <div className="portfolio-slot-dialog__preview" aria-hidden="true">
                  <span>+</span>
                </div>
              )}
              <button className="item-dialog__nav item-dialog__nav--next" type="button" onClick={() => moveItem(1)} aria-label="Trabajo siguiente">
                <span aria-hidden="true">›</span>
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
