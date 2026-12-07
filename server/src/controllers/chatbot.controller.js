const crypto = require('crypto');
const ChatbotService = require('../services/chatbot.service');
const ChatbotModel = require('../models/chatbot.model');

const USER_DAILY_LIMIT = 20;
const GUEST_DAILY_LIMIT = 5;

// In-memory daily quota tracker for unauthenticated guests (no DB schema change)
const guestDailyUsage = new Map();

function getTodayDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function pruneExpiredGuestUsage(todayKey) {
  for (const key of guestDailyUsage.keys()) {
    if (!key.startsWith(`${todayKey}:`)) {
      guestDailyUsage.delete(key);
    }
  }
}

function getGuestClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' && forwarded.split(',')[0]?.trim()) ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';
  const normalizedIp =
    rawIp === '::1' || rawIp === '::ffff:127.0.0.1' ? '127.0.0.1' : rawIp;
  const ipHash = crypto.createHash('sha256').update(normalizedIp).digest('hex').slice(0, 16);
  return `${getTodayDateKey()}:${ipHash}`;
}

function getGuestDailyCount(req) {
  const todayKey = getTodayDateKey();
  pruneExpiredGuestUsage(todayKey);
  return guestDailyUsage.get(getGuestClientKey(req)) || 0;
}

function incrementGuestDailyCount(req) {
  const todayKey = getTodayDateKey();
  pruneExpiredGuestUsage(todayKey);
  const key = getGuestClientKey(req);
  const nextCount = (guestDailyUsage.get(key) || 0) + 1;
  guestDailyUsage.set(key, nextCount);
  return nextCount;
}

function sanitizeClientHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter((item) => item && typeof item.content === 'string' && item.content.trim().length > 0)
    .slice(-5)
    .map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      content: item.content.trim().slice(0, 2000),
    }));
}

