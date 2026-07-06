// ====================================================
// ⚙️ 1. ملف الإعدادات الأساسية (Config.gs)
// ====================================================

// استدعاء الخزنة السرية
var scriptProps = PropertiesService.getScriptProperties();

// سحب البيانات من الإعدادات
var token = scriptProps.getProperty('BOT_TOKEN');
var ADMIN_ID = scriptProps.getProperty('ADMIN_ID');
var MAIN_FOLDER_ID = scriptProps.getProperty('MAIN_FOLDER_ID');

var telegramUrl = "https://api.telegram.org/bot" + token;
var CREATOR = "يوسف";

// دالة إرسال الرسائل العادية والزراير الشفافة
function sendMessage(chatId, text, keyboard) {
  try {
    var payload = { 'chat_id': String(chatId), 'text': text, 'parse_mode': 'HTML' };
    if (keyboard) payload.reply_markup = JSON.stringify({ "inline_keyboard": keyboard });
    UrlFetchApp.fetch(telegramUrl + '/sendMessage', { 'method': 'post', 'payload': payload });
  } catch(e) {}
}

// دالة الكيبورد السفلي (القائمة الثابتة)
function sendBottomKeyboard(chatId, userName, isNew) {
  try {
    var kb = {
      "keyboard": [
        [{"text": "🔍 بحث عن ملف"}, {"text": "🆕 أحدث الملفات"}],
        [{"text": "💡 إضافات مفيدة"}, {"text": "💠 القائمة الرئيسية 💠"}]
      ],
      "resize_keyboard": true
    };
    
    // إضافة زراير الإدارة لو اللي بيكلم البوت هو الأدمن
    if (String(chatId) === ADMIN_ID) {
      kb.keyboard.push([{"text": "📊 الإحصائيات"}, {"text": "👥 نشاط البوت"}]);
      kb.keyboard.push([{"text": "👥 قائمة الطلبة"}, {"text": "📢 إرسال للكل"}]);
      kb.keyboard.push([{"text": "👤 مراسلة طالب"}, {"text": "📨 الرسائل المرسلة"}]);
    }
    
    var msg = isNew ? "أهلاً بك يا " + userName + " في مكتبة هندسة شبرا! 📚" : "مرحباً بك مجدداً يا " + userName + " 📚";
    UrlFetchApp.fetch(telegramUrl + '/sendMessage', {
      'method': 'post',
      'payload': { 'chat_id': String(chatId), 'text': msg, 'parse_mode': 'HTML', 'reply_markup': JSON.stringify(kb) }
    });
  } catch(e) {}
}

// دالة إرسال تقارير الأخطاء للأدمن
function sendReport(errText) {
  try { sendMessage(ADMIN_ID, "⚠️ <b>تقرير خطأ:</b>\n" + errText); } catch(e) {}
}

// دالة تقسيم الرسائل الطويلة (نتائج البحث)
function sendBatchedResults(chatId, header, resultsArray) {
  try {
    var msg = header + "\n\n";
    for (var i = 0; i < resultsArray.length; i++) {
      if ((msg + resultsArray[i]).length > 3800) {
        sendMessage(chatId, msg);
        msg = ""; Utilities.sleep(100);
      }
      msg += resultsArray[i] + "\n\n";
    }
    if (msg.trim().length > 0) sendMessage(chatId, msg);
  } catch(e) {}
}
