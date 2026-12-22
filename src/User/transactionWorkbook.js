import { strToU8, zipSync } from 'fflate'

const spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relationshipsNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRelationshipsNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships'
const contentTypesNamespace = 'http://schemas.openxmlformats.org/package/2006/content-types'

export function getTransactionType(transaction) {
  if (transaction.transaction === 'Income' || transaction.transaction === 'Expense') {
    return transaction.transaction
  }

  return transaction.amount < 0 ? 'Expense' : 'Income'
}

function escapeXml(value) {
  const validText = Array.from(String(value ?? '')).filter((character) => {
    const codePoint = character.codePointAt(0)

    return codePoint === 0x09
      || codePoint === 0x0a
      || codePoint === 0x0d
      || (codePoint >= 0x20 && codePoint <= 0xd7ff)
      || (codePoint >= 0xe000 && codePoint <= 0xfffd)
      || (codePoint >= 0x10000 && codePoint <= 0x10ffff && codePoint % 0x10000 < 0xfffe)
  }).join('')

  return validText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function getExcelDateSerial(value) {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''))
  if (!dateParts) return null

  const [, yearString, monthString, dayString] = dateParts
  const year = Number(yearString)
  const month = Number(monthString)
  const day = Number(dayString)
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)

  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }

  return date.getTime() / 86400000 + 25569
}

function createCellXml(reference, value, styleId) {
  const style = styleId === undefined ? '' : ` s="${styleId}"`

  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${reference}"${style}><v>${value}</v></c>`
  }

  return `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
}

function createWorkbookXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${spreadsheetNamespace}" xmlns:r="${relationshipsNamespace}">
  <bookViews><workbookView/></bookViews>
  <sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
}

function createTravelWorkbookXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${spreadsheetNamespace}" xmlns:r="${relationshipsNamespace}">
  <bookViews><workbookView/></bookViews>
  <sheets><sheet name="Itinerary" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
}

function createStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${spreadsheetNamespace}">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="12"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF34704A"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="4" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>
    <xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
}

function createWorkbookPackage(worksheetXml, workbookXml) {
  const files = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${contentTypesNamespace}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${packageRelationshipsNamespace}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${packageRelationshipsNamespace}">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(worksheetXml),
    'xl/styles.xml': strToU8(createStylesXml()),
  }

  return zipSync(files, { level: 6 })
}

export function createTransactionsWorkbook(transactions) {
  const headers = ['Date', 'Transaction', 'Category', 'Amount (SGD)']
  const rows = [
    headers,
    ...transactions.map((transaction) => {
      const excelDate = getExcelDateSerial(transaction.date)
      const amount = Number(transaction.amount)
      const hasAmount = transaction.amount !== null
        && transaction.amount !== undefined
        && String(transaction.amount).trim() !== ''
        && Number.isFinite(amount)

      return [
        excelDate === null ? transaction.date ?? '' : excelDate,
        getTransactionType(transaction),
        transaction.category ?? '',
        hasAmount ? amount : transaction.amount ?? '',
      ]
    }),
  ]
  const worksheetRows = rows.map((row, rowIndex) => (
    `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => {
      const reference = `${'ABCD'[columnIndex]}${rowIndex + 1}`
      const styleId = rowIndex === 0 ? 1 : columnIndex === 0 && typeof value === 'number' ? 2 : undefined

      return createCellXml(reference, value, styleId)
    }).join('')}</row>`
  )).join('')
  const lastRow = rows.length
  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${spreadsheetNamespace}">
  <dimension ref="A1:D${lastRow}"/>
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="15"/>
  <cols>
    <col min="1" max="1" width="14" customWidth="1"/>
    <col min="2" max="2" width="16" customWidth="1"/>
    <col min="3" max="3" width="22" customWidth="1"/>
    <col min="4" max="4" width="18" customWidth="1"/>
  </cols>
  <sheetData>${worksheetRows}</sheetData>
  <autoFilter ref="A1:D${lastRow}"/>
</worksheet>`
  return createWorkbookPackage(worksheetXml, createWorkbookXml())
}

function getUtcDayIndex(dateValue) {
  const [year, month, day] = String(dateValue).split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86400000
}

export function createTravelPlanWorkbook(items) {
  const headers = ['Trip day', 'Location', 'Place / activity', 'Time', 'Est. cost', 'Notes']
  const dates = [...new Set(items.map((item) => item.date))].sort()
  const firstTripDay = dates.length > 0 ? getUtcDayIndex(dates[0]) : 0
  const rows = []
  const mergedRanges = []

  dates.forEach((date) => {
    const dayNumber = getUtcDayIndex(date) - firstTripDay + 1
    const sectionRow = rows.length + 1
    rows.push({ values: [`Day ${dayNumber}`], styleId: 3 })
    mergedRanges.push(`<mergeCell ref="A${sectionRow}:F${sectionRow}"/>`)
    rows.push({ values: headers, styleId: 4 })

    items.filter((item) => item.date === date).forEach((item) => {
      rows.push({
        values: [
          `Day ${dayNumber}`,
          item.location ?? '',
          item.place ?? '',
          item.time ?? '',
          item.estimatedCost ?? '',
          item.notes?.trim() ?? '',
        ],
      })
    })
  })

  const worksheetRows = rows.map(({ values, styleId }, rowIndex) => (
    `<row r="${rowIndex + 1}">${values.map((value, columnIndex) => {
      const reference = `${'ABCDEF'[columnIndex]}${rowIndex + 1}`
      const cellStyleId = styleId ?? (columnIndex === 4 && typeof value === 'number' ? 5 : undefined)

      return createCellXml(reference, value, cellStyleId)
    }).join('')}</row>`
  )).join('')
  const lastRow = rows.length
  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${spreadsheetNamespace}">
  <dimension ref="A1:F${Math.max(lastRow, 1)}"/>
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="15"/>
  <cols>
    <col min="1" max="1" width="12" customWidth="1"/>
    <col min="2" max="2" width="24" customWidth="1"/>
    <col min="3" max="3" width="30" customWidth="1"/>
    <col min="4" max="4" width="12" customWidth="1"/>
    <col min="5" max="5" width="14" customWidth="1"/>
    <col min="6" max="6" width="40" customWidth="1"/>
  </cols>
  <sheetData>${worksheetRows}</sheetData>
  ${mergedRanges.length > 0 ? `<mergeCells count="${mergedRanges.length}">${mergedRanges.join('')}</mergeCells>` : ''}
</worksheet>`

  return createWorkbookPackage(worksheetXml, createTravelWorkbookXml())
}
