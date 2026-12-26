const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
const certificateOfAuthenticityMail = require('../server/Project/Mail/certificateOfAuthenticity');

class PdfService {
    constructor() {
        this.browser = null;
    }

    async getBrowser() {
        if (!this.browser || !this.browser.connected) {
            this.browser = await puppeteer.launch({
                headless: 'new',
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            });
        }
        return this.browser;
    }

    /** A page that can use only what is embedded in its HTML: every network and file request is cancelled (F-07). */
    async newOfflinePage() {
        const page = await (await this.getBrowser()).newPage();
        await page.setRequestInterception(true);
        page.on('request', request => {
            const isEmbedded = /^(data:|about:blank$)/i.test(request.url());
            (isEmbedded ? request.continue() : request.abort('blockedbyclient')).catch(() => undefined);
        });
        return page;
    }

    readLogoDataUri() {
        const logoFilePath = path.resolve(__dirname, '../public/assets/img/logo.png');
        if (!fs.existsSync(logoFilePath)) return '';
        const logoData = fs.readFileSync(logoFilePath);
        return `data:image/png;base64,${logoData.toString('base64')}`;
    }

    /**
     * Generate a PDF reservation confirmation using Puppeteer
     * @param {Object} data - Reservation confirmation data (order, customer, items)
     * @returns {Promise<Buffer>} - PDF buffer
     */
    async generateInvoice(data) {
        let page;

        try {
            page = await this.newOfflinePage();

            const logoBase64 = this.readLogoDataUri();

            const fontPath = `file://${path.join(__dirname, '../public/assets/fonts/mfu.ttf').replace(/\\/g, '/')}`;

            const escapeHtml = (value) => String(value ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

            // Basic Invoice Template
            const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    @font-face {
                        font-family: 'MFUFont';
                        src: url('${fontPath}');
                    }
                    body {
                        font-family: 'MFUFont', sans-serif;
                        padding: 40px;
                        color: #333;
                        line-height: 1.5;
                    }
                    .header {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        margin-bottom: 30px;
                    }
                    .logo {
                        width: 200px;
                        height: 80px;
                        background-image: url('${logoBase64}');
                        background-size: contain;
                        background-repeat: no-repeat;
                        background-position: left center;
                    }
                    .invoice-title {
                        font-size: 28px;
                        font-weight: bold;
                        color: #8c1515;
                    }
                    .section-title {
                        font-weight: bold;
                        margin-top: 20px;
                        margin-bottom: 10px;
                        border-bottom: 1px solid #eee;
                        padding-bottom: 5px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: 20px 0;
                        page-break-inside: auto;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        page-break-inside: avoid;
                        page-break-after: auto;
                    }
                    th {
                        background-color: #f8f9fa;
                        text-align: left;
                        padding: 12px;
                        border-bottom: 2px solid #dee2e6;
                    }
                    td {
                        padding: 12px;
                        border-bottom: 1px solid #dee2e6;
                        vertical-align: middle;
                    }
                    .artwork-preview {
                        width: 80px;
                        height: 80px;
                        object-fit: cover;
                        border-radius: 4px;
                    }
                    .artwork-preview-empty {
                        width: 80px;
                        height: 80px;
                        border-radius: 4px;
                        background-color: #f3f0e9;
                        color: #8b8b8b;
                        font-size: 12px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        text-align: center;
                    }
                    .terms {
                        font-size: 14px;
                        margin-top: 30px;
                        page-break-inside: avoid;
                    }
                    .text-right {
                        text-align: right;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="logo"></div>
                    <div class="text-right">
                        <div class="invoice-title">ใบยืนยันการจองผลงานศิลปะ</div>
                        <div>เลขที่: ${escapeHtml(data.orderId || '............')}</div>
                        <div>วันที่: ${new Date().toLocaleDateString('th-TH')}</div>
                    </div>
                </div>

                <div class="section-title">ข้อมูลผู้สั่งซื้อ (Customer Information)</div>
                <div>ชื่อ-นามสกุล: ${escapeHtml(data.customerName || '............................................................')}</div>
                <div>ที่อยู่: ${escapeHtml(data.customerAddress || '........................................................................................................................')}</div>

                <table>
                    <thead>
                        <tr>
                            <th style="width: 120px;">รูปภาพ</th>
                            <th>รายละเอียด</th>
                            <th style="width: 120px;" class="text-right">ราคา</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.items.map(item => `
                            <tr>
                                <td>${/^data:image\/(?:jpeg|png);base64,/.test(item.image || '')
                                    ? `<img src="${escapeHtml(item.image)}" class="artwork-preview" />`
                                    : `<div class="artwork-preview-empty">ไม่มีรูปภาพ</div>`}</td>
                                <td>
                                    <strong>ชื่อผลงาน:</strong> ${escapeHtml(item.title || '-')}<br/>
                                    <strong>ศิลปิน:</strong> ${escapeHtml(item.artist || '-')}<br/>
                                    <strong>ขนาด:</strong> ${escapeHtml(item.size || '-')}<br/>
                                    <strong>เทคนิค:</strong> ${escapeHtml(item.technique || '-')}
                                </td>
                                <td class="text-right">${Number(item.price || 0).toLocaleString()} บาท</td>
                            </tr>
                        `).join('')}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="2" class="text-right"><strong>รวมทั้งสิ้น (Grand Total)</strong></td>
                            <td class="text-right"><strong>${Number(data.total || 0).toLocaleString()} บาท</strong></td>
                        </tr>
                    </tfoot>
                </table>

                <div class="terms">
                    <strong>ข้อกำหนดและเงื่อนไข (Terms & Conditions)</strong>
                    <ul>
                        <li>การสั่งจองจะสมบูรณ์เมื่อท่านได้รับ E-mail ยืนยันการสั่งซื้อผลงานพุทธศิลปกรรม มหาวิทยาลัยแม่ฟ้าหลวง</li>
                        <li>การจัดส่ง มหาวิทยาลัยจะดำเนินการประสานการจัดส่งผลงานตามที่อยู่ที่ระบุข้างต้น</li>
                        <li>ใบเสร็จรับเงินออกโดยมหาวิทยาลัยแม่ฟ้าหลวง และจัดส่งไปพร้อมกับผลงานตามที่อยู่ที่ระบุข้างต้น</li>
                    </ul>
                </div>
            </body>
            </html>
            `;

            await page.setContent(htmlContent, { waitUntil: 'load' });

            const pdfBuffer = Buffer.from(await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
            }));

            return pdfBuffer;
        } finally {
            if (page) await page.close();
        }
    }

    /**
     * Generate the same Certificate of Authenticity layout used in the email body.
     * The artwork is embedded as a data URI so the resulting PDF is self-contained.
     * @param {Object} data - Certificate data and local artwork path
     * @returns {Promise<Buffer>} - PDF buffer
     */
    async generateCertificateOfAuthenticity(data) {
        let page;

        try {
            page = await this.newOfflinePage();

            let imageSrc = '';
            if (Buffer.isBuffer(data?.artworkBuffer)) {
                imageSrc = `data:image/jpeg;base64,${data.artworkBuffer.toString('base64')}`;
            } else if (data?.artworkPath && fs.existsSync(data.artworkPath)) {
                const artworkData = fs.readFileSync(data.artworkPath);
                const extension = path.extname(data.artworkPath).toLowerCase();
                const mimeType = extension === '.png' ? 'image/png' : 'image/jpeg';
                imageSrc = `data:${mimeType};base64,${artworkData.toString('base64')}`;
            }

            const logoSrc = this.readLogoDataUri();
            const fontPath = `file://${path.join(__dirname, '../public/assets/fonts/mfu.ttf').replace(/\\/g, '/')}`;
            const fontCss = `@font-face { font-family: 'MFUFont'; src: url('${fontPath}'); }`;
            const info = data?.info || data || {};
            const htmlContent = certificateOfAuthenticityMail({
                imageSrc,
                logoSrc,
                fontCss,
                title: info.title,
                titleEN: info.titleEN || info.artworkNameEN,
                titleTH: info.titleTH || info.artworkNameTH,
                artist: info.artist,
                artistEN: info.artistEN || info.artistNameEN,
                artistTH: info.artistTH || info.artistName,
                size: info.size,
                category: info.category,
                is3D: info.is3D,
                measurementLabel: info.measurementLabel,
                year: info.year,
                technique: info.technique,
                techniqueEN: info.techniqueEN,
                techniqueTH: info.techniqueTH,
                edition: info.edition,
                artworkCode: info.artworkCode
            });

            await page.setContent(htmlContent, { waitUntil: 'load' });

            return Buffer.from(await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: { top: '0', right: '0', bottom: '0', left: '0' }
            }));
        } finally {
            if (page) await page.close();
        }
    }
}

module.exports = new PdfService();