const ChatbotController = {
  USER_DAILY_LIMIT,
  GUEST_DAILY_LIMIT,

  /**
   * Reset in-memory guest daily quota tracker (useful for testing)
   */
  resetGuestUsage() {
    guestDailyUsage.clear();
  },

  /**
   * GET /api/chatbot/context
   * Return initial chatbot greeting, suggested quick prompts, quota, and personalization summary
   */
  async getContext(req, res, next) {
    try {
      const userId = req.user?.id || null;

      if (!userId) {
        const guestUsed = getGuestDailyCount(req);
        return res.json(
          ChatbotService.buildGuestContext({
            used: guestUsed,
            limit: GUEST_DAILY_LIMIT,
          })
        );
      }

      const [userContext, dailyCount] = await Promise.all([
        ChatbotService.buildUserContext(userId),
        ChatbotModel.getDailyMessageCount(userId),
      ]);

      if (!userContext) {
        const guestUsed = getGuestDailyCount(req);
        return res.json(
          ChatbotService.buildGuestContext({
            used: guestUsed,
            limit: GUEST_DAILY_LIMIT,
          })
        );
      }

      return res.json({
        is_authenticated: true,
        personalized: true,
        user: {
          id: userContext.user_id,
          name: userContext.name,
          display_name: userContext.display_name,
          role: userContext.role,
        },
        greeting: userContext.greeting,
        quick_prompts: userContext.quick_prompts,
        daily_usage: {
          used: dailyCount,
          limit: USER_DAILY_LIMIT,
          remaining: Math.max(0, USER_DAILY_LIMIT - dailyCount),
        },
        preferences_summary: userContext.preferences_summary,
        has_history: userContext.has_history,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/chatbot/message
   * Handle incoming chat message for both guests (5/day, session-only) and logged-in users
   * (20/day, personalized context, persisted masked log in chatbot_logs)
   */
  async sendMessage(req, res, next) {
    try {
      const { message, session_id = null } = req.body;
      const userId = req.user?.id || null;
      const isGuest = !userId;

      if (isGuest) {
        // 1. Enforce Guest Daily Limit: Max 5 messages / guest / day (in-memory)
        const guestCount = getGuestDailyCount(req);
        if (guestCount >= GUEST_DAILY_LIMIT) {
          return res.status(429).json({
            error:
              'Batas 5 pesan harian untuk tamu tercapai. Masuk ke akun JeJakos untuk kuota 20 pesan/hari, riwayat tersimpan, dan rekomendasi personal.',
            limit: GUEST_DAILY_LIMIT,
            used: guestCount,
            remaining: 0,
            is_guest: true,
          });
        }

        // 2. Multi-turn context from client session history (no DB storage for guests)
        const conversationHistory = sanitizeClientHistory(req.body.history);

        // 3. Process via Chatbot Service (general RAG pipeline, non-personalized)
        const botResult = await ChatbotService.sendMessage({
          message,
          history: conversationHistory,
          userContext: null,
        });

        // 4. Update in-memory guest daily quota (do NOT write to chatbot_logs)
        const usedCount = incrementGuestDailyCount(req);
        const activeSessionId = session_id || `guest_${Date.now()}`;

        return res.json({
          message: botResult.message,
          kos: botResult.kos,
          kos_ids: botResult.kos_ids,
          session_id: activeSessionId,
          log_id: null,
          is_guest: true,
          personalized: false,
          personalization_applied: [],
          daily_usage: {
            used: usedCount,
            limit: GUEST_DAILY_LIMIT,
            remaining: Math.max(0, GUEST_DAILY_LIMIT - usedCount),
          },
          fallback_applied: botResult.fallback_applied,
          fallback_reason: botResult.fallback_reason,
        });
      }

      // Authenticated user flow
      // 1. Enforce Daily Limit: Max 20 messages / user / day (Design §5.2)
      const dailyCount = await ChatbotModel.getDailyMessageCount(userId);
      if (dailyCount >= USER_DAILY_LIMIT) {
        return res.status(429).json({
          error: 'Batas pesan harian tercapai (maksimal 20 pesan per hari)',
          limit: USER_DAILY_LIMIT,
          used: dailyCount,
          remaining: 0,
          is_guest: false,
        });
      }

      // 2. Load User Personalization Context & Multi-turn Conversation Context in parallel
      const clientHistory = sanitizeClientHistory(req.body.history);
      const [userContext, dbHistory] = await Promise.all([
        ChatbotService.buildUserContext(userId),
        clientHistory.length > 0
          ? Promise.resolve([])
          : ChatbotModel.getHistoryBySession({
              user_id: userId,
              session_id,
              limit: 5,
            }),
      ]);

      let conversationHistory = clientHistory;
      if (conversationHistory.length === 0 && dbHistory.length > 0) {
        for (const item of dbHistory) {
          conversationHistory.push({ role: 'user', content: item.user_message });
          conversationHistory.push({ role: 'assistant', content: item.bot_response });
        }
        conversationHistory = conversationHistory.slice(-5);
      }

      // 3. Process via Chatbot Service (Personalized RAG Pipeline)
      const botResult = await ChatbotService.sendMessage({
        message,
        history: conversationHistory,
        userContext,
      });

      // 4. Persist Turn to chatbot_logs with Masking (NF-05, F-23)
      const savedLog = await ChatbotModel.createLog({
        user_id: userId,
        session_id,
        user_message: message,
        bot_response: botResult.message,
        kos_ids_shown: botResult.kos_ids,
      });

      const usedCount = dailyCount + 1;

      return res.json({
        message: botResult.message,
        kos: botResult.kos,
        kos_ids: botResult.kos_ids,
        session_id: session_id || savedLog.session_id,
        log_id: savedLog.id,
        is_guest: false,
        personalized: Boolean(userContext?.is_authenticated),
        personalization_applied: botResult.personalization_applied || [],
        daily_usage: {
          used: usedCount,
          limit: USER_DAILY_LIMIT,
          remaining: Math.max(0, USER_DAILY_LIMIT - usedCount),
        },
        fallback_applied: botResult.fallback_applied,
        fallback_reason: botResult.fallback_reason,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/chatbot/history
   * Retrieve saved conversation history for current authenticated user (Design §3)
   * Supports optional ?latest_session=true to restore the user's most recent session with kos cards
   */
  async getHistory(req, res, next) {
    try {
      const userId = req.user.id;
      const { session_id, limit, latest_session } = req.query;

      let targetSessionId = session_id || null;
      if (!targetSessionId && (latest_session === 'true' || latest_session === '1')) {
        targetSessionId = await ChatbotModel.getLatestSessionId(userId);
        if (!targetSessionId) {
          return res.json({
            data: [],
            total: 0,
            session_id: null,
          });
        }
      }

      const history = await ChatbotModel.getHistoryBySession({
        user_id: userId,
        session_id: targetSessionId,
        limit: limit ? parseInt(limit, 10) : 20,
      });

      // Hydrate kos card details for any kos_ids_shown in history
      const allKosIds = [];
      for (const item of history) {
        if (Array.isArray(item.kos_ids_shown)) {
          allKosIds.push(...item.kos_ids_shown);
        }
      }
      const kosCardMap = await ChatbotModel.getKosCardsByIds(allKosIds);

      const enrichedHistory = history.map((item) => ({
        ...item,
        kos: (item.kos_ids_shown || [])
          .map((id) => kosCardMap.get(Number(id)))
          .filter(Boolean),
      }));

      return res.json({
        data: enrichedHistory,
        total: enrichedHistory.length,
        session_id: targetSessionId || enrichedHistory[enrichedHistory.length - 1]?.session_id || null,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = ChatbotController;
