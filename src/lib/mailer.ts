import nodemailer from 'nodemailer';
import prisma from '@/lib/prisma';

// HTML escape utility to prevent XSS in email templates
function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Fetch SMTP settings and store branding from DB
async function getTransporter() {
  const settingsDb = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          'SMTP_HOST',
          'SMTP_PORT',
          'SMTP_USER',
          'SMTP_PASS',
          'SMTP_FROM',
          'HEADER_LOGO_IMAGE',
          'STYLE2_LOGO',
          'STORE_NAME',
          'NEXT_PUBLIC_STORE_NAME',
          'CONTACT_ADDRESS',
          'FOOTER_ADDRESS_1',
          'CONTACT_EMAIL_DISPLAY',
          'FOOTER_SUPPORT_EMAIL'
        ]
      }
    }
  });

  const settings = settingsDb.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {} as Record<string, string>);

  if (!settings.SMTP_HOST || !settings.SMTP_USER || !settings.SMTP_PASS) {
    throw new Error('SMTP-konfiguration blev ikke fundet i databasen.');
  }

  const transporter = nodemailer.createTransport({
    host: settings.SMTP_HOST,
    port: parseInt(settings.SMTP_PORT || '587', 10),
    secure: settings.SMTP_PORT === '465',
    auth: {
      user: settings.SMTP_USER,
      pass: settings.SMTP_PASS,
    },
  });

  const storeName = settings.STORE_NAME || settings.NEXT_PUBLIC_STORE_NAME || process.env.NEXT_PUBLIC_STORE_NAME || 'DK Wood';
  const storeEmail = settings.CONTACT_EMAIL_DISPLAY || settings.FOOTER_SUPPORT_EMAIL || 'kemd622@gmail.com';
  const storeAddress = settings.CONTACT_ADDRESS || settings.FOOTER_ADDRESS_1 || 'Danmark';
  const logo = settings.HEADER_LOGO_IMAGE || settings.STYLE2_LOGO || '';

  return {
    transporter,
    from: settings.SMTP_FROM || `"${storeName}" <${settings.SMTP_USER || 'kemd622@gmail.com'}>`,
    logo,
    storeName,
    storeEmail,
    storeAddress
  };
}

// General email sender
export async function sendEmail({
  to,
  subject,
  html,
  attachments,
  replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  attachments?: any[];
  replyTo?: string;
}) {
  try {
    const { transporter, from } = await getTransporter();
    
    const info = await transporter.sendMail({
      from,
      to,
      replyTo,
      subject,
      html,
      attachments,
    });

    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Fejl ved afsendelse af e-mail: ', error);
    return { success: false, error };
  }
}

// FORMATTER HELPERS — Danish (da-DK / DKK)
const formatPrice = (price: number, currency: string = 'DKK') => {
  return new Intl.NumberFormat('da-DK', { style: 'currency', currency }).format(price);
};

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat('da-DK', { dateStyle: 'long' }).format(date);
};

const formatPaymentMethodDA = (method: string) => {
  switch (method?.toUpperCase()) {
    case 'BANK_TRANSFER':
      return 'Bankoverførsel';
    case 'STRIPE':
      return 'Betalingskort';
    case 'PAYPAL':
      return 'PayPal';
    case 'MOBILEPAY':
      return 'MobilePay';
    case 'MBWAY':
      return 'MB WAY';
    case 'MULTIBANCO':
      return 'Multibanco';
    default:
      return method || 'Ikke angivet';
  }
};

// --- EMAIL TEMPLATES (DANSK) ---

