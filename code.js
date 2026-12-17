/**
 * Google Apps Script Backend (code.js) for ELC School Registration Portal
 *
 * Deployment Steps:
 * 1. Open your Google Spreadsheet containing the "Govt_School" and "Private_School" tabs.
 * 2. Go to Extensions -> Apps Script.
 * 3. Paste this entire code into Code.gs (replacing any default code) and Save.
 * 4. Click Deploy -> New deployment -> Select type: "Web app".
 * 5. Set "Execute as" = "Me", and "Who has access" = "Anyone".
 * 6. Click Deploy, authorize permissions, and copy the Web App URL (.../exec).
 * 7. Paste the Web App URL into src/config/appsScript.ts (APPS_SCRIPT_DEPLOY_URL).
 */

var SHEET_NAMES = ['Govt_School', 'Private_School'];
var REFERENCE_ID_REGEX = /^S\d{2}D\d{2}A\d{3}E\d{6}$/;

/**
 * Handles GET requests:
 * - ?action=ping
 * - ?action=lookup&udise=9050315822
 * - ?action=check_ref&ref=S24D20A034E174288&udise=9050315822
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = (params.action || 'lookup').toString().trim().toLowerCase();

    if (action === 'ping') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var availableSheets = SHEET_NAMES.filter(function (name) {
        return ss.getSheetByName(name) !== null;
      });
      return jsonResponse({
        ok: true,
        message: 'Google Apps Script Web App is active.',
        availableSheets: availableSheets
      });
    }

    if (action === 'lookup') {
      var udise = (params.udise || '').toString().trim();
      if (!udise) {
        return jsonResponse({
          ok: false,
          found: false,
          error: 'UDISE Code is required for lookup.'
        });
      }

      var match = findSchoolByUdise(udise);
      if (!match) {
        return jsonResponse({
          ok: true,
          found: false,
          message: 'No school found with UDISE Code "' + udise + '" in Govt_School or Private_School.'
        });
      }

      return jsonResponse({
        ok: true,
        found: true,
        sheetName: match.sheetName,
        rowNumber: match.rowNumber,
        school: match.school
      });
    }

    if (action === 'check_ref') {
      var refId = (params.ref || '').toString().trim().toUpperCase();
      var currentUdise = (params.udise || '').toString().trim();

      if (!REFERENCE_ID_REGEX.test(refId)) {
        return jsonResponse({
          ok: false,
          isDuplicate: false,
          error: 'Invalid Reference ID format.'
        });
      }

      var excludeSheet = null;
      var excludeRow = -1;
      if (currentUdise) {
        var currentMatch = findSchoolByUdise(currentUdise);
        if (currentMatch) {
          excludeSheet = currentMatch.sheetName;
          excludeRow = currentMatch.rowNumber;
        }
      }

      var duplicate = findDuplicateReferenceId(refId, excludeSheet, excludeRow);
      if (duplicate) {
        return jsonResponse({
          ok: true,
          isDuplicate: true,
          conflict: duplicate,
          message: 'Reference ID "' + refId + '" is already used by ' + duplicate.schoolName + ' (UDISE: ' + duplicate.udiseCode + ' in ' + duplicate.sheetName + ').'
        });
      }

      return jsonResponse({
        ok: true,
        isDuplicate: false
      });
    }

    return jsonResponse({
      ok: false,
      error: 'Unsupported action: ' + action
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * Handles POST requests for saving the last two columns:
 * - "ELC का गठन किया या नहीं" (must be "Yes")
 * - "यदि किया है तो Reference ID" (must match S24D20A034E174288)
 *
 * Uses text/plain JSON body so browser requests skip CORS preflight.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);

    var udiseCode = (payload.udiseCode || '').toString().trim();
    var elcFormed = (payload.elcFormed || '').toString().trim();
    var referenceId = (payload.referenceId || '').toString().trim().toUpperCase();

    if (!udiseCode) {
      return jsonResponse({
        ok: false,
        error: 'UDISE Code is required.'
      });
    }

    if (elcFormed !== 'Yes') {
      return jsonResponse({
        ok: false,
        error: 'Submission is only allowed when "ELC का गठन किया या नहीं" is "Yes".'
      });
    }

    if (!REFERENCE_ID_REGEX.test(referenceId)) {
      return jsonResponse({
        ok: false,
        error: 'Invalid Reference ID format. Expected format like S24D20A034E174288.'
      });
    }

    var match = findSchoolByUdise(udiseCode);
    if (!match) {
      return jsonResponse({
        ok: false,
        error: 'UDISE Code "' + udiseCode + '" was not found in Govt_School or Private_School.'
      });
    }

    var duplicate = findDuplicateReferenceId(referenceId, match.sheetName, match.rowNumber);
    if (duplicate) {
      return jsonResponse({
        ok: false,
        duplicate: true,
        conflict: duplicate,
        error: 'Reference ID "' + referenceId + '" is already assigned to ' + duplicate.schoolName + ' (UDISE: ' + duplicate.udiseCode + ' in ' + duplicate.sheetName + '). Duplicate Reference IDs are not allowed.'
      });
    }

    var sheet = match.sheet;
    var colMap = match.colMap;
    var rowNumber = match.rowNumber;

    // Update ONLY the last two columns in the matched sheet ("Govt_School" or "Private_School")
    var elcCell = sheet.getRange(rowNumber, colMap.elcFormedCol);
    var refCell = sheet.getRange(rowNumber, colMap.referenceIdCol);

    elcCell.setValue('Yes');
    refCell.setNumberFormat('@');
    refCell.setValue(referenceId);

    SpreadsheetApp.flush();

    match.school.elcFormed = 'Yes';
    match.school.referenceId = referenceId;

    return jsonResponse({
      ok: true,
      message: 'Saved successfully to ' + match.sheetName + ' (Row ' + rowNumber + ').',
      sheetName: match.sheetName,
      rowNumber: rowNumber,
      school: match.school
    });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_ignore) {
      // Lock was not acquired
    }
  }
}

/**
 * Searches Govt_School and Private_School for the matching UDISE_Code.
 */
