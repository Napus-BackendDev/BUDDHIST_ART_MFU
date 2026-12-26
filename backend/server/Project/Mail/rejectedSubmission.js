const escapeHtml = require('../../../helpers/escapeHtml');

module.exports = function rejectedSubmissionMailTemplate({ artistName, submissionTitle, reason }) {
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
            .info-box {
                background-color: #f5f5f5;
                border-left: 4px solid #8c1515;
                padding: 20px;
                margin: 20px 0;
            }
            .footer {
                background-color: #f4f4f4;
                padding: 20px;
                text-align: center;
                font-size: 12px;
                color: #777777;
            }
        </style>
    </head>
    <body>
        <div class="email-container">
            <div class="header">
                <h1>อัปเดตสถานะการส่งผลงาน</h1>
                <p>สถานะ: ไม่ผ่านการอนุมัติ</p>
            </div>
            <div class="content">
                <p>เรียน คุณ <strong>${escapeHtml(artistName)}</strong>,</p>
                <p>ขอขอบพระคุณที่ให้ความสนใจส่งผลงานสร้างสรรค์ <strong>"${escapeHtml(submissionTitle)}"</strong> เข้าร่วมประเมินในระบบของเรา</p>
                
                <p>หลังจากคณะกรรมการได้ทำการพิจารณาอย่างละเอียดแล้ว ขอแจ้งให้ทราบว่าผลงานของท่านยังไม่ผ่านเกณฑ์การประเมินเพื่อลงในระบบในขณะนี้</p>
                
                ${reason ? `
                <div class="info-box">
                    <p style="margin: 0;"><strong>ข้อคิดเห็น/คำแนะนำจากผู้ทรงคุณวุฒิ:</strong></p>
                    <p style="margin: 5px 0 0 0;">${escapeHtml(reason)}</p>
                </div>
                ` : ''}

                <p>ผลการประเมินนี้ไม่ได้ระบุถึงระดับคุณภาพฝีมือหรือศักยภาพของท่าน แต่เป็นความสอดคล้องตามเกณฑ์คอลเลกชันและแนวทางจัดแสดงของระบบในปัจจุบันเท่านั้น เราขอเป็นกำลังใจให้ท่านมุ่งมั่นสร้างสรรค์ผลงานต่อไป และยินดีต้อนรับการส่งผลงานชิ้นถัดไปของท่าน</p>
                
                <p>ขอแสดงความนับถืออย่างสูง,<br/><strong>หลักสูตรระยะสั้น สาขาวิชาพุทธศิลปกรรม มหาวิทยาลัยแม่ฟ้าหลวง</strong></p>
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
