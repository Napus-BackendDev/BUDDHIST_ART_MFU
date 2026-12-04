const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatBaht = (value) => `฿${Number(value || 0).toLocaleString()}`;

// One row per booked artwork: title, artist, size · technique, and its own price.
const itemRow = (item) => `
                        <tr>
                            <td>
                                <strong>${escapeHtml(item.title || 'Artwork')}</strong><br>
                                <span style="font-size: 13px; color: #555555;">ศิลปิน: ${escapeHtml(item.artist || '-')}</span><br>
                                <span style="font-size: 12px; color: #777777;">ขนาด: ${escapeHtml(item.size || '-')} · เทคนิค: ${escapeHtml(item.technique || '-')}</span>
                            </td>
                            <td style="text-align: right; vertical-align: top;">${formatBaht(item.price)}</td>
                        </tr>`;

// paymentReceived: sent after the buyer uploads a slip, so it must not ask them to pay again.
// items: [{ title, artist, size, technique, price }] (Thai first); artworkTitle is the fallback when items are missing.
module.exports = function confirmationOrderMailTemplate({ buyerName, orderId, artworkTitle, items, shipping = 0, price, orderDate, paymentReceived = false }) {
    const rows = Array.isArray(items) && items.length > 0
        ? items.map(itemRow).join('')
        : itemRow({ title: artworkTitle, price: Number(price || 0) - Number(shipping || 0) });
    const shippingRow = Number(shipping) > 0 ? `
                        <tr>
                            <td style="text-align: right;">ค่าจัดส่ง:</td>
                            <td style="text-align: right;">${formatBaht(shipping)}</td>
                        </tr>` : '';
    return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <style>
            .email-container {
                font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border: 1px solid #e0e0e0;
                border-radius: 8px;
                overflow: hidden;
            }
            .header {
                background: linear-gradient(135deg, #8c1515 0%, #d32f2f 100%);
                border-bottom: 4px solid #FEC260;
                color: #ffffff;
                padding: 40px 20px;
                text-align: center;
            }
            .content {
                padding: 30px;
                color: #333333;
                line-height: 1.6;
            }
            .order-details {
                width: 100%;
                border-collapse: collapse;
                margin: 20px 0;
            }
            .order-details th {
                text-align: left;
                padding: 10px;
                border-bottom: 2px solid #eeeeee;
                color: #777777;
                font-size: 12px;
                text-transform: uppercase;
            }
            .order-details td {
                padding: 15px 10px;
                border-bottom: 1px solid #eeeeee;
            }
            .total-row td {
                font-size: 18px;
                font-weight: bold;
                border-bottom: none;
                padding-top: 20px;
            }
            .footer {
                background-color: #f4f4f4;
                padding: 20px;
                text-align: center;
                font-size: 12px;
                color: #777777;
            }
            .status-badge {
                display: inline-block;
                padding: 4px 12px;
                background-color: #e8f5e9;
                color: #2e7d32;
                border-radius: 20px;
                font-size: 12px;
                font-weight: bold;
            }
        </style>
    </head>
    <body>
        <div class="email-container">
            <div class="header">
                <h1>ขอขอบพระคุณเป็นอย่างยิ่ง!</h1>
                <p>${paymentReceived ? 'เราได้รับหลักฐานการชำระเงินของท่านเรียบร้อยแล้ว' : 'เราได้รับคำสั่งซื้อ/จองผลงานของท่านเรียบร้อยแล้ว'}</p>
            </div>
            <div class="content">
                <p>เรียน คุณ <strong>${buyerName}</strong>,</p>
                <p>การจองผลงานสร้างสรรค์ของท่านเสร็จสมบูรณ์แล้ว ขณะนี้ระบบกำลังบันทึกรายการสำหรับผลงานดังต่อไปนี้:</p>
                <p style="margin: 0; font-size: 13px; color: #777777;">รหัสใบสั่งซื้อ: ${escapeHtml(orderId)}</p>

                <table class="order-details">
                    <thead>
                        <tr>
                            <th>รายการรายละเอียด</th>
                            <th style="text-align: right;">จำนวนเงิน</th>
                        </tr>
                    </thead>
                    <tbody>${rows}${shippingRow}
                        <tr class="total-row">
                            <td style="text-align: right;">ยอดรวมทั้งสิ้น:</td>
                            <td style="text-align: right; color: #2c3e50;">฿${Number(price || 0).toLocaleString()}</td>
                        </tr>
                    </tbody>
                </table>

                <div style="text-align: center; margin: 30px 0;">
                    <span class="status-badge">${paymentReceived ? 'ได้รับหลักฐานการชำระเงิน' : 'ยืนยันคำสั่งจองสำเร็จ'} - ${orderDate}</span>
                </div>

                <p>${paymentReceived ? 'เจ้าหน้าที่จะตรวจสอบหลักฐานการชำระเงินและแจ้งผลทางอีเมล ใบยืนยันการจองและหลักฐานการชำระเงินแนบมากับอีเมลฉบับนี้' : 'กรุณาดำเนินการชำระเงินและอัปโหลดหลักฐานการโอนเงินภายใน 24 ชั่วโมง เพื่อป้องกันรายการจองหมดอายุ'} หากท่านมีข้อสงสัยหรือต้องการความช่วยเหลือเพิ่มเติม สามารถติดต่อทีมงานได้โดยตรงด้วยการตอบกลับอีเมลฉบับนี้</p>
                
                <p>ขอแสดงความนับถือ,<br/><strong>หลักสูตรระยะสั้น สาขาวิชาพุทธศิลปกรรม มหาวิทยาลัยแม่ฟ้าหลวง</strong></p>
            </div>
            <div class="footer">
                <p style="margin: 0; color: #612721; font-size: 13px; font-weight: bold;">Buddhist Art MFU</p>
                <p style="margin: 2px 0 0 0;">Short Course Program in Buddhist Art</p>
                <p style="margin: 2px 0 0 0;">Mae Fah Luang University, Chiang Rai, Thailand</p>
                <p style="margin: 4px 0 0 0;">Tel 0-5391-7897 to 8036 &nbsp;|&nbsp; <a href="https://www.buddhistartspace.mfu.ac.th" style="color: #777777; text-decoration: none;">www.buddhistartspace.mfu.ac.th</a></p>
            </div>
        </div>
    </body>
    </html>
    `;
};