/* eslint-disable no-undef */

// ============================================================
// Zotero Image Uploader v3 — ALL-IN-ONE bootstrap.js
// Upload annotation images via PicList local server API
// ============================================================

var _notifierID = null;
var _pluginID = null;

function install(data, reason) {}

async function startup({ id, version, resourceURI, rootURI }, reason) {
  await Zotero.initializationPromise;
  _pluginID = id;

  Zotero.debug("[ImageUploader] startup v" + version);

  // Register notifier to watch for new image annotations
  _notifierID = Zotero.Notifier.registerObserver(
    {
      notify: async function (event, type, ids, extraData) {
        if (event !== "add" || type !== "item") return;

        var autoUpload = true;
        try {
          autoUpload = Zotero.Prefs.get("extensions.zotero.imageuploader.autoUpload", true);
        } catch (e) {}
        if (!autoUpload) return;

        for (var i = 0; i < ids.length; i++) {
          try {
            var item = Zotero.Items.get(ids[i]);
            if (!item || !item.isAnnotation()) continue;
            if (item.annotationType !== "image") continue;

            Zotero.debug("[ImageUploader] new image annotation detected: " + item.key);

            // Delay to let Zotero write the cache image
            await Zotero.Promise.delay(2000);
            await _uploadAnnotation(item);
          } catch (e) {
            Zotero.debug("[ImageUploader] notify error: " + e);
          }
        }
      },
    },
    ["item"],
    "imageuploader"
  );

  // Register reader context menu
  Zotero.Reader.registerEventListener(
    "createAnnotationContextMenu",
    function (event) {
      var reader = event.reader;
      var params = event.params;
      var append = event.append;
      if (!params || !params.ids || !params.ids.length) return;

      append({
        label: Zotero.locale && Zotero.locale.startsWith("zh")
          ? "\u4E0A\u4F20\u5230\u56FE\u5E8A"
          : "Upload to Image Host",
        onCommand: function () {
          try {
            var attachment = Zotero.Items.get(reader.itemID);
            var libraryID = attachment.libraryID;
            for (var i = 0; i < params.ids.length; i++) {
              var key = params.ids[i];
              var item = Zotero.Items.getByLibraryAndKey(libraryID, key);
              if (item && item.isAnnotation()) {
                _uploadAnnotation(item);
              }
            }
          } catch (e) {
            Zotero.debug("[ImageUploader] context menu error: " + e);
          }
        },
      });
    },
    id
  );

  Zotero.debug("[ImageUploader] ready");
}

function onMainWindowLoad({ window }) {}
function onMainWindowUnload({ window }) {}

function shutdown({ id, version, resourceURI, rootURI }, reason) {
  if (reason === APP_SHUTDOWN) return;
  if (_notifierID) {
    Zotero.Notifier.unregisterObserver(_notifierID);
    _notifierID = null;
  }
  Zotero.debug("[ImageUploader] shutdown");
}

function uninstall(data, reason) {}

// ============================================================
// Core: upload an annotation image via PicList
// ============================================================
async function _uploadAnnotation(annotation) {
  try {
    // 1) Find the cached image file
    var imagePath = await _getImagePath(annotation);
    if (!imagePath) {
      _showMsg("\u672A\u627E\u5230\u56FE\u7247 / No image found", "error");
      return;
    }

    // 2) Check if already uploaded
    var comment = annotation.annotationComment || "";
    if (comment.indexOf("![annotation](http") !== -1) {
      Zotero.debug("[ImageUploader] already uploaded, skipping");
      return;
    }

    // 3) Upload via PicList local server
    var port = 36677;
    try {
      port = Zotero.Prefs.get("extensions.zotero.imageuploader.piclistPort", true) || 36677;
    } catch (e) {}

    var url = await _piclistUpload(imagePath, port);
    if (!url) {
      _showMsg("PicList \u4E0A\u4F20\u5931\u8D25 / Upload failed", "error");
      return;
    }

    // 4) Write markdown link to annotation comment
    var link = "![annotation](" + url + ")";
    annotation.annotationComment = comment ? comment + "\n" + link : link;
    await annotation.saveTx();

    _showMsg("\u4E0A\u4F20\u6210\u529F / Uploaded", "success");
    Zotero.debug("[ImageUploader] uploaded: " + url);
  } catch (e) {
    Zotero.debug("[ImageUploader] upload error: " + e);
    _showMsg("Error: " + e.message, "error");
  }
}

// ============================================================
// Get annotation image cache path
// ============================================================
async function _getImagePath(annotation) {
  // Try Zotero built-in API first
  if (Zotero.Annotations && Zotero.Annotations.getCacheImagePath) {
    try {
      var path = Zotero.Annotations.getCacheImagePath(annotation);
      if (path && (await IOUtils.exists(path))) {
        Zotero.debug("[ImageUploader] image path: " + path);
        return path;
      }
    } catch (e) {
      Zotero.debug("[ImageUploader] getCacheImagePath error: " + e);
    }
  }

  // Fallback: manual lookup
  var key = annotation.key;
  var libraryID = annotation.libraryID;
  var dataDir = Zotero.DataDirectory.dir;
  var candidates = [
    PathUtils.join(dataDir, "cache", "library", String(libraryID), key + ".png"),
    PathUtils.join(dataDir, "cache", key + ".png"),
  ];
  for (var i = 0; i < candidates.length; i++) {
    try {
      if (await IOUtils.exists(candidates[i])) {
        Zotero.debug("[ImageUploader] fallback image: " + candidates[i]);
        return candidates[i];
      }
    } catch (e) {}
  }
  return null;
}

// ============================================================
// Upload file to PicList server API
// ============================================================
function _piclistUpload(filePath, port) {
  return new Promise(function (resolve, reject) {
    // Convert forward slashes to backslashes for Windows path in JSON
    var winPath = filePath.replace(/\//g, "\\");

    var xhr = new XMLHttpRequest();
    xhr.open("POST", "http://127.0.0.1:" + port + "/upload", true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.timeout = 30000;

    xhr.onload = function () {
      try {
        Zotero.debug("[ImageUploader] PicList response: " + xhr.responseText);
        var resp = JSON.parse(xhr.responseText);
        if (resp.success && resp.result && resp.result.length > 0) {
          resolve(resp.result[0]);
        } else {
          Zotero.debug("[ImageUploader] PicList upload failed: " + xhr.responseText);
          resolve(null);
        }
      } catch (e) {
        Zotero.debug("[ImageUploader] PicList parse error: " + e);
        resolve(null);
      }
    };
    xhr.onerror = function () {
      Zotero.debug("[ImageUploader] PicList connection error - is PicList running?");
      resolve(null);
    };
    xhr.ontimeout = function () {
      Zotero.debug("[ImageUploader] PicList timeout");
      resolve(null);
    };

    var body = JSON.stringify({ list: [winPath] });
    Zotero.debug("[ImageUploader] sending to PicList: " + body);
    xhr.send(body);
  });
}

// ============================================================
// Show notification
// ============================================================
function _showMsg(message, type) {
  try {
    var pw = new Zotero.ProgressWindow();
    pw.changeHeadline("Image Uploader");
    var icon = type === "success"
      ? "chrome://zotero/skin/tick.png"
      : "chrome://zotero/skin/cross.png";
    var prog = new pw.ItemProgress(icon, message);
    prog.setProgress(100);
    pw.show();
    pw.startCloseTimer(4000);
  } catch (e) {
    Zotero.debug("[ImageUploader] showMsg error: " + e);
  }
}