// 1. Client Order Confirmation (Med vedhæftet faktura)
export async function sendClientOrderConfirmation(order: any, userEmail: string, userName: string) {
  try {
    const { logo, storeName, storeEmail, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeEmail: 'kemd622@gmail.com',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 25px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 48px; object-contain: contain;"></div>`
      : `<div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-bottom: 25px;">${escapeHtml(storeName)}</div>`;

    let metadata: any = {};
    if (order.destinationAddress) {
      try {
        metadata = typeof order.destinationAddress === 'string' ? JSON.parse(order.destinationAddress) : order.destinationAddress;
      } catch (e) {}
    }

    const subTotal = metadata?.subTotal || order.orderItems?.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0) || order.total;
    const shippingCostStr = metadata?.shippingCost === 0
      ? 'Gratis!'
      : (metadata?.shippingCost ? formatPrice(metadata.shippingCost) : formatPrice(0));
    const shippingMethod = metadata?.shippingMethodName ? `(${metadata.shippingMethodName})` : '';
    
    // Addresses
    const b = metadata?.billing || {};
    const s = metadata?.shipping || b;
    const billingName = escapeHtml(`${b.firstName || ''} ${b.lastName || ''}`.trim() || userName || 'Kære kunde');
    const shippingName = escapeHtml(`${s.firstName || ''} ${s.lastName || ''}`.trim()) || billingName;
    const billingAddressHtml = `${escapeHtml(b.address1 || '')}<br/>${escapeHtml(b.postalCode || '')} ${escapeHtml(b.city || '')}${b.country ? `, ${escapeHtml(b.country)}` : ''}`;
    const shippingAddressHtml = `${escapeHtml(s.address1 || '')}<br/>${escapeHtml(s.postalCode || '')} ${escapeHtml(s.city || '')}${s.country ? `, ${escapeHtml(s.country)}` : ''}`;
    
    const paymentMethodStr = formatPaymentMethodDA(order.paymentMethod);
    const orderId = order.id.slice(-6).toUpperCase();

    const itemsHtml = order.orderItems?.map((item: any) => {
      let imageUrl = '';
      if (item.product?.images && Array.isArray(item.product.images) && item.product.images.length > 0) {
        imageUrl = typeof item.product.images[0] === 'string' ? item.product.images[0] : item.product.images[0].url;
      } else if (typeof item.product?.images === 'string') {
        try {
          const imgs = JSON.parse(item.product.images);
          if (imgs.length > 0) imageUrl = imgs[0];
        } catch(e) {}
      }

      const safeImageUrl = imageUrl && /^https?:\/\//i.test(imageUrl) ? escapeHtml(imageUrl) : '';
      const imgTag = safeImageUrl
        ? `<img src="${safeImageUrl}" alt="${escapeHtml(item.product?.title || 'Vare')}" style="width: 52px; height: 52px; object-fit: contain; border-radius: 6px; border: 1px solid #eee; margin-right: 15px;" />`
        : '';
      
      const sku = item.product?.gtin || item.product?.sku ? `<span style="font-size: 11px; color: #888;">Varenr.: #${escapeHtml(item.product.gtin || item.product.sku)}</span>` : '';

      return `
        <tr style="border-bottom: 1px dashed #e5e7eb;">
          <td style="padding: 14px 0;">
            <table style="width: 100%; border: none;">
              <tr>
                ${imgTag ? `<td style="width: 65px; vertical-align: middle;">${imgTag}</td>` : ''}
                <td style="vertical-align: middle;">
                  <strong style="font-size: 13px; color: #1e293b;">${escapeHtml(item.product?.title || 'Vare')}</strong><br/>
                  ${sku}
                </td>
              </tr>
            </table>
          </td>
          <td style="padding: 14px 0; text-align: center; vertical-align: middle; color: #64748b; font-size: 13px;">×${item.quantity}</td>
          <td style="padding: 14px 0; text-align: right; vertical-align: middle; color: #1e293b; font-weight: 600; font-size: 13px;">${formatPrice(item.price)}</td>
        </tr>
      `;
    }).join('') || '';

    // Bank transfer details
    let bankDetailsHtml = '';
    if (order.paymentMethod === 'BANK_TRANSFER') {
      const dbSettings = await prisma.setting.findMany({
        where: { key: { in: ['BANK_TRANSFER_ACCOUNT_HOLDER', 'BANK_TRANSFER_IBAN', 'BANK_TRANSFER_BIC', 'BANK_TRANSFER_BANK_NAME', 'BANK_TRANSFER_INSTRUCTIONS'] } }
      });
      const settings = dbSettings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {} as Record<string, string>);
      
      bankDetailsHtml = `
        <div style="background-color: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px; padding: 20px; margin-top: 25px; margin-bottom: 25px;">
          <h4 style="margin-top: 0; margin-bottom: 12px; color: #c2410c; font-size: 15px; font-weight: bold;">
            💳 Oplysninger til bankoverførsel
          </h4>
          <p style="font-size: 13px; color: #431407; margin-bottom: 15px; line-height: 1.5;">
            Overfør venligst det samlede beløb til nedenstående konto. Husk at angive ordrenummeret <strong>#${orderId}</strong> som reference/besked ved overførslen.
          </p>
          <table style="width: 100%; font-size: 13px; color: #1e293b; line-height: 1.8;">
            ${settings.BANK_TRANSFER_ACCOUNT_HOLDER ? `<tr><td style="width: 140px; color: #7c2d12;">Kontohaver:</td><td><strong>${escapeHtml(settings.BANK_TRANSFER_ACCOUNT_HOLDER)}</strong></td></tr>` : ''}
            ${settings.BANK_TRANSFER_IBAN ? `<tr><td style="color: #7c2d12;">IBAN:</td><td><strong style="letter-spacing: 1px; font-family: monospace;">${escapeHtml(settings.BANK_TRANSFER_IBAN)}</strong></td></tr>` : ''}
            ${settings.BANK_TRANSFER_BIC ? `<tr><td style="color: #7c2d12;">BIC / SWIFT:</td><td><strong>${escapeHtml(settings.BANK_TRANSFER_BIC)}</strong></td></tr>` : ''}
            ${settings.BANK_TRANSFER_BANK_NAME ? `<tr><td style="color: #7c2d12;">Bank:</td><td><strong>${escapeHtml(settings.BANK_TRANSFER_BANK_NAME)}</strong></td></tr>` : ''}
          </table>
          <p style="font-size: 12px; color: #9a3412; margin-top: 15px; margin-bottom: 0;">
            Så snart vi har registreret din betaling, bliver din ordre klargjort og afsendt hurtigst muligt.
          </p>
        </div>
      `;
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 10px;">
          Tak for din bestilling, ${escapeHtml(userName) || 'Kære kunde'}!
        </h1>
        <p style="font-size: 14px; color: #475569; margin-top: 0;">
          Vi bekræfter hermed modtagelsen af din ordre <strong>#${orderId}</strong> afgivet den ${formatDate(new Date(order.createdAt))}. Din faktura er vedhæftet som PDF.
        </p>
        
        <h3 style="font-size: 15px; font-weight: bold; margin-top: 30px; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Ordreoversigt #${orderId}
        </h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <thead style="text-align: left; border-bottom: 1px solid #e2e8f0;">
            <tr>
              <th style="padding-bottom: 10px; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Vare</th>
              <th style="padding-bottom: 10px; text-align: center; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Antal</th>
              <th style="padding-bottom: 10px; text-align: right; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Pris</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div style="margin-top: 20px; background-color: #f8fafc; border-radius: 6px; padding: 15px;">
          <table style="width: 100%; font-size: 13px; color: #475569; line-height: 2;">
            <tr>
              <td>Subtotal:</td>
              <td style="text-align: right; color: #0f172a;">${formatPrice(subTotal)}</td>
            </tr>
            <tr>
              <td>Levering: ${shippingMethod}</td>
              <td style="text-align: right; color: #0f172a;">${shippingCostStr}</td>
            </tr>
            <tr style="color: #ea580c; font-size: 16px; border-top: 1px solid #e2e8f0;">
              <td><strong>Total:</strong></td>
              <td style="text-align: right;"><strong>${formatPrice(order.total)}</strong></td>
            </tr>
            <tr>
              <td style="font-size: 12px; color: #64748b;">Betalingsmetode:</td>
              <td style="text-align: right; font-size: 12px; color: #0f172a;">${paymentMethodStr}</td>
            </tr>
          </table>
        </div>

        ${bankDetailsHtml}

        <div style="border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; margin-top: 30px; padding-top: 20px; padding-bottom: 20px;">
          <table style="width: 100%; font-size: 12px; color: #334155; line-height: 1.5;">
            <tr>
              <td style="vertical-align: top; width: 50%; padding-right: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Faktureringsadresse</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${billingName}<br/>
                  ${billingAddressHtml}<br/>
                  ${b.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(b.phone)}</span><br/>` : ''}
                  ${b.email ? `<a href="mailto:${b.email}" style="color: #2563eb; text-decoration: underline;">${escapeHtml(b.email)}</a>` : ''}
                </div>
              </td>
              <td style="vertical-align: top; width: 50%; padding-left: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Leveringsadresse</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${shippingName}<br/>
                  ${shippingAddressHtml}<br/>
                  ${s.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(s.phone)}</span>` : ''}
                </div>
              </td>
            </tr>
          </table>
        </div>
        
        <div style="text-align: center; margin-top: 35px; margin-bottom: 30px; font-size: 13px; color: #475569;">
          <p style="margin-bottom: 8px;">Endnu en gang tak for din bestilling og tillid til os!</p>
          <p style="margin-top: 0;">Har du spørgsmål eller brug for hjælp til din levering, er du altid velkommen til at kontakte os på <a href="mailto:${storeEmail}" style="color: #ea580c; font-weight: bold; text-decoration: none;">${storeEmail}</a>.</p>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8; line-height: 1.5;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}<br/>
          E-mail: ${storeEmail}
        </div>
      </div>
    `;

    const { generateInvoicePDF } = await import('./pdfGenerator');
    let pdfAttachment: any = null;
    try {
      const pdfBuffer = await generateInvoicePDF(order);
      pdfAttachment = {
        filename: `faktura-${orderId}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      };
    } catch (pdfErr) {
      console.error('Fejl ved generering af PDF-faktura:', pdfErr);
    }

    return sendEmail({
      to: userEmail,
      subject: `Ordrebekræftelse #${orderId} - ${storeName}`,
      html,
      attachments: pdfAttachment ? [pdfAttachment] : []
    });
  } catch (e) {
    console.error(e);
  }
}

