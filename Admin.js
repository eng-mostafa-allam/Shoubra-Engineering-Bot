// ====================================================
// 👑 4. ملف لوحة تحكم الإدارة والإحصائيات (Admin.js)
// ====================================================

// دالة تسجيل نشاطات البحث والتحميل لجمع إحصائيات الطلاب المشتركين
function logAction(chatId, userName, actionText) {
  try {
    var cache = CacheService.getScriptCache();
    var users = cache.get("bot_users");
    var usersArr = users ? JSON.parse(users) : [];
    
    if (usersArr.indexOf(String(chatId)) === -1) {
      usersArr.push(String(chatId));
      cache.put("bot_users", JSON.stringify(usersArr), 86400 * 30); // حفظ القائمة مؤقتاً لمدة شهر
    }
  } catch (e) {}
}

// دالة الإذاعة وإرسال رسائل جماعية لكل المستخدمين في نفس الوقت
function broadcastToAll(messageText) {
  try {
    var cache = CacheService.getScriptCache();
    var users = cache.get("bot_users");
    var usersArr = users ? JSON.parse(users) : [];
    
    if (usersArr.length === 0) {
      sendMessage(ADMIN_ID, "❌ لا يوجد مستخدمين مسجلين في الذاكرة حالياً لإرسال الإذاعة.");
      return;
    }
    
    sendMessage(ADMIN_ID, "⏳ جاري بدء الإذاعة لـ " + usersArr.length + " طالب...");
    var successCount = 0;
    
    for (var i = 0; i < usersArr.length; i++) {
      try {
        if (usersArr[i] === ADMIN_ID) continue; // تخطي إرسال الرسالة لنفسك مرتين
        
        var payload = { 
          'chat_id': usersArr[i], 
          'text': "📢 <b>إشعار هام من إدارة المكتبة:</b>\n\n" + messageText, 
          'parse_mode': 'HTML' 
        };
        
        var res = UrlFetchApp.fetch(telegramUrl + '/sendMessage', { 'method': 'post', 'payload': payload, 'muteHttpExceptions': true });
        if (res.getResponseCode() === 200) successCount++;
        
        Utilities.sleep(50); // تأخير بسيط جداً لحماية السكريبت والتيليجرام من الحظر
      } catch (ex) {}
    }
    sendMessage(ADMIN_ID, "✅ <b>تم انتهاء الإذاعة بنجاح!</b>\n🎯 وصلت الرسالة لـ " + successCount + " طالب بنجاح.");
  } catch (e) {
    sendMessage(ADMIN_ID, "❌ فشلت الإذاعة: " + e.message);
  }
}

// دالة عرض إحصائيات البوت الحالية للأدمن
function showStats(chatId) {
  try {
    var cache = CacheService.getScriptCache();
    var users = cache.get("bot_users");
    var usersCount = users ? JSON.parse(users).length : 1;
    
    var statsMsg = "📊 <b>إحصائيات مكتبة هندسة شبرا الشاملة:</b>\n\n" +
                   "👥 <b>عدد الطلاب النشطين:</b> " + usersCount + " طالب\n" +
                   "⚙️ <b>الحالة التشغيلية للسيرفر:</b> ممتازة (Online)\n" +
                   "☁️ <b>البيئة:</b> Google Apps Script (Serverless)";
                   
    sendMessage(chatId, statsMsg);
  } catch (e) {
    sendMessage(chatId, "❌ خطأ في جلب الإحصائيات: " + e.message);
  }
}

// دالة معالجة تقييمات الملفات (مفيد / مش مفيد) وإرسالها للأدمن للمتابعة
function handleRating(chatId, fileId, type, userName) {
  try {
    var statusIcon = (type === "up") ? "👍" : "👎";
    sendMessage(chatId, "❤️ شكراً لتقييمك ومساعدتنا في تحسين جودة ملفات المكتبة!");
    
    sendMessage(ADMIN_ID, "📝 <b>تقييم ملف جديد:</b>\n👤 الطالب: " + userName + "\n🔘 التقييم: " + statusIcon + "\n🆔 كود الملف: <code>" + fileId + "</code>");
  } catch (e) {}
}
