import { jsPDF } from 'jspdf';
import {
  AffiliateSaleReport,
  DEFAULT_BANK_SETTINGS,
  InvoicePaymentMethod,
  OrderInvoiceData,
  PaymentBankSettings,
} from './communityTypes';

/**
 * Default bank coordinates fallback (Super Admin live settings override these at runtime).
 */
export const INVOICE_BANK_DETAILS: PaymentBankSettings = DEFAULT_BANK_SETTINGS;

export function formatKz(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `${safe.toLocaleString('pt-AO')} AOA`;
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch('/assets/aistudio/IMG_8017_c360fe63.jpeg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateInvoicePdf(
  invoice: OrderInvoiceData,
  overrideBankSettings?: PaymentBankSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  // Header brand bar
  doc.setFillColor(11, 20, 32);
  doc.rect(0, 0, pageWidth, 40, 'F');

  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', margin, 8, 24, 24);
    } catch {
      // Proceed cleanly without image if format cannot be embedded
    }
  }

  const brandX = logoDataUrl ? margin + 30 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AllvaTronics', brandX, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 210, 198);
  doc.text('AllvaTronics · Tech For Makers · Angola', brandX, 25);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.text('allvatronics@gmail.com  |  +244 946 644 558', brandX, 31);

  // Invoice badge on right
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    invoice.invoiceType === 'course' ? 'FATURA DE INSCRIÇÃO' : 'FATURA DE ENCOMENDA',
    pageWidth - margin,
    17,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(52, 211, 153);
  doc.text(`Nº ${invoice.invoiceNumber}`, pageWidth - margin, 24, { align: 'right' });
  const formattedDate = new Date(invoice.createdAt).toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.setTextColor(203, 213, 225);
  doc.text(`Data: ${formattedDate}`, pageWidth - margin, 30, { align: 'right' });

  // Customer info box
  let y = 50;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 28, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('DADOS DO CLIENTE', margin + 5, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Nome: ${invoice.customerName || '—'}`, margin + 5, y + 14);
  doc.text(`E-mail: ${invoice.customerEmail || '—'}`, margin + 5, y + 20);
  doc.text(`Telefone: ${invoice.customerPhone || '—'}`, pageWidth / 2, y + 14);
  doc.text(`Província: ${invoice.province || '—'}`, pageWidth / 2, y + 20);
  if (invoice.address || invoice.pickupPointLabel) {
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const addrText = invoice.pickupPointLabel
      ? `${invoice.address ? `${invoice.address} — ` : ''}${invoice.pickupPointLabel}`
      : String(invoice.address || '');
    doc.text(`Endereço / Ponto: ${addrText.slice(0, 95)}`, margin + 5, y + 25);
  } else if (invoice.trainerName) {
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Formador responsável: ${invoice.trainerName}`, margin + 5, y + 25);
  }

  // Items table header
  y += 38;
  doc.setFillColor(16, 185, 129);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('DESCRIÇÃO', margin + 4, y + 6);
  doc.text('QTD', margin + 108, y + 6, { align: 'right' });
  doc.text('PREÇO UNIT.', margin + 140, y + 6, { align: 'right' });
  doc.text('SUBTOTAL', margin + contentWidth - 4, y + 6, { align: 'right' });

  y += 9;
  doc.setTextColor(30, 41, 59);

  for (let i = 0; i < invoice.items.length; i++) {
    const item = invoice.items[i];
    const descLines = item.description
      ? doc.splitTextToSize(item.description, 94).slice(0, 2)
      : [];
    const nameLines = doc.splitTextToSize(item.name, 94);
    const rowHeight = Math.max(9, nameLines.length * 4.5 + descLines.length * 3.8 + 4);

    if (y + rowHeight > 225) {
      doc.addPage();
      y = 20;
    }

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, margin + 4, y + 5.5);

    if (descLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(descLines, margin + 4, y + 5.5 + nameLines.length * 4.2);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(String(item.quantity), margin + 108, y + 6, { align: 'right' });
    doc.text(formatKz(item.unitPriceKz), margin + 140, y + 6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatKz(item.lineTotalKz), margin + contentWidth - 4, y + 6, { align: 'right' });

    y += rowHeight;
  }

  // Totals block
  y += 6;
  if (y > 220) {
    doc.addPage();
    y = 20;
  }

  const totalsX = pageWidth - margin - 76;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', totalsX, y + 5);
  doc.text(formatKz(invoice.subtotalKz), pageWidth - margin - 4, y + 5, { align: 'right' });

  y += 7;
  if (invoice.invoiceType === 'store') {
    doc.text(`Transporte (${invoice.province}):`, totalsX, y + 5);
    doc.text(
      invoice.shippingKz === 0 ? 'GRÁTIS' : formatKz(invoice.shippingKz),
      pageWidth - margin - 4,
      y + 5,
      { align: 'right' }
    );
    y += 8;
  } else {
    y += 2;
  }

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(totalsX - 3, y, 79, 11, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTAL A PAGAR:', totalsX + 1, y + 7.2);
  doc.setTextColor(52, 211, 153);
  doc.text(formatKz(invoice.totalKz), pageWidth - margin - 4, y + 7.2, { align: 'right' });

  // STRICTLY the chosen bank coordinate ONLY (snapshot preserved for historical invoices)
  const bank =
    invoice.bankSnapshot ||
    overrideBankSettings?.[invoice.paymentMethod] ||
    INVOICE_BANK_DETAILS[invoice.paymentMethod] ||
    INVOICE_BANK_DETAILS.express;
  y += 20;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(margin, y, contentWidth, 34, 3, 3, 'FD');

  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('COORDENADA DE PAGAMENTO SELECIONADA', margin + 6, y + 8);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(bank.title, margin + 6, y + 15);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(4, 120, 87);
  doc.text(`${bank.numberLabel}: ${bank.numberValue}`, margin + 6, y + 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Titular: ${bank.holder}`, margin + 6, y + 29.5);

  // Instructions / Footer
  y += 42;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const noteText =
    invoice.invoiceType === 'course'
      ? 'Após efectuar o pagamento, o acesso ao curso pago (vídeos, exercícios e chamadas com o formador) será desbloqueado assim que o Super Admin ou Formador confirmar a liquidação desta fatura.'
      : 'Após efectuar o pagamento, envie o comprovativo com o número desta fatura via WhatsApp (+244 946 644 558) ou e-mail (allvatronics@gmail.com) para despacho rápido.';
  doc.text(doc.splitTextToSize(noteText, contentWidth), margin, y);

  if (invoice.notes) {
    y += 10;
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(doc.splitTextToSize(`Notas: ${invoice.notes}`, contentWidth), margin, y);
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 279, pageWidth - margin, 279);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('AllvaTronics · Tech For Makers · Angola', pageWidth / 2, 285, { align: 'center' });

  const safeFileName = `Fatura_AllvaTronics_${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  doc.save(safeFileName);
}

export async function generateAffiliateSalePdf(report: AffiliateSaleReport): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  // Header brand bar
  doc.setFillColor(11, 20, 32);
  doc.rect(0, 0, pageWidth, 40, 'F');

  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', margin, 8, 24, 24);
    } catch {
      // Proceed cleanly without image if format cannot be embedded
    }
  }

  const brandX = logoDataUrl ? margin + 30 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AllvaTronics', brandX, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 210, 198);
  doc.text('AllvaTronics · Tech For Makers · Angola', brandX, 25);
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(8.5);
  doc.text('Programa Oficial de Afiliados · Relatório de Venda', brandX, 31);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('FATURA DE VENDA · AFILIADO', pageWidth - margin, 17, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(52, 211, 153);
  doc.text(`Nº ${report.saleNumber}`, pageWidth - margin, 24, { align: 'right' });
  const formattedDate = new Date(report.createdAt).toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.setTextColor(203, 213, 225);
  doc.text(`Data: ${formattedDate}`, pageWidth - margin, 30, { align: 'right' });

  // Affiliate info box
  let y = 49;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 34, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('DADOS DO AFILIADO & REGISTO', margin + 5, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Afiliado: ${report.affiliateName || '—'}`, margin + 5, y + 13.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(4, 120, 87);
  doc.text(`Código: ${report.affiliateCode || '—'}`, pageWidth / 2, y + 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.text(`E-mail: ${report.affiliateEmail || '—'}`, margin + 5, y + 19.5);
  doc.text(`Telefone: ${report.affiliatePhone || '—'}`, pageWidth / 2, y + 19.5);
  doc.text(`Província: ${report.affiliateProvince || '—'}`, margin + 5, y + 25.5);
  doc.text(`Canal: ${report.affiliateChannel || '—'}`, pageWidth / 2, y + 25.5);

  if (report.buyerName || report.buyerPhone) {
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Comprador final: ${report.buyerName || 'Cliente direto'}${report.buyerPhone ? ` · Tel: ${report.buyerPhone}` : ''}`,
      margin + 5,
      y + 31
    );
  }

  // Items header
  y += 42;
  doc.setFillColor(16, 185, 129);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('COMPONENTE / REF.', margin + 3, y + 6);
  doc.text('QTD', margin + 92, y + 6, { align: 'right' });
  doc.text('PREÇO UNIT.', margin + 120, y + 6, { align: 'right' });
  doc.text('COM. %', margin + 142, y + 6, { align: 'right' });
  doc.text('SUBTOTAL', margin + contentWidth - 3, y + 6, { align: 'right' });

  y += 9;
  for (let i = 0; i < report.items.length; i++) {
    const item = report.items[i];
    const titleStr = item.skuRef ? `${item.productName} (${item.skuRef})` : item.productName;
    const nameLines = doc.splitTextToSize(titleStr, 78);
    const rowHeight = Math.max(9, nameLines.length * 4.4 + 4);

    if (y + rowHeight > 228) {
      doc.addPage();
      y = 20;
    }

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, rowHeight, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, margin + 3, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(String(item.quantity), margin + 92, y + 5.8, { align: 'right' });
    doc.text(formatKz(item.unitPriceKz), margin + 120, y + 5.8, { align: 'right' });
    doc.text(`${item.commissionPct}%`, margin + 142, y + 5.8, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatKz(item.lineTotalKz), margin + contentWidth - 3, y + 5.8, { align: 'right' });

    y += rowHeight;
  }

  // Totals block
  y += 8;
  if (y > 228) {
    doc.addPage();
    y = 20;
  }

  const totalsX = pageWidth - margin - 88;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Total de Unidades Vendidas:', totalsX, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(String(report.totalQuantity), pageWidth - margin - 3, y + 5, { align: 'right' });

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.text('Total Facturado em Loja:', totalsX, y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(formatKz(report.totalSaleKz), pageWidth - margin - 3, y + 5, { align: 'right' });

  y += 9;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(totalsX - 3, y, 91, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('COMISSÃO DO AFILIADO:', totalsX + 1, y + 7.8);
  doc.setTextColor(52, 211, 153);
  doc.text(formatKz(report.totalCommissionKz), pageWidth - margin - 3, y + 7.8, { align: 'right' });

  if (report.notes) {
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(doc.splitTextToSize(`Observações: ${report.notes}`, contentWidth), margin, y);
  }

  y += 18;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(margin, Math.min(y, 245), contentWidth, 18, 2, 2, 'FD');
  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    'STOCK ATUALIZADO AUTOMATICAMENTE · REGISTO ENVIADO AOS ADMINISTRADORES ALLVATRONICS',
    pageWidth / 2,
    Math.min(y, 245) + 10.5,
    { align: 'center' }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 279, pageWidth - margin, 279);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('AllvaTronics · Tech For Makers · Angola', pageWidth / 2, 285, { align: 'center' });

  const safeFileName = `Venda_Afiliado_${report.affiliateCode}_${report.saleNumber}.pdf`.replace(/[^a-zA-Z0-9_.-]/g, '_');
  doc.save(safeFileName);
}

