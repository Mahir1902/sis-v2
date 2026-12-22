/**
 * Made-up student data files for the import views, built in memory so no
 * spreadsheet is kept in the repository. Every name and number is invented.
 *
 * The rows land in Grade 8, which the seed leaves empty, so the Grade 5 class
 * the other views open keeps its roster.
 */
import JSZip from "jszip";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const HEADERS = [
  "STUDENT ID",
  "STUDENT NAME",
  "GENDER",
  "DOB",
  "CITIZENSHIP",
  "RELIGION",
  "BIRTH REG  NUMBEER",
  "CURRENT CLASS",
  "CAMPUS",
  "ADMITTED CLASS",
  "ACADEMIC YEAR",
  "FATHER'S NAME",
  "MOTHER'S NAME",
  "MOB. FA",
  "MOB. MO",
  "PRESENT ADDRESS",
  "STATUS",
];

function student(yearName, number, name, gender, dob, over = {}) {
  return {
    "STUDENT ID": number,
    "STUDENT NAME": name,
    GENDER: gender,
    DOB: dob,
    CITIZENSHIP: "BANGLADESHI",
    RELIGION: "ISLAM",
    "BIRTH REG  NUMBEER": `2012${number.slice(-4)}000000001`,
    "CURRENT CLASS": "C-8",
    CAMPUS: "1",
    "ADMITTED CLASS": "C-8",
    "ACADEMIC YEAR": yearName,
    "FATHER'S NAME": "ABDUL KARIM",
    "MOTHER'S NAME": "SHAHANA BEGUM",
    "MOB. FA": "01711000001",
    "MOB. MO": "01811000001",
    "PRESENT ADDRESS": "House 4, Road 2, Mirpur, Dhaka",
    STATUS: "OPEN",
    ...over,
  };
}

const xml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Spreadsheet column letters: 0 → A, 26 → AA. */
function columnName(index) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

function sheetXml(headers, rows) {
  const grid = [headers, ...rows.map((row) => headers.map((h) => row[h]))];
  const body = grid
    .map((cells, r) => {
      const filled = cells
        .map((value, c) =>
          value === undefined || value === ""
            ? ""
            : `<c r="${columnName(c)}${r + 1}" t="inlineStr"><is><t>${xml(value)}</t></is></c>`,
        )
        .join("");
      return `<row r="${r + 1}">${filled}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

/** A minimal .xlsx: one worksheet per `{ name, headers, rows }`. */
async function workbook(sheets) {
  const zip = new JSZip();
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006";
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${XLSX_MIME}.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join("")}</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  );
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets
      .map(
        (sheet, i) =>
          `<sheet name="${xml(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
      )
      .join("")}</sheets></workbook>`,
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${pkg}/relationships">${sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join(
        "",
      )}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  );
  // The reader fails on a workbook with neither a styles nor a shared-strings
  // part, so an empty style sheet is included.
  zip.file(
    "xl/styles.xml",
    `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${main}"/>`,
  );
  sheets.forEach((sheet, i) => {
    zip.file(
      `xl/worksheets/sheet${i + 1}.xml`,
      sheetXml(sheet.headers, sheet.rows),
    );
  });
  return zip.generateAsync({ type: "nodebuffer" });
}

/**
 * The first upload: four new students (one with a short phone number, one
 * with three blank fields) and one row the importer rejects twice over.
 */
export async function firstImportFile(yearName) {
  const row = (...args) => student(yearName, ...args);
  return {
    name: "grade-8-admissions.xlsx",
    mimeType: XLSX_MIME,
    buffer: await workbook([
      {
        name: "Class-8",
        headers: HEADERS,
        rows: [
          row("S0625-9001", "TAHMID HASAN", "MALE", "2012-04-09"),
          row("S0625-9002", "SADIA ISLAM", "FEMALE", "2012-11-23"),
          row("S0625-9003", "RAFIQ CHOWDHURY", "MALE", "2012-01-30", {
            "MOB. FA": "0171100000",
          }),
          row("S0625-9004", "MITU AKTER", "FEMALE", "", {
            "BIRTH REG  NUMBEER": "",
            "PRESENT ADDRESS": "",
          }),
          row("S1325-9005", "IMRAN KABIR", "M/F", "2012-07-15"),
        ],
      },
    ]),
  };
}

/**
 * The second upload, after the first was committed: three of those students
 * with changed details, one new student, and a tab with no STUDENT ID column.
 */
export async function secondImportFile(yearName) {
  const row = (...args) => student(yearName, ...args);
  return {
    name: "grade-8-corrections.xlsx",
    mimeType: XLSX_MIME,
    buffer: await workbook([
      {
        name: "Class-8",
        headers: HEADERS,
        rows: [
          row("S0625-9001", "TAHMID HASAN", "MALE", "2012-04-09", {
            "PRESENT ADDRESS": "Flat 3B, Lake Circus, Kalabagan, Dhaka",
          }),
          row("S0625-9002", "SADIA ISLAM", "FEMALE", "2012-11-23", {
            "MOB. MO": "01911000002",
          }),
          row("S0625-9003", "RAFIQ CHOWDHURY", "MALE", "2012-01-30"),
          row("S0725-9006", "LAMIA HOSSAIN", "FEMALE", "2012-09-02"),
        ],
      },
      {
        name: "Waiting list",
        headers: ["SL NO.", "STUDENT NAME", "CURRENT CLASS"],
        rows: [
          {
            "SL NO.": "1",
            "STUDENT NAME": "NO ID YET",
            "CURRENT CLASS": "C-8",
          },
        ],
      },
    ]),
  };
}

/** Not a spreadsheet: the import page names it and refuses it. */
export const wrongTypeFile = {
  name: "class-list.txt",
  mimeType: "text/plain",
  buffer: Buffer.from("Tahmid Hasan\nSadia Islam\n"),
};
