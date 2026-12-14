import type MarkdownIt from 'markdown-it'

export function ImagePlugin(md: MarkdownIt) {
  const imageRender = md.renderer.rules.image!

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    token.attrSet('loading', 'lazy')
    token.attrSet('decoding', 'async')

    // 支持在图片同一行后紧邻的 HTML 注释中通过 size=宽高 指定尺寸，
    // 例如：![alt](image.png) <!-- size=300x200 -->
    for (let i = idx + 1; i < Math.min(tokens.length, idx + 4); i++) {
      const next = tokens[i]
      if (!/^<!--[\s\S]*-->$/.test(next.content)) continue

      const size = next.content.match(/size=(\d+)(?:x(\d+))?/)
      if (size) {
        token.attrSet('width', size[1])
        token.attrSet('height', size[2] ?? size[1])
      }
      next.content = ''
      break
    }

    return imageRender(tokens, idx, options, env, self)
  }
}
