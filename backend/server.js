import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import {
  nextInvoiceNumber, createBooking, getBookingByInvoice, markPaid, getDb,
} from './db.js';
import twilio from 'twilio';
import nodemailer from 'nodemailer';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json());

let twilioClient = null;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

let mailTransport = null;
if (process.env.SMTP_HOST) {
  mailTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

const TO_NUMBER = process.env.BUSINESS_PHONE || '2107489759';

function bookingToSmsBody(b) {
  let body = `Holy Scrap booking — Invoice ${b.invoice_number}\n`;
  body += `Name: ${b.name}\nPhone: ${b.phone}\n`;
  if (b.email) body += `Email: ${b.email}\n`;
  body += `Service: ${b.service}\nWhen: ${b.when_needed}\nAddress/ZIP: ${b.address}\nBest time: ${b.best_time}\n`;
  if (b.notes) body += `Notes: ${b.notes}\n`;
  if (b.year) body += `Vehicle: ${b.year} ${b.vehicle}\nCondition: ${b.condition}\nTitle: ${b.title}\n`;
  if (b.items) body += `Items: ${b.items}\n`;
  if (b.equipment) body += `Equipment: ${b.equipment}\nLength: ${b.length}\n`;
  if (b.crew) body += `Crew: ${b.crew}\nHours: ${b.hours}\n`;
  if (b.labor_notes) body += `Labor notes: ${b.labor_notes}\n`;
  body += `\nReply to this text or call ${TO_NUMBER} to confirm.`;
  return body;
}

async function sendSms(to, body) {
  if (!twilioClient) {
    console.warn('Twilio not configured — SMS skipped');
    return { skipped: true };
  }
  return twilioClient.messages.create({
    body,
    from: process.env.TWILIO_FROM_NUMBER,
    to,
  });
}

async function sendEmail(to, subject, html) {
  if (!mailTransport || !to) {
    console.warn('SMTP not configured or no email — email skipped');
    return { skipped: true };
  }
  return mailTransport.sendMail({
    from: process.env.SMTP_FROM || 'Holy Scrap <noreply@holyscrap.local>',
    to,
    subject,
    html,
  });
}

function formatPhone(n) {
  const s = String(n).replace(/\D/g, '');
  if (s.length === 10) return `(${s.slice(0,3)}) ${s.slice(3,6)}-${s.slice(6)}`;
  return n;
}

app.post('/api/bookings', async (req, res) => {
  try {
    const {
      name, phone, email, service, when_needed, address, best_time, notes,
      year, vehicle, condition, title, items, equipment, length, crew, hours, labor_notes,
    } = req.body;

    if (!name || !phone || !service || !address) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const invoiceNumber = nextInvoiceNumber();
    const booking = createBooking({
      invoice_number: invoiceNumber,
      name, phone, email: email || null,
      service, when_needed: when_needed || null,
      address, best_time: best_time || null, notes: notes || null,
      year: year || null, vehicle: vehicle || null, condition: condition || null, title: title || null,
      items: items || null, equipment: equipment || null, length: length || null,
      crew: crew || null, hours: hours || null, labor_notes: labor_notes || null,
    });

    const smsBody = bookingToSmsBody(booking);
    let smsResult = { skipped: true };
    try {
      smsResult = await sendSms(TO_NUMBER, smsBody);
      if (!smsResult.skipped) {
        getDb().prepare('UPDATE bookings SET sms_sent = 1 WHERE invoice_number = ?').run(invoiceNumber);
      }
    } catch (err) {
      console.error('SMS send failed:', err.message);
    }

    let emailResult = { skipped: true };
    try {
      emailResult = await sendEmail(
        email,
        `Holy Scrap booking confirmed — Invoice ${invoiceNumber}`,
        `<h2>Holy Scrap Booking</h2><p>Invoice: <strong>${invoiceNumber}</strong></p><p>Thanks ${name}, we received your ${service} request.</p><p>We’ll text ${phone} shortly. You can also call or text us at <a href="tel:${TO_NUMBER}">${formatPhone(TO_NUMBER)}</a>.</p>`
      );
      if (!emailResult.skipped) {
        getDb().prepare('UPDATE bookings SET email_sent = 1 WHERE invoice_number = ?').run(invoiceNumber);
      }
    } catch (err) {
      console.error('Email send failed:', err.message);
    }

    return res.json({
      ok: true,
      invoice_number: invoiceNumber,
      sms_sent: !smsResult.skipped,
      email_sent: !emailResult.skipped,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/bookings/:invoice_number', (req, res) => {
  const b = getBookingByInvoice(req.params.invoice_number);
  if (!b) return res.status(404).json({ error: 'Not found' });
  return res.json(b);
});

app.post('/api/stripe/checkout', async (req, res) => {
  try {
    const { invoice_number, email, amount_cents } = req.body;
    if (!invoice_number) return res.status(400).json({ error: 'Missing invoice_number' });
    const stripe = (await import('stripe')).default(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `Holy Scrap — Invoice ${invoice_number}` },
          unit_amount: Number(amount_cents) || Number(process.env.STRIPE_DEFAULT_AMOUNT_CENTS) || 5000,
        },
        quantity: 1,
      }],
      metadata: { invoice_number },
      customer_email: email || undefined,
      success_url: `${process.env.FRONTEND_ORIGIN || 'https://yourdomain.com'}/book.html?paid=1&inv=${invoice_number}`,
      cancel_url: `${process.env.FRONTEND_ORIGIN || 'https://yourdomain.com'}/pay.html`,
    });
    return res.json({ url: session.url });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Stripe error' });
  }
});

app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {  const sig = req.headers['stripe-signature'];
  let event;
  try {
    const stripe = (await import('stripe')).default(process.env.STRIPE_SECRET_KEY);
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const inv = session.metadata?.invoice_number;
    if (inv) {
      markPaid(inv, session.id);
      console.log('Paid:', inv);
    }
  }

  return res.json({ received: true });
});

app.listen(PORT, () => {
  console.log(`Holy Scrap backend listening on :${PORT}`);
});
