const nodemailer = require('nodemailer');
const { pool } = require('../config/database');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const sendEmail = async (to, subject, html) => {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      html
    });
    return true;
  } catch (error) {
    console.error('Email sending error:', error);
    return false;
  }
};

const checkAndSendReminders = async () => {
  const query = `
    SELECT * FROM materials 
    WHERE status = 'pending' 
      AND is_deleted = false
      AND actual_return_date IS NULL
  `;
  const result = await pool.query(query);
  const materials = result.rows;

  for (const material of materials) {
    const daysOut = Math.floor((Date.now() - new Date(material.issued_date)) / (1000 * 60 * 60 * 24));
    
    // 2 weeks reminder
    if (daysOut >= 14 && daysOut < 30 && !material.email_sent_two_week && material.engineer_email) {
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #1976d2;">Material Reminder - 2 Weeks</h2>
          <p>Dear ${material.assigned_engineer || 'Engineer'},</p>
          <p>The following material has been with you for 2 weeks:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Material:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.material_description}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Part No:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.part_no}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Serial No:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.serial_no}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Invoice No:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.invoice_no}</td></tr>
            <tr><td style="padding: 8px;"><strong>Issued Date:</strong></td><td style="padding: 8px;">${new Date(material.issued_date).toLocaleDateString()}</td></tr>
          </table>
          <p>Please return the material at your earliest convenience.</p>
          <hr style="margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">Thank you,<br>Demo Unit Management System</p>
        </div>
      `;
      
      const sent = await sendEmail(material.engineer_email, 'Material Reminder - 2 Weeks', emailHtml);
      if (sent) {
        await pool.query(
          'UPDATE materials SET email_sent_two_week = true WHERE id = $1',
          [material.id]
        );
      }
    }
    
    // 1 month reminder - send to admin
    if (daysOut >= 30 && !material.email_sent_one_month) {
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background-color: #fff3e0;">
          <h2 style="color: #d32f2f;">⚠️ URGENT: Material Overdue - 1 Month</h2>
          <p>Dear Admin,</p>
          <p>The following material is overdue by 1 month:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Material:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.material_description}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Customer:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.customer_name}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Assigned Engineer:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.assigned_engineer || 'Not Assigned'}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;"><strong>Engineer Email:</strong></td><td style="padding: 8px; border-bottom: 1px solid #e0e0e0;">${material.engineer_email}</td></tr>
            <tr><td style="padding: 8px;"><strong>Days Out:</strong></td><td style="padding: 8px; color: #d32f2f; font-weight: bold;">${daysOut} days</td></tr>
          </table>
          <p>Please take immediate action to recover this material.</p>
          <hr style="margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">Thank you,<br>Demo Unit Management System</p>
        </div>
      `;
      
      const sent = await sendEmail(process.env.ADMIN_EMAIL, 'URGENT: Material Overdue - 1 Month', emailHtml);
      if (sent) {
        await pool.query(
          'UPDATE materials SET email_sent_one_month = true, status = $2 WHERE id = $1',
          [material.id, 'delayed']
        );
      }
    }
  }
};

module.exports = { checkAndSendReminders, sendEmail };