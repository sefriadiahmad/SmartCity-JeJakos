const { GoogleGenerativeAI } = require('@google/generative-ai');
const crypto = require('crypto');
const KosModel = require('../models/kos.model');
const ChatbotModel = require('../models/chatbot.model');

const DEFAULT_QUICK_PROMPTS = [
  'Kos dekat UNJA Mendalo',
  'Kos putri ada WiFi & AC',
  'Kos dekat UIN STS',
  'Kos murah budget 600rb',
];

const GUEST_GREETING =
  'Halo! Saya Asisten Virtual JeJakos.\nAnda bisa langsung menanyakan rekomendasi kos di Provinsi Jambi tanpa perlu masuk akun. Mau cari kos putra, putri, atau campur? Di area kampus mana dan berapa perkiraan anggaran Anda?';

const BOOKING_STATUS_LABELS = {
  pending: 'menunggu konfirmasi pemilik',
  accepted: 'diterima (menunggu pembayaran)',
  active: 'aktif ditempati',
  completed: 'selesai',
  rejected: 'ditolak',
  cancelled: 'dibatalkan',
};

const PRIORITY_FACILITIES = [
  'WiFi',
  'AC',
  'Kamar Mandi Dalam',
  'CCTV 24 Jam',
  'Parkir Motor',
  'Parkir Mobil',
  'Listrik Termasuk',
  'Mesin Cuci',
  'Dapur Bersama',
];

// ============================================================
// 1. DICTIONARIES & LANDMARK MAPPING (Jambi)
// ============================================================

const JAMBI_LANDMARKS = [
  {
    name: 'UNJA Mendalo',
    aliases: ['unja', 'universitas jambi', 'unja mendalo', 'mendalo', 'mendalo darat', 'mendalo indah', 'kampus unja'],
    lat: -1.6140,
    lng: 103.5200,
    radius: 3000,
    district: 'Jambi Luar Kota',
  },
  {
    name: 'UIN STS Jambi',
    aliases: ['uin', 'uin sts', 'uin jambi', 'sulthan thaha', 'sungai duren', 'kampus uin'],
    lat: -1.6065,
    lng: 103.5095,
    radius: 3000,
    district: 'Jambi Luar Kota',
  },
  {
    name: 'UNBARI / Telanaipura',
    aliases: ['unbari', 'universitas batanghari', 'telanaipura', 'sungai putri', 'slamet riyadi', 'kantor gubernur'],
    lat: -1.6045,
    lng: 103.5930,
    radius: 3000,
    district: 'Danau Teluk',
  },
  {
    name: 'Pasar Jambi / WTC',
    aliases: ['pasar jambi', 'raden mattaher', 'wtc', 'wtc batanghari', 'pusat kota', 'mall wtc'],
    lat: -1.5920,
    lng: 103.6180,
    radius: 3000,
    district: 'Pasar Jambi',
  },
  {
    name: 'Danau Teluk',
    aliases: ['danau teluk', 'seberang kota jambi', 'sekoja'],
    lat: -1.5850,
    lng: 103.5900,
    radius: 4000,
    district: 'Danau Teluk',
  },
];

const FACILITY_SYNONYMS = {
  'WiFi': ['wifi', 'wi-fi', 'internet', 'hotspot'],
  'AC': ['ac', 'air conditioner', 'pendingin', 'pendingin ruangan'],
  'Kamar Mandi Dalam': ['kamar mandi dalam', 'km dalam', 'kamar mandi didalam', 'km didalam', 'private bathroom'],
  'Kasur': ['kasur', 'springbed', 'tempat tidur', 'bed'],
  'Lemari Pakaian': ['lemari', 'lemari pakaian', 'wardrobe'],
  'Meja Belajar': ['meja', 'meja belajar', 'meja kerja'],
  'Parkir Motor': ['parkir motor', 'parkiran motor', 'motor'],
  'Parkir Mobil': ['parkir mobil', 'parkiran mobil', 'mobil', 'garasi mobil'],
  'Dapur Bersama': ['dapur', 'dapur bersama', 'kitchen'],
  'Mesin Cuci': ['mesin cuci', 'laundry'],
  'Listrik Termasuk': ['listrik', 'free listrik', 'termasuk listrik', 'bebas listrik', 'token listrik'],
  'Air PDAM / Sumur Bor': ['air', 'pdam', 'sumur', 'air bersih', 'air sumur', 'air lancar'],
  'CCTV 24 Jam': ['cctv', 'keamanan', 'security', 'cctv 24 jam'],
  'Kulkas Bersama': ['kulkas', 'kulkas bersama', 'lemari es'],
};

// In-memory facilities lookup cache
let cachedFacilities = null;
let cachedFacilitiesTimestamp = 0;
const FACILITIES_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// In-memory query result cache (Design §5.2: 5 minutes)
const queryCache = new Map();
const QUERY_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Clean expired query cache entries periodically
function pruneExpiredCache() {
  const now = Date.now();
  for (const [key, item] of queryCache.entries()) {
    if (item.expiresAt <= now) {
      queryCache.delete(key);
    }
  }
}

// ============================================================
// 2. HELPER FUNCTIONS
// ============================================================

async function getFacilitiesMap() {
  const now = Date.now();
  if (cachedFacilities && (now - cachedFacilitiesTimestamp < FACILITIES_CACHE_TTL)) {
    return cachedFacilities;
  }
  try {
    const list = await KosModel.findAllFacilities();
    cachedFacilities = list;
    cachedFacilitiesTimestamp = now;
    return list;
  } catch (err) {
    if (cachedFacilities) return cachedFacilities;
    throw err;
  }
}

function parsePriceFromText(text) {
  if (!text) return null;
  const clean = text.toLowerCase();

  // Pattern: "700rb", "700 rb", "700ribu", "700 ribu", "700 k", "700k"
  const rbMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|ribu|k\b)/i);
  if (rbMatch) {
    const num = parseFloat(rbMatch[1].replace(',', '.'));
    if (!isNaN(num)) return Math.round(num * 1000);
  }

  // Pattern: "1.5jt", "1,5 jt", "1juta", "1 juta"
  const jtMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/i);
  if (jtMatch) {
    const num = parseFloat(jtMatch[1].replace(',', '.'));
    if (!isNaN(num)) return Math.round(num * 1000000);
  }

  // Pattern: full numbers like "700000", "700.000", "1.500.000"
  const fullNumMatch = clean.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d{5,8})\b/i);
  if (fullNumMatch) {
    const raw = fullNumMatch[1].replace(/\./g, '');
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num >= 100000 && num <= 50000000) {
      return num;
    }
  }

  return null;
}

