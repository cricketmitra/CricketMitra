/**
 * ====================================================================
 * CricketMitra Official Email & Alert Dispatcher (Google Apps Script)
 * Sender Account: cricketmitraofficial@gmail.com
 * ====================================================================
 * 
 * SETUP INSTRUCTIONS (सेटअप कैसे करें):
 * 1. अपने ब्राउज़र में केवल cricketmitraofficial@gmail.com से लॉगिन करें।
 * 2. एड्रेस बार में टाइप करें: script.new (Google Apps Script खुलेगा)।
 * 3. प्रोजेक्ट का नाम रखें: "CricketMitra Notifier"
 * 4. सारा पुराना कोड हटाकर यह पूरा कोड पेस्ट करें।
 * 5. ऊपर "Deploy" -> "New deployment" पर क्लिक करें:
 *    - Select type: "Web app" (गियर आइकन पर क्लिक करें)
 *    - Description: "CricketMitra Production Webhook"
 *    - Execute as: "Me (cricketmitraofficial@gmail.com)"
 *    - Who has access: "Anyone" (यह जरूरी है ताकि आपका ऐप ईमेल भेज सके)
 * 6. "Deploy" दबाएं और Google परमिट (Authorize access) दें।
 * 7. आपको एक "Web App URL" मिलेगा (जैसे https://script.google.com/macros/s/.../exec)
 * 8. उस URL को अपने .env.local में GOOGLE_APPS_SCRIPT_WEBHOOK_URL के रूप में सेव करें।
 */

