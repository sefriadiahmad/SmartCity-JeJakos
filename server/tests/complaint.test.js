const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const { app } = require('../src/app');
const db = require('../src/config/db');
const BookingModel = require('../src/models/booking.model');

async function runTests() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const origin = `http://localhost:${server.address().port}`;
  const baseUrl = `${origin}/api/complaints`;
  const adminBaseUrl = `${origin}/api/admin/complaints`;
  const token = (id, role) => jwt.sign({ id, role }, process.env.JWT_SECRET);
  const adminToken = token(1, 'admin');
  const ownerToken = token(2, 'pemilik');
  const tenantToken = token(5, 'pencari');
  const otherTenantToken = token(6, 'pencari');

  let bookingId;
  const createdComplaintIds = [];

  try {
    bookingId = await BookingModel.create({
      room_id: 1,
      tenant_id: 5,
      status: 'active',
      check_in_date: '2026-11-01',
    });

    // 1. Auth & validation checks
    const unauthenticated = await fetch(baseUrl);
    assert.strictEqual(unauthenticated.status, 401);

    const invalid = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify({ booking_id: bookingId, subject: 'AC', description: 'Pendek' }),
    });
    assert.strictEqual(invalid.status, 400);

    // 2. Tenant creates owner-targeted complaint (default target='owner')
    const createdOwner = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify({
        booking_id: bookingId,
        subject: 'AC rusak',
        description: 'AC kamar tidak mengeluarkan udara dingin sejak semalam.',
      }),
    });
    assert.strictEqual(createdOwner.status, 201);
    const ownerComplaintData = await createdOwner.json();
    const ownerComplaintId = ownerComplaintData.complaint.id;
    createdComplaintIds.push(ownerComplaintId);
    assert.strictEqual(ownerComplaintData.complaint.status, 'open');
    assert.strictEqual(ownerComplaintData.complaint.target, 'owner');
    assert.strictEqual(ownerComplaintData.complaint.flow, 'incoming');

    // 3. Tenant & Owner create admin-targeted complaints without booking_id
    const createdAdminByTenant = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify({
        target: 'admin',
        category: 'Kendala Teknis',
        subject: 'Peta tidak memuat di ponsel',
        description: 'Saat membuka halaman pencarian di ponsel, peta sering lambat muncul.',
      }),
    });
    assert.strictEqual(createdAdminByTenant.status, 201);
    const tenantAdminComplaint = (await createdAdminByTenant.json()).complaint;
    createdComplaintIds.push(tenantAdminComplaint.id);
    assert.strictEqual(tenantAdminComplaint.target, 'admin');
    assert.strictEqual(tenantAdminComplaint.booking_id, null);
    assert.strictEqual(tenantAdminComplaint.category, 'Kendala Teknis');

    const createdAdminByOwner = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        target: 'admin',
        category: 'Pembayaran & Tagihan',
        subject: 'Laporan konfirmasi pembayaran',
        description: 'Mohon bantu cek status pembayaran QRIS penghuni bulan ini.',
      }),
    });
    assert.strictEqual(createdAdminByOwner.status, 201);
    const ownerAdminComplaint = (await createdAdminByOwner.json()).complaint;
    createdComplaintIds.push(ownerAdminComplaint.id);
    assert.strictEqual(ownerAdminComplaint.target, 'admin');

    // 4. Separation of owner vs admin complaint lists
    const tenantOwnerList = await (
      await fetch(`${baseUrl}?target=owner`, { headers: { Authorization: `Bearer ${tenantToken}` } })
    ).json();
    assert.ok(tenantOwnerList.complaints.some((c) => c.id === ownerComplaintId));
    assert.ok(!tenantOwnerList.complaints.some((c) => c.id === tenantAdminComplaint.id));

    const tenantAdminList = await (
      await fetch(`${baseUrl}?target=admin`, { headers: { Authorization: `Bearer ${tenantToken}` } })
    ).json();
    assert.ok(tenantAdminList.complaints.some((c) => c.id === tenantAdminComplaint.id));
    assert.ok(!tenantAdminList.complaints.some((c) => c.id === ownerComplaintId));

    const ownerInboxList = await (
      await fetch(`${baseUrl}?target=owner`, { headers: { Authorization: `Bearer ${ownerToken}` } })
    ).json();
    assert.ok(ownerInboxList.complaints.some((c) => c.id === ownerComplaintId));
    assert.ok(!ownerInboxList.complaints.some((c) => c.id === ownerAdminComplaint.id));

    const ownerAdminList = await (
      await fetch(`${baseUrl}?target=admin`, { headers: { Authorization: `Bearer ${ownerToken}` } })
    ).json();
    assert.ok(ownerAdminList.complaints.some((c) => c.id === ownerAdminComplaint.id));
    assert.ok(!ownerAdminList.complaints.some((c) => c.id === ownerComplaintId));

    // 5. Access control checks
    const forbiddenDetail = await fetch(`${baseUrl}/${ownerComplaintId}`, {
      headers: { Authorization: `Bearer ${otherTenantToken}` },
    });
    assert.strictEqual(forbiddenDetail.status, 403);

    const forbiddenAdminComplaintDetail = await fetch(`${baseUrl}/${ownerAdminComplaint.id}`, {
      headers: { Authorization: `Bearer ${tenantToken}` },
    });
    assert.strictEqual(forbiddenAdminComplaintDetail.status, 403);

    // 6. Admin permissions: read-only on owner complaints, actionable on admin complaints
    const adminCreate = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        target: 'admin',
        subject: 'Tes admin',
        description: 'Admin tidak boleh membuat tiket pengaduan.',
      }),
    });
    assert.strictEqual(adminCreate.status, 403);

    // Admin CANNOT respond to or update status on owner-targeted complaint
    const adminRespondOwner = await fetch(`${baseUrl}/${ownerComplaintId}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ content: 'Admin mencoba membalas tiket pemilik.' }),
    });
    assert.strictEqual(adminRespondOwner.status, 403);

    const adminRespondOwnerViaAdminRoute = await fetch(`${adminBaseUrl}/${ownerComplaintId}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ content: 'Admin mencoba membalas tiket pemilik.' }),
    });
    assert.strictEqual(adminRespondOwnerViaAdminRoute.status, 403);

    const adminUpdateOwnerStatus = await fetch(`${baseUrl}/${ownerComplaintId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.strictEqual(adminUpdateOwnerStatus.status, 403);

    const adminUpdateOwnerStatusViaAdminRoute = await fetch(`${adminBaseUrl}/${ownerComplaintId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.strictEqual(adminUpdateOwnerStatusViaAdminRoute.status, 403);

    // Owner & Tenant CANNOT respond to or update status on admin-targeted complaints
    const ownerUpdateAdminComplaint = await fetch(`${baseUrl}/${ownerAdminComplaint.id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.strictEqual(ownerUpdateAdminComplaint.status, 403);

    const tenantRespondAdminComplaint = await fetch(`${baseUrl}/${tenantAdminComplaint.id}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify({ content: 'Penyewa mencoba membalas tiket admin.' }),
    });
    assert.strictEqual(tenantRespondAdminComplaint.status, 403);

    // Admin CAN respond to and process (in_progress -> resolved) admin-targeted complaints
    const adminReply = await fetch(`${adminBaseUrl}/${ownerAdminComplaint.id}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ content: 'Tim JeJakos sedang memeriksa status pembayaran QRIS terkait.' }),
    });
    assert.strictEqual(adminReply.status, 201);
    const adminReplyData = await adminReply.json();
    assert.strictEqual(adminReplyData.complaint.responses.length, 1);

    const adminInProgress = await fetch(`${adminBaseUrl}/${ownerAdminComplaint.id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'in_progress' }),
    });
    assert.strictEqual(adminInProgress.status, 200);
    const inProgressData = await adminInProgress.json();
    assert.strictEqual(inProgressData.complaint.status, 'in_progress');
    assert.strictEqual(inProgressData.complaint.flow, 'incoming');

    const adminResolved = await fetch(`${adminBaseUrl}/${ownerAdminComplaint.id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.strictEqual(adminResolved.status, 200);
    const adminResolvedData = await adminResolved.json();
    assert.strictEqual(adminResolvedData.complaint.status, 'resolved');
    assert.strictEqual(adminResolvedData.complaint.flow, 'outgoing');

    // 7. Owner responds & resolves owner-targeted complaint
    const response = await fetch(`${baseUrl}/${ownerComplaintId}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ content: 'Teknisi akan datang besok pagi.' }),
    });
    assert.strictEqual(response.status, 201);
    assert.strictEqual((await response.json()).complaint.responses.length, 1);

    const status = await fetch(`${baseUrl}/${ownerComplaintId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.strictEqual(status.status, 200);
    const resolvedData = await status.json();
    assert.strictEqual(resolvedData.complaint.status, 'resolved');
    assert.strictEqual(resolvedData.complaint.flow, 'outgoing');

    const tenantStatus = await fetch(`${baseUrl}/${ownerComplaintId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify({ status: 'open' }),
    });
    assert.strictEqual(tenantStatus.status, 403);

    // 8. Admin monitoring endpoints (read-only: incoming vs outgoing, target filtering, summary)
    const nonAdminMonitor = await fetch(adminBaseUrl, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.strictEqual(nonAdminMonitor.status, 403);

    const adminMonitorIncoming = await fetch(`${adminBaseUrl}?flow=incoming&limit=50`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminMonitorIncoming.status, 200);
    const incomingJson = await adminMonitorIncoming.json();
    assert.ok(incomingJson.summary && typeof incomingJson.summary.incoming === 'number');
    assert.ok(incomingJson.complaints.some((c) => c.id === tenantAdminComplaint.id));
    assert.ok(!incomingJson.complaints.some((c) => c.id === ownerComplaintId));

    const adminMonitorOutgoing = await fetch(`${adminBaseUrl}?flow=outgoing&limit=50`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminMonitorOutgoing.status, 200);
    const outgoingJson = await adminMonitorOutgoing.json();
    assert.ok(outgoingJson.complaints.some((c) => c.id === ownerComplaintId));
    assert.ok(!outgoingJson.complaints.some((c) => c.id === tenantAdminComplaint.id));

    const adminMonitorTargetAdmin = await fetch(`${adminBaseUrl}?target=admin&limit=50`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminMonitorTargetAdmin.status, 200);
    const targetAdminJson = await adminMonitorTargetAdmin.json();
    assert.ok(targetAdminJson.complaints.every((c) => c.target === 'admin'));
    assert.ok(targetAdminJson.complaints.some((c) => c.id === tenantAdminComplaint.id));
    assert.ok(targetAdminJson.complaints.some((c) => c.id === ownerAdminComplaint.id));

    const adminDetailRes = await fetch(`${adminBaseUrl}/${ownerComplaintId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminDetailRes.status, 200);
    const adminDetailJson = await adminDetailRes.json();
    assert.strictEqual(adminDetailJson.complaint.id, ownerComplaintId);
    assert.strictEqual(adminDetailJson.complaint.responses.length, 1);
  } finally {
    for (const id of createdComplaintIds) {
      await db.execute('DELETE FROM complaints WHERE id = ?', [id]);
    }
    if (bookingId) await BookingModel.delete(bookingId);
    server.close();
  }

  console.log('ALL COMPLAINT TESTS PASSED');
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Complaint test failed:', err);
  process.exit(1);
});