function parseRuleBasedCriteria(message, history = []) {
  const fullContextText = [...history.map((h) => h.content || h.message || ''), message]
    .join(' ')
    .toLowerCase();

  const currentMsgLower = message.toLowerCase();

  // 1. Intent Detection
  let intent = 'search';
  const isGreetingOnly = /^(halo|hai|pagi|siang|sore|malam|assalamualaikum|tes|test|permisi)\b/i.test(currentMsgLower.trim()) && currentMsgLower.trim().split(/\s+/).length <= 4;
  const isGeneralQuestion = /(apa itu jejakos|cara pesan|cara sewa|bantuan|fitur)/i.test(currentMsgLower);
  const hasSearchVerb = /(cari|rekomendasi|alternatif|mirip|selain|dekat|budget|murah|putra|putri|campur|wifi|ac|kamar mandi)/i.test(currentMsgLower);
  const isAccountStatusQuestion =
    /(status booking|status pemesanan|booking saya|pesanan saya|tagihan saya|invoice saya|jatuh tempo|kos yang sedang saya|kos saya sekarang|hunian saya)/i.test(
      currentMsgLower
    ) && !hasSearchVerb;

  if (isGreetingOnly) {
    intent = 'greeting';
  } else if (isAccountStatusQuestion) {
    intent = 'account_info';
  } else if (isGeneralQuestion) {
    intent = 'faq';
  }

  // 2. Type Detection (putra / putri / campur)
  let type = null;
  if (/\b(cewek|perempuan|putri|wanita|akhwat|female|women)\b/i.test(fullContextText)) {
    type = 'putri';
  } else if (/\b(cowok|laki|pria|putra|ikhwan|male|men)\b/i.test(fullContextText)) {
    type = 'putra';
  } else if (/\b(campur|bebas|pasutri|mixed)\b/i.test(fullContextText)) {
    type = 'campur';
  }

  // 3. Location / Landmark Detection
  let matchedLandmark = null;
  for (const lm of JAMBI_LANDMARKS) {
    for (const alias of lm.aliases) {
      const regex = new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (regex.test(fullContextText)) {
        matchedLandmark = lm;
        break;
      }
    }
    if (matchedLandmark) break;
  }

  // 4. Budget / Max Price Detection
  const maxPrice = parsePriceFromText(fullContextText);

  // 5. Facilities Detection
  const detectedFacilities = [];
  for (const [facName, synonyms] of Object.entries(FACILITY_SYNONYMS)) {
    for (const syn of synonyms) {
      const synRegex = new RegExp(`\\b${syn.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (synRegex.test(fullContextText)) {
        if (!detectedFacilities.includes(facName)) {
          detectedFacilities.push(facName);
        }
        break;
      }
    }
  }

  // 6. Pay Period Detection
  let payPeriod = null;
  if (/\b(tahunan|pertahun|per tahun)\b/i.test(fullContextText)) {
    payPeriod = 'tahunan';
  } else if (/\b(bulanan|perbulan|per bulan)\b/i.test(fullContextText)) {
    payPeriod = 'bulanan';
  }

  // 7. Check Missing Preferences (F-20)
  const missingPreferences = [];
  if (!type) missingPreferences.push('type');
  if (!matchedLandmark) missingPreferences.push('location');
  if (!maxPrice) missingPreferences.push('budget');
  if (detectedFacilities.length === 0) missingPreferences.push('facilities');

  return {
    intent,
    location: matchedLandmark ? matchedLandmark.name : null,
    landmark: matchedLandmark,
    district: matchedLandmark ? matchedLandmark.district : null,
    lat: matchedLandmark?.lat || null,
    lng: matchedLandmark?.lng || null,
    radius: matchedLandmark?.radius || null,
    type,
    max_price: maxPrice,
    min_price: null,
    facilities: detectedFacilities,
    pay_period: payPeriod,
    missing_preferences: missingPreferences,
  };
}

// Hash helper for cache keys
function hashParams(params) {
  const jsonStr = JSON.stringify(params, Object.keys(params).sort());
  return crypto.createHash('md5').update(jsonStr).digest('hex');
}

function getDisplayName(fullName) {
  if (!fullName || typeof fullName !== 'string') return 'Sahabat JeJakos';
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'Sahabat JeJakos';
  if (/^(pak|bapak|ibu|bu|mas|mbak|kak|bang|dr\.?|h\.?|hj\.?)$/i.test(words[0]) && words[1]) {
    return `${words[0]} ${words[1]}`;
  }
  return words[0];
}

function matchLandmarkFromText(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  for (const lm of JAMBI_LANDMARKS) {
    for (const alias of lm.aliases) {
      const regex = new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (regex.test(lower)) {
        return lm;
      }
    }
  }
  return null;
}

function formatBudgetShort(amount) {
  if (!amount || amount <= 0) return null;
  if (amount >= 1000000) {
    const jt = Number((amount / 1000000).toFixed(1));
    return `${jt}jt`;
  }
  return `${Math.round(amount / 1000)}rb`;
}

function capitalizeWord(text) {
  if (!text || typeof text !== 'string') return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

function normalizeBoldPairsInLine(line) {
  if (!line || !line.includes('**')) return line;

  let result = '';
  let i = 0;
  while (i < line.length) {
    const openIdx = line.indexOf('**', i);
    if (openIdx === -1) {
      result += line.slice(i);
      break;
    }
    if (line[openIdx + 2] === '*') {
      result += line.slice(i, openIdx + 3);
      i = openIdx + 3;
      continue;
    }
    const closeIdx = line.indexOf('**', openIdx + 2);
    if (closeIdx === -1) {
      result += line.slice(i);
      break;
    }

    result += line.slice(i, openIdx);
    const inner = line.slice(openIdx + 2, closeIdx);
    const leadingWs = inner.match(/^[ \t]+/)?.[0] || '';
    const trailingWs = inner.match(/[ \t]+$/)?.[0] || '';
    const trimmedInner = inner.trim();

    if (!trimmedInner) {
      result += ' ';
    } else {
      const prevChar = result[result.length - 1];
      const nextChar = line[closeIdx + 2];
      const before = leadingWs && prevChar && !/\s/.test(prevChar) ? ' ' : '';
      const after = trailingWs && nextChar && !/[\s,.;:!?)]/.test(nextChar) ? ' ' : '';
      result += `${before}**${trimmedInner}**${after}`;
    }

    i = closeIdx + 2;
  }

  return result;
}

/**
 * Normalize punctuation, list markers, parentheses, and Markdown emphasis in chatbot replies
 */
function sanitizeFormattedResponse(text) {
  if (!text || typeof text !== 'string') return '';

  let cleaned = text.replace(/\r\n?/g, '\n');

  // Remove KOS_IDS tags including any accidental wrapping bullets, bold, backticks, or parentheses
  cleaned = cleaned
    .replace(
      /^[ \t]*(?:[-*•]\s*)?(?:\*{1,3}|_{1,3}|`|\[|\()?\s*KOS_IDS:\s*\[[0-9,\s]*\]\s*(?:\*{1,3}|_{1,3}|`|\]|\))?[ \t]*\.?$/gim,
      ''
    )
    .replace(/(?:\(\s*)?(?:\*{1,2}|`)?\s*KOS_IDS:\s*\[[0-9,\s]*\]\s*(?:\*{1,2}|`)?(?:\s*\))?/gi, '');

  // Fix accidental doubled list markers (e.g. "• 1. ..." or "• - ...")
  cleaned = cleaned
    .replace(/^([ \t]*)[•\-*+][ \t]+(\d+[.)][ \t]+)/gm, '$1$2')
    .replace(/^([ \t]*)[•][ \t]+[-*+][ \t]+/gm, '$1- ')
    .replace(/^([ \t]*)[-•*+][ \t]+[•][ \t]+/gm, '$1- ');

  // Ensure a single space after numbered/bullet markers when glued to bold or text
  cleaned = cleaned
    .replace(/^([ \t]*\d+[.)])(\*\*|[A-Za-z])/gm, '$1 $2')
    .replace(/^([ \t]*-)(\*\*)/gm, '$1 $2')
    .replace(/^([ \t]*[•])(\*\*|[A-Za-z])/gm, '$1 $2');

  // Normalize parentheses spacing & remove empty parentheses left behind by stripped tags
  cleaned = cleaned
    .replace(/\([ \t]+/g, '(')
    .replace(/[ \t]+\)/g, ')')
    .replace(/[ \t]*\(\s*\)/g, '');

  // Normalize price-per-period slash spacing (Rp 550.000 / bulan -> Rp 550.000/bulan)
  cleaned = cleaned.replace(/(Rp\.?\s*[\d.,]+)[ \t]*\/[ \t]*(bulan|tahun|bln|thn)\b/gi, '$1/$2');

  // Normalize bold pairs and stray punctuation spacing per line while preserving list indentation
  cleaned = cleaned
    .split('\n')
    .map((line) => {
      const trimmedEnd = line.replace(/[ \t]+$/g, '');
      const leadingMatch = trimmedEnd.match(/^([ \t]*)(.*)$/);
      const indent = leadingMatch ? leadingMatch[1] : '';
      let body = leadingMatch ? leadingMatch[2] : trimmedEnd;

      body = normalizeBoldPairsInLine(body)
        .replace(/([A-Za-z0-9)\]*_])[ \t]+([,.;!?])/g, '$1$2')
        .replace(/([A-Za-z0-9)\]*_])[ \t]+:(?!\/\/)/g, '$1:');

      return `${indent}${body}`;
    })
    .join('\n');

  // Remove orphaned trailing bullet/dash lines & collapse excessive blank lines
  cleaned = cleaned
    .replace(/\n[ \t]*[-*•][ \t]*$/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
}

function inferUserPreferences(rawData) {
  const bookings = rawData?.bookings || [];
  const reviews = rawData?.reviews || [];
  const recentLogs = rawData?.recent_logs || [];
  const bookedFacilities = rawData?.booked_facilities || [];

  const activeBooking = bookings.find((b) => b.status === 'active') || null;
  const currentBooking =
    activeBooking ||
    bookings.find((b) => ['accepted', 'pending'].includes(b.status)) ||
    null;

  // 1. Infer kos type (bookings -> high-rated reviews -> past chat logs)
  let inferredType = null;
  const meaningfulBookings = bookings.filter((b) =>
    ['active', 'accepted', 'completed', 'pending'].includes(b.status)
  );
  if (meaningfulBookings.length > 0) {
    inferredType = meaningfulBookings[0].kos_type || null;
  }
  if (!inferredType) {
    const likedReview = reviews.find((rv) => rv.rating >= 4 && rv.kos_type);
    if (likedReview) inferredType = likedReview.kos_type;
  }

  const chatTypeCounts = {};
  const chatFacCounts = {};
  let latestChatLandmark = null;
  let latestChatBudget = null;
  const previouslyShownKosIds = [];

  for (const log of recentLogs) {
    const parsed = parseRuleBasedCriteria(log.user_message || '', []);
    if (parsed.type) {
      chatTypeCounts[parsed.type] = (chatTypeCounts[parsed.type] || 0) + 1;
    }
    if (!latestChatLandmark && parsed.landmark) {
      latestChatLandmark = parsed.landmark;
    }
    if (!latestChatBudget && parsed.max_price) {
      latestChatBudget = parsed.max_price;
    }
    for (const fac of parsed.facilities || []) {
      chatFacCounts[fac] = (chatFacCounts[fac] || 0) + 1;
    }
    for (const kosId of log.kos_ids_shown || []) {
      if (!previouslyShownKosIds.includes(kosId)) {
        previouslyShownKosIds.push(kosId);
      }
    }
  }

  if (!inferredType && Object.keys(chatTypeCounts).length > 0) {
    inferredType = Object.entries(chatTypeCounts).sort((a, b) => b[1] - a[1])[0][0];
  }

  // 2. Infer preferred area / landmark (recent chat -> bookings -> reviews)
  let preferredLandmark = latestChatLandmark;
  let preferredDistrict = latestChatLandmark?.district || null;

  if (!preferredLandmark && meaningfulBookings.length > 0) {
    const b = meaningfulBookings[0];
    preferredLandmark = matchLandmarkFromText(`${b.kos_name || ''} ${b.address || ''} ${b.district || ''}`);
    preferredDistrict = preferredLandmark?.district || b.district || null;
  }
  if (!preferredLandmark && reviews.length > 0) {
    const rv = reviews[0];
    preferredLandmark = matchLandmarkFromText(`${rv.kos_name || ''} ${rv.district || ''}`);
    preferredDistrict = preferredLandmark?.district || rv.district || null;
  }

  const preferredArea = preferredLandmark?.name || preferredDistrict || null;

  // 3. Infer typical monthly budget (recent chat -> monthly booking price)
  let typicalBudget = latestChatBudget;
  if (!typicalBudget && meaningfulBookings.length > 0) {
    const monthlyBooking = meaningfulBookings.find((b) => b.pay_period === 'bulanan' && b.price > 0);
    if (monthlyBooking) {
      typicalBudget = Math.round(monthlyBooking.price);
    } else if (meaningfulBookings[0].price > 0) {
      typicalBudget = Math.round(meaningfulBookings[0].price / 12);
    }
  }

  // 4. Infer preferred facilities (chat frequency first, then priority facilities from booked kos)
  const sortedChatFacs = Object.entries(chatFacCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const preferredFacilities = [...sortedChatFacs];
  for (const fac of bookedFacilities) {
    if (PRIORITY_FACILITIES.includes(fac) && !preferredFacilities.includes(fac)) {
      preferredFacilities.push(fac);
    }
  }

  const bookedKosIds = [...new Set(meaningfulBookings.map((b) => b.kos_id).filter(Boolean))];

  return {
    activeBooking,
    currentBooking,
    inferred: {
      type: inferredType,
      preferred_area: preferredArea,
      preferred_district: preferredDistrict,
      preferred_landmark: preferredLandmark,
      typical_budget: typicalBudget,
      preferred_facilities: preferredFacilities.slice(0, 3),
      booked_kos_ids: bookedKosIds,
      previously_shown_kos_ids: previouslyShownKosIds.slice(0, 10),
    },
  };
}

function buildPersonalizedGreeting(ctx) {
  const name = ctx.display_name;
  const prefs = ctx.inferred_preferences || {};

  if (ctx.role === 'pemilik') {
    const ownedCount = ctx.owned_kos?.length || 0;
    const firstArea = ctx.owned_kos?.[0]?.district || 'Jambi';
    if (ownedCount > 0) {
      return `Halo, ${name}! Sebagai pemilik ${ownedCount} properti kos di JeJakos, saya siap membantu Anda menelusuri daftar kos aktif serta membandingkan tarif dan fasilitas di sekitar ${firstArea}.`;
    }
    return `Halo, ${name}! Saya Asisten Personal JeJakos. Saya siap membantu Anda menelusuri listing kos aktif, perbandingan tarif, dan fasilitas hunian di Provinsi Jambi.`;
  }

  if (ctx.role === 'admin') {
    return `Halo, ${name}! Saya Asisten Personal JeJakos. Saya siap membantu menelusuri listing kos aktif di database JeJakos.`;
  }

  if (ctx.active_booking) {
    const areaLabel = prefs.preferred_area || ctx.active_booking.district || 'Jambi';
    return `Halo, ${name}! Saya lihat Anda sedang menempati ${ctx.active_booking.kos_name}. Butuh rekomendasi alternatif kos di sekitar ${areaLabel}, atau ingin mencari hunian dengan kriteria tertentu?`;
  }

  if (ctx.current_booking) {
    const statusText = BOOKING_STATUS_LABELS[ctx.current_booking.status] || ctx.current_booking.status;
    return `Halo, ${name}! Pemesanan Anda di ${ctx.current_booking.kos_name} saat ini berstatus ${statusText}. Sambil menunggu, saya bisa bantu mencarikan opsi kos lain yang sesuai kebutuhan Anda di Jambi.`;
  }

  const prefParts = [];
  if (prefs.type) prefParts.push(`kos ${prefs.type}`);
  if (prefs.preferred_area) prefParts.push(`sekitar ${prefs.preferred_area}`);
  if (prefs.typical_budget) prefParts.push(`budget sekitar Rp ${Number(prefs.typical_budget).toLocaleString('id-ID')}`);

  if (prefParts.length > 0) {
    return `Halo, ${name}! Senang bertemu lagi. Berdasarkan aktivitas Anda sebelumnya (${prefParts.join(', ')}), saya siap mencarikan rekomendasi kos yang pas di Jambi. Ada kriteria baru yang ingin dicari?`;
  }

  return `Halo, ${name}! Saya Asisten Personal JeJakos.\nCeritakan kos yang Anda cari di Provinsi Jambi (tipe, area kampus, budget, atau fasilitas) agar saya bisa mengingat preferensi Anda dan menyimpan riwayat percakapan ini.`;
}

function buildPersonalizedQuickPrompts(ctx) {
  const prompts = [];
  const addPrompt = (text) => {
    if (text && !prompts.includes(text) && prompts.length < 4) {
      prompts.push(text);
    }
  };

  const prefs = ctx.inferred_preferences || {};

  if (ctx.role === 'pemilik') {
    const firstArea = ctx.owned_kos?.[0]?.district;
    if (firstArea) {
      addPrompt(`Bandingkan kos aktif di sekitar ${firstArea}`);
    }
    addPrompt('Kos dengan rating tertinggi di Jambi');
    addPrompt('Kos dekat UNJA Mendalo');
    addPrompt('Kos fasilitas WiFi & AC');
    return prompts;
  }

  if (ctx.role === 'pencari') {
    const hasPrefSignal = Boolean(
      prefs.type || prefs.preferred_area || prefs.typical_budget || ctx.current_booking
    );

    if (hasPrefSignal) {
      addPrompt('Rekomendasi kos yang cocok untuk saya');
    }

    if (ctx.current_booking) {
      const areaLabel = prefs.preferred_area || ctx.current_booking.district;
      if (areaLabel) {
        addPrompt(`Alternatif kos lain dekat ${areaLabel}`);
      } else {
        addPrompt('Alternatif kos lain selain kos saya');
      }
    } else if (prefs.type && prefs.preferred_area) {
      addPrompt(`Kos ${prefs.type} dekat ${prefs.preferred_area}`);
    } else if (prefs.preferred_area) {
      addPrompt(`Kos nyaman dekat ${prefs.preferred_area}`);
    }

    if (prefs.typical_budget) {
      const budgetShort = formatBudgetShort(prefs.typical_budget);
      const typePart = prefs.type ? ` ${prefs.type}` : '';
      addPrompt(`Kos${typePart} budget ${budgetShort} ada WiFi`);
    }

    if (prefs.preferred_facilities?.length > 0) {
      const facText = prefs.preferred_facilities.slice(0, 2).join(' & ');
      const typePart = prefs.type ? ` ${prefs.type}` : '';
      addPrompt(`Kos${typePart} dengan ${facText}`);
    }
  }

  for (const fallbackPrompt of DEFAULT_QUICK_PROMPTS) {
    addPrompt(fallbackPrompt);
  }

  return prompts;
}

function formatUserContextForPrompt(userContext, personalizationApplied = []) {
  if (!userContext?.is_authenticated) return '';

  const lines = [
    `Nama panggilan: ${userContext.display_name}`,
    `Peran akun: ${userContext.role}`,
  ];

  if (userContext.active_booking) {
    const b = userContext.active_booking;
    lines.push(
      `Hunian aktif saat ini: ${b.kos_name} (tipe ${b.kos_type}, area ${b.district || 'Jambi'}, kamar ${b.room_number || '-'}, tarif Rp ${Number(b.price).toLocaleString('id-ID')}/${b.pay_period === 'tahunan' ? 'tahun' : 'bulan'})`
    );
  } else if (userContext.current_booking) {
    const b = userContext.current_booking;
    const statusLabel = BOOKING_STATUS_LABELS[b.status] || b.status;
    lines.push(
      `Pemesanan terbaru: ${b.kos_name} (tipe ${b.kos_type}, status: ${statusLabel}, tarif Rp ${Number(b.price).toLocaleString('id-ID')}/${b.pay_period === 'tahunan' ? 'tahun' : 'bulan'})`
    );
  }

  if (userContext.unpaid_invoices?.unpaid_count > 0) {
    const inv = userContext.unpaid_invoices;
    const overdueNote = inv.overdue_count > 0 ? ` (${inv.overdue_count} melewati jatuh tempo)` : '';
    lines.push(
      `Info tagihan aktif: ${inv.unpaid_count} tagihan belum lunas${overdueNote}, total Rp ${Number(inv.total_unpaid_amount).toLocaleString('id-ID')}`
    );
  }

  if (userContext.role === 'pemilik' && userContext.owned_kos?.length > 0) {
    const ownedSummary = userContext.owned_kos
      .map((k) => `${k.name} (${k.type}, ${k.district || 'Jambi'}, ${k.available_rooms}/${k.total_rooms} kamar tersedia)`)
      .join('; ');
    lines.push(`Properti yang dikelola pemilik: ${ownedSummary}`);
  }

  const prefs = userContext.inferred_preferences || {};
  const prefBits = [];
  if (prefs.type) prefBits.push(`tipe ${prefs.type}`);
  if (prefs.preferred_area) prefBits.push(`area ${prefs.preferred_area}`);
  if (prefs.typical_budget) {
    prefBits.push(`kisaran budget Rp ${Number(prefs.typical_budget).toLocaleString('id-ID')}/bulan`);
  }
  if (prefs.preferred_facilities?.length > 0) {
    prefBits.push(`fasilitas favorit: ${prefs.preferred_facilities.join(', ')}`);
  }
  if (prefBits.length > 0) {
    lines.push(`Preferensi terdeteksi dari aktivitas akun: ${prefBits.join(' | ')}`);
  }

  if (personalizationApplied.length > 0) {
    const labelMap = {
      type: 'tipe kos',
      location: 'area/lokasi favorit',
      budget: 'kisaran anggaran',
      facilities: 'fasilitas favorit',
    };
    const appliedLabels = personalizationApplied.map((k) => labelMap[k] || k).join(', ');
    lines.push(`Filter personalisasi yang otomatis diterapkan pada pencarian ini: ${appliedLabels}`);
  }

  return `[KONTEKS PENGGUNA TERAUTENTIKASI — PERSONALISASI]:\n${lines.join('\n')}`;
}

// ============================================================
// 3. CHATBOT SERVICE CORE
// ============================================================

const ChatbotService = {
  JAMBI_LANDMARKS,
  FACILITY_SYNONYMS,
  DEFAULT_QUICK_PROMPTS,
  GUEST_GREETING,
  sanitizeFormattedResponse,

  /**
   * Build guest UI context payload for GET /api/chatbot/context
   */
  buildGuestContext({ used = 0, limit = 5 } = {}) {
    return {
      is_authenticated: false,
      personalized: false,
      user: null,
      greeting: GUEST_GREETING,
      quick_prompts: [...DEFAULT_QUICK_PROMPTS],
      daily_usage: {
        used,
        limit,
        remaining: Math.max(0, limit - used),
      },
      preferences_summary: null,
    };
  },

  /**
   * Build privacy-safe personalization context for a logged-in user
   */
  async buildUserContext(userId) {
    if (!userId) return null;
    const rawData = await ChatbotModel.getUserPersonalizationData(userId);
    if (!rawData || !rawData.user) return null;

    const displayName = getDisplayName(rawData.user.name);
    const { activeBooking, currentBooking, inferred } = inferUserPreferences(rawData);

    const ctx = {
      is_authenticated: true,
      user_id: rawData.user.id,
      name: rawData.user.name,
      display_name: displayName,
      role: rawData.user.role,
      active_booking: activeBooking,
      current_booking: currentBooking,
      recent_bookings: rawData.bookings.slice(0, 3),
      unpaid_invoices: rawData.unpaid_invoices,
      reviews: rawData.reviews.slice(0, 3),
      owned_kos: rawData.owned_kos || [],
      inferred_preferences: inferred,
      has_history: rawData.recent_logs.length > 0 || rawData.bookings.length > 0,
    };

    ctx.greeting = buildPersonalizedGreeting(ctx);
    ctx.quick_prompts = buildPersonalizedQuickPrompts(ctx);
    ctx.preferences_summary = {
      type: inferred.type,
      area: inferred.preferred_area,
      typical_budget: inferred.typical_budget,
      facilities: inferred.preferred_facilities,
      active_kos_name: activeBooking?.kos_name || currentBooking?.kos_name || null,
      active_booking_status: activeBooking?.status || currentBooking?.status || null,
      unpaid_invoices_count: rawData.unpaid_invoices?.unpaid_count || 0,
    };

    return ctx;
  },

  /**
   * Enrich parsed search criteria with logged-in user's inferred preferences
   * Explicit user criteria always take precedence over inferred defaults.
   */
  applyPersonalizationToCriteria(criteria, userContext, message = '') {
    if (!userContext?.is_authenticated || !userContext.inferred_preferences) {
      return {
        effectiveCriteria: criteria,
        personalizationApplied: [],
        wantsAlternative: false,
      };
    }

    const msgLower = String(message || '').toLowerCase();
    const isPersonalizedRequest =
      /(untuk saya|buat saya|sesuai profil|sesuai preferensi|cocok untuk|cocok buat|rekomendasi lagi|rekomendasi lain|alternatif|mirip kos saya|seperti biasa|sesuai kebutuhan saya)/i.test(
        msgLower
      );
    const wantsAlternative =
      /(kos lain|alternatif|selain|pindah kos|ganti kos)/i.test(msgLower);
    const isOpenSearch =
      criteria.intent === 'search' &&
      !criteria.type &&
      !criteria.landmark &&
      !criteria.max_price &&
      (!criteria.facilities || criteria.facilities.length === 0);

    const effectiveCriteria = {
      ...criteria,
      facilities: [...(criteria.facilities || [])],
      missing_preferences: [...(criteria.missing_preferences || [])],
    };

    // Treat explicit personalized requests phrased as clarification as search
    if (isPersonalizedRequest && effectiveCriteria.intent === 'clarification') {
      effectiveCriteria.intent = 'search';
    }

    if (effectiveCriteria.intent !== 'search') {
      return {
        effectiveCriteria,
        personalizationApplied: [],
        wantsAlternative,
      };
    }

    const prefs = userContext.inferred_preferences;
    const personalizationApplied = [];

    // Softly apply inferred kos type (putra/putri) when user did not explicitly specify one
    if (!effectiveCriteria.type && prefs.type && ['putra', 'putri'].includes(prefs.type)) {
      effectiveCriteria.type = prefs.type;
      personalizationApplied.push('type');
    }

    // Apply location, budget, and facilities only for open-ended or explicitly personalized queries
    if (isPersonalizedRequest || isOpenSearch) {
      if (!effectiveCriteria.landmark && prefs.preferred_landmark) {
        effectiveCriteria.location = prefs.preferred_landmark.name;
        effectiveCriteria.landmark = prefs.preferred_landmark;
        effectiveCriteria.district = prefs.preferred_landmark.district;
        effectiveCriteria.lat = prefs.preferred_landmark.lat;
        effectiveCriteria.lng = prefs.preferred_landmark.lng;
        effectiveCriteria.radius = prefs.preferred_landmark.radius;
        personalizationApplied.push('location');
      } else if (!effectiveCriteria.district && prefs.preferred_district) {
        effectiveCriteria.district = prefs.preferred_district;
        effectiveCriteria.location = prefs.preferred_area;
        personalizationApplied.push('location');
      }

      if (!effectiveCriteria.max_price && prefs.typical_budget) {
        // Give 15% headroom around historical budget so personalized results stay flexible
        effectiveCriteria.max_price = Math.round(prefs.typical_budget * 1.15);
        personalizationApplied.push('budget');
      }

      if (effectiveCriteria.facilities.length === 0 && prefs.preferred_facilities?.length > 0) {
        effectiveCriteria.facilities = prefs.preferred_facilities.slice(0, 2);
        personalizationApplied.push('facilities');
      }
    }

    // Recompute missing preferences based on effective criteria
    const recomputedMissing = [];
    if (!effectiveCriteria.type) recomputedMissing.push('type');
    if (!effectiveCriteria.landmark && !effectiveCriteria.district) recomputedMissing.push('location');
    if (!effectiveCriteria.max_price) recomputedMissing.push('budget');
    if (effectiveCriteria.facilities.length === 0) recomputedMissing.push('facilities');
    effectiveCriteria.missing_preferences = recomputedMissing;

    return {
      effectiveCriteria,
      personalizationApplied,
      wantsAlternative,
    };
  },

  /**
   * Reset in-memory caches (useful for testing)
   */
  clearCache() {
    queryCache.clear();
    cachedFacilities = null;
    cachedFacilitiesTimestamp = 0;
  },

  getCacheSize() {
    return queryCache.size;
  },

  /**
   * Parse user intent & extract search criteria using Gemini (with rule-based fallback)
   */
  async parseIntent(message, history = []) {
    // Start with rule-based extraction as baseline
    const baseline = parseRuleBasedCriteria(message, history);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return baseline;
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });

      const historyFormatted = history
        .slice(-5)
        .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content || h.message || ''}`)
        .join('\n');

      const prompt = `Ekstrak parameter pencarian kos di Jambi dalam format JSON dari pesan pengguna saat ini dan riwayat percakapan.

Daftar fasilitas yang dikenali di sistem:
WiFi, AC, Kamar Mandi Dalam, Kasur, Lemari Pakaian, Meja Belajar, Parkir Motor, Parkir Mobil, Dapur Bersama, Mesin Cuci, Listrik Termasuk, Air PDAM / Sumur Bor, CCTV 24 Jam, Kulkas Bersama.

Lokasi/kampus utama di Jambi:
UNJA Mendalo, UIN STS Jambi, UNBARI / Telanaipura, Pasar Jambi / WTC, Danau Teluk.

Format JSON yang wajib dihasilkan:
{
  "intent": "search" | "greeting" | "faq" | "account_info" | "clarification",
  "location": string | null,
  "type": "putra" | "putri" | "campur" | null,
  "max_price": number | null,
  "min_price": number | null,
  "facilities": string[],
  "pay_period": "bulanan" | "tahunan" | null,
  "missing_preferences": string[]
}

Riwayat percakapan:
${historyFormatted || '(Belum ada riwayat)'}

Pesan pengguna saat ini:
"${message}"`;

      // Timeout safety (8 seconds for extraction)
      const ctrl = new AbortController();
      const timeoutId = setTimeout(() => ctrl.abort(), 8000);

      try {
        const result = await model.generateContent(prompt, { signal: ctrl.signal });
        clearTimeout(timeoutId);
        const text = result.response.text();
        const parsed = JSON.parse(text);

        // Merge LLM result with baseline (prefer LLM if valid, fallback to baseline)
        const merged = { ...baseline };
        if (parsed.intent) {
          // Keep explicit rule-based account_info when LLM returns generic faq/clarification
          if (!(baseline.intent === 'account_info' && ['faq', 'clarification'].includes(parsed.intent))) {
            merged.intent = parsed.intent;
          }
        }
        if (parsed.type && ['putra', 'putri', 'campur'].includes(parsed.type.toLowerCase())) {
          merged.type = parsed.type.toLowerCase();
        }
        if (typeof parsed.max_price === 'number' && parsed.max_price > 0) {
          merged.max_price = parsed.max_price;
        }
        if (Array.isArray(parsed.facilities) && parsed.facilities.length > 0) {
          merged.facilities = [...new Set([...merged.facilities, ...parsed.facilities])];
        }
        if (parsed.location && typeof parsed.location === 'string') {
          // Resolve location to landmark coordinates if matched
          const locLower = parsed.location.toLowerCase();
          const foundLm = JAMBI_LANDMARKS.find((lm) =>
            lm.aliases.some((alias) => locLower.includes(alias) || alias.includes(locLower))
          );
          if (foundLm) {
            merged.location = foundLm.name;
            merged.landmark = foundLm;
            merged.district = foundLm.district;
            merged.lat = foundLm.lat;
            merged.lng = foundLm.lng;
            merged.radius = foundLm.radius;
          }
        }
        if (parsed.pay_period) merged.pay_period = parsed.pay_period;

        return merged;
      } finally {
        clearTimeout(timeoutId);
      }
    } catch {
      // On any Gemini error or timeout, return rule-based baseline safely
      return baseline;
    }
  },

  /**
   * Resolve facility IDs from facility names
   */
  async resolveFacilityIds(facilityNames = []) {
    if (!facilityNames || facilityNames.length === 0) return [];
    const allFacilities = await getFacilitiesMap();

    const ids = [];
    for (const name of facilityNames) {
      const match = allFacilities.find(
        (f) => f.name.toLowerCase() === name.toLowerCase()
      );
      if (match) {
        ids.push(match.id);
      }
    }
    return ids;
  },

  /**
   * Execute DB query with caching (5-minute TTL per Design §5.2)
   */
  async queryWithCache(queryParams) {
    pruneExpiredCache();
    const cacheKey = hashParams(queryParams);
    const cached = queryCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const result = await KosModel.findAll({
      status: 'active',
      is_approved: true,
      ...queryParams,
    });

    const data = result?.data || [];
    queryCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + QUERY_CACHE_TTL,
    });

    return data;
  },

  /**
   * Search kos from criteria with progressive fallback relaxation (Design §5.2)
   * Progressive steps:
   * 0. Query exact criteria (with personalized filters if applied)
   * 0b. If 0 and personalization was applied: retry using user's explicit criteria first
   * 1. If 0: Relax facilities (remove facility requirement)
   * 2. If 0: Expand radius / remove geo constraint
   * 3. If 0: Increase budget by 20%
   * 4. If 0: Fallback to top-rated / active kos
   */
  async searchKosWithFallback(criteria, { explicitCriteria = null, personalizationApplied = [], userContext = null, wantsAlternative = false } = {}) {
    const rankCandidates = (list) => {
      if (!Array.isArray(list) || list.length <= 1) return list || [];
      const bookedIds = new Set(userContext?.inferred_preferences?.booked_kos_ids || []);
      if (bookedIds.size === 0 || !wantsAlternative) return list;

      const fresh = list.filter((k) => !bookedIds.has(Number(k.id)));
      const alreadyBooked = list.filter((k) => bookedIds.has(Number(k.id)));
      return [...fresh, ...alreadyBooked];
    };

    const facilityIds = await this.resolveFacilityIds(criteria.facilities);

    const baseParams = {
      type: criteria.type || null,
      district: criteria.district || null,
      min_price: criteria.min_price || null,
      max_price: criteria.max_price || null,
      pay_period: criteria.pay_period || null,
      lat: criteria.lat || null,
      lng: criteria.lng || null,
      radius: criteria.radius || null,
      facility_ids: facilityIds,
      limit: 10,
    };

    // Step 0: Try exact search
    let candidateKos = await this.queryWithCache(baseParams);
    if (candidateKos.length > 0) {
      return {
        candidates: rankCandidates(candidateKos),
        fallbackApplied: false,
        fallbackReason: null,
        effectivePersonalization: personalizationApplied,
      };
    }

    // Step 0b: If personalized defaults produced 0 results, fall back to user's explicit criteria first
    if (personalizationApplied.length > 0 && explicitCriteria) {
      const explicitFacIds = await this.resolveFacilityIds(explicitCriteria.facilities);
      const explicitParams = {
        type: explicitCriteria.type || null,
        district: explicitCriteria.district || null,
        min_price: explicitCriteria.min_price || null,
        max_price: explicitCriteria.max_price || null,
        pay_period: explicitCriteria.pay_period || null,
        lat: explicitCriteria.lat || null,
        lng: explicitCriteria.lng || null,
        radius: explicitCriteria.radius || null,
        facility_ids: explicitFacIds,
        limit: 10,
      };
      const hasExplicitConstraint = Boolean(
        explicitParams.type ||
        explicitParams.district ||
        explicitParams.max_price ||
        explicitParams.lat ||
        explicitFacIds.length > 0
      );
      if (hasExplicitConstraint) {
        candidateKos = await this.queryWithCache(explicitParams);
        if (candidateKos.length > 0) {
          return {
            candidates: rankCandidates(candidateKos),
            fallbackApplied: false,
            fallbackReason: null,
            effectivePersonalization: [],
          };
        }
      }
    }

    // Step 1: Relax facilities
    if (facilityIds.length > 0) {
      const relaxedParams = { ...baseParams, facility_ids: [] };
      candidateKos = await this.queryWithCache(relaxedParams);
      if (candidateKos.length > 0) {
        return {
          candidates: rankCandidates(candidateKos),
          fallbackApplied: true,
          fallbackReason: 'Fasilitas dilonggarkan karena belum ada kos yang memenuhi seluruh fasilitas yang diminta',
          effectivePersonalization: personalizationApplied.filter((p) => p !== 'facilities'),
        };
      }
    }

    // Step 2: Expand radius / remove geo constraint
    if (baseParams.lat && baseParams.lng) {
      const expandedRadius = (baseParams.radius || 3000) * 2.5; // e.g. 7500m
      const expandedGeoParams = {
        ...baseParams,
        facility_ids: [],
        radius: expandedRadius,
      };
      candidateKos = await this.queryWithCache(expandedGeoParams);
      if (candidateKos.length > 0) {
        return {
          candidates: rankCandidates(candidateKos),
          fallbackApplied: true,
          fallbackReason: `Radius pencarian diperluas hingga ${Math.round(expandedRadius / 1000)} km dari lokasi yang dituju`,
          effectivePersonalization: personalizationApplied.filter((p) => p !== 'facilities'),
        };
      }

      // Try without geo restriction
      const noGeoParams = {
        ...baseParams,
        facility_ids: [],
        lat: null,
        lng: null,
        radius: null,
        district: null,
      };
      candidateKos = await this.queryWithCache(noGeoParams);
      if (candidateKos.length > 0) {
        return {
          candidates: rankCandidates(candidateKos),
          fallbackApplied: true,
          fallbackReason: 'Lokasi diperluas ke wilayah Jambi lainnya yang sesuai kriteria tipe & budget',
          effectivePersonalization: personalizationApplied.filter((p) => !['facilities', 'location'].includes(p)),
        };
      }
    }

    // Step 3: Increase budget by 20%
    if (baseParams.max_price) {
      const increasedBudget = Math.round(baseParams.max_price * 1.2);
      const budgetParams = {
        type: baseParams.type || null,
        max_price: increasedBudget,
        facility_ids: [],
        limit: 10,
      };
      candidateKos = await this.queryWithCache(budgetParams);
      if (candidateKos.length > 0) {
        return {
          candidates: rankCandidates(candidateKos),
          fallbackApplied: true,
          fallbackReason: `Budget dinaikkan 20% (hingga Rp ${increasedBudget.toLocaleString('id-ID')}) untuk menampilkan opsi terdekat`,
          effectivePersonalization: personalizationApplied.filter((p) => p === 'type'),
        };
      }
    }

    // Step 4: Top rated active kos as general recommendation
    const topRatedParams = {
      type: baseParams.type || null,
      sort: 'rating_desc',
      limit: 5,
    };
    candidateKos = await this.queryWithCache(topRatedParams);
    if (candidateKos.length > 0) {
      return {
        candidates: rankCandidates(candidateKos),
        fallbackApplied: true,
        fallbackReason: 'Menampilkan pilihan kos terbaik yang saat ini tersedia di JeJakos',
        effectivePersonalization: personalizationApplied.filter((p) => p === 'type'),
      };
    }

    return {
      candidates: [],
      fallbackApplied: false,
      fallbackReason: null,
      effectivePersonalization: [],
    };
  },

  /**
   * Build structured prompt for LLM (RAG with strict anti-hallucination guardrail)
   */
  buildPrompt({
    message,
    history = [],
    candidateKos = [],
    criteria = {},
    fallbackApplied = false,
    fallbackReason = null,
    userContext = null,
    personalizationApplied = [],
  }) {
    const formattedKos = candidateKos.map((k) => {
      const facNames = (k.facilities || []).map((f) => (typeof f === 'string' ? f : f.name)).join(', ') || 'Standar';
      const distanceInfo = k.distance_meters ? `\n- Jarak: sekitar ${Math.round(k.distance_meters)} meter dari titik acuan` : '';
      return `ID: ${k.id}
Nama: ${k.name}
Tipe: ${k.type}
Alamat: ${k.address}, ${k.district || 'Jambi'}
Harga mulai: Rp ${Number(k.min_price).toLocaleString('id-ID')}/bulan
Kamar tersedia: ${k.available_rooms || 0} kamar (dari total ${k.total_rooms || 0})
Fasilitas: ${facNames}
Rating: ${Number(k.avg_rating || 0).toFixed(1)} / 5 (${k.total_reviews || 0} ulasan)${distanceInfo}
Link detail: /kos/${k.id}`;
    }).join('\n\n');

    const historyText = history
      .slice(-5)
      .map((h) => `${h.role === 'user' ? 'Pencari' : 'Asisten'}: ${h.content || h.message || ''}`)
      .join('\n');

    let contextSection = '';
    if (candidateKos.length > 0) {
      contextSection = `[DATA KOS RESMI JEJAKOS DARI DATABASE]:
${formattedKos}`;
    } else {
      contextSection = `[DATA KOS RESMI JEJAKOS DARI DATABASE]:
(Tidak ada data kos yang cocok di database)`;
    }

    const userContextBlock = formatUserContextForPrompt(userContext, personalizationApplied);

    let fallbackNote = '';
    if (fallbackApplied && fallbackReason) {
      fallbackNote = `\nCATATAN FILTER: ${fallbackReason}. Jelaskan kepada pengguna bahwa kriteria disesuaikan/dilonggarkan agar tetap mendapat rekomendasi hunian yang mendekati kebutuhan mereka.`;
    }

    const missingSection = criteria.missing_preferences && criteria.missing_preferences.length > 0
      ? `\nPREFERENSI YANG BELUM LENGKAP: ${criteria.missing_preferences.join(', ')}. Tanyakan preferensi ini secara sopan untuk mempersempit pencarian berikutnya (F-20).`
      : '';

    const personalizationInstruction = userContext?.is_authenticated
      ? `\nATURAN PERSONALISASI PENGGUNA TERAUTENTIKASI:
- Sapa pengguna secara natural menggunakan nama panggilannya (${userContext.display_name}).
- Gunakan [KONTEKS PENGGUNA TERAUTENTIKASI — PERSONALISASI] untuk membuat jawaban dan alasan rekomendasi lebih relevan (misalnya selaras dengan tipe kos, area, budget, atau hunian aktif/sebelumnya).
- Jika pengguna menanyakan status booking atau tagihannya, jawab ringkas hanya dari konteks yang tersedia dan arahkan ke halaman Pemesanan (/bookings) atau Tagihan (/invoices).
- JANGAN pernah mengarang informasi akun atau menyebut data pribadi sensitif.
- Kos yang disebut di [KONTEKS PENGGUNA] hanya referensi konteks; JANGAN masukkan ID-nya ke KOS_IDS kecuali kos tersebut juga ada di [DATA KOS RESMI JEJAKOS DARI DATABASE].`
      : '';

    const systemInstruction = `Kamu adalah Asisten Virtual JeJakos (Jejak Kos Jambi).
Tugas utamamu adalah membantu pencari kos menemukan hunian sewa di Provinsi Jambi secara ramah, informatif, dan ringkas.

ATURAN KETAT RAG & ANTI-HALUSINASI (F-21):
1. Rekomendasikan HANYA kos yang ada pada [DATA KOS RESMI JEJAKOS DARI DATABASE] di atas.
2. JANGAN PERNAH mengarang nama kos, alamat, harga, atau fasilitas kos fiktif yang tidak tercantum dalam daftar.
3. Jika tidak ada kos yang cocok di daftar, nyatakan secara jujur dan tanyakan kriteria penyesuaian (misal lokasi lain atau budget berbeda).
4. Untuk setiap kos yang kamu rekomendasikan, sebutkan nama kos, tipe, harga per bulan, fasilitas unggulan, dan sertakan tautan [Lihat Detail](/kos/[ID]).
5. Di baris paling akhir respons, WAJIB tuliskan satu baris polos (tanpa tanda kurung, tanpa bullet, tanpa bold) format array ID kos yang kamu sebutkan persis seperti ini:
   KOS_IDS: [id1, id2]
   Contoh: KOS_IDS: [1, 2]
   Jika tidak ada kos yang direkomendasikan, tulis: KOS_IDS: []

ATURAN FORMAT PENULISAN MARKDOWN:
- Gunakan penomoran (1., 2., dst.) untuk daftar kos yang direkomendasikan, dan sub-poin berindentasi ("   - **Label:** isi") untuk detail seperti Tipe, Harga, Lokasi, Fasilitas, dan Tautan.
- Jangan mencampur tanda list (misalnya jangan menulis "• -" atau "- 1.").
- Gunakan **tebal** untuk nama kos atau label penting dan *miring* seperlunya; pastikan semua tanda kurung (...), **...**, dan *...* berpasangan rapi tanpa spasi berlebih di dalam tanda kurung.
- Tulis tarif rapat tanpa spasi di sekitar garis miring (contoh: Rp 550.000/bulan) dan tautan dalam format Markdown [Lihat Detail](/kos/[ID]), [Pemesanan Saya](/bookings), atau [Tagihan Saya](/invoices).
${personalizationInstruction}${fallbackNote}${missingSection}`;

    const promptSections = [contextSection];
    if (userContextBlock) {
      promptSections.push(userContextBlock);
    }
    promptSections.push(`Riwayat percakapan:\n${historyText || '(Awal percakapan)'}`);
    promptSections.push(`Pencari: ${message}`);

    return {
      systemInstruction,
      contextSection,
      userContextBlock,
      historyText,
      fullUserPrompt: promptSections.join('\n\n'),
    };
  },

  /**
   * Call Google Gemini with timeout and model fallback
   */
  async callLLM({ systemInstruction, fullUserPrompt }) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }

    const preferredModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const fallbackModel = 'gemini-3.5-flash-lite';
    const genAI = new GoogleGenerativeAI(apiKey);

    // Try preferred model, then fallback model
    const modelsToTry = [preferredModel];
    if (preferredModel !== fallbackModel) {
      modelsToTry.push(fallbackModel);
    }

    for (const mName of modelsToTry) {
      try {
        const model = genAI.getGenerativeModel({
          model: mName,
          systemInstruction,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1024,
          },
        });

        const ctrl = new AbortController();
        const timeoutId = setTimeout(() => ctrl.abort(), 15000); // 15s timeout

        try {
          const result = await model.generateContent(fullUserPrompt, { signal: ctrl.signal });
          clearTimeout(timeoutId);
          return result.response.text();
        } finally {
          clearTimeout(timeoutId);
        }
      } catch (err) {
        // Continue to fallback model if any
        if (mName === modelsToTry[modelsToTry.length - 1]) {
          return null; // Both failed
        }
      }
    }

    return null;
  },

  /**
   * Parse LLM response and apply anti-hallucination post-check (F-21, §5.2)
   */
  parseResponse(llmText, candidateKos = []) {
    const candidateMap = new Map();
    for (const k of candidateKos) {
      candidateMap.set(Number(k.id), k);
    }

    let mentionedIds = [];
    let cleanText = llmText || '';

    // 1. Extract IDs from KOS_IDS: [...] tag
    const kosIdsMatch = cleanText.match(/KOS_IDS:\s*\[([0-9,\s]*)\]/i);
    if (kosIdsMatch) {
      const rawIds = kosIdsMatch[1]
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !isNaN(n));
      mentionedIds.push(...rawIds);
    }

    // Remove KOS_IDS tags & normalize punctuation/markdown formatting cleanly
    cleanText = sanitizeFormattedResponse(cleanText);

    // 2. Extract IDs from markdown links /kos/:id if present
    const linkMatches = cleanText.matchAll(/\/kos\/(\d+)/gi);
    for (const m of linkMatches) {
      const id = parseInt(m[1], 10);
      if (!isNaN(id) && !mentionedIds.includes(id)) {
        mentionedIds.push(id);
      }
    }

    // 3. POST-CHECK ANTI-HALUSINASI GUARDRAIL (F-21, §5.2):
    // Only accept IDs that are genuinely in candidateKos from the database!
    const validatedIds = [];
    const validatedKos = [];

    for (const id of mentionedIds) {
      if (candidateMap.has(id)) {
        if (!validatedIds.includes(id)) {
          validatedIds.push(id);
          validatedKos.push(candidateMap.get(id));
        }
      }
    }

    // 4. Fallback if LLM mentioned candidates by name but omitted ID tags
    if (validatedKos.length === 0 && candidateKos.length > 0) {
      for (const k of candidateKos) {
        if (cleanText.toLowerCase().includes(k.name.toLowerCase())) {
          if (!validatedIds.includes(k.id)) {
            validatedIds.push(k.id);
            validatedKos.push(k);
          }
        }
      }
    }

    // Format kos cards for frontend (F-22). Do not attach candidates the LLM did not recommend.
    const formattedCards = validatedKos.map((k) => ({
      id: k.id,
      name: k.name,
      type: k.type,
      address: k.address,
      district: k.district,
      min_price: Number(k.min_price),
      available_rooms: k.available_rooms,
      total_rooms: k.total_rooms,
      avg_rating: Number(k.avg_rating || 0),
      total_reviews: k.total_reviews || 0,
      facilities: k.facilities || [],
      photos: k.photos || [],
      thumbnail: k.photos?.[0]?.photo_url || null,
      detail_url: `/kos/${k.id}`,
      distance_meters: k.distance_meters || null,
    }));

    return {
      message: cleanText,
      kos: formattedCards,
      kos_ids: validatedIds,
    };
  },

  /**
   * Deterministic Indonesian response builder when LLM is unavailable or offline
   */
  buildFallbackResponse({
    message,
    criteria,
    candidateKos,
    fallbackApplied,
    fallbackReason,
    userContext = null,
    personalizationApplied = [],
  }) {
    const greetPrefix = userContext?.is_authenticated ? `Halo ${userContext.display_name}, ` : '';

    if (criteria.intent === 'greeting') {
      return {
        message: userContext?.is_authenticated
          ? userContext.greeting
          : GUEST_GREETING,
        kos: [],
        kos_ids: [],
      };
    }

    if (criteria.intent === 'account_info') {
      if (!userContext?.is_authenticated) {
        return {
          message:
            'Untuk melihat status pemesanan atau tagihan Anda, silakan masuk ke akun JeJakos terlebih dahulu. Sementara itu, Anda tetap dapat menanyakan rekomendasi kos di Jambi langsung di sini.',
          kos: [],
          kos_ids: [],
        };
      }

      const infoLines = [`Halo ${userContext.display_name}, berikut ringkasan singkat aktivitas akun Anda di JeJakos:`];
      if (userContext.active_booking) {
        const b = userContext.active_booking;
        infoLines.push(
          `- Hunian aktif: **${b.kos_name}** (Kamar ${b.room_number || '-'}, Rp ${Number(b.price).toLocaleString('id-ID')}/${b.pay_period === 'tahunan' ? 'tahun' : 'bulan'}).`
        );
      } else if (userContext.current_booking) {
        const b = userContext.current_booking;
        const statusText = BOOKING_STATUS_LABELS[b.status] || b.status;
        infoLines.push(`- Pemesanan terbaru: **${b.kos_name}** (status: ${statusText}).`);
      } else {
        infoLines.push('- Saat ini belum ada pemesanan kos yang aktif pada akun Anda.');
      }

      if (userContext.unpaid_invoices?.unpaid_count > 0) {
        const inv = userContext.unpaid_invoices;
        infoLines.push(
          `- Tagihan belum lunas: ${inv.unpaid_count} tagihan (total Rp ${Number(inv.total_unpaid_amount).toLocaleString('id-ID')}). Anda dapat mengecek detailnya di menu Tagihan Saya.`
        );
      } else {
        infoLines.push('- Tidak ada tagihan tertunggak saat ini.');
      }

      infoLines.push('\nJika Anda sedang mencari rekomendasi atau alternatif kos di Jambi, silakan sebutkan area atau kisaran budget yang diinginkan.');
      return {
        message: infoLines.join('\n'),
        kos: [],
        kos_ids: [],
      };
    }

    if (criteria.intent === 'faq') {
      return {
        message: `${greetPrefix}JeJakos adalah platform digitalisasi rekam jejak dan pemasaran hunian sewa di Provinsi Jambi. Anda dapat mencari kos berdasarkan lokasi kampus/daerah, fasilitas, dan anggaran, serta melakukan pemesanan langsung secara aman.`,
        kos: [],
        kos_ids: [],
      };
    }

    if (candidateKos.length === 0) {
      let msg = `${greetPrefix}maaf, belum ditemukan kos yang sesuai dengan kriteria yang Anda cari saat ini di database JeJakos.`;
      if (criteria.location) {
        msg += ' Anda bisa mencoba mencari di sekitar area lain atau menyesuaikan budget/fasilitas.';
      }
      return {
        message: msg,
        kos: [],
        kos_ids: [],
      };
    }

    let header = userContext?.is_authenticated
      ? `Halo ${userContext.display_name}, berikut rekomendasi kos di JeJakos yang disesuaikan untuk Anda:`
      : 'Berikut rekomendasi kos di JeJakos yang sesuai dengan pencarian Anda:';

    if (personalizationApplied.length > 0) {
      const notes = [];
      if (personalizationApplied.includes('type') && criteria.type) notes.push(`tipe ${criteria.type}`);
      if (personalizationApplied.includes('location') && criteria.location) notes.push(`area ${criteria.location}`);
      if (personalizationApplied.includes('budget') && criteria.max_price) {
        notes.push(`kisaran budget hingga Rp ${Number(criteria.max_price).toLocaleString('id-ID')}`);
      }
      if (notes.length > 0) {
        header = `Halo ${userContext.display_name}, berdasarkan preferensi akun Anda (${notes.join(', ')}), berikut rekomendasi kos di JeJakos:`;
      }
    }

    if (fallbackApplied && fallbackReason) {
      header = `Catatan: ${fallbackReason}.\n${userContext?.is_authenticated ? `Halo ${userContext.display_name}, berikut` : 'Berikut'} rekomendasi hunian terdekat yang tersedia di JeJakos:`;
    }

    const itemsText = candidateKos.slice(0, 3).map((k, idx) => {
      const facs = (k.facilities || []).map((f) => (typeof f === 'string' ? f : f.name)).slice(0, 4).join(', ');
      const typeLabel = capitalizeWord(k.type || 'kos');
      return `${idx + 1}. **${k.name}** (${typeLabel})\n   - **Harga:** mulai Rp ${Number(k.min_price).toLocaleString('id-ID')}/bulan\n   - **Lokasi:** ${k.address}, ${k.district || 'Jambi'}\n   - **Fasilitas:** ${facs || 'Standar'}\n   - **Tautan:** [Lihat Detail](/kos/${k.id})`;
    }).join('\n\n');

    let footer = '\n\nSilakan klik tautan kos di atas untuk melihat foto dan detail kamar lengkap.';
    if (criteria.missing_preferences && criteria.missing_preferences.length > 0) {
      const missingList = [];
      if (criteria.missing_preferences.includes('type')) missingList.push('tipe kos (putra/putri/campur)');
      if (criteria.missing_preferences.includes('budget')) missingList.push('kisaran budget bulanan');
      if (criteria.missing_preferences.includes('facilities')) missingList.push('fasilitas khusus (seperti AC atau WiFi)');
      if (missingList.length > 0) {
        footer += `\n\nUntuk hasil yang lebih spesifik, Anda juga dapat menyebutkan ${missingList.join(', ')}.`;
      }
    }

    const fullText = `${header}\n\n${itemsText}${footer}`;
    return this.parseResponse(fullText, candidateKos);
  },

  /**
   * Main Chatbot Service Entry Point (F-20 ~ F-22)
   *
   * Flow:
   * 1. Extract intent & criteria (Gemini structured output or rule-based)
   * 1b. Apply logged-in user personalization when authenticated (explicit criteria always win)
   * 2. Query DB with caching (5 min TTL) & progressive fallback relaxation
   * 3. Build RAG prompt with anti-hallucination rules, multi-turn memory & user personalization
   * 4. Call Gemini LLM (with timeout & model fallback)
   * 5. Parse response & enforce anti-hallucination post-check (F-21, F-22)
   */
  async sendMessage({ message, history = [], userContext = null, options = {} }) {
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      throw new Error('Pesan tidak boleh kosong');
    }

    const trimmedMsg = message.trim();
    const cleanHistory = Array.isArray(history) ? history.slice(-5) : [];

    // Step 1: Parse Intent & Criteria
    const explicitCriteria = await this.parseIntent(trimmedMsg, cleanHistory);

    // Step 1b: Apply logged-in personalization softly (without overriding explicit input)
    const {
      effectiveCriteria,
      personalizationApplied,
      wantsAlternative,
    } = this.applyPersonalizationToCriteria(explicitCriteria, userContext, trimmedMsg);

    // Greetings, FAQs, and personal account status questions do not need a kos search or cards.
    if (
      ['greeting', 'faq', 'account_info'].includes(effectiveCriteria.intent) &&
      !effectiveCriteria.landmark &&
      !effectiveCriteria.max_price &&
      !effectiveCriteria.type
    ) {
      // Guest asking personal account status gets immediate deterministic guidance
      if (effectiveCriteria.intent === 'account_info' && !userContext?.is_authenticated) {
        const guestAccountReply = this.buildFallbackResponse({
          message: trimmedMsg,
          criteria: effectiveCriteria,
          candidateKos: [],
          fallbackApplied: false,
          fallbackReason: null,
          userContext: null,
          personalizationApplied: [],
        });
        return {
          ...guestAccountReply,
          criteria: effectiveCriteria,
          personalized: false,
          personalization_applied: [],
          fallback_applied: false,
          fallback_reason: null,
        };
      }

      const promptObj = this.buildPrompt({
        message: trimmedMsg,
        history: cleanHistory,
        candidateKos: [],
        criteria: effectiveCriteria,
        userContext,
        personalizationApplied: [],
      });

      const llmRaw = await this.callLLM(promptObj);
      if (llmRaw) {
        const parsed = this.parseResponse(llmRaw, []);
        return {
          ...parsed,
          criteria: effectiveCriteria,
          personalized: Boolean(userContext?.is_authenticated),
          personalization_applied: [],
          fallback_applied: false,
          fallback_reason: null,
        };
      }

      const fallback = this.buildFallbackResponse({
        message: trimmedMsg,
        criteria: effectiveCriteria,
        candidateKos: [],
        fallbackApplied: false,
        fallbackReason: null,
        userContext,
        personalizationApplied: [],
      });
      return {
        ...fallback,
        criteria: effectiveCriteria,
        personalized: Boolean(userContext?.is_authenticated),
        personalization_applied: [],
        fallback_applied: false,
        fallback_reason: null,
      };
    }

    // Step 2: Query DB with progressive fallback relaxation
    const {
      candidates,
      fallbackApplied,
      fallbackReason,
      effectivePersonalization,
    } = await this.searchKosWithFallback(effectiveCriteria, {
      explicitCriteria,
      personalizationApplied,
      userContext,
      wantsAlternative,
    });

    const finalPersonalizationApplied = Array.isArray(effectivePersonalization)
      ? effectivePersonalization
      : personalizationApplied;

    // Step 3: Build Prompt (RAG + optional authenticated personalization)
    const promptObj = this.buildPrompt({
      message: trimmedMsg,
      history: cleanHistory,
      candidateKos: candidates,
      criteria: effectiveCriteria,
      fallbackApplied,
      fallbackReason,
      userContext,
      personalizationApplied: finalPersonalizationApplied,
    });

    // Step 4: Call LLM
    const llmRaw = await this.callLLM(promptObj);

    // Step 5: Parse response & apply anti-hallucination guardrail post-check
    let finalResult;
    if (llmRaw) {
      finalResult = this.parseResponse(llmRaw, candidates);
    } else {
      finalResult = this.buildFallbackResponse({
        message: trimmedMsg,
        criteria: effectiveCriteria,
        candidateKos: candidates,
        fallbackApplied,
        fallbackReason,
        userContext,
        personalizationApplied: finalPersonalizationApplied,
      });
    }

    return {
      message: finalResult.message,
      kos: finalResult.kos,
      kos_ids: finalResult.kos_ids,
      criteria: effectiveCriteria,
      personalized: Boolean(userContext?.is_authenticated),
      personalization_applied: finalPersonalizationApplied,
      fallback_applied: fallbackApplied,
      fallback_reason: fallbackReason,
    };
  },
};

module.exports = ChatbotService;