function getOrCreateFolder_(parentFolder, folderName) {
  var safeName = String(folderName || "general").replace(/[^a-zA-Z0-9_-]/g, "_");
  var folders = parentFolder.getFoldersByName(safeName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parentFolder.createFolder(safeName);
}

function handleDriveList_(data) {
  try {
    var folderName = String(data.folder || "profiles").replace(/[^a-zA-Z0-9_-]/g, "") || "profiles";
    var rootName = "CricketMitra_Uploads";
    var roots = DriveApp.getFoldersByName(rootName);
    if (!roots.hasNext()) {
      return ContentService.createTextOutput(JSON.stringify({ status: "success", files: [] })).setMimeType(ContentService.MimeType.JSON);
    }
    var rootFolder = roots.next();
    var subs = rootFolder.getFoldersByName(folderName);
    if (!subs.hasNext()) {
      return ContentService.createTextOutput(JSON.stringify({ status: "success", files: [] })).setMimeType(ContentService.MimeType.JSON);
    }
    var subFolder = subs.next();
    var it = subFolder.getFiles();
    var files = [];
    while (it.hasNext()) {
      var f = it.next();
      var fid = f.getId();
      files.push({
        fileId: fid,
        fileName: f.getName(),
        mimeType: f.getMimeType(),
        url: "https://drive.google.com/uc?export=view&id=" + fid,
        thumbnailUrl: "https://drive.google.com/thumbnail?id=" + fid + "&sz=w600",
        updatedAt: f.getLastUpdated().toISOString(),
      });
    }
    files.sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
    return ContentService.createTextOutput(JSON.stringify({ status: "success", files: files.slice(0, 30) })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}

function handleDriveUpload_(data) {
  var base64Input = data.base64Data || data.dataUrl || "";
  if (!base64Input) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: "error",
        error: "base64Data is required for Google Drive upload.",
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  var mimeType = data.mimeType || "application/octet-stream";
  var cleanBase64 = base64Input;
  var dataUrlMatch = String(base64Input).match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    mimeType = data.mimeType || dataUrlMatch[1];
    cleanBase64 = dataUrlMatch[2];
  }

  var fileName = data.fileName || ("cricketmitra_" + new Date().getTime());
  var decoded = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(decoded, mimeType, fileName);

  // Store all CricketMitra media inside "CricketMitra Media/<subfolder>" in Google Drive
  var rootFolders = DriveApp.getFoldersByName("CricketMitra Media");
  var rootFolder = rootFolders.hasNext()
    ? rootFolders.next()
    : DriveApp.createFolder("CricketMitra Media");
  var targetFolder = data.folder
    ? getOrCreateFolder_(rootFolder, data.folder)
    : rootFolder;

  var file = targetFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileId = file.getId();
  return ContentService.createTextOutput(
    JSON.stringify({
      status: "success",
      storage: "google_drive",
      fileId: fileId,
      fileName: file.getName(),
      mimeType: mimeType,
      sizeBytes: decoded.length,
      url: "https://drive.google.com/uc?export=view&id=" + fileId,
      thumbnailUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1000",
      webViewUrl: file.getUrl(),
      timestamp: new Date().toISOString(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function extractDriveFileId_(input) {
  if (!input) return "";
  var str = String(input).trim();
  var idParam = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParam) return idParam[1];
  var pathMatch = str.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (pathMatch) return pathMatch[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(str)) return str;
  return "";
}

function escapeHtml_(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isFileInsideMediaFolder_(file) {
  var rootFolders = DriveApp.getFoldersByName("CricketMitra Media");
  if (!rootFolders.hasNext()) return false;
  var mediaRootId = rootFolders.next().getId();
  var parents = file.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (parent.getId() === mediaRootId) return true;
    var grandParents = parent.getParents();
    while (grandParents.hasNext()) {
      if (grandParents.next().getId() === mediaRootId) return true;
    }
  }
  return false;
}

function handleDriveDelete_(data) {
  var fileId = extractDriveFileId_(data.fileId || data.url || "");
  if (!fileId) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: "error",
        error: "Valid fileId or Google Drive url is required.",
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
  var file = DriveApp.getFileById(fileId);
  if (!isFileInsideMediaFolder_(file)) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: "error",
        error: "Forbidden: file is outside CricketMitra Media folder.",
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
  file.setTrashed(true);
  return ContentService.createTextOutput(
    JSON.stringify({
      status: "success",
      deletedFileId: fileId,
      timestamp: new Date().toISOString(),
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var raw = e.postData ? e.postData.contents : "{}";
    var data = JSON.parse(raw);

    // Mandatory shared-secret guard: set WEBHOOK_SECRET in Project Settings -> Script Properties
    var expectedSecret = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET");
    if (!expectedSecret || data.secret !== expectedSecret) {
      return ContentService.createTextOutput(
        JSON.stringify({
          status: "error",
          error: "Unauthorized: missing or invalid webhook secret.",
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === "upload_drive_file") {
      return handleDriveUpload_(data);
    }

    if (data.action === "delete_drive_file") {
      return handleDriveDelete_(data);
    }

    if (data.action === "list_drive_files") {
      return handleDriveList_(data);
    }

    var recipient = String(data.to || "").trim();
    var subject = String(data.subject || "CricketMitra Official Alert 🏏");
    var title = escapeHtml_(data.title || "CricketMitra Tournament Update");
    var rawMessage = String(data.message || "Match notification from CricketMitra.");
    var message = escapeHtml_(rawMessage);
    var rawUrl = String(data.matchUrl || "https://cricketmitra.live").trim();
    var matchUrl = /^https?:\/\//i.test(rawUrl) ? escapeHtml_(rawUrl) : "https://cricketmitra.live";

    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return ContentService.createTextOutput(
        JSON.stringify({
          status: "error",
          error: "A single valid recipient email ('to') is required.",
        })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    // High-contrast clean HTML Email Template for CricketMitra (100% English)
    var htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #F4F7F5; border-radius: 20px; overflow: hidden; border: 1px solid #e2e8f0;">
        <div style="background: #102D24; padding: 24px; text-align: center; border-bottom: 3px solid #16A36A;">
          <h1 style="color: #F4B942; margin: 0; font-size: 22px; font-weight: 900; letter-spacing: 0.5px;">CRICKET MITRA</h1>
          <p style="color: #86efac; margin: 4px 0 0; font-size: 12px;">Your Cricket, Your Community • Official Alert</p>
        </div>
        
        <div style="padding: 28px 24px; background: #ffffff;">
          <h2 style="color: #102D24; font-size: 18px; margin-top: 0; font-weight: 800;">${title}</h2>
          
          <div style="background: #f8fafc; border-left: 4px solid #16A36A; padding: 14px; border-radius: 8px; margin: 18px 0; font-size: 14px; line-height: 1.6; color: #334155; white-space: pre-wrap;">
${message}
          </div>

          <div style="text-align: center; margin: 26px 0 10px;">
            <a href="${matchUrl}" style="background: #16A36A; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 12px; font-size: 13px; display: inline-block;">
              View Live Scorecard & Match Details →
            </a>
          </div>
        </div>

        <div style="background: #f1f5f9; padding: 16px 24px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0 0 4px;">This official communication was dispatched by the CricketMitra Notification System (<strong>cricketmitraofficial@gmail.com</strong>).</p>
          <p style="margin: 0;">Sarotiya, Mahagama, Godda (Jharkhand - 814165)</p>
        </div>
      </div>
    `;

    // Send email from cricketmitraofficial@gmail.com
    GmailApp.sendEmail(recipient, subject, rawMessage, {
      name: "CricketMitra Official",
      htmlBody: htmlContent,
      replyTo: "cricketmitraofficial@gmail.com",
    });

    return ContentService.createTextOutput(
      JSON.stringify({
        status: "success",
        message: "Email dispatched successfully from cricketmitraofficial@gmail.com",
        recipient: recipient,
        timestamp: new Date().toISOString(),
      })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: "error",
        error: err.toString(),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: "online",
      service: "CricketMitra Google Apps Script Dispatcher",
      sender: "cricketmitraofficial@gmail.com",
      capabilities: ["email", "google_drive_upload"],
      uptime: "Ready to send notifications & store media"
    })
  ).setMimeType(ContentService.MimeType.JSON);
}
