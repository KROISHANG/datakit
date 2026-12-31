
export type Issue = {
  type: 'warning' | 'info'
  column: string
  row: number
  value: string
  message: string
}

// Checks whether a date-like value represents a real calendar date.
function checkDate(value: string): 'valid' | 'invalid' | 'not-date' {
  const match = value.match(
    /^(\d{1,4})[-/](\d{1,2})[-/](\d{1,4})$/
  )

  if (!match) return 'not-date'

  const [, first, second, third] = match

  let year: number
  let month: number
  let day: number

  // Supports YYYY-MM-DD and YYYY/MM/DD.
  if (first.length === 4) {
    year = Number(first)
    month = Number(second)
    day = Number(third)
  }
  // Supports DD-MM-YYYY, DD/MM/YYYY,
  // MM-DD-YYYY and MM/DD/YYYY.
  else if (third.length === 4) {
    year = Number(third)
    month = Number(second)
    day = Number(first)

    // If the first number cannot be a month,
    // interpret the format as month/day/year.
    if (month > 12 && day <= 12) {
      const temporary = month
      month = day
      day = temporary
    }
  } else {
    return 'not-date'
  }

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return 'invalid'
  }

  const isLeapYear =
    year % 400 === 0 ||
    (year % 4 === 0 && year % 100 !== 0)

  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

  return day <= daysInMonth[month - 1]
    ? 'valid'
    : 'invalid'
}

export function analyzeCSV(rows: string[][]): Issue[] {
  const issues: Issue[] = []

  if (rows.length < 2) {
    return issues
  }

  const headers = rows[0].map((header, index) =>
    header.trim() || `Column ${index + 1}`
  )

  const expectedColumns = headers.length

  // Detect duplicate headers (case-insensitive).
  const seenHeaders = new Set<string>()
  const duplicateHeaders = new Set<string>()

  headers.forEach((header) => {
    const normalized = header.trim().toLowerCase()

    if (seenHeaders.has(normalized)) {
      duplicateHeaders.add(header)
    } else {
      seenHeaders.add(normalized)
    }
  })

  duplicateHeaders.forEach((header) => {
    issues.push({
      type: 'warning',
      column: header,
      row: 1,
      value: header,
      message: `Duplicate column header "${header}" detected. Multiple columns share this name.`,
    })
  })

  // Analyze data rows.
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]
    const rowNumber = i + 1

    if (row.length !== expectedColumns) {
      issues.push({
        type: 'warning',
        column: 'Entire row',
        row: rowNumber,
        value: `${row.length} fields`,
        message: `Expected ${expectedColumns} columns but found ${row.length}.`,
      })
    }

    headers.forEach((header, columnIndex) => {
      const value = (row[columnIndex] ?? '').trim()

      if (!value) return

      // Detect numbers with leading zeros.
      if (/^0\d+$/.test(value)) {
        issues.push({
          type: 'warning',
          column: header,
          row: rowNumber,
          value,
          message: 'This value starts with zero. Spreadsheet software may remove leading zeros.',
        })
      }

      // Detect long numeric identifiers.
      if (/^-?\d{15,}$/.test(value)) {
        issues.push({
          type: 'warning',
          column: header,
          row: rowNumber,
          value,
          message: 'This long number may lose precision when opened in spreadsheet software.',
        })
      }

      // Detect and validate date-like values.
      const dateStatus = checkDate(value)

      if (dateStatus === 'invalid') {
        issues.push({
          type: 'warning',
          column: header,
          row: rowNumber,
          value,
          message: 'This value resembles a date but does not represent a valid calendar date. Check the day, month, and year.',
        })
      } else if (dateStatus === 'valid') {
        issues.push({
          type: 'info',
          column: header,
          row: rowNumber,
          value,
          message: 'This value is a valid date and may be automatically reformatted by spreadsheet software.',
        })
      }
    })
  }

  return issues
}
