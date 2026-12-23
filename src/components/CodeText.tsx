const pattern = /(#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b(?:and|as|assert|break|class|continue|def|del|elif|else|except|False|for|from|if|import|in|is|lambda|None|not|or|pass|raise|return|True|try|while|with|yield)\b|\b(?:dict|enumerate|float|len|list|max|min|print|range|set|sorted|str|sum|tuple|zip)\b)/gm

export function CodeText({ code }: { code: string }) {
  return code.split(pattern).map((part, i) => {
    if (i % 2 === 0) return part
    const kind = part[0] === '#' ? 'comment'
      : part[0] === '"' || part[0] === "'" ? 'string'
      : /^\d/.test(part) ? 'number'
      : /^(dict|enumerate|float|len|list|max|min|print|range|set|sorted|str|sum|tuple|zip)$/.test(part) ? 'builtin' : 'keyword'
    return <span className={'token-' + kind} key={i}>{part}</span>
  })
}
