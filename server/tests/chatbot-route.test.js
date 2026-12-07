const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const { app } = require('../src/app');
const db = require('../src/config/db');
const ChatbotModel = require('../src/models/chatbot.model');
const ChatbotController = require('../src/controllers/chatbot.controller');

async function runTests() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}/api/chatbot`;
  const adminBaseUrl = `http://localhost:${port}/api/admin`;

  console.log(`--- Chatbot Route, Guest Access & Personalization Test Suite on port ${port} ---`);

  // Tokens for actors (id: 1 admin, id: 2 pemilik, id: 5 pencari Ari, id: 6 pencari Dina)
  const adminToken = jwt.sign(
    { id: 1, email: 'admin@jejakos.id', role: 'admin' },
    process.env.JWT_SECRET
  );
  const ownerToken = jwt.sign(
    { id: 2, email: 'budi.pemilik@gmail.com', role: 'pemilik' },
    process.env.JWT_SECRET
  );
  const pencariToken = jwt.sign(
    { id: 5, email: 'ari.pencari@gmail.com', role: 'pencari' },
    process.env.JWT_SECRET
  );
  const pencariDinaToken = jwt.sign(
    { id: 6, email: 'dina.pencari@gmail.com', role: 'pencari' },
    process.env.JWT_SECRET
  );

  const sessionId = `test_ses_${Date.now()}`;
  const guestSessionId = `guest_ses_${Date.now()}`;

  try {
    ChatbotController.resetGuestUsage();

    // ------------------------------------------------------------
    // 1. Guest Access (Unauthenticated) — Context, Message, No DB Log, 5/day Limit
    // ------------------------------------------------------------
    console.log('1a. Testing GET /api/chatbot/context as guest (200)...');
    const guestCtxRes = await fetch(`${baseUrl}/context`);
    assert.strictEqual(guestCtxRes.status, 200);
    const guestCtxData = await guestCtxRes.json();
    assert.strictEqual(guestCtxData.is_authenticated, false);
    assert.strictEqual(guestCtxData.personalized, false);
    assert.strictEqual(guestCtxData.daily_usage.limit, 5);
    assert.strictEqual(guestCtxData.daily_usage.used, 0);
    assert.strictEqual(guestCtxData.daily_usage.remaining, 5);
    assert.ok(Array.isArray(guestCtxData.quick_prompts) && guestCtxData.quick_prompts.length === 4);

    console.log('1b. Testing POST /api/chatbot/message empty message as guest (400)...');
    const emptyGuestRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.strictEqual(emptyGuestRes.status, 400);

    console.log('1c. Testing POST /api/chatbot/message as guest (200, not logged in DB)...');
    const [[beforeGuestCountRow]] = await db.execute('SELECT COUNT(*) AS total FROM chatbot_logs');
    const beforeGuestCount = Number(beforeGuestCountRow.total || 0);

    const guestMsgRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Cari kos putra dekat UNJA budget 600rb ada WiFi',
        session_id: guestSessionId,
      }),
    });
    assert.strictEqual(guestMsgRes.status, 200);
    const guestMsgData = await guestMsgRes.json();
    assert.strictEqual(guestMsgData.is_guest, true);
    assert.strictEqual(guestMsgData.personalized, false);
    assert.strictEqual(guestMsgData.log_id, null);
    assert.strictEqual(guestMsgData.session_id, guestSessionId);
    assert.ok(typeof guestMsgData.message === 'string' && guestMsgData.message.length > 0);
    assert.ok(Array.isArray(guestMsgData.kos));
    assert.strictEqual(guestMsgData.daily_usage.used, 1);
    assert.strictEqual(guestMsgData.daily_usage.limit, 5);
    assert.strictEqual(guestMsgData.daily_usage.remaining, 4);

    // Ensure guest turn was NOT inserted into chatbot_logs (no DB schema change)
    const [[afterGuestCountRow]] = await db.execute('SELECT COUNT(*) AS total FROM chatbot_logs');
    assert.strictEqual(
      Number(afterGuestCountRow.total || 0),
      beforeGuestCount,
      'Guest chatbot turns must NOT be saved into chatbot_logs'
    );

    console.log('1d. Testing guest daily rate limit (Max 5 messages/day -> 429 on 6th)...');
    for (let i = 2; i <= 5; i++) {
      const r = await fetch(`${baseUrl}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Halo',
          session_id: guestSessionId,
          history: [{ role: 'user', content: 'Cari kos putra dekat UNJA' }],
        }),
      });
      assert.strictEqual(r.status, 200);
      const body = await r.json();
      assert.strictEqual(body.daily_usage.used, i);
      assert.strictEqual(body.daily_usage.remaining, 5 - i);
    }

    const guestBlockedRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Pesan tamu ke-6 yang harus ditolak' }),
    });
    assert.strictEqual(guestBlockedRes.status, 429);
    const guestBlockedData = await guestBlockedRes.json();
    assert.strictEqual(guestBlockedData.is_guest, true);
    assert.strictEqual(guestBlockedData.limit, 5);
    assert.strictEqual(guestBlockedData.remaining, 0);
    assert.ok(guestBlockedData.error.includes('tamu'));
    console.log('✓ Guest access, no-DB-log policy, and 5/day guest limit verified');

    // Reset guest usage so subsequent tests start clean
    ChatbotController.resetGuestUsage();

    // ------------------------------------------------------------
    // 2. Authenticated Context & Personalized Message Flow
    // ------------------------------------------------------------
    console.log('2a. Testing GET /api/chatbot/context as authenticated user (200, personalized)...');
    const authCtxRes = await fetch(`${baseUrl}/context`, {
      headers: { Authorization: `Bearer ${pencariToken}` },
    });
    assert.strictEqual(authCtxRes.status, 200);
    const authCtxData = await authCtxRes.json();
    assert.strictEqual(authCtxData.is_authenticated, true);
    assert.strictEqual(authCtxData.personalized, true);
    assert.strictEqual(authCtxData.user.display_name, 'Ari');
    assert.ok(authCtxData.greeting.includes('Ari'));
    assert.strictEqual(authCtxData.daily_usage.limit, 20);
    assert.ok(Array.isArray(authCtxData.quick_prompts) && authCtxData.quick_prompts.length === 4);

    console.log('2b. Testing POST /api/chatbot/message empty message with token (400)...');
    const emptyMsgRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pencariToken}`,
      },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.strictEqual(emptyMsgRes.status, 400);

    console.log('2c. Testing POST /api/chatbot/message with valid token (personalized & logged)...');
    const chatRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pencariToken}`,
      },
      body: JSON.stringify({
        message: 'Cari kos putra dekat UNJA budget 600rb ada WiFi',
        session_id: sessionId,
      }),
    });

    assert.strictEqual(chatRes.status, 200);
    const chatData = await chatRes.json();
    assert.strictEqual(chatData.is_guest, false);
    assert.strictEqual(chatData.personalized, true);
    assert.ok(Array.isArray(chatData.personalization_applied));
    assert.ok(typeof chatData.message === 'string');
    assert.ok(Array.isArray(chatData.kos));
    assert.ok(Array.isArray(chatData.kos_ids));
    assert.strictEqual(chatData.session_id, sessionId);
    assert.ok(typeof chatData.log_id === 'number');
    assert.ok(chatData.daily_usage);
    assert.ok(typeof chatData.daily_usage.used === 'number');
    assert.strictEqual(chatData.daily_usage.limit, 20);
    console.log('✓ Authenticated personalized context & message response structure verified');

    // ------------------------------------------------------------
    // 3. PII Masking before DB Storage (NF-05, Design §8)
    // ------------------------------------------------------------
    console.log('3. Testing PII Data Masking in chatbot_logs (NF-05)...');
    const rawEmail = 'aripratama.private@gmail.com';
    const rawPhone = '0812-3456-7890';
    const sensitiveMsg = `Halo saya mau tanya kos, kontak saya email ${rawEmail} atau wa ${rawPhone} ya`;

    const sensitiveRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pencariToken}`,
      },
      body: JSON.stringify({
        message: sensitiveMsg,
        session_id: sessionId,
      }),
    });
    assert.strictEqual(sensitiveRes.status, 200);
    const sensitiveData = await sensitiveRes.json();
    const storedLogId = sensitiveData.log_id;

    // Check DB directly to verify raw PII is NEVER saved unmasked
    const [dbRows] = await db.execute(
      'SELECT user_message, bot_response FROM chatbot_logs WHERE id = ?',
      [storedLogId]
    );
    assert.strictEqual(dbRows.length, 1);
    const storedMessage = dbRows[0].user_message;

    assert.ok(!storedMessage.includes(rawEmail), 'Raw email must NOT be present in DB');
    assert.ok(!storedMessage.includes(rawPhone), 'Raw phone must NOT be present in DB');
    assert.ok(storedMessage.includes('a***@gmail.com'), 'Email must be masked as a***@gmail.com');
    assert.ok(storedMessage.includes('0812****7890'), 'Phone must be masked as 0812****7890');
    console.log('✓ PII masking verified: sensitive data masked before storage in DB');

    // ------------------------------------------------------------
    // 4. GET /api/chatbot/history (F-19, Design §3 — auth required + hydrated cards)
    // ------------------------------------------------------------
    console.log('4. Testing GET /api/chatbot/history (401 for guest, 200 with cards for user)...');
    const histNoAuth = await fetch(`${baseUrl}/history`);
    assert.strictEqual(histNoAuth.status, 401);

    const histRes = await fetch(`${baseUrl}/history?session_id=${sessionId}`, {
      headers: { Authorization: `Bearer ${pencariToken}` },
    });
    assert.strictEqual(histRes.status, 200);
    const histData = await histRes.json();
    assert.ok(Array.isArray(histData.data));
    assert.ok(histData.data.length >= 2);
    assert.strictEqual(histData.data[0].session_id, sessionId);
    assert.ok(histData.data[0].user_message);
    assert.ok(histData.data[0].bot_response);
    assert.ok(Array.isArray(histData.data[0].kos));

    const latestHistRes = await fetch(`${baseUrl}/history?latest_session=true&limit=10`, {
      headers: { Authorization: `Bearer ${pencariToken}` },
    });
    assert.strictEqual(latestHistRes.status, 200);
    const latestHistData = await latestHistRes.json();
    assert.strictEqual(latestHistData.session_id, sessionId);
    assert.ok(latestHistData.data.length >= 2);
    console.log('✓ Chatbot session history & latest_session hydration verified');

    // ------------------------------------------------------------
    // 5. Daily Rate Limiting: Max 20/day for logged-in user (Design §5.2)
    // ------------------------------------------------------------
    console.log('5. Testing Daily Rate Limit for logged-in user (Max 20 messages/day, 429)...');
    const countDina = await ChatbotModel.getDailyMessageCount(6);
    const needToInsert = 20 - countDina;

    for (let i = 0; i < needToInsert; i++) {
      await db.execute(
        `INSERT INTO chatbot_logs (user_id, session_id, user_message, bot_response, created_at)
         VALUES (6, 'rate_limit_ses', 'test', 'resp', NOW())`
      );
    }

    const blockedRes = await fetch(`${baseUrl}/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${pencariDinaToken}`,
      },
      body: JSON.stringify({ message: 'Pesan ke-21 yang harus ditolak' }),
    });

    assert.strictEqual(blockedRes.status, 429);
    const blockedData = await blockedRes.json();
    assert.strictEqual(blockedData.limit, 20);
    assert.strictEqual(blockedData.remaining, 0);
    assert.strictEqual(blockedData.is_guest, false);
    assert.ok(blockedData.error.includes('Batas pesan harian'));
    console.log('✓ Daily rate limit of 20 messages/user/day enforced with HTTP 429');

    // ------------------------------------------------------------
    // 6. Admin Chatbot Logs Monitoring (F-23: GET /api/admin/chatbot-logs)
    // ------------------------------------------------------------
    console.log('6. Testing Admin Chatbot Logs (F-23)...');
    const adminNoAuth = await fetch(`${adminBaseUrl}/chatbot-logs`);
    assert.strictEqual(adminNoAuth.status, 401);

    const pencariAdminRes = await fetch(`${adminBaseUrl}/chatbot-logs`, {
      headers: { Authorization: `Bearer ${pencariToken}` },
    });
    assert.strictEqual(pencariAdminRes.status, 403);

    const ownerAdminRes = await fetch(`${adminBaseUrl}/chatbot-logs`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.strictEqual(ownerAdminRes.status, 403);

    const adminRes = await fetch(`${adminBaseUrl}/chatbot-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminRes.status, 200);
    const adminData = await adminRes.json();

    assert.ok(Array.isArray(adminData.data));
    assert.ok(typeof adminData.total === 'number');
    assert.ok(adminData.total > 0);
    assert.strictEqual(adminData.page, 1);
    assert.strictEqual(adminData.limit, 20);

    const sampleLog = adminData.data[0];
    assert.ok(typeof sampleLog.id === 'number');
    assert.ok(sampleLog.user);
    assert.ok(sampleLog.user.name);
    if (sampleLog.user.email) {
      assert.ok(sampleLog.user.email.includes('***'));
    }
    if (sampleLog.user.phone) {
      assert.ok(sampleLog.user.phone.includes('****'));
    }

    const searchAdminRes = await fetch(`${adminBaseUrl}/chatbot-logs?search=UNJA`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(searchAdminRes.status, 200);
    const searchAdminData = await searchAdminRes.json();
    assert.ok(Array.isArray(searchAdminData.data));

    console.log('✓ Admin Chatbot Logs RBAC, pagination, search, and data masking verified');

    // ------------------------------------------------------------
    // 7. Cleanup test logs
    // ------------------------------------------------------------
    console.log('7. Cleaning up test logs...');
    await db.execute('DELETE FROM chatbot_logs WHERE session_id IN (?, ?)', [
      sessionId,
      'rate_limit_ses',
    ]);
    ChatbotController.resetGuestUsage();
    console.log('✓ Cleanup completed');

    console.log('\nALL CHATBOT ROUTE & LOGGING TESTS PASSED!');
    process.exit(0);
  } catch (err) {
    console.error('\nFAILED CHATBOT ROUTE TEST:', err);
    process.exit(1);
  } finally {
    server.close();
  }
}

runTests();
