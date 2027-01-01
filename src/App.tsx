import { useEffect, useRef, useState } from 'react'
import Papa from 'papaparse'
import { analyzeCSV, type Issue } from './engines/safetyEngine'
import './App.css'

type Tool = {
  name: string
  description: string
  category: string
  status: string
}

const MAX_FILE_SIZE = 20 * 1024 * 1024

const tools: Tool[] = [
  {
    name: 'CSV Safety Checker',
    description: 'Check your CSV for potential data loss, formatting problems, and suspicious values.',
    category: 'CSV Analysis',
    status: 'Available',
  },
  {
    name: 'CSV Comparator',
    description: 'Compare two CSV files and identify differences between datasets.',
    category: 'CSV Analysis',
    status: 'Coming soon',
  },
  {
    name: 'CSV Schema Detector',
    description: 'Identify column names, data types, and potential inconsistencies.',
    category: 'CSV Analysis',
    status: 'Coming soon',
  },
  {
    name: 'CSV Column Mapper',
    description: 'Match and organize columns between different datasets.',
    category: 'Data Preparation',
    status: 'Coming soon',
  },
]

function App() {
  const [search, setSearch] = useState('')
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const isPrivacyPage = pathname === '/privacy-policy'
  const isCheckerPage = pathname === '/csv-safety-checker'
  const [fileName, setFileName] = useState('')
  const [issues, setIssues] = useState<Issue[]>([])
  const [totalRows, setTotalRows] = useState(0)
  const [previewRows, setPreviewRows] = useState<string[][]>([])
  const [error, setError] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  const parseRequest = useRef(0)

  useEffect(() => {
    const baseUrl = 'https://datakit.thekroishang.workers.dev'

    const title = isCheckerPage
      ? 'Free CSV Checker — Find CSV Data Issues | DataKit'
      : isPrivacyPage
        ? 'Privacy Policy | DataKit'
        : 'DataKit — Free Online CSV Tools'

    const description = isCheckerPage
      ? 'Free online CSV checker for duplicate headers, uneven rows, leading-zero risks, long numbers, and potential date issues. Analyze files privately in your browser.'
      : isPrivacyPage
        ? 'Learn how DataKit processes CSV files and handles technical information when you use our free online tools.'
        : 'Free online CSV tools to check data quality, detect formatting issues, and prevent common spreadsheet import problems. No account or installation required.'

    const path = isCheckerPage
      ? '/csv-safety-checker'
      : isPrivacyPage
        ? '/privacy-policy'
        : '/'

    const canonicalUrl = `${baseUrl}${path}`

    document.title = title

    const setMeta = (
      selector: string,
      attribute: string,
      value: string,
      createTag?: { name?: string; property?: string }
    ) => {
      let element = document.querySelector(selector)

      if (!element && createTag) {
        element = document.createElement('meta')

        if (createTag.name) {
          element.setAttribute('name', createTag.name)
        }

        if (createTag.property) {
          element.setAttribute('property', createTag.property)
        }

        document.head.appendChild(element)
      }

      element?.setAttribute(attribute, value)
    }

    let canonical = document.querySelector('link[rel="canonical"]')

    if (!canonical) {
      canonical = document.createElement('link')
      canonical.setAttribute('rel', 'canonical')
      document.head.appendChild(canonical)
    }

    canonical.setAttribute('href', canonicalUrl)

    setMeta('meta[name="description"]', 'content', description, {
      name: 'description',
    })

    setMeta('meta[property="og:title"]', 'content', title, {
      property: 'og:title',
    })

    setMeta('meta[property="og:description"]', 'content', description, {
      property: 'og:description',
    })

    setMeta('meta[property="og:url"]', 'content', canonicalUrl, {
      property: 'og:url',
    })

    setMeta('meta[name="twitter:title"]', 'content', title, {
      name: 'twitter:title',
    })

    setMeta('meta[name="twitter:description"]', 'content', description, {
      name: 'twitter:description',
    })
  }, [isCheckerPage, isPrivacyPage])

  const filteredTools = tools.filter((tool) =>
    `${tool.name} ${tool.description} ${tool.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  const warningCount = issues.filter(
    (issue) => issue.type === 'warning'
  ).length

  const infoCount = issues.filter(
    (issue) => issue.type === 'info'
  ).length

  function clearResults() {
    setFileName('')
    setIssues([])
    setTotalRows(0)
    setPreviewRows([])
    setError('')
    setIsAnalyzing(false)
  }

  function handleFile(file: File) {
    const requestId = ++parseRequest.current

    clearResults()

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a CSV file.')
      return
    }

    if (file.size === 0) {
      setError('This CSV file appears to be empty.')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('This file exceeds the 20 MB size limit. Please select a smaller CSV file.')
      return
    }

    setFileName(file.name)
    setIsAnalyzing(true)

    Papa.parse<string[]>(file, {
      delimiter: '',
      skipEmptyLines: true,
      dynamicTyping: false,

      complete: (result) => {
        if (requestId !== parseRequest.current) return

        if (result.errors.length > 0) {
          const errorMessages = result.errors
            .map((parseError) => parseError.message)
            .join('; ')

          setError(
            `This CSV contains formatting errors and could not be safely analyzed: ${errorMessages}`
          )
          setIsAnalyzing(false)
          return
        }

        const rows = result.data.map((row) =>
          row.map((cell) => String(cell ?? ''))
        )

        if (rows.length === 0 || rows[0].length === 0) {
          setError('This CSV file appears to be empty.')
          setIsAnalyzing(false)
          return
        }

        const detectedIssues = analyzeCSV(rows)

        setTotalRows(Math.max(0, rows.length - 1))
        setIssues(detectedIssues)
        setPreviewRows(rows.slice(0, 9))
        setIsAnalyzing(false)
      },

      error: () => {
        if (requestId !== parseRequest.current) return

        setError('We could not read this file. Please try another CSV.')
        setIsAnalyzing(false)
      },
    })
  }

  function downloadReport() {
    if (!fileName || isAnalyzing) return

    const report = [
      ['DATAKIT - CSV SAFETY CHECKER'],
      [],
      ['REPORT SUMMARY'],
      ['File name', fileName],
      ['Data rows analyzed', String(totalRows)],
      ['Total findings', String(issues.length)],
      ['Warnings', String(warningCount)],
      ['Information', String(infoCount)],
      [],
      ['DETAILED FINDINGS'],
      ['Type', 'Column', 'Row', 'Value', 'Message'],
      ...issues.map((issue) => [
        issue.type,
        issue.column,
        String(issue.row),
        issue.value,
        issue.message,
      ]),
      [],
      ['DISCLAIMER'],
      ['Findings indicate potential risks, not confirmed data corruption.'],
    ]

    const safeReport = report.map((row) =>
      row.map((cell) => {
        const value = String(cell ?? '')
        const trimmed = value.trimStart()

        const isNegativeNumber =
          /^-\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(trimmed)

        if (
          /^[=+@]/.test(trimmed) ||
          (trimmed.startsWith('-') && !isNegativeNumber)
        ) {
          return `'${value}`
        }

        return value
      })
    )

    const csv = Papa.unparse(safeReport)

    const blob = new Blob(
      ['\uFEFF' + csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'csv-safety-report.csv'

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  function resetChecker() {
    parseRequest.current += 1
    clearResults()
  }

  function openChecker() {
    window.location.assign('/csv-safety-checker')
  }

  function goHome() {
    window.location.assign('/')
  }

  return (
    <div className="site">
      <header className="header">
        <div className="header-inner">
          <a className="logo" href="/">
            DataKit
          </a>

          <nav>
            <a href="/">Home</a>
            <a href="/#tools">All tools</a>
            <a href="/#about">About</a>
          </nav>
        </div>
      </header>

      <main className="main">
        {isPrivacyPage ? (
          <section className="about">
            <button className="back-button" onClick={goHome}>
              ← Back to home
            </button>

            <span className="section-eyebrow">DATAKIT POLICIES</span>
            <h1>Privacy Policy</h1>

            <p>
              <strong>Last updated:</strong> January 1, 2027
            </p>

            <p>
              DataKit is designed to provide simple online tools for
              working with data. This policy explains how information
              is handled when you visit and use our website.
            </p>

            <h2>1. CSV file processing</h2>
            <p>
              When you use CSV Safety Checker, the selected CSV file
              is processed locally in your browser. The file contents
              are not uploaded to a DataKit application server as part
              of the analysis process.
            </p>

            <p>
              Your selected file is not intentionally stored by
              DataKit. Analysis results are held in the current
              browser session and are cleared when you reset the tool
              or leave the checker.
            </p>

            <h2>2. Website information</h2>
            <p>
              Our hosting provider, Cloudflare, may process
              technical information associated with website requests,
              such as IP addresses, browser information, and
              request logs, as part of providing and securing
              the website.
            </p>

            <h2>3. Cookies and tracking</h2>
            <p>
              DataKit does not currently require an account or use
              advertising trackers as part of its CSV analysis tool.
              Our hosting provider may use technical mechanisms
              necessary to operate and protect the website.
            </p>

            <h2>4. Third-party services</h2>
            <p>
              DataKit is hosted using Cloudflare infrastructure.
              The handling of technical website information by
              Cloudflare is also subject to its own privacy policy.
            </p>

            <h2>5. Data security</h2>
            <p>
              Local browser processing helps avoid sending CSV
              contents to our application server. However, no
              website or software can guarantee absolute security.
              Avoid using sensitive or confidential files unless
              you are authorized to process them.
            </p>

            <h2>6. Changes to this policy</h2>
            <p>
              This policy may be updated as DataKit develops and
              introduces additional features. Any changes will
              be reflected on this page.
            </p>

            <h2>7. Contact</h2>
            <p>
              For questions or concerns about this policy, please
              use the contact information provided on our website
              when available.
            </p>
          </section>
        ) : !isCheckerPage ? (
          <>
            <section className="home-hero">
              <div className="hero-copy">
                <span className="hero-eyebrow">
                  SIMPLE TOOLS. PRACTICAL SOLUTIONS.
                </span>

                <h1>
                  Work with CSV files
                  <br />
                  without the guesswork.
                </h1>

                <p>
                  Free online utilities to inspect, compare, and
                  prepare your data. Get useful results without
                  complicated software or an account.
                </p>

                <div className="hero-actions">
                  <button className="primary-cta" onClick={openChecker}>
                    Try CSV Safety Checker →
                  </button>

                  <a className="secondary-cta" href="#tools">
                    Explore all tools
                  </a>
                </div>
              </div>

              <div className="hero-note">
                <div className="hero-note-heading">
                  CSV SAFETY CHECKER
                  <span>AVAILABLE</span>
                </div>

                <div className="hero-note-title">
                  Check your data before importing.
                </div>

                <p>
                  Identify potential formatting issues,
                  suspicious values, and spreadsheet risks.
                </p>

                <button onClick={openChecker}>
                  Open tool →
                </button>
              </div>
            </section>

            <section className="trust-strip">
              <div>
                <strong>No account required</strong>
                <span>Start using the tools immediately.</span>
              </div>

              <div>
                <strong>Browser-based analysis</strong>
                <span>Your CSV is processed locally.</span>
              </div>

              <div>
                <strong>Free to use</strong>
                <span>No paid subscription required.</span>
              </div>
            </section>

            <section className="directory" id="tools">
              <div className="directory-heading">
                <div>
                  <span className="section-eyebrow">TOOL COLLECTION</span>
                  <h2>Explore our tools</h2>
                </div>

                <span>{filteredTools.length} tools</span>
              </div>

              <div className="search-box">
                <input
                  type="search"
                  placeholder="Search for a tool..."
                  aria-label="Search tools"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <div className="tool-list">
                {filteredTools.map((tool) => (
                  <article className="tool-item" key={tool.name}>
                    <div className="tool-info">
                      <span className="category">{tool.category}</span>
                      <h3>{tool.name}</h3>
                      <p>{tool.description}</p>
                    </div>

                    <div className="tool-action">
                      <span className={tool.status === 'Available' ? 'status available' : 'status'}>
                        {tool.status}
                      </span>

                      {tool.status === 'Available' ? (
                        <button onClick={openChecker}>Open tool</button>
                      ) : (
                        <span className="disabled-label">Coming soon</span>
                      )}
                    </div>
                  </article>
                ))}

                {filteredTools.length === 0 && (
                  <p className="empty">No tools found.</p>
                )}
              </div>
            </section>

            <section className="about" id="about">
              <span className="section-eyebrow">ABOUT DATAKIT</span>
              <h2>Useful tools, without unnecessary complexity.</h2>

              <p>
                DataKit is a collection of straightforward utilities
                designed to make everyday data tasks easier. Our tools
                focus on practical problems, clear results, and simple
                workflows.
              </p>

              <p>
                CSV Safety Checker processes selected files directly
                in your browser. Your CSV contents are not uploaded
                to a DataKit server.
              </p>
            </section>
          </>
        ) : (
          <section className="checker">
            <button className="back-button" onClick={goHome}>
              ← Back to all tools
            </button>

            <div className="breadcrumb">Home / CSV Safety Checker</div>

            <h1>CSV Safety Checker</h1>

            <p className="checker-description">
              Find potential data problems before opening
              or importing your CSV file.
            </p>

            <div className="upload-panel">
              <h2>Select your CSV file</h2>

              <p>
                Choose a .csv file from your computer to begin analysis.
                Maximum file size: 20 MB.
              </p>

              <label className="upload-button">
                Choose CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) handleFile(file)
                    event.target.value = ''
                  }}
                />
              </label>

              {fileName && (
                <p className="file-name">Selected file: {fileName}</p>
              )}
            </div>

            {error && (
              <p className="error-message" role="alert">{error}</p>
            )}

            {isAnalyzing && (
              <p className="loading-message" role="status">
                Analyzing your CSV file...
              </p>
            )}

            {fileName && !isAnalyzing && !error && (
              <div className="results">
                <div className="results-title">
                  <div>
                    <span className="category">ANALYSIS COMPLETE</span>
                    <h2>Analysis results</h2>
                    <p>{fileName}</p>
                  </div>

                  <button className="reset-button" onClick={resetChecker}>
                    Check another file
                  </button>
                </div>

                <div className="result-summary">
                  <div className="summary-card">
                    <span className="summary-label">Data rows</span>
                    <strong>{totalRows.toLocaleString()}</strong>
                    <span className="summary-note">Rows analyzed</span>
                  </div>

                  <div className="summary-card warning-card">
                    <span className="summary-label">Warnings</span>
                    <strong>{warningCount.toLocaleString()}</strong>
                    <span className="summary-note">Potential data risks</span>
                  </div>

                  <div className="summary-card info-card">
                    <span className="summary-label">Information</span>
                    <strong>{infoCount.toLocaleString()}</strong>
                    <span className="summary-note">Items to review</span>
                  </div>
                </div>

                <section className="breakdown-panel">
                  <h3>Issue breakdown</h3>

                  <div className="breakdown-row">
                    <span>Warnings</span>
                    <div className="breakdown-track">
                      <div
                        className="breakdown-fill warning-fill"
                        style={{ width: issues.length ? `${(warningCount / issues.length) * 100}%` : '0%' }}
                      />
                    </div>
                    <strong>{warningCount}</strong>
                  </div>

                  <div className="breakdown-row">
                    <span>Information</span>
                    <div className="breakdown-track">
                      <div
                        className="breakdown-fill info-fill"
                        style={{ width: issues.length ? `${(infoCount / issues.length) * 100}%` : '0%' }}
                      />
                    </div>
                    <strong>{infoCount}</strong>
                  </div>
                </section>

                <section className="issues-section">
                  <div className="issue-heading">
                    <div>
                      <h3>Detected issues</h3>
                      <p>
                        {issues.length} potential finding
                        {issues.length === 1 ? '' : 's'} detected
                      </p>
                    </div>

                    <button onClick={downloadReport}>
                      Download CSV report
                    </button>
                  </div>

                  {issues.length === 0 ? (
                    <p className="success-message">
                      No issues were detected by our current checks.
                      This does not guarantee that the file is error-free.
                    </p>
                  ) : (
                    <div className="issue-table-wrapper">
                      <table className="issue-table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Location</th>
                            <th>Value</th>
                            <th>Details</th>
                          </tr>
                        </thead>

                        <tbody>
                          {issues.map((issue, index) => (
                            <tr key={index}>
                              <td>
                                <span className={`issue-type ${issue.type}`}>
                                  {issue.type}
                                </span>
                              </td>
                              <td>
                                <strong>{issue.column}</strong>
                                <span className="table-subtext">Row {issue.row}</span>
                              </td>
                              <td><code>{issue.value}</code></td>
                              <td className="issue-message">{issue.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="preview-section">
                  <div className="preview-heading">
                    <div>
                      <h3>CSV preview</h3>
                      <p>
                        A preview of the first {Math.max(0, previewRows.length - 1)} data rows.
                      </p>
                    </div>
                    <span className="preview-count">
                      {totalRows.toLocaleString()} total rows
                    </span>
                  </div>

                  <div className="preview-table-wrapper">
                    <table className="preview-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          {(previewRows[0] || []).map((header, index) => (
                            <th key={index}>{header || `Column ${index + 1}`}</th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {previewRows.slice(1).map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            <td>{rowIndex + 1}</td>
                            {(previewRows[0] || []).map((_, columnIndex) => (
                              <td key={columnIndex}>{row[columnIndex] ?? ''}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {totalRows > 8 && (
                    <p className="preview-footnote">
                      Showing the first 8 data rows. The remaining rows
                      were still included in the analysis.
                    </p>
                  )}
                </section>

                <p className="disclaimer">
                  Findings are based on the checker's current detection
                  rules. They indicate potential risks, not confirmed
                  data corruption.
                </p>
              </div>
            )}

            <section className="about checker-guide" aria-labelledby="checker-guide-title">
              <span className="section-eyebrow">CSV FILE VALIDATION</span>
              <h2 id="checker-guide-title">Check your CSV before importing it</h2>
              <p>
                CSV files are commonly used to move data between spreadsheets,
                business systems, online stores, and other applications. Small
                formatting differences can cause problems when a file is opened
                or imported. DataKit's free CSV Safety Checker looks for selected
                patterns that may deserve a closer review.
              </p>

              <h3>What does the CSV Safety Checker look for?</h3>
              <ul>
                <li>
                  <strong>Duplicate headers:</strong> repeated column names that
                  may make fields difficult to distinguish.
                </li>
                <li>
                  <strong>Inconsistent row lengths:</strong> rows that contain
                  a different number of fields from the header or other rows.
                </li>
                <li>
                  <strong>Leading-zero risks:</strong> values such as codes or
                  identifiers that spreadsheet software may reinterpret as numbers.
                </li>
                <li>
                  <strong>Long numeric values:</strong> long numbers that may
                  lose precision when handled by some spreadsheet applications.
                </li>
                <li>
                  <strong>Potential date issues:</strong> date-like values that
                  appear invalid or may need closer inspection.
                </li>
              </ul>
              <p>
                These checks identify potential issues, not every possible
                problem in a CSV file. Review the findings in context before
                changing or importing your data.
              </p>

              <h3>How to check a CSV file</h3>
              <ol>
                <li>Choose a CSV file from your device using the upload control above.</li>
                <li>Wait while DataKit reads and analyzes the file in your browser.</li>
                <li>Review the summary, detected findings, and sample of the CSV data.</li>
                <li>Download the analysis report if you want a separate record of the findings.</li>
              </ol>

              <h3>Private, browser-based analysis</h3>
              <p>
                The selected CSV file is processed locally in your browser.
                Its contents are not uploaded to a DataKit application server
                as part of the analysis process. DataKit does not require an
                account, and the checker is free to use. Avoid selecting files
                containing sensitive information unless you are authorized to
                process them.
              </p>

              <h3>Frequently asked questions</h3>
              <details>
                <summary>Is this CSV checker free?</summary>
                <p>Yes. DataKit's CSV Safety Checker is free to use and does not require an account.</p>
              </details>
              <details>
                <summary>Does the checker upload my CSV file?</summary>
                <p>
                  No. The selected file is analyzed locally in your browser
                  and is not uploaded to a DataKit application server for analysis.
                </p>
              </details>
              <details>
                <summary>Can it automatically fix CSV problems?</summary>
                <p>
                  No. The checker reports potential issues for you to review.
                  It does not modify or repair the original CSV file.
                </p>
              </details>
              <details>
                <summary>What is the maximum file size?</summary>
                <p>The current upload limit is 20 MB per CSV file.</p>
              </details>
              <details>
                <summary>Does a clean report guarantee that my CSV is error-free?</summary>
                <p>
                  No. The checker uses a defined set of detection rules. It may
                  not identify every issue, so review important data before
                  relying on it.
                </p>
              </details>
            </section>
          </section>
        )}
      </main>

      <footer className="footer">
        <span>DataKit</span>
        <p>Free online tools for working with data.</p>
      
        <div className="footer-links">
          <a className="privacy-link" href="/privacy-policy">
            Privacy Policy
          </a>
      
          <a
            href="https://github.com/KROISHANG/datakit/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Feedback
          </a>
        </div>
      </footer>
    </div>
  )
}

export default App