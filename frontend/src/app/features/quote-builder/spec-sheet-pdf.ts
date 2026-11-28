export interface SpecSheetPdfData {
  materialName: string;
  materialCode: string;
  processName: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  quantity: number;
  unitPriceText: string;
  subtotalText: string;
  discountText: string | null;
  vatText: string | null;
  totalText: string;
  depositText: string;
  leadTimeDays: number;
  formulaMode: string;
  customerNote: string;
  cadFileName: string | null;
  artworkDataUrl: string | null;
  previewText: string;
}

/**
 * Renders an A4 Vietnamese technical spec sheet on a high-DPI canvas and wraps it
 * as a valid PDF 1.4 file (DCTDecode) with zero external dependencies.
 */
export async function downloadSpecSheetPdf(data: SpecSheetPdfData): Promise<void> {
  const pageW = 1240;
  const pageH = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = pageW;
  canvas.height = pageH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D unavailable');
  }

  // White A4 background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pageW, pageH);

  // Header band
  ctx.fillStyle = '#187115';
  ctx.fillRect(0, 0, pageW, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Be Vietnam Pro", sans-serif';
  ctx.fillText('KĨ NGHỆ NVX - SÀI GÒN', 60, 58);
  ctx.font = '500 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('BẢN VẼ KỸ THUẬT & DỰ TOÁN GIA CÔNG TEM NHÃN', 60, 98);
  ctx.textAlign = 'right';
  ctx.font = '500 18px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Hotline/Zalo: 098 98 20 101', pageW - 60, 58);
  ctx.fillText(`Ngày lập: ${new Date().toLocaleDateString('vi-VN')}`, pageW - 60, 92);
  ctx.textAlign = 'left';

  // Technical drawing box
  const drawBoxX = 60;
  const drawBoxY = 170;
  const drawBoxW = pageW - 120;
  const drawBoxH = 440;
  ctx.fillStyle = '#f7f9f7';
  ctx.fillRect(drawBoxX, drawBoxY, drawBoxW, drawBoxH);
  ctx.strokeStyle = '#dce5dc';
  ctx.lineWidth = 2;
  ctx.strokeRect(drawBoxX, drawBoxY, drawBoxW, drawBoxH);

  ctx.fillStyle = '#1a241a';
  ctx.font = 'bold 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('HÌNH CHIẾU KỸ THUẬT (TỶ LỆ TƯƠNG ĐỐI)', drawBoxX + 24, drawBoxY + 38);

  const maxPlateW = drawBoxW - 220;
  const maxPlateH = drawBoxH - 130;
  const ratio = Math.min(maxPlateW / Math.max(1, data.widthMm), maxPlateH / Math.max(1, data.heightMm));
  const plateW = Math.max(80, data.widthMm * ratio);
  const plateH = Math.max(50, data.heightMm * ratio);
  const px = drawBoxX + (drawBoxW - plateW) / 2;
  const py = drawBoxY + 65 + (maxPlateH - plateH) / 2;

  ctx.fillStyle = '#dfe6ed';
  ctx.fillRect(px, py, plateW, plateH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, plateW, plateH);

  if (data.artworkDataUrl) {
    await drawImageCentered(ctx, data.artworkDataUrl, px + 14, py + 14, plateW - 28, plateH - 28);
  } else if (data.previewText) {
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    const firstLine = data.previewText.split('\n')[0]?.trim() || '';
    ctx.fillText(firstLine, px + plateW / 2, py + plateH / 2 + 8, Math.max(40, plateW - 24));
    ctx.textAlign = 'left';
  }

  // Dimension callouts
  ctx.fillStyle = '#187115';
  ctx.font = 'bold 20px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Chiều dài: ${data.widthMm} mm`, px + plateW / 2, py + plateH + 34);
  ctx.textAlign = 'left';
  ctx.fillText(`Rộng: ${data.heightMm} mm`, px + plateW + 18, py + plateH / 2);
  ctx.fillText(`Dày: ${data.thicknessMm} mm`, px + plateW + 18, py + plateH / 2 + 30);

  // Two-column spec & price breakdown
  const colY = 650;
  const colW = (pageW - 150) / 2;

  drawSectionBox(ctx, 60, colY, colW, 520, 'THÔNG SỐ GIA CÔNG', [
    ['Vật liệu', `${data.materialName} (${data.materialCode})`],
    ['Công nghệ', data.processName],
    ['Kích thước', `${data.widthMm} × ${data.heightMm} × ${data.thicknessMm} mm`],
    ['Số lượng', `${data.quantity} tem`],
    ['Chế độ tính', data.formulaMode],
    ['Thời gian dự kiến', `~${data.leadTimeDays} ngày`],
    ['File đính kèm', data.cadFileName || '(Chưa đính kèm)'],
  ]);

  const priceRows: Array<[string, string]> = [
    ['Đơn giá / tem', data.unitPriceText],
    [`Tạm tính (${data.quantity} tem)`, data.subtotalText],
  ];
  if (data.discountText) {
    priceRows.push(['Chiết khấu số lượng lớn', `-${data.discountText}`]);
  }
  if (data.vatText) {
    priceRows.push(['Thuế GTGT (VAT 10%)', data.vatText]);
  }
  priceRows.push(['TỔNG CỘNG DỰ TOÁN', data.totalText]);
  priceRows.push(['ĐẶT CỌC SẢN XUẤT (50%)', data.depositText]);

  drawSectionBox(ctx, 90 + colW, colY, colW, 520, 'BẢNG DỰ TOÁN CHI PHÍ', priceRows);

  // Technical note box
  const noteY = 1210;
  ctx.fillStyle = '#f7f9f7';
  ctx.fillRect(60, noteY, pageW - 120, 190);
  ctx.strokeStyle = '#dce5dc';
  ctx.strokeRect(60, noteY, pageW - 120, 190);
  ctx.fillStyle = '#1a241a';
  ctx.font = 'bold 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('GHI CHÚ KỸ THUẬT', 84, noteY + 40);
  ctx.font = '400 20px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#445244';
  ctx.fillText(data.customerNote || 'Không có ghi chú thêm.', 84, noteY + 82, pageW - 168);

  // Footer
  ctx.fillStyle = '#6e7d6e';
  ctx.font = '400 18px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    'Địa chỉ xưởng: 350/21/51, Đường T15, An Phú Đông, TP.HCM · Email: hoangvunew@gmail.com',
    60,
    pageH - 70
  );
  ctx.fillText(
    'Lưu ý: Tài liệu dự toán kỹ thuật tham khảo; đơn giá cuối cùng được xác nhận sau khi xưởng duyệt file thiết kế.',
    60,
    pageH - 40
  );

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const pdfBlob = buildSinglePageJpegPdf(jpegDataUrl, pageW, pageH);
  const url = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `NVX-BanVeKyThuat-${data.widthMm}x${data.heightMm}mm.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawSectionBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  rows: Array<[string, string]>
): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#dce5dc';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = '#eef4ee';
  ctx.fillRect(x, y, w, 54);
  ctx.fillStyle = '#187115';
  ctx.font = 'bold 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText(title, x + 20, y + 34);

  let ry = y + 96;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#445244';
    ctx.font = '400 19px "Be Vietnam Pro", sans-serif';
    ctx.fillText(label, x + 20, ry, w * 0.48);

    ctx.fillStyle = '#1a241a';
    ctx.font = 'bold 19px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 20, ry, w * 0.46);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#eef4ee';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 20, ry + 16);
    ctx.lineTo(x + w - 20, ry + 16);
    ctx.stroke();

    ry += 56;
  }
}

function drawImageCentered(
  ctx: CanvasRenderingContext2D,
  src: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number
): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const scale = Math.min(maxW / iw, maxH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, x + (maxW - dw) / 2, y + (maxH - dh) / 2, dw, dh);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

function buildSinglePageJpegPdf(jpegDataUrl: string, pixelW: number, pixelH: number): Blob {
  const base64 = jpegDataUrl.split(',')[1];
  const binary = atob(base64);
  const imgBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    imgBytes[i] = binary.charCodeAt(i);
  }

  // A4 in points: 595.28 x 841.89
  const ptW = '595.28';
  const ptH = '841.89';
  const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;

  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };
  const markObj = () => offsets.push(byteLen);

  pushStr('%PDF-1.4\n');
  markObj();
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  markObj();
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  markObj();
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
  markObj();
  pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelW} /Height ${pixelH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');
  markObj();
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefStart = byteLen;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}
