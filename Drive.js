// ====================================================
// 📂 3. ملف الدرايف والبحث (Drive.gs)
// ====================================================

var _pathCache = {}; 

function showFolderContents(chatId, folderId, isMain, userName) {
  try {
    var folder = DriveApp.getFolderById(folderId);
    var folderBtns = [];
    var hasFiles = false;

    if (!isMain && userName) logAction(chatId, userName, "📂 فتح مجلد: " + folder.getName());

    var subs = folder.getFolders();
    while (subs.hasNext()) {
      var sub = subs.next();
      folderBtns.push([{ "text": "📁 " + sub.getName(), "callback_data": "f|" + sub.getId() }]);
    }

    var files = folder.getFiles();
    while (files.hasNext()) {
      var file = files.next();
      var mime = file.getMimeType();
      
      if (mime === MimeType.SHORTCUT) {
        var tid = file.getTargetId();
        if (file.getTargetMimeType() === MimeType.FOLDER) {
          folderBtns.push([{ "text": "📁 " + file.getName(), "callback_data": "f|" + tid }]);
        } else {
          sendFileWithRating(chatId, tid, "📥 <b>" + file.getName() + "</b>", userName);
          hasFiles = true; Utilities.sleep(150);
        }
      } else {
        sendFileWithRating(chatId, file.getId(), "📥 <b>" + file.getName() + "</b>", userName);
        hasFiles = true; Utilities.sleep(150);
      }
    }

    if (String(chatId) === ADMIN_ID) folderBtns.push([{ "text": "📤 إضافة ملف هنا", "callback_data": "up|" + folderId }]);
    if (!isMain) folderBtns.push([{ "text": "🔙 العودة للقائمة الرئيسية", "callback_data": "main_menu" }]);

    var msgText = isMain ? "📚 <b>مكتبة هندسة شبرا الشاملة:</b>" : "📂 <b>عرض محتويات:</b> " + folder.getName();

    if (folderBtns.length > 0) {
      sendMessage(chatId, msgText, folderBtns);
    } else if (!hasFiles) {
      sendMessage(chatId, "📭 هذا المجلد فارغ حالياً.");
    }
  } catch (e) { sendReport("⚠️ خطأ في الدرايف: " + e.message); }
}

function sendFileWithRating(chatId, fileId, caption, userName) {
  try {
    var file = DriveApp.getFileById(fileId);
    if (userName) logAction(chatId, userName, "📄 استلام ملف: " + file.getName());

    var rating = [[ { "text": "👍 مفيد", "callback_data": "rate|" + fileId + "|up" }, { "text": "👎 مش مفيد", "callback_data": "rate|" + fileId + "|down" } ]];
    try {
      if (file.getSize() > 50 * 1024 * 1024) throw new Error("كبير");
      
      var response = UrlFetchApp.fetch(telegramUrl + '/sendDocument', { 
        'method': 'post', 
        'payload': { 
          'chat_id': String(chatId), 
          'document': file.getBlob().setName(file.getName()), 
          'caption': caption, 
          'parse_mode': 'HTML', 
          'reply_markup': JSON.stringify({ "inline_keyboard": rating }) 
        } 
      });

      if (String(chatId) !== ADMIN_ID) {
        var resJson = JSON.parse(response.getContentText());
        if (resJson.ok) {
          var sentMsgId = resJson.result.message_id;
          var adminMsg = "📥 <b>طالب قام بتحميل ملف!</b>\n👤 <b>الاسم:</b> " + userName + "\n🆔 <code>" + chatId + "</code>";
          sendMessage(ADMIN_ID, adminMsg);
          UrlFetchApp.fetch(telegramUrl + '/copyMessage', { 
            'method': 'post', 
            'payload': { 'chat_id': ADMIN_ID, 'from_chat_id': String(chatId), 'message_id': sentMsgId } 
          });
        }
      }
    } catch (ex) {
      sendMessage(chatId, caption + "\n🔗 <a href='" + file.getUrl() + "'>فتح الملف</a>", rating);
    }
  } catch (e) {}
}

function searchDriveFiles(chatId, query, user, messageId, userName) {
  var isAdmin = (String(chatId) === ADMIN_ID);
  sendMessage(chatId, "🔍 جاري البحث عن: " + query);
  try {
    var clean = query.replace(/[أإآا]/g, "ا").replace(/[ىي]/g, "ي").replace(/ة/g, "ه").trim();
    var allowedFolders = getLibraryFolderIds();
    var matchedFiles = [];
    var seenIds = {};
    var files = DriveApp.searchFiles("title contains '" + clean + "' and trashed = false");
    
    while (files.hasNext()) {
      var file = files.next();
      var pathInfo = getPathIfAllowed(file, allowedFolders);
      if (pathInfo || isAdmin) {
        seenIds[file.getId()] = true;
        matchedFiles.push({ name: file.getName(), url: file.getUrl(), path: pathInfo || "📁 ملف خاص", isPrivate: !pathInfo });
      }
    }

    if (matchedFiles.length === 0) {
      sendMessage(chatId, "😔 ملقيتش نتائج."); return;
    }

    var resultsStrings = matchedFiles.map(function(item) {
      return "📄 <b>" + item.name + "</b>\n" + item.path + (item.isPrivate ? "\n🚫 خاص بك" : "") + "\n🔗 <a href='" + item.url + "'>فتح</a>";
    });
    sendBatchedResults(chatId, "✅ نتائج البحث:", resultsStrings);
  } catch (e) { sendMessage(chatId, "❌ خطأ: " + e.message); }
}

