// Automatically import all CSV files inside src/data/ as raw text
const csvFiles = import.meta.glob('../data/**/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// Simple CSV parser that turns CSV text into an array of word objects
function parseCSV(rawText) {
  const lines = rawText.trim().split('\n')
  const headers = lines[0].split(',').map((h) => h.trim())

  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim())
    return headers.reduce((obj, header, index) => {
      obj[header] = values[index] || ''
      return obj
    }, {})
  })
}

// Organizes all CSV files by Category (folder) and Lesson (file)
export function getAllLessons() {
  const categories = {}

  for (const path in csvFiles) {
    // Example path: "../data/hiragana/01-vowels.csv"
    const parts = path.split('/')
    const category = parts[parts.length - 2] // e.g., "hiragana"
    const fileName = parts[parts.length - 1].replace('.csv', '') // e.g., "01-vowels"

    // Format "01-vowels" into a readable title like "01 - Vowels"
    const title = fileName.replace('-', ' - ').replace(/\b\w/g, (char) => char.toUpperCase())

    if (!categories[category]) {
      categories[category] = []
    }

    categories[category].push({
      id: fileName,
      category,
      title,
      words: parseCSV(csvFiles[path]),
    })
  }

  return categories
}
