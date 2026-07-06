// ====================================================
// 🚦 2. ملف التحكم الرئيسي والربط (Main.js)
// ====================================================

function doPost(e) {
  try {
    var update = JSON.parse(e.postData.contents);
    
    // 1. التعامل مع الرسائل النصية المباشرة
    if (update.message) {
      var msg = update.message;
      var chatId = msg.chat.id;
      var text = msg.text ? msg.text.trim() : "";
      var userName = msg.from.first_name || "طالب";
      
      // لو الأدمن يرفع ملف للمكتبة عبر البوت
      if ((msg.document || msg.photo || msg.video) && String(chatId) === ADMIN_ID) {
        var cache = CacheService.getScriptCache();
        var targetFolderId = cache.get("upload_target_" + chatId);
        if (targetFolderId) {
          handleFileUpload(msg, targetFolderId);
          cache.remove("upload_target_" + chatId);
          return;
        }
      }

      if (text === "/start" || text === "💠 القائمة الرئيسية 💠") {
        sendBottomKeyboard(chatId, userName, text === "/start");
        showFolderContents(chatId, MAIN_FOLDER_ID, true, userName);
      } 
      else if (text === "🔍 بحث عن ملف") {
        sendMessage(chatId, "⌨️ أرسل اسم الملف أو الكلمة التي تريد البحث عنها الآن...");
      } 
      else if (text === "🆕 أحدث الملفات") {
        showLatestMenu(chatId);
      } 
      else if (text === "📊 الإحصائيات" && String(chatId) === ADMIN_ID) {
        showStats(chatId);
      }
      else if (text === "📢 إرسال للكل" && String(chatId) === ADMIN_ID) {
        sendMessage(chatId, "📢 أرسل الرسالة التي تريد إذاعتها لجميع الطلبة الآن...");
        var cache = CacheService.getScriptCache();
        cache.put("admin_action_" + chatId, "broadcast", 300);
      }
      else {
        // التعامل مع حالات الإذاعة والتحكم الخاصة بالأدمن
        var cache = CacheService.getScriptCache();
        var action = cache.get("admin_action_" + chatId);
        
        if (action === "broadcast" && String(chatId) === ADMIN_ID) {
          broadcastToAll(text);
          cache.remove("admin_action_" + chatId);
        } 
        // إذا لم يكن أمراً إدارياً فهو بحث عادي في الدرايف للطلبة أو الأدمن
        else if (text.length > 0) {
          searchDriveFiles(chatId, text, msg.from, msg.message_id, userName);
        }
      }
    }
    
    // 2. التعامل مع الضغط على الزراير الشفافة (Callback Queries)
    if (update.callback_query) {
      var cb = update.callback_query;
      var chatId = cb.message.chat.id;
      var data = cb.data;
      var userName = cb.from.first_name || "طالب";
      
      // إخفاء علامة الساعة الرملية في تيليجرام فوراً
      UrlFetchApp.fetch(telegramUrl + '/answerCallbackQuery', {
        'method': 'post',
        'payload': { 'callback_query_id': cb.id }
      });
      
      var parts = data.split("|");
      var command = parts[0];
      
      if (command === "f") {
        var folderId = parts[1];
        showFolderContents(chatId, folderId, false, userName);
      } 
      else if (command === "main_menu") {
        showFolderContents(chatId, MAIN_FOLDER_ID, true, userName);
      } 
      else if (command === "latest") {
        var days = parseInt(parts[1]);
        getLatestFiles(chatId, days);
      }
      else if (command === "up" && String(chatId) === ADMIN_ID) {
        var folderId = parts[1];
        var cache = CacheService.getScriptCache();
        cache.put("upload_target_" + chatId, folderId, 300);
        sendMessage(chatId, "📥 ممتاز! أرسل الملف الآن (PDF، صورة، إلخ) وسيتم رفعه مباشرة في هذا المجلد.");
      }
      else if (command === "rate") {
        var fileId = parts[1];
        var type = parts[2];
        handleRating(chatId, fileId, type, userName);
      }
    }
  } catch (e) {
    sendReport("خطأ في استقبال البيانات (doPost): " + e.message);
  }
}
