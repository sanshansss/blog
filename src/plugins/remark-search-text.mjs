import { parse } from 'node-html-parser'
import { SKIP, visit } from 'unist-util-visit'

export function remarkSearchText() {
  return (tree, file) => {
    const text = []
    visit(tree, (node) => {
      if (node.type === 'html') {
        const html = parse(node.value)
        html.querySelectorAll('script, style').forEach(element => element.remove())
        text.push(html.textContent)
        return SKIP
      }
      if ([
        'text',
        'inlineCode',
        'code',
        'inlineMath',
        'math',
        'image',
      ].includes(node.type)) {
        text.push(node.value ?? node.alt ?? '')
      }
    })
    file.data.astro ??= {}
    file.data.astro.frontmatter ??= {}
    file.data.astro.frontmatter.searchText = text.join(' ').replace(/\s+/g, ' ').trim()
  }
}
