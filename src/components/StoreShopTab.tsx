import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  ProductVisualKind,
  StoreCategory,
  StoreProduct,
  formatKZ,
} from '../data/storeCatalog';
import { AppLanguage } from '../store';

function ProductFallbackArtwork({ kind }: { kind: ProductVisualKind }) {
  return (
    <div className="w-full h-full bg-gradient-to-br from-[#13151e] via-[#0f171c] to-[#161426] flex items-center justify-center p-8">
      <svg viewBox="0 0 180 180" className="w-36 h-36" fill="none">
        <rect x="20" y="20" width="140" height="140" rx="18" fill="#11131b" stroke="#2d2d3b" strokeWidth="2" />
        {(kind === 'resistor' || kind === 'potentiometer') && (
          <>
            <line x1="28" y1="90" x2="54" y2="90" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
            <line x1="126" y1="90" x2="152" y2="90" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
            <rect x="54" y="72" width="72" height="36" rx="10" fill="#d9a870" stroke="#10b981" strokeWidth="2" />
            <rect x="66" y="72" width="8" height="36" fill="#dc2626" />
            <rect x="82" y="72" width="8" height="36" fill="#7c3aed" />
            <rect x="98" y="72" width="8" height="36" fill="#f59e0b" />
            <rect x="112" y="72" width="6" height="36" fill="#eab308" />
          </>
        )}
        {kind === 'capacitor' && (
          <>
            <rect x="62" y="42" width="56" height="72" rx="10" fill="#1d2b44" stroke="#38bdf8" strokeWidth="2.4" />
            <rect x="62" y="42" width="56" height="14" rx="5" fill="#94a3b8" fillOpacity="0.45" />
            <line x1="76" y1="114" x2="76" y2="144" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="104" y1="114" x2="104" y2="138" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
          </>
        )}
        {(kind === 'led' || kind === 'diode') && (
          <>
            <path d="M68 95 A22 22 0 0 1 112 95 L112 110 L68 110 Z" fill="#10b981" fillOpacity="0.35" stroke="#10b981" strokeWidth="2.4" />
            <rect x="63" y="106" width="54" height="8" rx="3" fill="#2dd4bf" />
            <line x1="80" y1="114" x2="80" y2="146" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            <line x1="100" y1="114" x2="100" y2="138" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {kind === 'display' && (
          <>
            <rect x="44" y="42" width="92" height="96" rx="10" fill="#0d1821" stroke="#6366f1" strokeWidth="2.2" />
            <path d="M68 58 H112 M112 62 V88 M68 90 H112 M68 94 V120 M68 122 H112" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
        {(kind === 'ic' || kind === 'transistor') && (
          <>
            <rect x="54" y="54" width="72" height="72" rx="8" fill="#1e222e" stroke="#6366f1" strokeWidth="2.2" />
            <circle cx="68" cy="68" r="4" fill="#94a3b8" />
            {[64, 82, 100, 116].map((y) => (
              <g key={y}>
                <rect x="40" y={y - 3} width="14" height="6" rx="2" fill="#cbd5e1" />
                <rect x="126" y={y - 3} width="14" height="6" rx="2" fill="#cbd5e1" />
              </g>
            ))}
          </>
        )}
        {(kind === 'mcu' || kind === 'breadboard' || kind === 'kit') && (
          <>
            <rect x="38" y="48" width="104" height="84" rx="10" fill="#0d2b2b" stroke="#10b981" strokeWidth="2.4" />
            <rect x="70" y="72" width="40" height="40" rx="4" fill="#171923" stroke="#6366f1" strokeWidth="2" />
            {[50, 64, 78, 92, 106, 120, 130].map((x) => (
              <g key={x}>
                <circle cx={x} cy="56" r="2.2" fill="#fbbf24" />
                <circle cx={x} cy="124" r="2.2" fill="#fbbf24" />
              </g>
            ))}
          </>
        )}
        {(kind === 'sensor' || kind === 'gas' || kind === 'relay' || kind === 'buzzer' || kind === 'button') && (
          <>
            <rect x="46" y="46" width="88" height="70" rx="10" fill="#141e2e" stroke="#2dd4bf" strokeWidth="2.2" />
            <circle cx="72" cy="81" r="14" fill="#1b263b" stroke="#94a3b8" strokeWidth="2.2" />
            <circle cx="108" cy="81" r="14" fill="#1b263b" stroke="#94a3b8" strokeWidth="2.2" />
            {[72, 84, 96, 108].map((x) => (
              <line key={x} x1={x} y1="116" x2={x} y2="142" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            ))}
          </>
        )}
        {(kind === 'servo' || kind === 'cable') && (
          <>
            <rect x="46" y="64" width="88" height="60" rx="8" fill="#1a1c2b" stroke="#6366f1" strokeWidth="2.4" />
            <circle cx="90" cy="64" r="18" fill="#131622" stroke="#10b981" strokeWidth="2.4" />
            <rect x="64" y="56" width="52" height="12" rx="6" fill="#2dd4bf" fillOpacity="0.25" stroke="#2dd4bf" strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  );
}

function ProductSquareMedia({ product, isEn }: { product: StoreProduct; isEn: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!product.imageUrl || imgFailed) {
    return <ProductFallbackArtwork kind={product.fallbackVisual} />;
  }

  return (
    <img
      src={product.imageUrl}
      alt={isEn ? product.nameEn : product.namePt}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function StoreShopTab({
  language,
  products,
  savedIds,
  onToggleSave,
  onAddToCart,
  onOpenCart,
  cartCount,
}: {
  language: AppLanguage;
  products: StoreProduct[];
  savedIds: string[];
  onToggleSave: (productId: string) => void;
  onAddToCart: (
    product: StoreProduct,
    qty: number,
    variantLabel?: string,
    overridePriceKz?: number,
    triggerRect?: DOMRect
  ) => void;
  onOpenCart: () => void;
  cartCount: number;
}) {
  const isEn = language === 'en';
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<StoreCategory>('all');
  const [sortBy, setSortBy] = useState<'catalog' | 'price_asc' | 'price_desc'>('catalog');
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, number>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const getEffectiveVariant = (p: StoreProduct) => {
    if (!p.variants || p.variants.length === 0) return { label: undefined, priceKz: p.priceKz };
    const idx = selectedVariantByProduct[p.id] ?? 0;
    const v = p.variants[idx] || p.variants[0];
    return {
      label: v.label,
      priceKz: v.priceKz ?? p.priceKz,
    };
  };

  const isOutOfStock = (p: StoreProduct) =>
    p.inStock === false || (typeof p.stockCount === 'number' && p.stockCount <= 0);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.namePt.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.shortCaptionPt.toLowerCase().includes(q) ||
        p.shortCaptionEn.toLowerCase().includes(q) ||
        p.specs.some((s) => s.toLowerCase().includes(q)) ||
        (p.variants?.some((v) => v.label.toLowerCase().includes(q)) ?? false)
      );
    });

    if (sortBy === 'catalog') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceKz - b.priceKz;
      return b.priceKz - a.priceKz;
    });
  }, [products, search, category, sortBy]);

  const handleQuickAdd = (product: StoreProduct, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isOutOfStock(product)) return;
    const { label, priceKz } = getEffectiveVariant(product);
    const rect = e?.currentTarget.getBoundingClientRect();
    onAddToCart(product, 1, label, priceKz, rect);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1050);
  };

  const categories: { id: StoreCategory; labelPt: string; labelEn: string }[] = [
    { id: 'all', labelPt: `Todos (${products.length})`, labelEn: `All (${products.length})` },
    { id: 'resistives', labelPt: 'Resistivos & Opto', labelEn: 'Resistives & Opto' },
    { id: 'capacitors', labelPt: 'Capacitores', labelEn: 'Capacitors' },
    { id: 'leds_displays', labelPt: 'LEDs & Displays', labelEn: 'LEDs & Displays' },
    { id: 'semiconductors_ics', labelPt: 'Semicondutores & CIs', labelEn: 'Semiconductors & ICs' },
    { id: 'mcu_sensors', labelPt: 'Microcontroladores & Sensores', labelEn: 'MCUs & Sensors' },
    { id: 'boards_cables_kits', labelPt: 'Placas, Cabos & Kits', labelEn: 'Boards, Cables & Kits' },
  ];

  return (
    <div className="space-y-8 pb-16">
      {/* Store Header + Search + Cart Shortcut */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#2d2d33] pb-6">
        <div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
          >
            {isEn ? 'AllvaTronics Store' : 'Loja AllvaTronics'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {isEn ? 'Product catalog' : 'Catálogo de produtos'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial min-w-[230px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEn ? 'Search Arduino, CI 555, resistor...' : 'Pesquisar Arduino, CI 555, resistor...'}
              className="w-full bg-[#16161a] border border-[#2d2d33] focus:border-emerald-500 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <select
            aria-label={isEn ? 'Sort products' : 'Ordenar produtos'}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-[#16161a] border border-[#2d2d33] focus:border-indigo-500 rounded-xl px-3 py-2 text-sm text-slate-200 outline-none cursor-pointer"
          >
            <option value="catalog">{isEn ? 'Official Catalog Order' : 'Ordem do Catálogo'}</option>
            <option value="price_asc">{isEn ? 'Lowest Price (AOA)' : 'Menor Preço'}</option>
            <option value="price_desc">{isEn ? 'Highest Price (AOA)' : 'Maior Preço'}</option>
          </select>

          <button
            type="button"
            onClick={onOpenCart}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{isEn ? 'Cart' : 'Carrinho'}</span>
            <span className="font-mono tabular-nums text-xs bg-black/25 px-1.5 py-0.5 rounded">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat.id
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-white shadow-sm'
                : 'bg-[#16161a] border border-[#2d2d33] text-slate-400 hover:text-white'
            }`}
          >
            {isEn ? cat.labelEn : cat.labelPt}
          </button>
        ))}
      </div>

      {/* Clean Product Catalog Grid (ONLY Bookmark/Save, Details, Buy) */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#2d2d33] bg-[#16161a] p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-200">
            {products.length === 0
              ? isEn
                ? 'No products published yet.'
                : 'Ainda não existem produtos publicados na loja.'
              : isEn
                ? 'No catalog items matched your search.'
                : 'Nenhum componente encontrado para essa pesquisa.'}
          </p>
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('all');
              }}
              className="mt-3 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              {isEn ? 'Reset filters' : 'Limpar filtros'}
            </button>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const isSaved = savedIds.includes(product.id);
            const justAdded = justAddedId === product.id;
            const outOfStock = isOutOfStock(product);
            const { priceKz } = getEffectiveVariant(product);
            const selectedVarIdx = selectedVariantByProduct[product.id] ?? 0;

            return (
              <article
                key={product.id}
                className="group rounded-2xl bg-[#16161a] border border-[#2d2d33] hover:border-emerald-500/40 transition-all overflow-hidden flex flex-col"
              >
                {/* Header */}
                <div className="px-4 py-3 flex items-center justify-between border-b border-[#24242c]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 bg-[#0a2f35]">
                      <img
                        src="/assets/aistudio/IMG_8017_c360fe63.jpeg"
                        alt="AllvaTronics"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        AllvaTronics · {isEn ? product.categoryLabelEn : product.categoryLabelPt}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {outOfStock
                          ? isEn
                            ? 'Out of stock'
                            : 'Esgotado'
                          : typeof product.stockCount === 'number'
                            ? isEn
                              ? `In stock: ${product.stockCount}`
                              : `Disponível: ${product.stockCount}`
                            : product.isCustom
                              ? isEn
                                ? 'New release'
                                : 'Novidade'
                              : isEn
                                ? `Catalog Page ${product.catalogPage}`
                                : `Catálogo Pág. ${product.catalogPage}`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-emerald-400 whitespace-nowrap shrink-0">
                    {formatKZ(priceKz)}
                  </span>
                </div>

                {/* 1:1 Square Product Image (opens Details modal) */}
                <button
                  type="button"
                  onClick={() => setSelectedProduct(product)}
                  className="relative aspect-square w-full bg-[#0f0f13] overflow-hidden block cursor-pointer"
                >
                  <ProductSquareMedia product={product} isEn={isEn} />
                  {outOfStock && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                      <span className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold">
                        {isEn ? 'Out of Stock' : 'Esgotado'}
                      </span>
                    </div>
                  )}
                </button>

                {/* Streamlined Card Action Bar: Save Favorite, Details, Buy */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#24242c]">
                      <div className="flex items-center gap-3">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 1.2 }}
                          onClick={() => onToggleSave(product.id)}
                          aria-pressed={isSaved}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                            isSaved
                              ? 'text-indigo-300'
                              : 'text-slate-400 hover:text-indigo-300'
                          }`}
                          title={isEn ? 'Save favorite' : 'Guardar favorito'}
                        >
                          <Bookmark
                            className={`w-4 h-4 transition-colors ${
                              isSaved ? 'fill-indigo-400 text-indigo-400' : ''
                            }`}
                          />
                          <span>{isSaved ? (isEn ? 'Saved' : 'Guardado') : isEn ? 'Save' : 'Guardar'}</span>
                        </motion.button>

                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                        >
                          {isEn ? 'Details' : 'Detalhes'}
                        </button>
                      </div>

                      <motion.button
                        type="button"
                        disabled={outOfStock}
                        whileTap={{ scale: outOfStock ? 1 : 0.94 }}
                        onClick={(e) => handleQuickAdd(product, e)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          outOfStock
                            ? 'bg-[#22222b] text-slate-500 cursor-not-allowed'
                            : justAdded
                              ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 cursor-pointer'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer'
                        }`}
                      >
                        {outOfStock ? (
                          <span>{isEn ? 'Unavailable' : 'Indisponível'}</span>
                        ) : justAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Added' : 'Adicionado'}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Buy' : 'Comprar'}</span>
                          </>
                        )}
                      </motion.button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="mt-3 text-left text-base font-semibold text-white hover:text-emerald-300 transition-colors block w-full cursor-pointer"
                    >
                      {isEn ? product.nameEn : product.namePt}
                    </button>

                    <p className="mt-1 text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2">
                      {isEn ? product.shortCaptionEn : product.shortCaptionPt}
                    </p>

                    {product.variants && product.variants.length > 0 && (
                      <div className="mt-2.5">
                        <select
                          aria-label={isEn ? 'Select reference' : 'Selecionar referência'}
                          value={selectedVarIdx}
                          onChange={(e) =>
                            setSelectedVariantByProduct((prev) => ({
                              ...prev,
                              [product.id]: Number(e.target.value),
                            }))
                          }
                          className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono outline-none cursor-pointer"
                        >
                          {product.variants.map((v, idx) => (
                            <option key={v.label} value={idx}>
                              {v.label}
                              {v.priceKz !== undefined ? ` — ${formatKZ(v.priceKz)}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-400 truncate pt-1">
                    {product.specs.join(' · ')}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Product Detail & Purchase Modal (no likes or comments) */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-[#16161a] border border-[#2d2d33] rounded-2xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-square bg-[#0f0f13] relative">
              <ProductSquareMedia product={selectedProduct} isEn={isEn} />
            </div>

            <div className="p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-emerald-400 font-medium">
                      {isEn ? selectedProduct.categoryLabelEn : selectedProduct.categoryLabelPt}
                      {!selectedProduct.isCustom && ` · Pág. ${selectedProduct.catalogPage}`}
                    </div>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {isEn ? selectedProduct.nameEn : selectedProduct.namePt}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#24242c] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-baseline gap-3">
                  <span className="text-xl font-mono tabular-nums font-bold text-emerald-400">
                    {formatKZ(getEffectiveVariant(selectedProduct).priceKz)}
                  </span>
                  {typeof selectedProduct.stockCount === 'number' && (
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      {isOutOfStock(selectedProduct)
                        ? isEn
                          ? 'Out of stock'
                          : 'Esgotado'
                        : isEn
                          ? `${selectedProduct.stockCount} available`
                          : `${selectedProduct.stockCount} disponíveis`}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {isEn ? selectedProduct.shortCaptionEn : selectedProduct.shortCaptionPt}
                </p>

                {selectedProduct.variants && selectedProduct.variants.length > 0 && (
                  <div className="mt-4">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      {isEn ? 'Reference / Option' : 'Referência / Opção'}
                    </label>
                    <select
                      value={selectedVariantByProduct[selectedProduct.id] ?? 0}
                      onChange={(e) =>
                        setSelectedVariantByProduct((prev) => ({
                          ...prev,
                          [selectedProduct.id]: Number(e.target.value),
                        }))
                      }
                      className="w-full bg-[#0f0f13] border border-[#2d2d33] focus:border-emerald-500 rounded-lg px-3 py-2 text-xs text-slate-100 font-mono outline-none"
                    >
                      {selectedProduct.variants.map((v, idx) => (
                        <option key={v.label} value={idx}>
                          {v.label}
                          {v.priceKz !== undefined ? ` — ${formatKZ(v.priceKz)}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <ul className="mt-4 space-y-1.5 border-t border-[#24242c] pt-3">
                  {selectedProduct.specs.map((spec) => (
                    <li key={spec} className="text-xs text-slate-300 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 pt-3 border-t border-[#24242c]">
                  <button
                    type="button"
                    onClick={() => onToggleSave(selectedProduct.id)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      savedIds.includes(selectedProduct.id)
                        ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-300'
                        : 'border-[#2d2d33] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        savedIds.includes(selectedProduct.id) ? 'fill-indigo-400 text-indigo-400' : ''
                      }`}
                    />
                    <span>
                      {savedIds.includes(selectedProduct.id)
                        ? isEn
                          ? 'Saved to Favorites'
                          : 'Guardado nos Favoritos'
                        : isEn
                          ? 'Save Favorite'
                          : 'Guardar Favorito'}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isOutOfStock(selectedProduct)}
                onClick={(e) => {
                  if (isOutOfStock(selectedProduct)) return;
                  const v = getEffectiveVariant(selectedProduct);
                  onAddToCart(selectedProduct, 1, v.label, v.priceKz, e.currentTarget.getBoundingClientRect());
                  setSelectedProduct(null);
                  onOpenCart();
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-semibold transition-all cursor-pointer"
              >
                {isOutOfStock(selectedProduct)
                  ? isEn
                    ? 'Out of Stock'
                    : 'Produto Esgotado'
                  : `${isEn ? 'Buy Now' : 'Comprar Agora'} · ${formatKZ(
                      getEffectiveVariant(selectedProduct).priceKz
                    )}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
