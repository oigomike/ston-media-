require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('.'));

const {
  CONSUMER_KEY,
  CONSUMER_SECRET,
  BUSINESS_SHORT_CODE,
  PASSKEY,
  MPESA_URL,
  AUTH_URL,
  CALLBACK_URL,
  PORT
} = process.env;

// ── Generate Access Token ──────────────────────────────────
async function getToken() {
  const auth = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64');
  const res = await axios.get(AUTH_URL, {
    headers: { Authorization: `Basic ${auth}` }
  });
  return res.data.access_token;
}

// ── STK Push ───────────────────────────────────────────────
app.post('/mpesa/stkpush', async (req, res) => {
  const { phone, amount, description } = req.body;

  if (!phone || !amount) {
    return res.status(400).json({ error: 'Phone and amount are required' });
  }

  // Format phone: remove leading 0 or + and ensure 254XXXXXXXXX
  const formattedPhone = phone.replace(/^\+/, '').replace(/^0/, '254');

  const timestamp = new Date().toISOString().replace(/[-T:.Z]/g, '').slice(0, 14);
  const password = Buffer.from(`${BUSINESS_SHORT_CODE}${PASSKEY}${timestamp}`).toString('base64');

  try {
    const token = await getToken();

    const response = await axios.post(MPESA_URL, {
      BusinessShortCode: BUSINESS_SHORT_CODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.ceil(amount),
      PartyA: formattedPhone,
      PartyB: BUSINESS_SHORT_CODE,
      PhoneNumber: formattedPhone,
      CallBackURL: CALLBACK_URL,
      AccountReference: "Ston's Media",
      TransactionDesc: description || 'Merchandise Purchase'
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });

    res.json({ success: true, data: response.data });

  } catch (err) {
    const msg = err.response?.data || err.message;
    console.error('STK Push Error:', JSON.stringify(msg, null, 2));
    res.status(500).json({ error: msg });
  }
});

// ── M-Pesa Callback ────────────────────────────────────────
app.post('/mpesa/callback', (req, res) => {
  const body = req.body?.Body?.stkCallback;
  if (body?.ResultCode === 0) {
    const items = body.CallbackMetadata?.Item || [];
    const get = (name) => items.find(i => i.Name === name)?.Value;
    console.log('✅ Payment received:', {
      amount: get('Amount'),
      receipt: get('MpesaReceiptNumber'),
      phone: get('PhoneNumber'),
      date: get('TransactionDate')
    });
  } else {
    console.log('❌ Payment failed:', body?.ResultDesc);
  }
  res.json({ ResultCode: 0, ResultDesc: 'Success' });
});

app.listen(PORT || 3000, () => {
  console.log(`✅ Ston's Media server running on http://localhost:${PORT || 3000}`);
});