// 2. Admin New Order Notification
export async function sendAdminOrderNotification(order: any, adminEmail: string, customerDetails: any) {
  try {
    const { logo, storeName } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 20px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 40px;"></div>`
      : `<div style="font-size: 18px; font-weight: bold; color: #ea580c; margin-bottom: 20px;">${escapeHtml(storeName)}</div>`;

    let metadata: any = {};
    if (order.destinationAddress) {
      try {
        metadata = typeof order.destinationAddress === 'string' ? JSON.parse(order.destinationAddress) : order.destinationAddress;
      } catch (e) {}
    }

    const subTotal = metadata?.subTotal || order.orderItems?.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0) || order.total;
    const shippingCostStr = metadata?.shippingCost === 0
      ? 'Gratis!'
      : (metadata?.shippingCost ? formatPrice(metadata.shippingCost) : formatPrice(0));
    const shippingMethod = metadata?.shippingMethodName ? `(${metadata.shippingMethodName})` : '';
    
    // Addresses
    const b = metadata?.billing || {};
    const s = metadata?.shipping || b;
    const billingName = escapeHtml(`${b.firstName || ''} ${b.lastName || ''}`.trim() || customerDetails?.name || 'Kunde');
    const shippingName = escapeHtml(`${s.firstName || ''} ${s.lastName || ''}`.trim()) || billingName;
    const billingAddressHtml = `${escapeHtml(b.address1 || '')}<br/>${escapeHtml(b.postalCode || '')} ${escapeHtml(b.city || '')}${b.country ? `, ${escapeHtml(b.country)}` : ''}`;
    const shippingAddressHtml = `${escapeHtml(s.address1 || '')}<br/>${escapeHtml(s.postalCode || '')} ${escapeHtml(s.city || '')}${s.country ? `, ${escapeHtml(s.country)}` : ''}`;
    
    const paymentMethodStr = formatPaymentMethodDA(order.paymentMethod);
    const orderId = order.id.slice(-6).toUpperCase();

    const itemsHtml = order.orderItems?.map((item: any) => {
      let imageUrl = '';
      if (item.product?.images && Array.isArray(item.product.images) && item.product.images.length > 0) {
        imageUrl = typeof item.product.images[0] === 'string' ? item.product.images[0] : item.product.images[0].url;
      } else if (typeof item.product?.images === 'string') {
        try {
          const imgs = JSON.parse(item.product.images);
          if (imgs.length > 0) imageUrl = imgs[0];
        } catch(e) {}
      }

      const safeImageUrl = imageUrl && /^https?:\/\//i.test(imageUrl) ? escapeHtml(imageUrl) : '';
      const imgTag = safeImageUrl
        ? `<img src="${safeImageUrl}" alt="${escapeHtml(item.product?.title || 'Vare')}" style="width: 48px; height: 48px; object-fit: contain; border-radius: 4px; margin-right: 12px; border: 1px solid #eee;" />`
        : '';
      
      const sku = item.product?.gtin || item.product?.sku ? `(#${escapeHtml(item.product.gtin || item.product.sku)})` : '';

      return `
        <tr style="border-bottom: 1px dashed #e2e8f0;">
          <td style="padding: 12px 0;">
            <table style="width: 100%; border: none;">
              <tr>
                ${imgTag ? `<td style="width: 60px; vertical-align: middle;">${imgTag}</td>` : ''}
                <td style="vertical-align: middle;">
                  <strong style="font-size: 13px; color: #1e293b;">${escapeHtml(item.product?.title || 'Vare')}</strong><br/>
                  <span style="font-size: 11px; color: #64748b;">${sku}</span>
                </td>
              </tr>
            </table>
          </td>
          <td style="padding: 12px 0; text-align: center; vertical-align: middle; color: #64748b; font-size: 13px;">×${item.quantity}</td>
          <td style="padding: 12px 0; text-align: right; vertical-align: middle; color: #1e293b; font-weight: 600; font-size: 13px;">${formatPrice(item.price)}</td>
        </tr>
      `;
    }).join('') || '';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 10px;">
          🎉 Ny ordre modtaget: Nr. ${orderId}
        </h1>
        <p style="font-size: 14px; color: #475569;">
          Du har modtaget en ny ordre fra <strong>${billingName}</strong> den ${formatDate(new Date(order.createdAt))}.
        </p>
        
        <h3 style="font-size: 15px; font-weight: bold; margin-top: 30px; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Ordreoversigt #${orderId}
        </h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <thead style="text-align: left; border-bottom: 1px solid #e2e8f0;">
            <tr>
              <th style="padding-bottom: 10px; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Vare</th>
              <th style="padding-bottom: 10px; text-align: center; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Antal</th>
              <th style="padding-bottom: 10px; text-align: right; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Pris</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div style="margin-top: 20px; background-color: #f8fafc; border-radius: 6px; padding: 15px;">
          <table style="width: 100%; font-size: 13px; color: #475569; line-height: 2;">
            <tr>
              <td>Subtotal:</td>
              <td style="text-align: right; color: #0f172a;">${formatPrice(subTotal)}</td>
            </tr>
            <tr>
              <td>Levering: ${shippingMethod}</td>
              <td style="text-align: right; color: #0f172a;">${shippingCostStr}</td>
            </tr>
            <tr style="color: #ea580c; font-size: 16px; border-top: 1px solid #e2e8f0;">
              <td><strong>Samlet beløb:</strong></td>
              <td style="text-align: right;"><strong>${formatPrice(order.total)}</strong></td>
            </tr>
            <tr>
              <td style="font-size: 12px; color: #64748b;">Betalingsmetode:</td>
              <td style="text-align: right; font-size: 12px; color: #0f172a; font-weight: bold;">${paymentMethodStr}</td>
            </tr>
          </table>
        </div>

        <div style="border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; margin-top: 30px; padding-top: 20px; padding-bottom: 20px;">
          <table style="width: 100%; font-size: 12px; color: #334155; line-height: 1.5;">
            <tr>
              <td style="vertical-align: top; width: 50%; padding-right: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Faktureringsoplysninger</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${billingName}<br/>
                  ${billingAddressHtml}<br/>
                  ${b.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(b.phone)}</span><br/>` : ''}
                  ${b.email ? `<a href="mailto:${b.email}" style="color: #2563eb; text-decoration: underline;">${escapeHtml(b.email)}</a>` : ''}
                </div>
              </td>
              <td style="vertical-align: top; width: 50%; padding-left: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Leveringsoplysninger</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${shippingName}<br/>
                  ${shippingAddressHtml}<br/>
                  ${s.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(s.phone)}</span>` : ''}
                </div>
              </td>
            </tr>
          </table>
        </div>
        
        <div style="text-align: center; margin-top: 35px; margin-bottom: 25px;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL || ''}/admin/orders/${order.id}" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; display: inline-block;">
            Se og administrer ordre i adminpanelet
          </a>
        </div>
      </div>
    `;

    const customerEmail = customerDetails?.email || b.email || order.user?.email;
    const customerFullName = `${b.firstName || ''} ${b.lastName || ''}`.trim() || customerDetails?.name;
    const replyTo = customerEmail
      ? (customerFullName ? `"${customerFullName}" <${customerEmail}>` : customerEmail)
      : undefined;

    return sendEmail({
      to: adminEmail,
      replyTo,
      subject: `🚨 [Ny ordre] #${orderId} - ${formatPrice(order.total)} (${billingName})`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 3. Client Order Status Update (Afsendt / Leveret / Annulleret / Under behandling)