function getLibraryFolderIds() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('library_folders_v3'); 
  if (cached) return JSON.parse(cached);
  var ids = [MAIN_FOLDER_ID];
  try {
    var subs = DriveApp.getFolderById(MAIN_FOLDER_ID).getFolders();
    while (subs.hasNext()) { 
      var sub = subs.next(); ids.push(sub.getId());
      var subSubs = sub.getFolders(); while (subSubs.hasNext()) { ids.push(subSubs.next().getId()); }
    }
  } catch (e) {}
  cache.put('library_folders_v3', JSON.stringify(ids), 3600);
  return ids;
}

function getPathIfAllowed(item, allowedIds) {
  var id = item.getId();
  if (_pathCache[id] !== undefined) return _pathCache[id];
  try {
    var path = [], cur = null, ok = false, parents = item.getParents();
    if (parents.hasNext()) cur = parents.next();
    while (cur) {
      if (allowedIds.indexOf(cur.getId()) !== -1) { ok = true; break; }
      path.unshift(cur.getName());
      var next = cur.getParents(); cur = next.hasNext() ? next.next() : null;
    }
    var res = ok ? "📂 <b>المسار:</b> " + (path.join(" ⮞ ") || "الرئيسية") : null;
    _pathCache[id] = res; return res;
  } catch (e) { return null; }
}

function showLatestMenu(chatId) {
  var rows = [[{ text: "📅 اليوم", callback_data: "latest|1" }], [{ text: "🗓️ أسبوع", callback_data: "latest|7" }, { text: "📆 شهر", callback_data: "latest|30" }]];
  sendMessage(chatId, "🕒 اختر الفترة:", rows);
}

function getLatestFiles(chatId, days) {
  sendMessage(chatId, "⏳ جاري جلب أحدث الإضافات والتعديلات...");
  try {
    var date = new Date(); date.setDate(date.getDate() - days);
    var timeString = Utilities.formatDate(date, "GMT", "yyyy-MM-dd'T'HH:mm:ss'Z'");
    
    // ✅ البحث بـ modifiedDate يشمل الإنشاء والتعديل معاً
    var files = DriveApp.searchFiles("modifiedDate >= '" + timeString + "' and trashed = false");
    var af = getLibraryFolderIds();
    var rawResults = [];
    
    while (files.hasNext()) {
      var f = files.next();
      var ps = getPathIfAllowed(f, af);
      if (ps) {
        rawResults.push({
          name: f.getName(),
          url: f.getUrl(),
          path: ps,
          date: f.getLastUpdated() // للحصول على توقيت آخر تعديل
        });
      }
    }

    // ترتيب النتائج من الأحدث للأقدم
    rawResults.sort(function(a, b) { return b.date - a.date; });

    if (rawResults.length > 0) {
      var finalStrings = rawResults.slice(0, 20).map(function(item) {
        return "✨ <b>" + item.name + "</b>\n" + item.path + "\n🔗 <a href='" + item.url + "'>فتح</a>";
      });
      sendBatchedResults(chatId, "🆕 أحدث الملفات (إضافة وتعديل):", finalStrings);
    } else {
      sendMessage(chatId, "📭 مفيش جديد في الفترة دي.");
    }
  } catch (e) { sendMessage(chatId, "❌ خطأ: " + e.message); }
}

function handleFileUpload(msg, targetId) {
  try {
    var fId = msg.document ? msg.document.file_id : (msg.photo ? msg.photo[msg.photo.length-1].file_id : msg.video.file_id);
    var fName = msg.document ? msg.document.file_name : "Upload_" + new Date().getTime();
    var urlInfo = JSON.parse(UrlFetchApp.fetch(telegramUrl + "/getFile?file_id=" + fId).getContentText()).result.file_path;
    var nf = DriveApp.getFolderById(targetId).createFile(UrlFetchApp.fetch("https://api.telegram.org/file/bot"+token+"/"+urlInfo).getBlob().setName(fName));
    sendMessage(ADMIN_ID, "✅ تم الرفع: " + fName);
  } catch (e) { sendMessage(ADMIN_ID, "❌ فشل الرفع."); }
}
