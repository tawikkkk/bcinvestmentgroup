const PDFDocument = require('pdfkit');

/**
 * Generates a professional invoice PDF.
 */
function generateInvoicePDF(invoice, user, items) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const companyName = process.env.COMPANY_NAME || 'BC INVESTMENT GROUP LIMITED';
        const companyAddress = process.env.COMPANY_ADDRESS || '';
        const companyLicense = process.env.COMPANY_LICENSE || '';
        const purple = '#7c6dd8';
        const dark = '#1a1a2e';
        const gray = '#888888';
        const lightGray = '#f8f7ff';

        // --- Accent Bar ---
        doc.rect(0, 0, 595, 8).fill(purple);

        // --- Header ---
        try {
            doc.image('public/logo.png', 50, 30, { height: 50 });
            doc.fontSize(9).font('Helvetica').fillColor(gray)
               .text(companyAddress, 50, 85, { lineGap: 3, width: 250 });
            doc.text(`License: ${companyLicense}`, 50, 103);
        } catch (e) {
            // Fallback if image fails
            doc.fontSize(20).font('Helvetica-Bold').fillColor(dark)
               .text(companyName, 50, 35);
        }

        // Invoice Title (right side)
        doc.fontSize(30).font('Helvetica-Bold').fillColor(purple)
           .text('INVOICE', 350, 35, { align: 'right' });
        doc.fontSize(10).font('Helvetica').fillColor('#666666')
           .text(invoice.invoice_number, 350, 70, { align: 'right' });

        const invoiceDate = new Date(invoice.created_at).toLocaleDateString('en-MY', {
            year: 'numeric', month: 'long', day: 'numeric'
        });
        doc.text(invoiceDate, 350, 85, { align: 'right' });

        // --- Divider ---
        doc.moveTo(50, 110).lineTo(545, 110).strokeColor('#eeeeee').lineWidth(1).stroke();

        // --- Bill To ---
        const partyY = 130;
        doc.fontSize(8).font('Helvetica-Bold').fillColor(purple)
           .text('BILL TO', 50, partyY);
        doc.fontSize(13).font('Helvetica-Bold').fillColor(dark)
           .text(user.name, 50, partyY + 15);
        doc.fontSize(10).font('Helvetica').fillColor(gray);
        let detailY = partyY + 32;
        doc.text(user.email, 50, detailY);
        if (user.phone) { detailY += 15; doc.text(user.phone, 50, detailY); }

        // --- Payment Info ---
        doc.fontSize(8).font('Helvetica-Bold').fillColor(purple)
           .text('PAYMENT INFO', 350, partyY);
        doc.fontSize(10).font('Helvetica').fillColor('#666666');
        doc.text(`Reference: ${invoice.invoice_number}`, 350, partyY + 15);
        doc.text(`Method: Manual Transfer`, 350, partyY + 30);

        // --- Items Table ---
        const tableTop = 210;

        // Table Header
        doc.rect(50, tableTop, 495, 28).fill(lightGray);
        doc.fontSize(8).font('Helvetica-Bold').fillColor(purple);
        doc.text('#', 60, tableTop + 9);
        doc.text('DESCRIPTION', 100, tableTop + 9);
        doc.text('AMOUNT (MYR)', 440, tableTop + 9, { align: 'right', width: 95 });

        // Table divider
        doc.moveTo(50, tableTop + 28).lineTo(545, tableTop + 28).strokeColor('#e8e5f5').lineWidth(1.5).stroke();

        // Table Rows
        let currentY = tableTop + 40;
        doc.font('Helvetica').fontSize(11);
        items.forEach((item, index) => {
            doc.fillColor('#bbbbbb').text(String(index + 1), 60, currentY);
            doc.fillColor('#444444').text(item.description, 100, currentY);
            
            const amt = (item.amount / 100).toLocaleString('en-MY', { minimumFractionDigits: 2 });
            doc.fillColor('#444444').text(amt, 440, currentY, { align: 'right', width: 95 });
            
            doc.moveTo(50, currentY + 20).lineTo(545, currentY + 20).strokeColor('#f0f0f0').lineWidth(0.5).stroke();
            currentY += 30;
        });

        // --- Total Box ---
        const totalY = currentY + 15;
        const totalBoxW = 220;
        const totalBoxX = 545 - totalBoxW;

        // Dark gradient box (simulated with solid dark)
        doc.roundedRect(totalBoxX, totalY, totalBoxW, 60, 8).fill(dark);

        doc.fontSize(8).font('Helvetica').fillColor('rgba(255,255,255,0.5)')
           .text('TOTAL AMOUNT', totalBoxX + 15, totalY + 12, { width: totalBoxW - 30, align: 'right' });

        const totalFormatted = (invoice.total / 100).toLocaleString('en-MY', { minimumFractionDigits: 2 });
        doc.fontSize(10).fillColor('rgba(255,255,255,0.6)')
           .text('MYR ', totalBoxX + 15, totalY + 30, { width: totalBoxW - 95, align: 'right', continued: true });
        doc.fontSize(22).font('Helvetica-Bold').fillColor('#ffffff')
           .text(totalFormatted, { align: 'right', width: 65 });

        // --- Footer ---
        const footerY = 740;
        doc.moveTo(50, footerY).lineTo(545, footerY).strokeColor('#f0f0f0').lineWidth(0.5).stroke();
        
        doc.fontSize(9).font('Helvetica-Bold').fillColor(dark)
           .text(companyName, 50, footerY + 14, { align: 'center', width: 495 });
        doc.fontSize(8).font('Helvetica').fillColor('#aaaaaa')
           .text(companyAddress.replace(/,\s*/g, ' · '), 50, footerY + 28, { align: 'center', width: 495 });
        doc.text(`Licensed under ${companyLicense}`, 50, footerY + 42, { align: 'center', width: 495 });

        doc.end();
    });
}

module.exports = { generateInvoicePDF };
