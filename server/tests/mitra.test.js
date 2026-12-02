const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const { app } = require('../src/app');
const db = require('../src/config/db');

async function runTests() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}/api`;

  console.log(`Mitra test server running on port ${port}`);

  // Seeded owner Pak Budi (id: 2) & pencari Ari (id: 5)
  const ownerToken = jwt.sign(
    { id: 2, email: 'budi.pemilik@gmail.com', role: 'pemilik' },
    process.env.JWT_SECRET
  );
  const pencariToken = jwt.sign(
    { id: 5, email: 'ari.pencari@gmail.com', role: 'pencari' },
    process.env.JWT_SECRET
  );

  let createdBookingId = null;
  let createdInvoiceId = null;
  let createdCancelInvId = null;
  let createdReviewId = null;

  try {
    // 1. Access control: pencari cannot access /api/mitra/*
    console.log('1. Testing RBAC on /api/mitra/overview...');
    const forbidRes = await fetch(`${baseUrl}/mitra/overview`, {
      headers: { Authorization: `Bearer ${pencariToken}` },
    });
    assert.strictEqual(forbidRes.status, 403);

    // 2. Mitra overview
    console.log('2. Testing GET /api/mitra/overview...');
    const ovRes = await fetch(`${baseUrl}/mitra/overview`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const ovData = await ovRes.json();
    assert.strictEqual(ovRes.status, 200, JSON.stringify(ovData));
    assert.ok(ovData.profile);
    assert.ok(ovData.onboarding);
    assert.strictEqual(ovData.onboarding.totalSteps, 4);
    assert.ok(ovData.subscription);

    // 3. Partner profile update
    console.log('3. Testing PUT /api/mitra/profile...');
    const profRes = await fetch(`${baseUrl}/mitra/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        business_name: 'Berkah Hunian Mendalo',
        reminder_days_before: 5,
      }),
    });
    const profData = await profRes.json();
    assert.strictEqual(profRes.status, 200);
    assert.strictEqual(profData.profile.reminder_days_before, 5);

    // 4. Subscription plans & test-mode checkout
    console.log('4. Testing GET /api/mitra/subscription & checkout...');
    const subRes = await fetch(`${baseUrl}/mitra/subscription`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const subData = await subRes.json();
    assert.strictEqual(subRes.status, 200);
    assert.ok(subData.plans.length >= 4);

    // 5. Manual tenancy lifecycle (M4.3 & M4.4)
    console.log('5. Testing manual tenancy create -> extend -> terminate...');
    const manRes = await fetch(`${baseUrl}/mitra/tenants/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        room_id: 2,
        tenant_name: 'Penghuni Uji Manual',
        tenant_phone: '081233445566',
        check_in_date: '2026-12-01',
        create_initial_invoice: true,
        invoice_paid: false,
      }),
    });
    const manData = await manRes.json();
    assert.strictEqual(manRes.status, 201, JSON.stringify(manData));
    createdBookingId = manData.booking_id;

    // Extend tenancy
    const extRes = await fetch(`${baseUrl}/mitra/tenants/${createdBookingId}/extend`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ new_check_out_date: '2027-01-01', create_invoice: false }),
    });
    assert.strictEqual(extRes.status, 200);

    // 6. Manual additional invoice + partial payment + cancel (M5.2, M5.5, §9.3)
    console.log('6. Testing manual invoice creation, partial payment, and cancel...');
    const invCreateRes = await fetch(`${baseUrl}/invoices/manual-create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        booking_id: createdBookingId,
        invoice_type: 'additional',
        description: 'Token Listrik Desember',
        amount: 100000,
        due_date: '2026-12-10',
      }),
    });
    const invCreateData = await invCreateRes.json();
    assert.strictEqual(invCreateRes.status, 201, JSON.stringify(invCreateData));
    createdInvoiceId = invCreateData.invoice.id;

    // Partial payment (40,000 of 100,000)
    const partRes = await fetch(`${baseUrl}/invoices/${createdInvoiceId}/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        payment_method: 'manual',
        paid_amount: 40000,
        payment_ref: 'Cicilan 1',
      }),
    });
    const partData = await partRes.json();
    assert.strictEqual(partRes.status, 200, JSON.stringify(partData));
    assert.strictEqual(partData.invoice.status, 'partial');
    assert.strictEqual(partData.invoice.paid_amount, 40000);

    // Cancel another unpaid invoice
    const inv2Res = await fetch(`${baseUrl}/invoices/manual-create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        booking_id: createdBookingId,
        invoice_type: 'adjustment',
        description: 'Salah input',
        amount: 25000,
        due_date: '2026-12-15',
      }),
    });
    const inv2Data = await inv2Res.json();
    createdCancelInvId = inv2Data.invoice.id;

    const cancelRes = await fetch(`${baseUrl}/invoices/${createdCancelInvId}/cancel`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ reason: 'Salah input nominal tagihan' }),
    });
    const cancelData = await cancelRes.json();
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelData.invoice.status, 'cancelled');

    // Terminate tenancy (should restore room 2 to available)
    const termRes = await fetch(`${baseUrl}/mitra/tenants/${createdBookingId}/terminate`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ effective_date: '2026-12-02', reason: 'Selesai uji coba' }),
    });
    assert.strictEqual(termRes.status, 200);

    // 7. Reviews reply & export
    console.log('7. Testing GET /api/mitra/reviews & export...');
    const revRes = await fetch(`${baseUrl}/mitra/reviews`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const revData = await revRes.json();
    assert.strictEqual(revRes.status, 200);
    assert.ok(revData.summary);

    // Insert temporary review to test owner reply
    const [rIns] = await db.execute(
      `INSERT INTO reviews (kos_id, booking_id, user_id, rating, content) VALUES (1, ?, 5, 5, 'Kos nyaman dan bersih')`,
      [createdBookingId]
    );
    createdReviewId = rIns.insertId;

    const replyRes = await fetch(`${baseUrl}/mitra/reviews/${createdReviewId}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ reply: 'Terima kasih sudah menghuni kos kami!' }),
    });
    const replyData = await replyRes.json();
    assert.strictEqual(replyRes.status, 200);
    assert.strictEqual(replyData.review.owner_reply, 'Terima kasih sudah menghuni kos kami!');

    const expRes = await fetch(`${baseUrl}/mitra/export/report`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const expData = await expRes.json();
    assert.strictEqual(expRes.status, 200);
    assert.ok(Array.isArray(expData.tenants));
    assert.ok(Array.isArray(expData.invoices));

    console.log('\nAll Mitra portal tests PASSED!');
  } finally {
    if (createdReviewId) await db.execute('DELETE FROM reviews WHERE id = ?', [createdReviewId]);
    if (createdCancelInvId) await db.execute('DELETE FROM invoices WHERE id = ?', [createdCancelInvId]);
    if (createdInvoiceId) await db.execute('DELETE FROM invoices WHERE id = ?', [createdInvoiceId]);
    if (createdBookingId) {
      await db.execute('DELETE FROM invoices WHERE booking_id = ?', [createdBookingId]);
      await db.execute('DELETE FROM bookings WHERE id = ?', [createdBookingId]);
      await db.execute("UPDATE rooms SET is_available = 1, room_status = 'available' WHERE id = 2");
    }
    server.close();
    await db.end();
  }
}

runTests().catch((err) => {
  console.error('Mitra test failed:', err);
  process.exit(1);
});
