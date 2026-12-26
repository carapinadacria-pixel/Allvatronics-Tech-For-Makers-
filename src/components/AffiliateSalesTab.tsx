import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  FileDown,
  Loader2,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { StoreProduct, formatKZ } from '../data/storeCatalog';
import { AppLanguage } from '../store';
import {
  AffiliateSaleReport,
  DEFAULT_CATEGORY_COMMISSIONS,
} from '../lib/communityTypes';
import { getAuthHeaders, getCurrentUserIdentity } from '../lib/authClient';
import { generateAffiliateSalePdf } from '../lib/invoicePdf';
import { AffiliateSubmission } from './StoreAboutAndHelpTabs';

export function AffiliateSalesTab({
  language,
  products,
  affiliates,
  categoryCommissions,
  onSaleRecorded,
  onNotify,
}: {
  language: AppLanguage;
  products: StoreProduct[];
  affiliates: AffiliateSubmission[];
  categoryCommissions: Record<string, number>;
  onSaleRecorded: () => Promise<void> | void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const isEn = language === 'en';
  const me = getCurrentUserIdentity();
  const primaryAffiliate = affiliates[0] || null;

  const [search, setSearch] = useState('');
  const [selectedQtyByProd, setSelectedQtyByProd] = useState<Record<string, number>>({});
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [salesHistory, setSalesHistory] = useState<AffiliateSaleReport[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadMySales = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const headers = await getAuthHeaders();
      const qs = new URLSearchParams({ userId: me.userId });
      const res = await fetch(`/api/affiliates/sales?${qs.toString()}`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      setSalesHistory(Array.isArray(data.sales) ? data.sales : []);
    } catch {
      // Quiet fallback
    } finally {
      setLoadingHistory(false);
    }
  }, [me.userId]);

  useEffect(() => {
    loadMySales();
  }, [loadMySales]);

  const getCommissionPct = useCallback(
    (p: StoreProduct): number => {
      if (typeof p.affiliateCommissionPct === 'number') return p.affiliateCommissionPct;
      if (typeof categoryCommissions[p.category] === 'number') return categoryCommissions[p.category];
      return DEFAULT_CATEGORY_COMMISSIONS[p.category] ?? 5;
    },
    [categoryCommissions]
  );

  const getAvailableStock = (p: StoreProduct): number => {
    if (p.inStock === false) return 0;
    return typeof p.stockCount === 'number' ? Math.max(0, p.stockCount) : 100;
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.namePt.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        (p.skuRef || '').toLowerCase().includes(q) ||
        p.categoryLabelPt.toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  const selectedLines = useMemo(() => {
    const lines: Array<{
      product: StoreProduct;
      quantity: number;
      lineTotalKz: number;
      commissionPct: number;
      commissionKz: number;
    }> = [];
    for (const [productId, qty] of Object.entries(selectedQtyByProd)) {
      if (!qty || qty <= 0) continue;
      const product = products.find((p) => p.id === productId);
      if (!product) continue;
      const pct = getCommissionPct(product);
      const lineTotalKz = product.priceKz * qty;
      lines.push({
        product,
        quantity: qty,
        lineTotalKz,
        commissionPct: pct,
        commissionKz: Math.round((lineTotalKz * pct) / 100),
      });
    }
    return lines;
  }, [selectedQtyByProd, products, getCommissionPct]);

  const totalUnits = selectedLines.reduce((sum, l) => sum + l.quantity, 0);
  const totalSaleKz = selectedLines.reduce((sum, l) => sum + l.lineTotalKz, 0);
  const totalCommissionKz = selectedLines.reduce((sum, l) => sum + l.commissionKz, 0);

  const totalHistoricalCommission = useMemo(
    () => salesHistory.reduce((sum, s) => sum + (Number(s.totalCommissionKz) || 0), 0),
    [salesHistory]
  );

  const setProductQty = (product: StoreProduct, nextQty: number) => {
    const maxStock = getAvailableStock(product);
    const clamped = Math.max(0, Math.min(maxStock, Math.round(nextQty)));
    setSelectedQtyByProd((prev) => {
      if (clamped <= 0) {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      }
      return { ...prev, [product.id]: clamped };
    });
  };

  const handleCopyCode = async () => {
    if (!primaryAffiliate?.affiliateCode) return;
    try {
      await navigator.clipboard.writeText(primaryAffiliate.affiliateCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify(primaryAffiliate.affiliateCode, 'info');
    }
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || selectedLines.length === 0) return;
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/affiliates/sales', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: me.userId,
          items: selectedLines.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
          })),
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.sale) {
        throw new Error(data.error || 'Erro ao registar venda de afiliado.');
      }
      setSelectedQtyByProd({});
      setBuyerName('');
      setBuyerPhone('');
      setNotes('');
      await generateAffiliateSalePdf(data.sale);
      await onSaleRecorded();
      await loadMySales();
      onNotify(
        isEn
          ? `Sale ${data.sale.saleNumber} registered! Stock updated & PDF downloaded.`
          : `Venda ${data.sale.saleNumber} registada! Stock atualizado e fatura PDF gerada.`,
        'success'
      );
    } catch (err: any) {
      onNotify(err?.message || 'Falha ao registar venda.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!primaryAffiliate) {
    return (
      <div className="rounded-2xl bg-[#16161a] border border-[#2d2d33] p-10 text-center space-y-3">
        <Award className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">
          {isEn ? 'Affiliate Registration Required' : 'Inscrição de Afiliado Necessária'}
        </h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {isEn
            ? 'Join the AllvaTronics Affiliate Program under Help & Partners first to unlock affiliate sales registration.'
            : 'Inscreva-se primeiro no Programa de Afiliados em Ajuda & Parcerias para desbloquear o registo de vendas.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header & Affiliate Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#2d2d33] pb-6">
        <div>
          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl sm:text-3xl font-bold text-white"
          >
            {isEn ? 'Affiliate Sales Registration' : 'Registo de Vendas · Afiliado'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            {isEn
              ? 'Select components sold, deduct store stock automatically, calculate your commission, and emit an official PDF invoice.'
              : 'Registe componentes e quantidades vendidas com desconto automático de stock, cálculo de comissão e fatura em PDF.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-[#16161a] border border-emerald-500/40 flex items-center gap-3">
            <div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                {isEn ? 'Affiliate Code' : 'Código de Afiliado'}
              </div>
              <div className="font-mono text-sm font-bold text-emerald-400">
                {primaryAffiliate.affiliateCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="p-1.5 rounded-lg bg-[#0f0f13] border border-[#2d2d36] text-slate-300 hover:text-white cursor-pointer"
              title={isEn ? 'Copy code' : 'Copiar código'}
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="px-4 py-2.5 rounded-xl bg-[#16161a] border border-[#2d2d33]">
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">
              {isEn ? 'Sales & Commission' : 'Vendas & Comissão'}
            </div>
            <div className="font-mono tabular-nums text-sm font-bold text-white">
              {salesHistory.length} · <span className="text-emerald-400">{formatKZ(totalHistoricalCommission)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Component Selector (left) + Sale Summary & PDF Generator (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Component Picker */}
        <div className="lg:col-span-7 bg-[#16161a] border border-[#2d2d33] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Store Components & Commission Rates' : 'Componentes em Stock & Comissões'}</span>
            </h2>
            <div className="relative min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isEn ? 'Search component or ref...' : 'Pesquisar componente ou ref...'}
                className="w-full bg-[#0f0f13] border border-[#2d2d36] focus:border-emerald-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto custom-scrollbar pr-1">
            {filteredProducts.map((product) => {
              const available = getAvailableStock(product);
              const qty = selectedQtyByProd[product.id] || 0;
              const pct = getCommissionPct(product);
              const outOfStock = available <= 0;

              return (
                <div
                  key={product.id}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    qty > 0
                      ? 'bg-emerald-950/20 border-emerald-500/45'
                      : 'bg-[#0f0f13] border-[#25252e]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-white truncate">
                        {isEn ? product.nameEn : product.namePt}
                      </span>
                      {product.skuRef && (
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {product.skuRef}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono tabular-nums">
                      <span className="text-emerald-400 font-semibold">{formatKZ(product.priceKz)}</span>
                      <span>·</span>
                      <span className={outOfStock ? 'text-rose-400' : 'text-slate-300'}>
                        {outOfStock
                          ? isEn
                            ? 'Out of stock'
                            : 'Esgotado'
                          : isEn
                            ? `Stock: ${available}`
                            : `Stock: ${available}`}
                      </span>
                      <span>·</span>
                      <span className="text-indigo-300 font-semibold">
                        {isEn ? `Commission: ${pct}%` : `Comissão: ${pct}%`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {qty > 0 ? (
                      <div className="inline-flex items-center bg-[#16161c] border border-[#2d2d36] rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => setProductQty(product, qty - 1)}
                          className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={available}
                          value={qty}
                          onChange={(e) => setProductQty(product, Number(e.target.value) || 0)}
                          className="w-12 text-center bg-transparent text-xs font-mono font-bold text-white outline-none"
                        />
                        <button
                          type="button"
                          disabled={qty >= available}
                          onClick={() => setProductQty(product, qty + 1)}
                          className="p-1.5 text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => setProductQty(product, 1)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/40 text-emerald-300 hover:text-white disabled:opacity-35 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Add' : 'Selecionar'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Current Sale Form & Checkout */}
        <form
          onSubmit={handleSubmitSale}
          className="lg:col-span-5 bg-[#16161a] border border-[#2d2d33] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#25252e] pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Sale Summary & PDF Invoice' : 'Resumo da Venda & Fatura PDF'}</span>
            </h2>
            {selectedLines.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedQtyByProd({})}
                className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                {isEn ? 'Clear' : 'Limpar'}
              </button>
            )}
          </div>

          {selectedLines.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0f0f13] border border-[#24242c] text-center text-xs text-slate-400">
              {isEn
                ? 'Select one or more components on the left and enter quantities sold.'
                : 'Selecione os componentes vendidos ao lado e defina as quantidades.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
              {selectedLines.map((line) => (
                <div
                  key={line.product.id}
                  className="p-2.5 rounded-xl bg-[#0f0f13] border border-[#25252e] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {line.quantity}× {isEn ? line.product.nameEn : line.product.namePt}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {formatKZ(line.lineTotalKz)} · Com. ({line.commissionPct}%):{' '}
                      <span className="text-emerald-400">{formatKZ(line.commissionKz)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductQty(line.product, 0)}
                    className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <input
              type="text"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder={isEn ? 'Buyer name (optional)' : 'Nome do comprador (opcional)'}
              className="bg-[#0f0f13] border border-[#2d2d36] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
            />
            <input
              type="tel"
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              placeholder={isEn ? 'Buyer phone (optional)' : 'Telefone do comprador'}
              className="bg-[#0f0f13] border border-[#2d2d36] rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-emerald-500"
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isEn ? 'Delivery or sale notes (optional)' : 'Observações da venda (opcional)'}
            className="w-full bg-[#0f0f13] border border-[#2d2d36] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 resize-none"
          />

          <div className="p-3.5 rounded-xl bg-[#0f0f13] border border-[#24242c] space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>{isEn ? 'Total Units' : 'Total de Unidades'}</span>
              <span className="font-mono tabular-nums text-white font-semibold">{totalUnits}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>{isEn ? 'Total Sale Value' : 'Total da Venda'}</span>
              <span className="font-mono tabular-nums text-white font-bold">{formatKZ(totalSaleKz)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#24242c]">
              <span className="text-emerald-300 font-semibold">
                {isEn ? 'Your Affiliate Commission' : 'Comissão Calculada'}
              </span>
              <span className="font-mono tabular-nums text-emerald-400 font-bold text-sm">
                {formatKZ(totalCommissionKz)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || selectedLines.length === 0}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            <span>
              {submitting
                ? isEn
                  ? 'Registering & Updating Stock...'
                  : 'A registar & descontar stock...'
                : isEn
                  ? 'Complete Sale & Download PDF'
                  : 'Concluir Venda & Gerar PDF'}
            </span>
          </button>
        </form>
      </div>

      {/* Affiliate Past Sales History */}
      <div className="bg-[#16161a] border border-[#2d2d33] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-emerald-400" />
            <span>{isEn ? 'Your Registered Affiliate Sales' : 'Histórico de Vendas Registadas'}</span>
          </h2>
          <span className="text-xs font-mono text-slate-400">{salesHistory.length}</span>
        </div>

        {loadingHistory ? (
          <div className="py-6 text-center text-xs text-slate-400">A carregar histórico...</div>
        ) : salesHistory.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            {isEn
              ? 'No affiliate sales submitted yet.'
              : 'Ainda não registou vendas de afiliado.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {salesHistory.map((sale) => (
              <div
                key={sale.id}
                className="p-4 rounded-xl bg-[#0f0f13] border border-[#25252e] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-white">{sale.saleNumber}</span>
                  <span className="text-slate-400 font-mono">
                    {new Date(sale.createdAt).toLocaleDateString('pt-PT')}
                  </span>
                </div>
                <div className="text-slate-300">
                  {sale.items.map((it) => `${it.quantity}× ${it.productName}`).join(', ')}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#20202a]">
                  <div className="font-mono tabular-nums">
                    <span className="text-slate-400">Total: </span>
                    <span className="text-white font-semibold">{formatKZ(sale.totalSaleKz)}</span>
                    <span className="text-emerald-400 font-bold ml-2">
                      (+{formatKZ(sale.totalCommissionKz)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateAffiliateSalePdf(sale)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