export async function sendOrderStatusUpdate(order: any, userEmail: string, status: string) {
  try {
    const { logo, storeName, storeEmail, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeEmail: 'kemd622@gmail.com',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 25px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 48px;"></div>`
      : `<div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-bottom: 25px;">${escapeHtml(storeName)}</div>`;

    const orderId = order.id.slice(-6).toUpperCase();
    let title = 'Din ordre er blevet opdateret';
    let message = `Status for din ordre <strong>#${orderId}</strong> er blevet opdateret.`;
    let color = '#1e293b';
    let subject = `Opdatering af din ordre #${orderId} - ${storeName}`;

    if (status === 'SHIPPED') {
      title = 'Din ordre er på vej! 🚚';
      message = `Vi har fornøjelsen af at meddele, at din ordre <strong>#${orderId}</strong> er blevet afsendt og er på vej til den angivne leveringsadresse.`;
      color = '#16a34a';
      subject = `Din ordre #${orderId} er afsendt! 🚚 - ${storeName}`;
    } else if (status === 'CANCELLED') {
      title = 'Information om din ordre';
      message = `Vi gør opmærksom på, at din ordre <strong>#${orderId}</strong> er blevet annulleret. Hvis betalingen allerede er gennemført, vil beløbet blive refunderet hurtigst muligt.`;
      color = '#dc2626';
      subject = `Annullering af din ordre #${orderId} - ${storeName}`;
    } else if (status === 'DELIVERED') {
      title = 'Din ordre er leveret! 📦';
      message = `Din ordre <strong>#${orderId}</strong> er nu markeret som leveret. Vi håber, du bliver rigtig glad for dine varer!`;
      color = '#16a34a';
      subject = `Din ordre #${orderId} er leveret! 📦 - ${storeName}`;
    } else if (status === 'PROCESSING') {
      title = 'Din ordre er under behandling ⚙️';
      message = `Din ordre <strong>#${orderId}</strong> er nu under behandling og bliver klargjort af vores team.`;
      color = '#ea580c';
      subject = `Din ordre #${orderId} er under behandling ⚙️ - ${storeName}`;
    }

    let metadata: any = {};
    if (order.destinationAddress) {
      try {
        metadata = typeof order.destinationAddress === 'string' ? JSON.parse(order.destinationAddress) : order.destinationAddress;
      } catch (e) {}
    }

    const subTotal = metadata?.subTotal || order.orderItems?.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0) || order.total;
    const shippingCostStr = metadata?.shippingCost === 0
      ? 'Gratis!'
      : (metadata?.shippingCost ? formatPrice(metadata.shippingCost) : formatPrice(0));
    const shippingMethod = metadata?.shippingMethodName ? `(${metadata.shippingMethodName})` : '';
    
    const b = metadata?.billing || {};
    const s = metadata?.shipping || b;
    const billingName = escapeHtml(`${b.firstName || ''} ${b.lastName || ''}`.trim() || 'Kære kunde');
    const shippingName = escapeHtml(`${s.firstName || ''} ${s.lastName || ''}`.trim()) || billingName;
    const billingAddressHtml = `${escapeHtml(b.address1 || '')}<br/>${escapeHtml(b.postalCode || '')} ${escapeHtml(b.city || '')}${b.country ? `, ${escapeHtml(b.country)}` : ''}`;
    const shippingAddressHtml = `${escapeHtml(s.address1 || '')}<br/>${escapeHtml(s.postalCode || '')} ${escapeHtml(s.city || '')}${s.country ? `, ${escapeHtml(s.country)}` : ''}`;
    const paymentMethodStr = formatPaymentMethodDA(order.paymentMethod);

    let itemsHtml = '';
    if (order.orderItems && order.orderItems.length > 0) {
      itemsHtml = order.orderItems.map((item: any) => {
        let imageUrl = '';
        if (item.product?.images && Array.isArray(item.product.images) && item.product.images.length > 0) {
          imageUrl = typeof item.product.images[0] === 'string' ? item.product.images[0] : item.product.images[0].url;
        } else if (typeof item.product?.images === 'string') {
          try {
            const imgs = JSON.parse(item.product.images);
            if (imgs.length > 0) imageUrl = imgs[0];
          } catch(e) {}
        }
  
        const safeImageUrl = imageUrl && /^https?:\/\//i.test(imageUrl) ? escapeHtml(imageUrl) : '';
        const imgTag = safeImageUrl
          ? `<img src="${safeImageUrl}" alt="Vare" style="width: 48px; height: 48px; object-fit: contain; border-radius: 4px; margin-right: 12px; border: 1px solid #eee;" />`
          : '';

        return `
          <tr style="border-bottom: 1px dashed #e2e8f0;">
            <td style="padding: 12px 0;">
              <table style="width: 100%; border: none;">
                <tr>
                  ${imgTag ? `<td style="width: 60px; vertical-align: middle;">${imgTag}</td>` : ''}
                  <td style="vertical-align: middle;">
                    <span style="font-size: 13px; color: #1e293b; font-weight: 600;">${escapeHtml(item.product?.title || 'Vare')}</span>
                  </td>
                </tr>
              </table>
            </td>
            <td style="padding: 12px 0; text-align: center; vertical-align: middle; color: #64748b; font-size: 13px;">×${item.quantity}</td>
            <td style="padding: 12px 0; text-align: right; vertical-align: middle; color: #1e293b; font-weight: 600; font-size: 13px;">${formatPrice(item.price)}</td>
          </tr>
        `;
      }).join('');
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: ${color}; margin-top: 0; margin-bottom: 12px;">${title}</h1>
        <p style="font-size: 14px; color: #475569;">Hej ${billingName},</p>
        <p style="font-size: 14px; color: #475569;">${message}</p>
        
        <h3 style="font-size: 15px; font-weight: bold; margin-top: 30px; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Ordreoversigt #${orderId}
        </h3>
        
        ${itemsHtml ? `
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <thead style="text-align: left; border-bottom: 1px solid #e2e8f0;">
            <tr>
              <th style="padding-bottom: 10px; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Vare</th>
              <th style="padding-bottom: 10px; text-align: center; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Antal</th>
              <th style="padding-bottom: 10px; text-align: right; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Pris</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        ` : ''}
        
        <div style="margin-top: 20px; background-color: #f8fafc; border-radius: 6px; padding: 15px;">
          <table style="width: 100%; font-size: 13px; color: #475569; line-height: 2;">
            <tr>
              <td>Subtotal:</td>
              <td style="text-align: right; color: #0f172a;">${formatPrice(subTotal)}</td>
            </tr>
            <tr>
              <td>Levering: ${shippingMethod}</td>
              <td style="text-align: right; color: #0f172a;">${shippingCostStr}</td>
            </tr>
            <tr style="color: #ea580c; font-size: 16px; border-top: 1px solid #e2e8f0;">
              <td><strong>Total:</strong></td>
              <td style="text-align: right;"><strong>${formatPrice(order.total)}</strong></td>
            </tr>
            <tr>
              <td style="font-size: 12px; color: #64748b;">Betalingsmetode:</td>
              <td style="text-align: right; font-size: 12px; color: #0f172a;">${paymentMethodStr}</td>
            </tr>
          </table>
        </div>

        <div style="border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; margin-top: 30px; padding-top: 20px; padding-bottom: 20px;">
          <table style="width: 100%; font-size: 12px; color: #334155; line-height: 1.5;">
            <tr>
              <td style="vertical-align: top; width: 50%; padding-right: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Faktureringsadresse</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${billingName}<br/>
                  ${billingAddressHtml}<br/>
                  ${b.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(b.phone)}</span><br/>` : ''}
                </div>
              </td>
              <td style="vertical-align: top; width: 50%; padding-left: 10px;">
                <strong style="font-size: 13px; color: #0f172a;">Leveringsadresse</strong><br/>
                <div style="margin-top: 8px; color: #475569;">
                  ${shippingName}<br/>
                  ${shippingAddressHtml}<br/>
                  ${s.phone ? `<span style="color: #ea580c;">Tlf.: ${escapeHtml(s.phone)}</span>` : ''}
                </div>
              </td>
            </tr>
          </table>
        </div>
        
        <div style="text-align: center; margin-top: 35px; margin-bottom: 25px; font-size: 13px; color: #475569;">
          <p>Har du spørgsmål, er du altid velkommen til at kontakte os på <a href="mailto:${storeEmail}" style="color: #ea580c; text-decoration: none; font-weight: bold;">${storeEmail}</a>.</p>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}<br/>
          E-mail: ${storeEmail}
        </div>
      </div>
    `;

    return sendEmail({
      to: userEmail,
      subject,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 4. Abandoned Cart Recovery Email (Forladt indkøbskurv)
export async function sendAbandonedCartRecoveryEmail(cart: any, userEmail: string, userName: string, checkoutUrl: string) {
  try {
    const { logo, storeName, storeEmail, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeEmail: 'kemd622@gmail.com',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 25px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 48px;"></div>`
      : `<div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-bottom: 25px;">${escapeHtml(storeName)}</div>`;

    const couponMessage = 'Brug rabatkoden BH874XP og få 200 kr. i direkte rabat!'; 

    let itemsHtml = '';
    if (Array.isArray(cart.cartData) && cart.cartData.length > 0) {
      const productIds = cart.cartData
        .map((i: any) => i?.productId)
        .filter((id: any): id is string => typeof id === 'string');

      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, isDeleted: false },
        select: { id: true, title: true, price: true, images: true }
      });
      const dbMap = new Map(dbProducts.map(p => [p.id, p]));

      itemsHtml = cart.cartData.map((item: any) => {
        const dbProduct = item?.productId ? dbMap.get(item.productId) : null;
        const title = dbProduct?.title || item?.title || 'Vare';
        const price = dbProduct?.price ?? (Number(item?.price) || 0);
        const rawImages = dbProduct?.images || item?.product?.images;

        let imageUrl = '';
        if (Array.isArray(rawImages) && rawImages.length > 0) {
          imageUrl = typeof rawImages[0] === 'string' ? rawImages[0] : (rawImages[0]?.url || '');
        } else if (typeof rawImages === 'string') {
          try {
            const parsed = JSON.parse(rawImages);
            if (Array.isArray(parsed) && parsed.length > 0) imageUrl = parsed[0];
          } catch {}
        }
  
        const safeImageUrl = imageUrl && /^https?:\/\//i.test(imageUrl) ? escapeHtml(imageUrl) : '';
        const imgTag = safeImageUrl
          ? `<img src="${safeImageUrl}" alt="Vare" style="width: 50px; height: 50px; object-fit: contain; border-radius: 4px; margin-right: 15px; border: 1px solid #eee;" />`
          : '';
        const qty = Math.min(Math.max(1, Number(item?.quantity) || 1), 999);
  
        return `
          <tr style="border-bottom: 1px dashed #e2e8f0;">
            <td style="padding: 14px 0;">
              <table style="width: 100%; border: none;">
                <tr>
                  ${imgTag ? `<td style="width: 65px; vertical-align: middle;">${imgTag}</td>` : ''}
                  <td style="vertical-align: middle;">
                    <strong style="font-size: 13px; color: #1e293b;">${escapeHtml(title)}</strong>
                  </td>
                </tr>
              </table>
            </td>
            <td style="padding: 14px 0; text-align: center; vertical-align: middle; color: #64748b; font-size: 13px;">×${qty}</td>
            <td style="padding: 14px 0; text-align: right; vertical-align: middle; color: #1e293b; font-weight: 600; font-size: 13px;">${formatPrice(price)}</td>
          </tr>
        `;
      }).join('');
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 12px;">
          Dine varer ligger stadig i kurven! 🔥
        </h1>
        <p style="font-size: 14px; color: #475569;">Hej ${escapeHtml(userName) || 'Kære kunde'},</p>
        <p style="font-size: 14px; color: #475569;">
          Vi bemærkede, at du har lagt varer i din indkøbskurv i vores webshop uden at gennemføre din bestilling. For nemheds skyld har vi gemt din kurv, så du kan færdiggøre dit køb, når det passer dig.
        </p>
        
        <div style="background-color: #fff7ed; border: 1px dashed #ea580c; border-radius: 8px; padding: 16px; margin: 25px 0; text-align: center;">
          <p style="margin: 0; font-size: 14px; font-weight: bold; color: #c2410c;">${couponMessage}</p>
        </div>

        <h3 style="font-size: 15px; font-weight: bold; margin-top: 30px; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Varer i din indkøbskurv
        </h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <thead style="text-align: left; border-bottom: 1px solid #e2e8f0;">
            <tr>
              <th style="padding-bottom: 10px; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Vare</th>
              <th style="padding-bottom: 10px; text-align: center; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Antal</th>
              <th style="padding-bottom: 10px; text-align: right; font-weight: bold; font-size: 12px; color: #64748b; text-transform: uppercase;">Pris</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div style="margin-top: 35px; text-align: center;">
          <a href="${checkoutUrl}" style="background-color: #ea580c; color: white; padding: 14px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
            Gennemfør min bestilling nu
          </a>
        </div>
        
        <div style="text-align: center; margin-top: 40px; margin-bottom: 30px; font-size: 13px; color: #475569;">
          <p>Har du spørgsmål om produkter eller levering, er du altid velkommen til at kontakte os på <a href="mailto:${storeEmail}" style="color: #ea580c; font-weight: bold; text-decoration: none;">${storeEmail}</a>.</p>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}
        </div>
      </div>
    `;

    return sendEmail({
      to: userEmail,
      subject: `Dine varer ligger stadig i kurven! 🔥 - ${storeName}`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 5. Review Request Email (Anmodning om produktanmeldelse)
export async function sendReviewRequestEmail(order: any, userEmail: string, userName: string, storeUrl: string) {
  try {
    const { logo, storeName, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 25px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 48px;"></div>`
      : `<div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-bottom: 25px;">${escapeHtml(storeName)}</div>`;

    const orderId = order.id.slice(-6).toUpperCase();

    let itemsHtml = '';
    if (order.orderItems && order.orderItems.length > 0) {
      itemsHtml = order.orderItems.map((item: any) => {
        let imageUrl = '';
        if (item.product?.images && Array.isArray(item.product.images) && item.product.images.length > 0) {
          imageUrl = typeof item.product.images[0] === 'string' ? item.product.images[0] : item.product.images[0].url;
        } else if (typeof item.product?.images === 'string') {
          try {
            const imgs = JSON.parse(item.product.images);
            if (imgs.length > 0) imageUrl = imgs[0];
          } catch(e) {}
        }
  
        const imgTag = imageUrl
          ? `<img src="${imageUrl}" alt="Vare" style="width: 50px; height: 50px; object-fit: contain; border-radius: 4px; margin-right: 15px; border: 1px solid #eee;" />`
          : '';
  
        return `
          <tr style="border-bottom: 1px dashed #e2e8f0;">
            <td style="padding: 14px 0;">
              <table style="width: 100%; border: none;">
                <tr>
                  ${imgTag ? `<td style="width: 65px; vertical-align: middle;">${imgTag}</td>` : ''}
                  <td style="vertical-align: middle;">
                    <strong style="font-size: 13px; color: #1e293b;">${escapeHtml(item.product?.title || 'Vare')}</strong>
                  </td>
                </tr>
              </table>
            </td>
            <td style="padding: 14px 0; text-align: right; vertical-align: middle;">
              <a href="${storeUrl}/produto/${item.product?.slug || item.product?.id}" style="background-color: #ea580c; color: white; padding: 8px 16px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 12px; display: inline-block;">
                Bedøm vare
              </a>
            </td>
          </tr>
        `;
      }).join('');
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 12px;">
          Hvordan var din oplevelse?
        </h1>
        <p style="font-size: 14px; color: #475569;">Hej ${escapeHtml(userName) || 'Kære kunde'},</p>
        <p style="font-size: 14px; color: #475569;">
          Vi håber, du er glad for varerne fra din seneste ordre hos <strong>${escapeHtml(storeName)}</strong>!
        </p>
        <p style="font-size: 14px; color: #475569;">
          Din mening betyder meget for os og hjælper andre kunder med at vælge de bedste løsninger til brænde, træpiller og opvarmning.
        </p>
        
        <h3 style="font-size: 15px; font-weight: bold; margin-top: 30px; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Del din anmeldelse
        </h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div style="text-align: center; margin-top: 35px; margin-bottom: 30px; font-size: 13px; color: #475569;">
          <p>Tusind tak fordi du tager dig tid til at dele din oplevelse med os.</p>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}
        </div>
      </div>
    `;

    return sendEmail({
      to: userEmail,
      subject: `Hvordan var din oplevelse? Bedøm din ordre #${orderId} - ${storeName}`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 6. Admin Low Stock Alert (Advarsel om lavt lager)
export async function sendLowStockAlertEmail(
  productTitle: string,
  variationName: string | null,
  currentStock: number,
  threshold: number,
  adminEmail: string,
  storeUrl: string,
  productId: string
) {
  try {
    const { logo, storeName, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 20px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 40px;"></div>`
      : `<div style="font-size: 18px; font-weight: bold; color: #ea580c; margin-bottom: 20px;">${escapeHtml(storeName)}</div>`;

    const productName = variationName ? `${productTitle} (${variationName})` : productTitle;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #dc2626; margin-top: 0; margin-bottom: 12px;">⚠️ Advarsel: Lavt lagerniveau</h1>
        <p style="font-size: 14px; color: #475569;">Til administratoren,</p>
        <p style="font-size: 14px; color: #475569;">Lagerbeholdningen for nedenstående vare er faldet under den indstillede advarselsgrænse (${threshold} stk.).</p>
        
        <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0; border-radius: 0 6px 6px 0;">
          <h3 style="margin-top: 0; color: #991b1b; font-size: 15px;">${escapeHtml(productName)}</h3>
          <p style="margin-bottom: 0; font-size: 15px; color: #1e293b;">
            <strong>Resterende lager: <span style="color: #dc2626; font-size: 18px;">${currentStock}</span> stk.</strong>
          </p>
        </div>
        
        <p style="margin-top: 30px; text-align: center; margin-bottom: 30px;">
          <a href="${storeUrl}/admin/products/${productId}/edit" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; display: inline-block;">
            Opdater lager i adminpanelet
          </a>
        </p>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}
        </div>
      </div>
    `;

    return sendEmail({
      to: adminEmail,
      subject: `⚠️ [Lavt lager] ${productName} - Kun ${currentStock} stk. tilbage`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 7. Admin New Chat Message Notification (Ny besked i kundechat)
export async function sendAdminNewChatMessageEmail(
  guestName: string,
  guestEmail: string | null,
  messageContent: string,
  adminEmail: string,
  storeUrl: string
) {
  try {
    const { logo, storeName, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 20px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 40px;"></div>`
      : `<div style="font-size: 18px; font-weight: bold; color: #ea580c; margin-bottom: 20px;">${escapeHtml(storeName)}</div>`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 12px;">💬 Ny besked i kundeservice-chatten</h1>
        <p style="font-size: 14px; color: #475569;">En besøgende har sendt en besked via webshoppens online chat.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
          <tr>
            <td style="padding: 12px; font-size: 13px; font-weight: bold; width: 100px; color: #64748b;">Fra:</td>
            <td style="padding: 12px; font-size: 13px; color: #0f172a;">
              <strong>${escapeHtml(guestName) || 'Besøgende'}</strong>
              ${guestEmail ? ` &lt;<a href="mailto:${guestEmail}" style="color: #2563eb;">${escapeHtml(guestEmail)}</a>&gt;` : ''}
            </td>
          </tr>
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 12px; vertical-align: top; font-size: 13px; font-weight: bold; color: #64748b;">Besked:</td>
            <td style="padding: 12px; font-size: 13px; color: #1e293b; font-style: italic; line-height: 1.5;">
              "${escapeHtml(messageContent)}"
            </td>
          </tr>
        </table>
        
        <p style="margin-top: 30px; text-align: center; margin-bottom: 30px;">
          <a href="${storeUrl}/admin/chat" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 13px; display: inline-block;">
            Svar i admin-chatten
          </a>
        </p>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}
        </div>
      </div>
    `;

    const replyTo = guestEmail
      ? (guestName ? `"${guestName}" <${guestEmail}>` : guestEmail)
      : undefined;

    return sendEmail({
      to: adminEmail,
      replyTo,
      subject: `💬 [Kundechat] Ny besked fra ${escapeHtml(guestName) || 'Besøgende'}`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 8. Newsletter Welcome Email for Client (Velkomstmail til nyhedsbrev med 200 kr. rabatkode)
export async function sendNewsletterWelcomeEmail(userEmail: string) {
  try {
    const { logo, storeName, storeEmail, storeAddress } = await getTransporter().catch(() => ({
      logo: '',
      storeName: 'DK Wood',
      storeEmail: 'kemd622@gmail.com',
      storeAddress: 'Danmark'
    }));
    
    const logoHtml = logo
      ? `<div style="text-align: left; margin-bottom: 25px;"><img src="${logo}" alt="${escapeHtml(storeName)}" style="max-height: 48px;"></div>`
      : `<div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-bottom: 25px;">${escapeHtml(storeName)}</div>`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6; padding: 25px; background: #ffffff;">
        ${logoHtml}
        <h1 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 12px;">
          🎁 Velkommen! Få 200 kr. i rabat på din næste bestilling
        </h1>
        
        <p style="font-size: 14px; color: #475569; margin-bottom: 16px;">
          Det glæder os meget at byde dig velkommen til vores nyhedsbrev! 🌿
        </p>
        <p style="font-size: 14px; color: #475569; margin-bottom: 25px;">
          Som velkomstgave giver vi dig <strong>200 kr. i direkte rabat</strong> til brug på din næste bestilling af træpiller, brænde, brændeovne eller tilbehør!
        </p>
        
        <div style="background-color: #fff7ed; border: 2px dashed #ea580c; padding: 22px; text-align: center; border-radius: 8px; margin-bottom: 25px;">
          <p style="margin: 0; font-size: 13px; color: #c2410c; text-transform: uppercase; letter-spacing: 1px; font-weight: bold;">
            Din personlige rabatkode:
          </p>
          <p style="margin: 10px 0 0 0; font-size: 26px; font-weight: 800; color: #ea580c; letter-spacing: 3px; font-family: monospace;">
            🏷️ BH874XP
          </p>
        </div>
        
        <p style="font-size: 13px; color: #64748b; margin-bottom: 25px; text-align: center;">
          Indtast koden ved betaling i kurven — uden minimumsbeløb! 🛒
        </p>
        
        <h3 style="font-size: 15px; font-weight: bold; margin-bottom: 12px; color: #0f172a; border-bottom: 2px solid #ea580c; padding-bottom: 6px;">
          Eksklusive fordele ved ${escapeHtml(storeName)}-nyhedsbrevet:
        </h3>
        <ul style="font-size: 13px; color: #475569; padding-left: 20px; margin-bottom: 25px; line-height: 1.8;">
          <li>✨ Sæsonkampagner og eksklusive rabatter</li>
          <li>🔥 Nyheder om ovntørret brænde, briketter og ENplus A1-certificerede træpiller</li>
          <li>💡 Ekspertråd om effektiv opvarmning og vedligeholdelse af brændeovne og pilleovne</li>
        </ul>
        
        <div style="text-align: center; margin: 35px 0;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL || ''}/shop" style="background-color: #ea580c; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; display: inline-block;">
            Udforsk produkter i webshoppen
          </a>
        </div>
        
        <div style="text-align: center; margin-top: 35px; margin-bottom: 25px; font-size: 13px; color: #475569;">
          <p style="font-weight: bold; color: #ea580c; margin-bottom: 4px;">🔥 Teamet hos ${escapeHtml(storeName)}</p>
          <p style="margin-top: 0; font-size: 12px; color: #64748b;">Kontakt: ${storeEmail}</p>
        </div>
        
        <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; text-align: center; font-size: 11px; color: #94a3b8;">
          <strong style="color: #64748b;">${escapeHtml(storeName)}</strong><br/>
          ${escapeHtml(storeAddress)}
        </div>
      </div>
    `;

    return sendEmail({
      to: userEmail,
      subject: `Velkommen til ${storeName}! Din rabatkode på 200 kr. 🎁`,
      html
    });
  } catch (e) {
    console.error(e);
  }
}

// 9. Supervision Live Admin Alert Email
export async function sendAdminAlertEmail({
  title,
  message,
  details,
}: {
  title: string;
  message: string;
  details?: Record<string, any>;
}) {
  try {
    const settingsDb = await prisma.setting.findMany({
      where: { key: { in: ['CONTACT_RECEIVER_EMAIL', 'SMTP_USER'] } }
    });
    const sMap = settingsDb.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {} as Record<string, string>);
    const recipient = sMap['CONTACT_RECEIVER_EMAIL'] || sMap['SMTP_USER'] || 'kemd622@gmail.com';

    let detailsHtml = '';
    if (details && Object.keys(details).length > 0) {
      detailsHtml = `
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 15px; margin-top: 15px;">
          <table style="width: 100%; font-size: 13px; color: #334155;">
            ${Object.entries(details).map(([k, v]) => `
              <tr>
                <td style="padding: 4px 8px; font-weight: bold; width: 140px; vertical-align: top;">${escapeHtml(k)}:</td>
                <td style="padding: 4px 8px; font-family: monospace;">${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : String(v))}</td>
              </tr>
            `).join('')}
          </table>
        </div>
      `;
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1e293b;">
        <div style="background-color: #ef4444; color: white; padding: 12px 20px; border-radius: 6px 6px 0 0; font-size: 16px; font-weight: bold;">
          ⚠️ Live-overvågning af webshoppen: ${escapeHtml(title)}
        </div>
        <div style="border: 1px solid #e2e8f0; border-top: none; padding: 20px; border-radius: 0 0 6px 6px; background: white;">
          <p style="font-size: 14px; line-height: 1.6; margin-top: 0;">${escapeHtml(message)}</p>
          ${detailsHtml}
          <p style="font-size: 12px; color: #64748b; margin-top: 25px; border-top: 1px solid #f1f5f9; padding-top: 10px;">
            Automatisk advarsel genereret af webshoppens overvågningssystem.
          </p>
        </div>
      </div>
    `;

    return sendEmail({
      to: recipient,
      subject: `🚨 [Webshop-advarsel] ${title}`,
      html,
    });
  } catch (err) {
    console.error('Fejl ved afsendelse af administrator-advarsel:', err);
  }
}