function findSchoolByUdise(udiseInput) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var target = normalizeUdise(udiseInput);
  var targetNoZero = stripLeadingZeros(target);

  for (var i = 0; i < SHEET_NAMES.length; i++) {
    var sheetName = SHEET_NAMES[i];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      continue;
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 5) {
      continue;
    }

    var values = sheet.getRange(1, 1, lastRow, Math.max(lastCol, 7)).getDisplayValues();
    var headers = values[0];
    var colMap = resolveColumnIndices(headers);

    // First pass: exact normalized match; second pass: leading-zero-insensitive fallback
    var fallbackRowIndex = -1;

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var cellUdise = normalizeUdise(row[colMap.udiseCol - 1]);
      if (!cellUdise) {
        continue;
      }

      if (cellUdise === target) {
        return buildMatchResult(sheet, sheetName, r + 1, row, colMap);
      }

      if (fallbackRowIndex === -1 && targetNoZero && stripLeadingZeros(cellUdise) === targetNoZero) {
        fallbackRowIndex = r;
      }
    }

    if (fallbackRowIndex !== -1) {
      return buildMatchResult(sheet, sheetName, fallbackRowIndex + 1, values[fallbackRowIndex], colMap);
    }
  }

  return null;
}

/**
 * Checks Govt_School and Private_School to ensure no other row uses the same Reference ID.
 */
function findDuplicateReferenceId(referenceId, excludeSheetName, excludeRowNumber) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var targetRef = (referenceId || '').toString().trim().toUpperCase();
  if (!targetRef) {
    return null;
  }

  for (var i = 0; i < SHEET_NAMES.length; i++) {
    var sheetName = SHEET_NAMES[i];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      continue;
    }

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 5) {
      continue;
    }

    var values = sheet.getRange(1, 1, lastRow, Math.max(lastCol, 7)).getDisplayValues();
    var colMap = resolveColumnIndices(values[0]);

    for (var r = 1; r < values.length; r++) {
      var rowNumber = r + 1;
      if (excludeSheetName === sheetName && excludeRowNumber === rowNumber) {
        continue;
      }

      var existingRef = (values[r][colMap.referenceIdCol - 1] || '').toString().trim().toUpperCase();
      if (existingRef && existingRef === targetRef) {
        return {
          sheetName: sheetName,
          rowNumber: rowNumber,
          udiseCode: (values[r][colMap.udiseCol - 1] || '').toString().trim(),
          schoolName: (values[r][colMap.schoolNameCol - 1] || '').toString().trim()
        };
      }
    }
  }

  return null;
}

function buildMatchResult(sheet, sheetName, rowNumber, row, colMap) {
  return {
    sheet: sheet,
    sheetName: sheetName,
    rowNumber: rowNumber,
    colMap: colMap,
    school: {
      sNo: (row[colMap.sNoCol - 1] || '').toString().trim(),
      udiseCode: (row[colMap.udiseCol - 1] || '').toString().trim(),
      schoolName: (row[colMap.schoolNameCol - 1] || '').toString().trim(),
      hosName: (row[colMap.hosNameCol - 1] || '').toString().trim(),
      hosMobile: (row[colMap.hosMobileCol - 1] || '').toString().trim(),
      elcFormed: (row[colMap.elcFormedCol - 1] || '').toString().trim(),
      referenceId: (row[colMap.referenceIdCol - 1] || '').toString().trim()
    }
  };
}

/**
 * Resolves 1-based column indices by header name with safe fallback to columns A..G.
 */
function resolveColumnIndices(headers) {
  var map = {
    sNoCol: 1,
    udiseCol: 2,
    schoolNameCol: 3,
    hosNameCol: 4,
    hosMobileCol: 5,
    elcFormedCol: 6,
    referenceIdCol: 7
  };

  for (var c = 0; c < headers.length; c++) {
    var raw = (headers[c] || '').toString().trim();
    var normalized = raw.toLowerCase().replace(/[\s_.\n\r]+/g, '');

    if (normalized === 'sno') {
      map.sNoCol = c + 1;
    } else if (normalized === 'udisecode' || normalized === 'udise') {
      map.udiseCol = c + 1;
    } else if (normalized === 'schoolname') {
      map.schoolNameCol = c + 1;
    } else if (normalized === 'hosname') {
      map.hosNameCol = c + 1;
    } else if (normalized === 'hosmobile') {
      map.hosMobileCol = c + 1;
    } else if (raw.indexOf('ELC') !== -1 || normalized.indexOf('elc') !== -1) {
      map.elcFormedCol = c + 1;
    } else if (raw.indexOf('Reference ID') !== -1 || normalized.indexOf('referenceid') !== -1) {
      map.referenceIdCol = c + 1;
    }
  }

  return map;
}

function normalizeUdise(value) {
  return (value === null || value === undefined) ? '' : String(value).trim();
}

function stripLeadingZeros(value) {
  return value.replace(/^0+/, '');
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
